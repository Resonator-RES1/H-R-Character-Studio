/**
 * Hearth & Roast — Pure Main-Game Runtime ZIP & Adapter Code Generator
 *
 * Node- and browser-compatible (zero Vite ?raw imports) so ZIP integrity and
 * generated adapter templates are fully verifiable in automated unit tests.
 */

import { CAST_PRESETS, RIG_VERSION } from './constants';
import type { CapsuleRigPreset } from './types';

export interface ZipEntryInput {
  path: string;
  content: string | Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Deterministic uncompressed (STORE) ZIP builder with UTF-8 filename support */
export function buildStoreZip(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const normalized = entries.map((e) => {
    const nameBytes = encoder.encode(e.path);
    const dataBytes = typeof e.content === 'string' ? encoder.encode(e.content) : e.content;
    const crc = computeCrc32(dataBytes);
    return { nameBytes, dataBytes, crc };
  });

  // Deterministic DOS timestamp (2026-01-01 00:00:00)
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const utf8Flag = 0x0800;

  let localTotalSize = 0;
  let centralTotalSize = 0;
  for (const item of normalized) {
    localTotalSize += 30 + item.nameBytes.length + item.dataBytes.length;
    centralTotalSize += 46 + item.nameBytes.length;
  }

  const totalSize = localTotalSize + centralTotalSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  const offsets: number[] = [];
  let offset = 0;

  for (const item of normalized) {
    offsets.push(offset);
    view.setUint32(offset + 0, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, utf8Flag, true); // UTF-8 filename flag
    view.setUint16(offset + 8, 0, true); // Compression method: 0 = STORE
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.dataBytes.length, true);
    view.setUint32(offset + 22, item.dataBytes.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true);
    out.set(item.nameBytes, offset + 30);
    out.set(item.dataBytes, offset + 30 + item.nameBytes.length);
    offset += 30 + item.nameBytes.length + item.dataBytes.length;
  }

  const centralStart = offset;
  for (let i = 0; i < normalized.length; i++) {
    const item = normalized[i];
    view.setUint32(offset + 0, 0x02014b50, true); // Central directory signature
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, utf8Flag, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.dataBytes.length, true);
    view.setUint32(offset + 24, item.dataBytes.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, offsets[i], true);
    out.set(item.nameBytes, offset + 46);
    offset += 46 + item.nameBytes.length;
  }

  view.setUint32(offset + 0, 0x06054b50, true); // End of central directory
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, normalized.length, true);
  view.setUint16(offset + 10, normalized.length, true);
  view.setUint32(offset + 12, centralTotalSize, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true);

  return out;
}

