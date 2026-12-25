/**
 * Hearth & Roast — Isolated @pixi/3d Material Swatch Preview Stage
 *
 * Renders an interactive rotating diorama on a circular oak turntable plinth:
 * - Material Sphere (left) showcasing pure curvature, roughness, metalness & grain
 * - Architectural Corner Wall & Floor Block (right) showcasing the swatch in a
 *   miniature room context with timber framing, brick dado, and floor deck
 *
 * Driven live by the shared Studio Unified Lighting Rig (`EvaluatedLightingRig`)
 * and `MaterialRegistry.getSwatchMaterial(...)` with StrictMode-safe disposal.
 */

import { Application } from 'pixi.js';
import {
  AmbientLight,
  Container3D,
  CubeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Mesh3D,
  PointLight,
  SphereGeometry,
  View3D,
  type Geometry3D,
  type Hemisphere,
} from '@pixi/3d';
import { MaterialRegistry } from '../../diorama-core';
import type { SwatchDefinition } from '../../diorama-core/swatches';
import { detectRendererCapabilities } from '../../shell';
import type { EvaluatedLightingRig } from '../dioramaLogic/dioramaShaderSystem';

export interface SwatchPreviewEngineInstance {
  setSwatch: (swatch: SwatchDefinition) => void;
  setUnifiedLighting: (rig: EvaluatedLightingRig) => void;
  setAutoRotate: (enabled: boolean) => void;
  setOrbitOffset: (yawDeg: number, pitchDeg: number) => void;
  destroy: () => void;
}