export function buildStyle4AdapterSource(): string {
  return `/**
 * Hearth & Roast — PixiJS v8 Style 4 Felted Wool Capsule Adapter
 *
 * Drop-in implementation of PixiPuppetRigAdapter for src/puppets/style4-capsule-runtime/.
 * Bridges SimActor + CameraViewport + BufferBCardstockSpec into the deterministic
 * Style 4 kinematics & Canvas2D felt renderer via per-actor CanvasSource textures.
 */

import { Container, Sprite, Texture } from 'pixi.js';
import {
  applyCapsuleSpringImpulse,
  clamp,
  createCapsuleSprings,
  evaluateCapsuleRig,
  stepCapsuleSprings,
} from './capsuleEngine';
import { CAST_PRESETS } from './constants';
import { DEFAULT_EXPRESSION } from './expressionEngine';
import {
  createExpressionInferenceState,
  stepExpressionInference,
  type ExpressionInferenceState,
} from './expressionInference';
import {
  ensureStickerBuffer,
  renderCapsulePuppetToContext,
  type StickerScratchBuffer,
} from './capsuleRenderer';
import type {
  AnimPresetId,
  CapsuleRigPreset,
  CapsuleSpringRigState,
  Direction4,
  PropStyleId,
} from './types';

/** Structural mirror of main game's SimActor so this folder compiles cleanly anywhere */
export interface HostSimActor {
  id: string;
  role: 'barista' | 'patron';
  staffProfile?: 'front' | 'support' | 'flex' | string;
  archetype?: 'commuter' | 'reader' | 'social_pair' | 'night_regular' | string;
  worldX: number;
  worldY: number;
  path?: Array<{ x: number; y: number }>;
  carrying?: 'none' | 'coffee' | 'pastry' | 'cold_brew' | 'tea' | 'beans' | 'dirty_mugs' | string;
  statusText?: string;
  stamina?: number;
  patronState?: string;
  task?: {
    phase?: 'moving' | 'executing' | string;
    affordanceId?: string;
    targetTile?: { x: number; y: number };
  } | null;
}

export interface HostCameraViewport {
  zoom: number;
  yaw?: number;
}

export interface HostCardstockSpec {
  outlineColor?: string;
  outlinePx?: number;
  useStickerOutline?: boolean;
}

export interface HostPixiPuppetRigAdapter {
  createActorRig(actor: HostSimActor): Container;
  syncActorRig(
    rig: Container,
    actor: HostSimActor,
    vp: HostCameraViewport,
    dtSec: number,
    cardstock?: HostCardstockSpec
  ): void;
  destroyActorRig(rig: Container): void;
}

export interface Style4AdapterOptions {
  /** Base scale multiplier at vp.zoom = 1.0 (0.42 fits 64x32 iso tiles cleanly) */
  baseScale?: number;
  /** Logical offscreen canvas width in px (covers tray + sway) */
  canvasWidth?: number;
  /** Logical offscreen canvas height in px (covers hat + hop + floor shadow) */
  canvasHeight?: number;
  /** Ground contact padding from bottom edge of offscreen canvas */
  bottomPad?: number;
  /** Max backing DPR for offscreen actor canvases (<= 2 keeps VRAM tiny) */
  maxDpr?: number;
  /** Optional world-to-camera UV projection function from your isoProjection.ts */
  worldToCameraUV?: (dx: number, dy: number, vp: HostCameraViewport) => { u: number; v: number };
  /** Optional custom preset registry overriding CAST_PRESETS by id */
  customPresets?: CapsuleRigPreset[];
  /** Optional explicit actor-id -> preset-id map */
  actorPresetOverrides?: Record<string, string>;
  /** Enable die-cut cardstock sticker border (off by default per Style 4 spec) */
  useStickerFilter?: boolean;
}

interface ActorPuppetState {
  actorId: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: Texture;
  sprite: Sprite;
  springs: CapsuleSpringRigState;
  expressionInference: ExpressionInferenceState;
  preset: CapsuleRigPreset;
  dir: Direction4;
  animState: AnimPresetId;
  /** Elapsed animation phase in seconds (matches capsuleEngine.ts sampleProceduralMotion) */
  phaseSec: number;
  lastWorldX: number;
  lastWorldY: number;
  lastHeadingDx: number;
  lastHeadingDy: number;
  dpr: number;
  initialized: boolean;
}

const DEFAULT_BASE_SCALE = 0.42;
const DEFAULT_CANVAS_W = 220;
const DEFAULT_CANVAS_H = 240;
const DEFAULT_BOTTOM_PAD = 28;

export function resolveActorPreset(
  actor: HostSimActor,
  presetMap: Map<string, CapsuleRigPreset>,
  actorPresetOverrides?: Record<string, string>
): CapsuleRigPreset {
  const overrideId = actorPresetOverrides?.[actor.id];
  if (overrideId && presetMap.has(overrideId)) {
    return presetMap.get(overrideId)!;
  }

  if (actor.role === 'barista') {
    if (actor.id === 'B1' || actor.staffProfile === 'front') {
      return presetMap.get('b1_terracotta') ?? CAST_PRESETS[0];
    }
    if (actor.id === 'B2' || actor.staffProfile === 'support') {
      return presetMap.get('b2_sage') ?? CAST_PRESETS[1];
    }
    if (actor.id === 'B3' || actor.staffProfile === 'flex') {
      return presetMap.get('b3_ochre') ?? CAST_PRESETS[2];
    }
    return presetMap.get('b1_terracotta') ?? CAST_PRESETS[0];
  }

  switch (actor.archetype) {
    case 'commuter':
      return presetMap.get('patron_commuter') ?? CAST_PRESETS[3];
    case 'reader':
      return presetMap.get('patron_reader') ?? CAST_PRESETS[4];
    case 'social_pair':
      return presetMap.get('patron_social') ?? CAST_PRESETS[5];
    case 'night_regular':
      return presetMap.get('patron_night_regular') ?? CAST_PRESETS[6];
    default:
      return presetMap.get('felted_mannequin') ?? CAST_PRESETS[CAST_PRESETS.length - 1];
  }
}

export function mapCarryToPropStyle(actor: HostSimActor): PropStyleId {
  const carry = actor.carrying ?? 'none';
  if (carry === 'none') return 'none';
  if (carry === 'coffee' || carry === 'cold_brew' || carry === 'tea') {
    const isTakeaway =
      actor.role === 'patron' &&
      (actor.patronState === 'leaving' || actor.patronState === 'done' || actor.archetype === 'commuter');
    return isTakeaway ? 'takeaway_cup' : 'latte_mug';
  }
  if (carry === 'pastry' || carry === 'beans') return 'pastry_bag';
  if (carry === 'dirty_mugs') return 'cafe_tray';
  return 'latte_mug';
}

export function mapActorToAnimState(actor: HostSimActor, speed: number): AnimPresetId {
  const carrying = Boolean(actor.carrying && actor.carrying !== 'none');
  const phase = actor.task?.phase;
  const aff = (actor.task?.affordanceId ?? actor.statusText ?? '').toLowerCase();

  if (phase === 'moving' || speed > 0.12) {
    return carrying ? 'Carry Serve' : 'Walk Waddle';
  }

  if (phase === 'executing' || aff.length > 0) {
    if (aff.includes('sink') || aff.includes('wash') || aff.includes('clean') || aff.includes('dish')) {
      return 'Wash Sink';
    }
    if (aff.includes('seat') || aff.includes('sit') || aff.includes('sip') || aff.includes('table')) {
      return 'Sit & Sip';
    }
    if (aff.includes('break') || aff.includes('rest')) {
      return 'Break Rest';
    }
    if (carrying || aff.includes('serve') || aff.includes('brew') || aff.includes('pour') || aff.includes('espresso')) {
      return 'Carry Serve';
    }
  }

  if (actor.role === 'barista' && typeof actor.stamina === 'number' && actor.stamina < 25) {
    return 'Break Rest';
  }

  return carrying ? 'Carry Serve' : 'Idle';
}

function defaultWorldToCameraUV(dx: number, dy: number, vp: HostCameraViewport): { u: number; v: number } {
  const yaw = vp.yaw ?? 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    u: dx * c - dy * s,
    v: dx * s + dy * c,
  };
}

export function resolveScreenDirection(
  dx: number,
  dy: number,
  vp: HostCameraViewport,
  projectUV: (dx: number, dy: number, vp: HostCameraViewport) => { u: number; v: number }
): Direction4 {
  const { u, v } = projectUV(dx, dy, vp);
  const dsx = u - v;
  const dsy = u + v;
  if (dsx >= 0) {
    return dsy >= 0 ? 'SE' : 'NE';
  }
  return dsy >= 0 ? 'SW' : 'NW';
}

export function createStyle4CapsuleAdapter(
  options: Style4AdapterOptions = {}
): HostPixiPuppetRigAdapter {
  const baseScale = options.baseScale ?? DEFAULT_BASE_SCALE;
  const canvasW = options.canvasWidth ?? DEFAULT_CANVAS_W;
  const canvasH = options.canvasHeight ?? DEFAULT_CANVAS_H;
  const bottomPad = options.bottomPad ?? DEFAULT_BOTTOM_PAD;
  const maxDpr = options.maxDpr ?? 2;
  const projectUV = options.worldToCameraUV ?? defaultWorldToCameraUV;

  const presetMap = new Map<string, CapsuleRigPreset>();
  for (const p of CAST_PRESETS) presetMap.set(p.id, p);
  if (options.customPresets) {
    for (const p of options.customPresets) presetMap.set(p.id, p);
  }

  const rigStates = new WeakMap<Container, ActorPuppetState>();
  let sharedStickerBuffer: StickerScratchBuffer | null = null;

  return {
    createActorRig(actor: HostSimActor): Container {
      const dpr = clamp(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1, maxDpr);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(canvasW * dpr);
      canvas.height = Math.round(canvasH * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to acquire 2D context for Style 4 capsule puppet.');
      }

      const texture = Texture.from(canvas);
      const sprite = new Sprite(texture);
      // Anchor sprite directly on Root (0, 0) ground contact point between stub feet
      sprite.anchor.set(0.5, (canvasH - bottomPad) / canvasH);
      sprite.scale.set(1 / dpr);

      const container = new Container();
      container.label = \`style4-puppet-\${actor.id}\`;
      container.addChild(sprite);

      const preset = resolveActorPreset(actor, presetMap, options.actorPresetOverrides);
      rigStates.set(container, {
        actorId: actor.id,
        canvas,
        ctx,
        texture,
        sprite,
        springs: createCapsuleSprings(),
        expressionInference: createExpressionInferenceState(
          preset.expression ?? { ...DEFAULT_EXPRESSION, liveFaceEnabled: true }
        ),
        preset,
        dir: 'SE',
        animState: 'Idle',
        phaseSec: 0,
        lastWorldX: actor.worldX,
        lastWorldY: actor.worldY,
        lastHeadingDx: 0.7,
        lastHeadingDy: 0.7,
        dpr,
        initialized: false,
      });

      return container;
    },

    syncActorRig(
      rig: Container,
      actor: HostSimActor,
      vp: HostCameraViewport,
      dtSec: number,
      cardstock?: HostCardstockSpec
    ): void {
      const state = rigStates.get(rig);
      if (!state) return;

      const dt = clamp(dtSec, 0.0005, 0.033);
      let dx = actor.worldX - state.lastWorldX;
      let dy = actor.worldY - state.lastWorldY;
      const dist = Math.hypot(dx, dy);

      // Guard against spawn / teleport jumps so springs & heading do not glitch
      if (!state.initialized || dist > 1.5) {
        dx = 0;
        dy = 0;
        state.initialized = true;
      }
      state.lastWorldX = actor.worldX;
      state.lastWorldY = actor.worldY;

      const speed = dist / dt;
      if (dist > 0.002) {
        state.lastHeadingDx = dx;
        state.lastHeadingDy = dy;
      } else if (actor.path && actor.path.length > 0) {
        const nextWp = actor.path[0];
        const wdx = nextWp.x - actor.worldX;
        const wdy = nextWp.y - actor.worldY;
        if (Math.hypot(wdx, wdy) > 0.02) {
          state.lastHeadingDx = wdx;
          state.lastHeadingDy = wdy;
        }
      } else if (actor.task?.targetTile) {
        const tdx = actor.task.targetTile.x - actor.worldX;
        const tdy = actor.task.targetTile.y - actor.worldY;
        if (Math.hypot(tdx, tdy) > 0.02) {
          state.lastHeadingDx = tdx;
          state.lastHeadingDy = tdy;
        }
      }

      const nextDir = resolveScreenDirection(state.lastHeadingDx, state.lastHeadingDy, vp, projectUV);
      if (nextDir !== state.dir) {
        state.dir = nextDir;
        applyCapsuleSpringImpulse(state.springs, 0.9, true);
      }

      const nextAnim = mapActorToAnimState(actor, speed);
      state.animState = nextAnim;

      // Advance phase in seconds matching capsuleEngine.ts frequencies;
      // scale moving walk phase by ground displacement to eliminate foot skating.
      if (nextAnim === 'Walk Waddle') {
        state.phaseSec += Math.max(dist * 0.65, dt * 0.35);
      } else if (nextAnim === 'Carry Serve' && speed > 0.12) {
        state.phaseSec += Math.max(dist * 0.6, dt * 0.35);
      } else {
        state.phaseSec += dt;
      }

      // Apply live held-prop override without mutating shared base preset
      const liveProp = mapCarryToPropStyle(actor);
      const effectivePreset: CapsuleRigPreset =
        liveProp === state.preset.wardrobe.mainPropStyle
          ? state.preset
          : {
              ...state.preset,
              wardrobe: {
                ...state.preset.wardrobe,
                mainPropStyle: liveProp,
              },
            };

      stepCapsuleSprings(
        state.springs,
        {
          hairTarget: Math.sin(state.phaseSec * Math.PI * 2.2) * effectivePreset.physics.hairBounce * 0.04,
          apronTarget: Math.sin(state.phaseSec * Math.PI * 2.2 - 0.5) * effectivePreset.physics.apronSway * 0.035,
          crownTarget: 0,
        },
        effectivePreset.physics,
        dt
      );

      const inferredExpression = stepExpressionInference(
        state.expressionInference,
        effectivePreset.expression ?? { ...DEFAULT_EXPRESSION, liveFaceEnabled: true },
        state.animState,
        state.phaseSec,
        dt
      );

      const frame = evaluateCapsuleRig(effectivePreset, state.animState, state.phaseSec, {
        direction: state.dir,
        springs: state.springs,
        inferredExpression,
      });

      const useSticker = cardstock?.useStickerOutline ?? options.useStickerFilter ?? false;
      if (useSticker) {
        sharedStickerBuffer = ensureStickerBuffer(sharedStickerBuffer, state.dpr);
      }

      renderCapsulePuppetToContext(state.ctx, frame, effectivePreset, {
        originX: canvasW * 0.5,
        originY: canvasH - bottomPad,
        scale: 1.0,
        dpr: state.dpr,
        clear: true,
        includeShadow: true,
        useStickerFilter: useSticker,
        stickerColor: cardstock?.outlineColor ?? '#F7F1E5',
        stickerBuffer: sharedStickerBuffer,
      });

      // Upload updated pixels to PixiJS v8 CanvasSource without recreating Texture
      state.texture.source.update();

      // Match isometric viewport zoom cleanly around Root (0, 0) anchor
      const worldScale = (baseScale * (vp.zoom || 1)) / state.dpr;
      state.sprite.scale.set(worldScale);
    },

    destroyActorRig(rig: Container): void {
      const state = rigStates.get(rig);
      if (state) {
        state.sprite.destroy({ children: true, texture: false });
        state.texture.destroy(true);
        rigStates.delete(rig);
      }
      rig.destroy({ children: true });
    },
  };
}
`;
}

export function buildMainGameIntegrationPrompt(): string {
  return `# Hearth & Roast — Style 4 Felted Wool Capsule Integration Plan

Copy the unzipped \`style4-capsule-runtime/\` folder into your main game repo at:
\`src/puppets/style4-capsule-runtime/\`

Then hand these instructions to your main-game coding assistant:

---

## Prompt for Main-Game Coding Assistant

Integrate the Style 4 Felted Wool Capsule puppet engine located in \`src/puppets/style4-capsule-runtime/\` into Hearth & Roast's existing PixiJS v8 \`pixiPuppetStage.ts\` adapter socket.

### 1. Files Provided in \`src/puppets/style4-capsule-runtime/\`
- \`types.ts\` — \`style4-capsule-v1\` contract & evaluated frame types
- \`constants.ts\` — \`DIRECTION_META\`, 12-layer manifest, and cast roster (\`B1\`–\`B3\`, 4 patron archetypes, mannequin)
- \`expressionEngine.ts\` — 20 nuanced facial/body expression presets, organic blink, and eye-dart micro-saccades
- \`expressionInference.ts\` — Second-order spring acting inference engine with staggered lead/follow-through & transition blinks
- \`expressionRenderer.ts\` — Parametric facial expression, Duchenne cheek puff, eye moisture & micro-tell renderer
- \`capsuleEngine.ts\` — Deterministic sculpted capsule kinematics, spring solver, and 12-layer depth order (zero React/DOM deps)
- \`capsuleRenderer.ts\` — Deterministic Canvas2D felt renderer + \`renderCapsulePuppetToContext\`
- \`wardrobeExtendedRenderer.ts\` — Extended 360° wardrobe silhouette renderers
- \`wardrobeAtelierRenderer.ts\` — Footwear & atelier 360° silhouette renderers
- \`style4CapsuleAdapter.ts\` — Ready-to-use PixiJS v8 \`PixiPuppetRigAdapter\` implementation
- \`presets.json\` — Exported character presets from the studio (active preset + cast + custom saves)
- \`index.ts\` — Clean barrel exports

### 2. Wire Up the Adapter (Single Registration Point)
1. In your app bootstrap (before \`WorldCanvas.tsx\` mounts), import \`createStyle4CapsuleAdapter\` and \`presets.json\` from \`src/puppets/style4-capsule-runtime/\` and pass your exact \`worldToCameraUV\` from \`isoProjection.ts\`:
   \`\`\`ts
   import { registerPixiPuppetRigAdapter } from './render/pixiPuppetStage';
   import { worldToCameraUV } from './render/isoProjection';
   import { createStyle4CapsuleAdapter } from './puppets/style4-capsule-runtime';
   import runtimePresets from './puppets/style4-capsule-runtime/presets.json';

   registerPixiPuppetRigAdapter(
     createStyle4CapsuleAdapter({
       baseScale: 0.42, // Tuned for BASE_TILE_HALF_W = 32, BASE_TILE_HALF_H = 16
       customPresets: runtimePresets.presets,
       worldToCameraUV: (dx, dy, vp) => worldToCameraUV(dx, dy, vp),
     })
   );
   \`\`\`
2. Verify \`WorldCanvas.tsx\` keeps \`skipActors: pixiHost.isRenderingCustomPuppets()\` on \`actorCanvas\` while preserving cutaway/archway occlusion and \`overlayCanvas\` HUD badges.

### 3. Verify Exact Host Field Mappings
Audit \`style4CapsuleAdapter.ts\` against your actual \`SimActor\` / \`AffordanceId\` types and adjust if field names differ:
- **Camera UV signature:** Confirm \`worldToCameraUV\` parameter order (e.g., \`yaw\`, \`cameraYaw\`, or \`rotationSteps\`) so 90° camera orbit turns immediately re-orient stationary and moving puppets across \`NE / NW / SE / SW\`.
- **State mapping:** Update \`mapActorToAnimState\` to switch directly on your exact \`AffordanceId\` union values (\`Wash Sink\`, \`Sit & Sip\`, \`Break Rest\`, \`Carry Serve\`, \`Walk Waddle\`, \`Idle\`).
- **Carry prop mapping:** Confirm \`actor.carrying\` values map to \`latte_mug\`, \`takeaway_cup\`, \`pastry_bag\`, \`cafe_tray\`, or \`none\`.
- **Overlay HUD cleanup:** Disable duplicate fallback floor shadows on \`overlayCanvas\` (Style 4 \`L01\` already renders a dynamic hop-scaled floor shadow) and anchor overhead pills (\`B1\`, \`P2\`, patience arcs) around \`screenY - 68 * vp.zoom\` so labels float cleanly above hats.

### 4. Verification Checklist
- [ ] Run TypeScript check (\`tsc --noEmit\`) with zero errors.
- [ ] Confirm \`B1\`, \`B2\`, \`B3\`, and all 4 patron archetypes render with their matching Style 4 presets instead of placeholder tokens.
- [ ] Confirm moving actors face their exact movement direction (\`NE/NW/SE/SW\`), trigger a micro-hop on 90° turns, and never foot-skate when slowed.
- [ ] Rotate the camera 90° and verify all puppets re-orient cleanly while staying properly Y-sorted behind counters, walls, and the foreground canopy.
- [ ] Despawn/respawn patrons and verify \`destroyActorRig\` frees PixiJS \`CanvasSource\` textures with zero WebGL warnings or memory leaks.
`;
}