export async function createSwatchPreviewEngine(
  hostElement: HTMLElement,
  initialSwatch: SwatchDefinition,
  initialLighting: EvaluatedLightingRig
): Promise<SwatchPreviewEngineInstance> {
  const capabilities = detectRendererCapabilities();
  const resolution = Math.min(window.devicePixelRatio || 1, capabilities.maxResolution);

  const app = new Application();
  await app.init({
    resizeTo: hostElement,
    backgroundAlpha: 0,
    antialias: capabilities.antialias,
    resolution,
    autoDensity: true,
    autoStart: false,
    preference: 'webgl',
  });

  const canvasEl = app.canvas;
  canvasEl.style.display = 'block';
  canvasEl.style.width = '100%';
  canvasEl.style.height = '100%';
  canvasEl.dataset.testid = 'swatch-preview-canvas';
  hostElement.appendChild(canvasEl);

  const hemisphereEnv: Hemisphere = {
    skyColor: initialLighting.envSkyColorHex,
    groundColor: initialLighting.envGroundColorHex,
    intensity: initialLighting.envIntensity,
  };

  const view3d = new View3D({
    width: Math.max(1, hostElement.clientWidth),
    height: Math.max(1, hostElement.clientHeight),
    autoResize: true,
    resolution: capabilities.isSoftwareGl ? 1 : 'inherit',
    shadowQuality: capabilities.shadowQuality,
    toneMapping: initialLighting.toneMapping,
    exposure: initialLighting.exposure,
    environment: hemisphereEnv,
  });
  view3d.camera.mode = 'perspective';
  view3d.camera.fov = 30;
  app.stage.addChild(view3d);

  const ambientLight = new AmbientLight({
    color: initialLighting.ambientColorHex,
    intensity: initialLighting.ambientIntensity,
  });
  view3d.root.addChild(ambientLight);

  const keySun = new DirectionalLight({
    color: initialLighting.keyColorHex,
    intensity: initialLighting.keyIntensity,
    castShadow: capabilities.enableShadows,
    position: {
      x: initialLighting.keyPosition.x * 0.65,
      y: initialLighting.keyPosition.y * 0.65,
      z: initialLighting.keyPosition.z * 0.65,
    },
  });
  keySun.lookAt({ x: 0, y: 0.45, z: 0 });
  view3d.root.addChild(keySun);

  const rimLight = new DirectionalLight({
    color: initialLighting.rimColorHex,
    intensity: initialLighting.rimIntensity,
    castShadow: false,
    position: {
      x: initialLighting.rimPosition.x * 0.55,
      y: initialLighting.rimPosition.y * 0.65,
      z: initialLighting.rimPosition.z * 0.55,
    },
  });
  rimLight.lookAt({ x: 0, y: 0.45, z: 0 });
  view3d.root.addChild(rimLight);

  const warmBounce = new PointLight({
    color: initialLighting.lampColorHex,
    intensity: Math.min(2.6, initialLighting.warmLampIntensity * 0.72),
    range: 10,
    position: { x: 1.6, y: 2.3, z: 2.2 },
  });
  view3d.root.addChild(warmBounce);

  const previewShaderMode =
    initialLighting.shaderMode === 'ligne_claire' ? 'studio_pbr' : initialLighting.shaderMode;
  const registry = new MaterialRegistry({
    tileSize: 256,
    shaderMode: previewShaderMode,
  });
  registry.ensureBuilt();

  const turntable = new Container3D({ label: 'swatch-preview-turntable' });
  view3d.root.addChild(turntable);

  const ownedGeometries: Geometry3D[] = [];
  const trackGeom = <T extends Geometry3D>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };

  // 1. Stepped Circular Oak & Walnut Turntable Plinth
  const plinthBaseGeom = trackGeom(
    new CylinderGeometry({ radiusTop: 1.92, radiusBottom: 1.98, height: 0.14, radialSegments: 48 })
  );
  const plinthBase = new Mesh3D({
    geometry: plinthBaseGeom,
    material: registry.getMaterial('oak_dark'),
    receiveShadow: capabilities.enableShadows,
    castShadow: capabilities.enableShadows,
  });
  plinthBase.position.set(0, -0.07, 0);
  turntable.addChild(plinthBase);

  const plinthTopGeom = trackGeom(
    new CylinderGeometry({ radiusTop: 1.76, radiusBottom: 1.82, height: 0.14, radialSegments: 48 })
  );
  const plinthTop = new Mesh3D({
    geometry: plinthTopGeom,
    material: registry.getMaterial('oak_top'),
    receiveShadow: capabilities.enableShadows,
    castShadow: capabilities.enableShadows,
  });
  plinthTop.position.set(0, 0.06, 0);
  turntable.addChild(plinthTop);

  // 2. Material Specimen Sphere (Left of plinth)
  const sphereGeom = trackGeom(
    new SphereGeometry({ radius: 0.62, widthSegments: 36, heightSegments: 24 })
  );
  const sphereMesh = new Mesh3D({
    geometry: sphereGeom,
    material: registry.getSwatchMaterial(initialSwatch),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  sphereMesh.position.set(-0.84, 0.75, 0.26);
  turntable.addChild(sphereMesh);

  // 3. Architectural Corner Wall & Floor Block Diorama (Right of plinth, open interior facing viewer)
  const cornerGroup = new Container3D({ label: 'swatch-corner-block' });
  cornerGroup.position.set(0.58, 0.13, -0.06);
  cornerGroup.rotation.y = Math.PI * 0.2;
  turntable.addChild(cornerGroup);

  const floorSlabGeom = trackGeom(new CubeGeometry({ width: 1.18, height: 0.12, depth: 1.18 }));
  const floorSlab = new Mesh3D({
    geometry: floorSlabGeom,
    material: registry.getMaterial('oak_floorboards'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  floorSlab.position.set(0, 0.06, 0);
  cornerGroup.addChild(floorSlab);

  const stonePlinthGeom = trackGeom(new CubeGeometry({ width: 1.24, height: 0.08, depth: 1.24 }));
  const stonePlinth = new Mesh3D({
    geometry: stonePlinthGeom,
    material: registry.getMaterial('cut_stone'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  stonePlinth.position.set(0, 0.02, 0);
  cornerGroup.addChild(stonePlinth);

  // Back-Left Wall Bay + Back-Right Wall Bay (receive the live selected Swatch!)
  const wallBackGeom = trackGeom(new CubeGeometry({ width: 1.14, height: 1.12, depth: 0.12 }));
  const wallBack = new Mesh3D({
    geometry: wallBackGeom,
    material: registry.getSwatchMaterial(initialSwatch),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  wallBack.position.set(0, 0.68, -0.52);
  cornerGroup.addChild(wallBack);

  const wallSideGeom = trackGeom(new CubeGeometry({ width: 0.12, height: 1.12, depth: 1.04 }));
  const wallSide = new Mesh3D({
    geometry: wallSideGeom,
    material: registry.getSwatchMaterial(initialSwatch),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  wallSide.position.set(-0.52, 0.68, 0.02);
  cornerGroup.addChild(wallSide);

  // Dado accent strip along lower corner walls
  const dadoBackGeom = trackGeom(new CubeGeometry({ width: 1.06, height: 0.28, depth: 0.145 }));
  const dadoBack = new Mesh3D({
    geometry: dadoBackGeom,
    material: registry.getMaterial('terracotta_brick'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  dadoBack.position.set(0.02, 0.26, -0.515);
  cornerGroup.addChild(dadoBack);

  const dadoSideGeom = trackGeom(new CubeGeometry({ width: 0.145, height: 0.28, depth: 0.98 }));
  const dadoSide = new Mesh3D({
    geometry: dadoSideGeom,
    material: registry.getMaterial('terracotta_brick'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  dadoSide.position.set(-0.515, 0.26, 0.04);
  cornerGroup.addChild(dadoSide);

  // Structural Timber Corner Post & Wall Caps
  const postGeom = trackGeom(new CubeGeometry({ width: 0.16, height: 1.24, depth: 0.16 }));
  const cornerPost = new Mesh3D({
    geometry: postGeom,
    material: registry.getMaterial('umber_timber'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  cornerPost.position.set(-0.52, 0.72, -0.52);
  cornerGroup.addChild(cornerPost);

  const capBackGeom = trackGeom(new CubeGeometry({ width: 1.2, height: 0.09, depth: 0.18 }));
  const capBack = new Mesh3D({
    geometry: capBackGeom,
    material: registry.getMaterial('umber_timber'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  capBack.position.set(0, 1.26, -0.52);
  cornerGroup.addChild(capBack);

  const capSideGeom = trackGeom(new CubeGeometry({ width: 0.18, height: 0.09, depth: 1.14 }));
  const capSide = new Mesh3D({
    geometry: capSideGeom,
    material: registry.getMaterial('umber_timber'),
    castShadow: capabilities.enableShadows,
    receiveShadow: capabilities.enableShadows,
  });
  capSide.position.set(-0.52, 1.26, 0.0);
  cornerGroup.addChild(capSide);

  let currentSwatch = initialSwatch;
  let autoRotate = true;
  let spinRad = 0.0;
  let orbitYawDeg = 0;
  let orbitPitchDeg = 0;
  let destroyed = false;
  let rafId: number | null = null;
  let lastTime = 0;

  const updateCamera = () => {
    const yaw = (orbitYawDeg * Math.PI) / 180;
    const pitch = ((26 + orbitPitchDeg) * Math.PI) / 180;
    // Adapt distance slightly for narrow portrait preview cards so full plinth never clips
    const aspect =
      Math.max(1, hostElement.clientWidth) / Math.max(1, hostElement.clientHeight);
    const dist = aspect < 0.85 ? 8.2 : 6.9;
    const horiz = dist * Math.cos(pitch);
    const camX = Math.sin(yaw) * horiz;
    const camY = 0.58 + Math.sin(pitch) * dist;
    const camZ = Math.cos(yaw) * horiz;
    view3d.camera.position.set(camX, camY, camZ);
    view3d.camera.lookAt({ x: 0, y: 0.58, z: 0 });
  };

  const applySwatchToShowcase = (swatch: SwatchDefinition) => {
    currentSwatch = swatch;
    const primaryMat = registry.getSwatchMaterial(swatch);
    sphereMesh.material = primaryMat;

    // Bind architectural block surfaces contextually so every swatch category shines
    if (swatch.category === 'timber') {
      floorSlab.material = primaryMat;
      cornerPost.material = primaryMat;
      capBack.material = primaryMat;
      capSide.material = primaryMat;
      wallBack.material = registry.getMaterial('butter_cream_plaster');
      wallSide.material = registry.getMaterial('butter_cream_plaster');
      dadoBack.material = registry.getMaterial('terracotta_brick');
      dadoSide.material = registry.getMaterial('terracotta_brick');
    } else if (swatch.category === 'masonry') {
      wallBack.material = primaryMat;
      wallSide.material = primaryMat;
      dadoBack.material = primaryMat;
      dadoSide.material = primaryMat;
      stonePlinth.material = primaryMat;
      floorSlab.material = registry.getMaterial('oak_floorboards');
      cornerPost.material = registry.getMaterial('umber_timber');
      capBack.material = registry.getMaterial('umber_timber');
      capSide.material = registry.getMaterial('umber_timber');
    } else {
      wallBack.material = primaryMat;
      wallSide.material = primaryMat;
      floorSlab.material = registry.getMaterial('oak_floorboards');
      dadoBack.material = registry.getMaterial('terracotta_brick');
      dadoSide.material = registry.getMaterial('terracotta_brick');
      cornerPost.material = registry.getMaterial('umber_timber');
      capBack.material = registry.getMaterial('umber_timber');
      capSide.material = registry.getMaterial('umber_timber');
      stonePlinth.material = registry.getMaterial('cut_stone');
    }
  };

  const renderFrame = () => {
    if (destroyed) return;
    turntable.rotation.y = spinRad;
    updateCamera();
    app.renderer.render(app.stage);
  };

  const tick = (now: number) => {
    if (destroyed) return;
    const dt = lastTime > 0 ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    if (autoRotate) {
      spinRad += dt * 0.14;
    }
    renderFrame();
    if (autoRotate) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  };

  const ensureLoop = () => {
    if (destroyed) return;
    if (autoRotate && rafId === null) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    } else if (!autoRotate) {
      renderFrame();
    }
  };

  const ro = new ResizeObserver(() => {
    if (destroyed) return;
    const w = Math.max(1, hostElement.clientWidth);
    const h = Math.max(1, hostElement.clientHeight);
    app.renderer.resize(w, h);
    view3d.width = w;
    view3d.height = h;
    renderFrame();
  });
  ro.observe(hostElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
  const handleContextRestored = () => {
    if (destroyed) return;
    registry.rebuildTexturePack({ tileSize: 256, shaderMode: registry.getConfig().shaderMode });
    applySwatchToShowcase(currentSwatch);
    ensureLoop();
  };
  canvasEl.addEventListener('webglcontextlost', handleContextLost, false);
  canvasEl.addEventListener('webglcontextrestored', handleContextRestored, false);

  applySwatchToShowcase(initialSwatch);
  updateCamera();
  ensureLoop();

  return {
    setSwatch(swatch) {
      if (destroyed) return;
      applySwatchToShowcase(swatch);
      renderFrame();
    },

    setUnifiedLighting(rig) {
      if (destroyed) return;
      view3d.toneMapping = rig.toneMapping;
      view3d.exposure = rig.exposure;
      hemisphereEnv.skyColor = rig.envSkyColorHex;
      hemisphereEnv.groundColor = rig.envGroundColorHex;
      hemisphereEnv.intensity = rig.envIntensity;
      ambientLight.color = rig.ambientColorHex;
      ambientLight.intensity = rig.ambientIntensity;
      keySun.color = rig.keyColorHex;
      keySun.intensity = rig.keyIntensity;
      keySun.position.set(
        rig.keyPosition.x * 0.65,
        rig.keyPosition.y * 0.65,
        rig.keyPosition.z * 0.65
      );
      keySun.lookAt({ x: 0, y: 0.45, z: 0 });
      rimLight.color = rig.rimColorHex;
      rimLight.intensity = rig.rimIntensity;
      rimLight.position.set(
        rig.rimPosition.x * 0.55,
        rig.rimPosition.y * 0.65,
        rig.rimPosition.z * 0.55
      );
      rimLight.lookAt({ x: 0, y: 0.45, z: 0 });
      warmBounce.color = rig.lampColorHex;
      warmBounce.intensity = Math.min(2.6, rig.warmLampIntensity * 0.72);
      keySun.castShadow = capabilities.enableShadows && rig.shadowsEnabled;
      const nextShaderMode =
        rig.shaderMode === 'ligne_claire' ? 'studio_pbr' : rig.shaderMode;
      if (nextShaderMode !== registry.getConfig().shaderMode) {
        registry.rebuildTexturePack({ tileSize: 256, shaderMode: nextShaderMode });
      }
      applySwatchToShowcase(currentSwatch);
      renderFrame();
    },

    setAutoRotate(enabled) {
      if (destroyed) return;
      autoRotate = enabled;
      if (!enabled && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      ensureLoop();
    },

    setOrbitOffset(yawDeg, pitchDeg) {
      if (destroyed) return;
      orbitYawDeg = yawDeg;
      orbitPitchDeg = Math.max(-18, Math.min(28, pitchDeg));
      renderFrame();
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      ro.disconnect();
      canvasEl.removeEventListener('webglcontextlost', handleContextLost, false);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored, false);
      turntable.removeChildren();
      for (const g of ownedGeometries) {
        try {
          g.destroy();
        } catch {
          // Non-fatal
        }
      }
      registry.dispose();
      try {
        view3d.destroy({ children: true });
      } catch {
        // Non-fatal
      }
      try {
        app.destroy(true, { children: true });
      } catch {
        // Non-fatal
      }
      if (canvasEl.parentElement === hostElement) {
        hostElement.removeChild(canvasEl);
      }
    },
  };
}