export function buildRuntimeIndexSource(): string {
  return `export * from './types';
export * from './constants';
export * from './expressionEngine';
export * from './expressionInference';
export * from './capsuleEngine';
export {
  ensureStickerBuffer,
  renderCapsulePuppetToContext,
  type RenderCapsulePuppetOptions,
  type StickerScratchBuffer,
} from './capsuleRenderer';
export {
  createStyle4CapsuleAdapter,
  mapActorToAnimState,
  mapCarryToPropStyle,
  resolveActorPreset,
  resolveScreenDirection,
  type HostCameraViewport,
  type HostCardstockSpec,
  type HostPixiPuppetRigAdapter,
  type HostSimActor,
  type Style4AdapterOptions,
} from './style4CapsuleAdapter';
`;
}

export interface RuntimeSourceFiles {
  typesTs: string;
  constantsTs: string;
  bodyAdaptationTs?: string;
  bodyExpressionCatalogTs?: string;
  expressionPresetsCatalogTs?: string;
  expressionEngineTs: string;
  expressionInferenceTs: string;
  expressionRendererTs: string;
  capsuleEngineTs: string;
  capsuleRendererTs: string;
  hairFlowRendererTs?: string;
  hairLayerRendererTs?: string;
  wardrobeExtendedRendererTs: string;
  wardrobeAtelierRendererTs: string;
  wardrobeMultiPartRendererTs?: string;
  wardrobeAllAgesRendererTs?: string;
}

export interface RuntimeBundleBuildInputs {
  activePreset: CapsuleRigPreset;
  customPresets?: CapsuleRigPreset[];
}

export function assembleRuntimeBundleEntries(
  inputs: RuntimeBundleBuildInputs,
  sources: RuntimeSourceFiles
): ZipEntryInput[] {
  const mergedPresets: CapsuleRigPreset[] = [];
  const seen = new Set<string>();

  const pushUnique = (preset: CapsuleRigPreset) => {
    if (seen.has(preset.id)) return;
    seen.add(preset.id);
    mergedPresets.push(preset);
  };

  pushUnique(inputs.activePreset);
  if (inputs.customPresets) {
    for (const p of inputs.customPresets) pushUnique(p);
  }
  for (const p of CAST_PRESETS) pushUnique(p);

  const presetsJson = JSON.stringify(
    {
      rigVersion: RIG_VERSION,
      exportedFrom: 'Hearth & Roast Style 4 Capsule Rig Studio',
      activePresetId: inputs.activePreset.id,
      presets: mergedPresets,
    },
    null,
    2
  );

  const root = 'style4-capsule-runtime';
  return [
    { path: `${root}/INTEGRATION_PLAN.md`, content: buildMainGameIntegrationPrompt() },
    { path: `${root}/index.ts`, content: buildRuntimeIndexSource() },
    { path: `${root}/style4CapsuleAdapter.ts`, content: buildStyle4AdapterSource() },
    { path: `${root}/types.ts`, content: sources.typesTs },
    { path: `${root}/constants.ts`, content: sources.constantsTs },
    ...(sources.bodyAdaptationTs
      ? [{ path: `${root}/bodyAdaptation.ts`, content: sources.bodyAdaptationTs }]
      : []),
    ...(sources.bodyExpressionCatalogTs
      ? [{ path: `${root}/bodyExpressionCatalog.ts`, content: sources.bodyExpressionCatalogTs }]
      : []),
    ...(sources.expressionPresetsCatalogTs
      ? [{ path: `${root}/expressionPresetsCatalog.ts`, content: sources.expressionPresetsCatalogTs }]
      : []),
    { path: `${root}/expressionEngine.ts`, content: sources.expressionEngineTs },
    { path: `${root}/expressionInference.ts`, content: sources.expressionInferenceTs },
    { path: `${root}/expressionRenderer.ts`, content: sources.expressionRendererTs },
    { path: `${root}/capsuleEngine.ts`, content: sources.capsuleEngineTs },
    { path: `${root}/capsuleRenderer.ts`, content: sources.capsuleRendererTs },
    ...(sources.hairFlowRendererTs
      ? [{ path: `${root}/hairFlowRenderer.ts`, content: sources.hairFlowRendererTs }]
      : []),
    ...(sources.hairLayerRendererTs
      ? [{ path: `${root}/hairLayerRenderer.ts`, content: sources.hairLayerRendererTs }]
      : []),
    { path: `${root}/wardrobeExtendedRenderer.ts`, content: sources.wardrobeExtendedRendererTs },
    { path: `${root}/wardrobeAtelierRenderer.ts`, content: sources.wardrobeAtelierRendererTs },
    ...(sources.wardrobeMultiPartRendererTs
      ? [{ path: `${root}/wardrobeMultiPartRenderer.ts`, content: sources.wardrobeMultiPartRendererTs }]
      : []),
    ...(sources.wardrobeAllAgesRendererTs
      ? [{ path: `${root}/wardrobeAllAgesRenderer.ts`, content: sources.wardrobeAllAgesRendererTs }]
      : []),
    { path: `${root}/presets.json`, content: presetsJson },
  ];
}
export const ENGINE_VERSION = 'style4-engine-2026.12.7' as const;

export interface SystemUpdateSourceFiles extends RuntimeSourceFiles {
  wardrobeCatalogTs: string;
  animationSystemTs?: string;
}

export interface PuppetSystemModuleSummary {
  file: string;
  role: string;
  bytes: number;
  crc32: string;
}

export function buildPuppetSystemUpdateManifest(sources: SystemUpdateSourceFiles): {
  engineVersion: string;
  rigVersion: string;
  packageFolder: string;
  preservesHostPresets: boolean;
  modules: PuppetSystemModuleSummary[];
} {
  const encoder = new TextEncoder();
  const makeEntry = (file: string, role: string, src: string): PuppetSystemModuleSummary => {
    const bytes = encoder.encode(src);
    return {
      file,
      role,
      bytes: bytes.byteLength,
      crc32: computeCrc32(bytes).toString(16).toUpperCase().padStart(8, '0'),
    };
  };

  const modules: PuppetSystemModuleSummary[] = [
    makeEntry('index.ts', 'Barrel exports for the puppet engine and PixiJS adapter', buildRuntimeIndexSource()),
    makeEntry('style4CapsuleAdapter.ts', 'PixiJS v8 actor bridge & CanvasSource manager', buildStyle4AdapterSource()),
    makeEntry('types.ts', 'Contracts, wardrobe slots, expression & animation types', sources.typesTs),
    makeEntry('constants.ts', 'Layer manifest, Body Archetypes, palettes & cast defaults', sources.constantsTs),
    ...(sources.bodyAdaptationTs
      ? [makeEntry('bodyAdaptation.ts', 'Body-shape adaptive geometry, outline & face proportion solver', sources.bodyAdaptationTs)]
      : []),
    ...(sources.bodyExpressionCatalogTs
      ? [makeEntry('bodyExpressionCatalog.ts', '12 composable full-body expression presets', sources.bodyExpressionCatalogTs)]
      : []),
    ...(sources.expressionPresetsCatalogTs
      ? [makeEntry('expressionPresetsCatalog.ts', '32 facial & body mood presets catalog', sources.expressionPresetsCatalogTs)]
      : []),
    makeEntry('expressionEngine.ts', '32 nuanced facial/body expression presets, blink & eye-dart solver', sources.expressionEngineTs),
    makeEntry('expressionInference.ts', 'Second-order spring acting inference engine with lead/follow-through & transition blinks', sources.expressionInferenceTs),
    makeEntry('expressionRenderer.ts', 'Parametric facial expression, Duchenne cheek puff, eye glisten & micro-tell renderer', sources.expressionRendererTs),
    makeEntry('capsuleEngine.ts', 'Deterministic kinematics, spine/arm flex & 12-layer depth solver', sources.capsuleEngineTs),
    makeEntry('capsuleRenderer.ts', 'Canvas2D felt renderer, prop sockets & onion-skin pass', sources.capsuleRendererTs),
    ...(sources.hairFlowRendererTs
      ? [makeEntry('hairFlowRenderer.ts', 'Multi-layered flowing long hair lock & secondary sway renderer', sources.hairFlowRendererTs)]
      : []),
    ...(sources.hairLayerRendererTs
      ? [makeEntry('hairLayerRenderer.ts', 'Layered side locks, top extensions & hair clips renderer', sources.hairLayerRendererTs)]
      : []),
    makeEntry('wardrobeExtendedRenderer.ts', 'Extended wardrobe silhouettes & hair detail renderers', sources.wardrobeExtendedRendererTs),
    makeEntry('wardrobeAtelierRenderer.ts', 'Atelier wardrobe & footwear silhouette renderers', sources.wardrobeAtelierRendererTs),
    ...(sources.wardrobeMultiPartRendererTs
      ? [makeEntry('wardrobeMultiPartRenderer.ts', 'Multi-component facial hair, face detail, outerwear, neckwear, belt, legwear & wristwear renderers', sources.wardrobeMultiPartRendererTs)]
      : []),
    ...(sources.wardrobeAllAgesRendererTs
      ? [makeEntry('wardrobeAllAgesRenderer.ts', 'All-ages expanded hair, headwear, garments, aprons, bags, eyewear, footwear & props renderers', sources.wardrobeAllAgesRendererTs)]
      : []),
    makeEntry('wardrobeCatalog.ts', 'Single-source-of-truth catalog index & rear showcase map', sources.wardrobeCatalogTs),
  ];

  if (sources.animationSystemTs) {
    modules.push(
      makeEntry(
        'animationSystem.ts',
        'Stop-motion keyframe evaluator, easing, baking & sheet JSON parser',
        sources.animationSystemTs
      )
    );
  }

  return {
    engineVersion: ENGINE_VERSION,
    rigVersion: RIG_VERSION,
    packageFolder: 'puppet-system-update',
    preservesHostPresets: true,
    modules,
  };
}

export function buildPuppetSystemUpdatePrompt(): string {
  return `# Hearth & Roast — Puppet System Engine Update (${ENGINE_VERSION})

This package updates **only the puppet engine code** inside your main game repo while keeping your existing \`presets.json\` and custom character saves untouched.

Target folder in main game:
\`src/puppets/style4-capsule-runtime/\`

## Prompt for Main-Game Coding Assistant

Apply the puppet engine update from \`puppet-system-update/\` into \`src/puppets/style4-capsule-runtime/\`:

1. **Replace engine modules** (keep your existing \`presets.json\` untouched):
   - \`index.ts\`
   - \`style4CapsuleAdapter.ts\`
   - \`types.ts\`
   - \`constants.ts\`
   - \`expressionEngine.ts\`
   - \`expressionInference.ts\`
   - \`expressionRenderer.ts\`
   - \`capsuleEngine.ts\`
   - \`capsuleRenderer.ts\`
   - \`hairLayerRenderer.ts\`
   - \`wardrobeExtendedRenderer.ts\`
   - \`wardrobeAtelierRenderer.ts\`
   - \`wardrobeMultiPartRenderer.ts\`
   - \`wardrobeAllAgesRenderer.ts\`
   - \`wardrobeCatalog.ts\`
   - \`animationSystem.ts\` (optional stop-motion keyframe clip evaluator)
2. **Verify backward compatibility**:
   - \`rigVersion\` remains \`${RIG_VERSION}\`.
   - New optional fields \`bodyArchetype\` and \`expression\` default cleanly for older saved characters.
   - \`evaluateCapsuleRig(..., { customMotion })\` accepts evaluated \`style4-anim-v1\` poses cleanly.
   - Check \`SYSTEM_UPDATE.json\` CRC-32 checksums match after copying.
3. **Run verification**:
   - Run \`npx tsc --noEmit\` and confirm zero type errors in \`src/puppets/style4-capsule-runtime/\` and its adapter caller.
   - Confirm baristas and patrons render, turn across \`NE / NW / SE / SW\`, carry anchored props cleanly, and free textures on despawn.
`;
}

export function assemblePuppetSystemUpdateEntries(
  sources: SystemUpdateSourceFiles
): ZipEntryInput[] {
  const manifest = buildPuppetSystemUpdateManifest(sources);
  const root = 'puppet-system-update';

  const entries: ZipEntryInput[] = [
    { path: `${root}/SYSTEM_UPDATE.json`, content: JSON.stringify(manifest, null, 2) },
    { path: `${root}/UPDATE_GUIDE.md`, content: buildPuppetSystemUpdatePrompt() },
    { path: `${root}/index.ts`, content: buildRuntimeIndexSource() },
    { path: `${root}/style4CapsuleAdapter.ts`, content: buildStyle4AdapterSource() },
    { path: `${root}/types.ts`, content: sources.typesTs },
    { path: `${root}/constants.ts`, content: sources.constantsTs },
    ...(sources.bodyAdaptationTs
      ? [{ path: `${root}/bodyAdaptation.ts`, content: sources.bodyAdaptationTs }]
      : []),
    ...(sources.bodyExpressionCatalogTs
      ? [{ path: `${root}/bodyExpressionCatalog.ts`, content: sources.bodyExpressionCatalogTs }]
      : []),
    ...(sources.expressionPresetsCatalogTs
      ? [{ path: `${root}/expressionPresetsCatalog.ts`, content: sources.expressionPresetsCatalogTs }]
      : []),
    { path: `${root}/expressionEngine.ts`, content: sources.expressionEngineTs },
    { path: `${root}/expressionInference.ts`, content: sources.expressionInferenceTs },
    { path: `${root}/expressionRenderer.ts`, content: sources.expressionRendererTs },
    { path: `${root}/capsuleEngine.ts`, content: sources.capsuleEngineTs },
    { path: `${root}/capsuleRenderer.ts`, content: sources.capsuleRendererTs },
    ...(sources.hairFlowRendererTs
      ? [{ path: `${root}/hairFlowRenderer.ts`, content: sources.hairFlowRendererTs }]
      : []),
    ...(sources.hairLayerRendererTs
      ? [{ path: `${root}/hairLayerRenderer.ts`, content: sources.hairLayerRendererTs }]
      : []),
    { path: `${root}/wardrobeExtendedRenderer.ts`, content: sources.wardrobeExtendedRendererTs },
    { path: `${root}/wardrobeAtelierRenderer.ts`, content: sources.wardrobeAtelierRendererTs },
    ...(sources.wardrobeMultiPartRendererTs
      ? [{ path: `${root}/wardrobeMultiPartRenderer.ts`, content: sources.wardrobeMultiPartRendererTs }]
      : []),
    ...(sources.wardrobeAllAgesRendererTs
      ? [{ path: `${root}/wardrobeAllAgesRenderer.ts`, content: sources.wardrobeAllAgesRendererTs }]
      : []),
    { path: `${root}/wardrobeCatalog.ts`, content: sources.wardrobeCatalogTs },
  ];

  if (sources.animationSystemTs) {
    entries.push({ path: `${root}/animationSystem.ts`, content: sources.animationSystemTs });
  }

  return entries;
}
