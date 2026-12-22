# AGENTS.md — Hearth & Roast Studio Architecture Rules

## Domain Layout (Strict Unique Folder Names)

Every directory name under `src/` is globally unique to prevent import ambiguity as new workbenches (Rooms/Buildings, Props) are added:

```
src/
  App.tsx                        # Thin multi-domain shell routing StudioRouteId ('HUB' | 'PUPPET' | 'ROOMS' | 'PROPS' | 'SWATCHES')
  main.tsx                       # React root mount
  index.css                      # Global Tailwind CSS and shared studio control styling
  shell/                         # Shared, domain-agnostic studio infrastructure
    index.ts                     # Barrel export
    types.ts                     # StudioWorkbenchId, StudioRouteId, Direction4, clamp()
    download.ts                  # triggerFileDownload(), triggerBinaryDownload()
    zipStore.ts                  # Deterministic STORE ZIP builder & IEEE 802.3 CRC-32
    StudioSlider.tsx             # Shared range slider component
    StudioHub.tsx                # Atmospheric Title / Hub landing screen routing into the 3 workbenches
    StudioTopBar.tsx             # Compact persistent top navigation bar across active workbenches
    stage/                       # Shared PixiJS v8 2D + @pixi/3d stage & audio
      dioramaMath.ts             # Azimuth quadrant resolver, sprite height & WebGL capability probe
      pixiStageEngine.ts         # Unified 2D/3D GPU stage engine
      studioAudio.ts             # Procedural @pixi/sound foley engine
  puppetEngine/                  # Isolated Character / Puppet domain engine
    index.ts                     # Barrel export (engine + exporters + storage)
    *.ts (18 flat modules)       # Self-contained runtime source files exported verbatim via Vite ?raw
    puppetExport/                # Puppet-specific exporters & persistence
      capsuleSvgExport.ts        # Style 4 vector SVG turnaround sheet renderer
      exporters.ts               # style4-capsule-v1 JSON / TS preset serializer & parser
      runtimeZipCore.ts          # Runtime & System Update ZIP manifest/entry assembler
      runtimeBundle.ts           # Vite ?raw browser packager for exported runtime ZIPs
      storage.ts                 # localStorage persistence (hearth_roast_capsule_studio_v4)
    puppetTests/
      capsuleEngine.test.ts      # Deterministic node:test suite for engine, exporters & diorama math
  puppetUi/                      # Isolated Character / Puppet presentation layer
    index.ts                     # Barrel export
    PuppetWorkbench.tsx          # Complete Puppet Studio workspace mounted by App.tsx
    PuppetViewport.tsx           # PixiJS stage host, pointer IK/sculpting & sprite-strip capture
    StageToolbar.tsx             # Floating stage playback/view/display controls
    TimelineDock.tsx             # Stop-motion keyframe timeline scrubber
    WardrobePanel.tsx            # Wardrobe slot & palette controls
    WardrobeCatalogInspector.tsx # Full silhouette catalog browser
    ExpressionPanel.tsx          # Mood presets & expression tuning
    AnimatePanel.tsx             # Stop-motion clip manager & pose sculpting controls
    InspectorPanel.tsx           # Finish, proportions, pose, physics & rig keyframes
    LayersPanel.tsx              # 12-layer stack & depth-order inspector
    ExportModal.tsx              # Preset, animation, runtime ZIP & system update dialog
    TestPanel.tsx                # Diagnostic test controls
    puppetHooks/                 # Puppet workspace state hooks
      useAnimationWorkspace.ts
      useLayerStack.ts
      useRigState.ts
      useStudioExports.ts
  diorama-core/                  # Isolated Building, Room, Prop & Material Core (from Hearth-and-Roast-2- main)
    index.ts                     # Barrel export (namespaced sub-domains + primary compilers/registries)
    dioramaSpatial/              # Spatial types, grid solver, pure parcel math, footprints, WalkabilityGrid
      dioramaCamera/             # Isometric projection & @pixi/3d camera math
      dioramaLayouts/            # Lot/room catalog, economy config, starter/freeform/devTest layouts
    dioramaSim/                  # Pure headless room/zone & prop placement rules (zero React/DOM/PixiJS)
      dioramaSimTypes.ts         # Shared sim contracts (decoupled from agents/pathfinder)
      slotLedger.ts              # Slot reservation ledger
      timeOfDay.ts               # Pacing curves used by smartPropCatalog
      weeklyRhythm.ts            # Pure calendar math used by parcels
      dioramaRooms/              # Room zones, room validator, spatial auras
      dioramaPlacement/          # Smart/decor prop catalogs, wall occupancy, surface slots, counter bitmask
    dioramaMaterials/            # Procedural canvas texture packs & central MaterialRegistry
    dioramaArchitecture/         # Composite compiler, boundary solver & 3D wall/timber/glasshouse builders
    dioramaProps/                # 3D/card prop builders, counter fuser, registry, wall-prop culler & animator
    swatches/                    # Unified Swatch Registry & Packs 01–07 (React-free single source of truth)
      index.ts                   # Barrel export
      types.ts                   # SwatchCategory, StylePackId, SwatchDefinition, StylePack
      categories.ts              # 6 core architectural & prop material categories
      swatchRegistry.ts          # Pack catalog, search, legacy alias resolution & Used By references
      swatchCanvasPainter.ts     # Deterministic Canvas2D procedural swatch texture painter
      packs/                     # Individual Style Pack modules (pack_01_core_hybrid .. pack_07_med_terracotta)
  dioramaUi/                     # Isolated Buildings & Rooms, Props & Assets, and Swatches workbenches
    index.ts                     # Barrel export (RoomsWorkbench, PropsWorkbench, SwatchesWorkbench, UnifiedLightingPanel)
    DioramaStageBar.tsx          # Shared compact single-row camera, zoom, lighting & shader cycle bar
    UnifiedLightingPanel.tsx     # Shared look-dev lighting rig & 4-mode shader inspector panel
    RoomsWorkbench.tsx           # Live @pixi/3d cutaway room specimen & Style Pack workbench
    PropsWorkbench.tsx           # Live @pixi/3d prop inspection stage, adaptive pedestals & Style Pack swatches
    SwatchesWorkbench.tsx        # Dedicated Swatches Studio tab with live 3D Sphere/Corner Block preview & inspector
    dioramaBlueprint/            # Shared Exploded-View Blueprint Mode (material slots, two-rail callouts & sidebar editor)
      index.ts                   # Barrel export
      materialSlot.ts            # Pure headless slot schema, room/prop metadata & composite serializer
      blueprintLayout.ts         # Pure headless Left/Right vertical rail & two-segment elbow layout solver
      BlueprintSwatchThumb.tsx   # Live cached Canvas2D swatch preview thumbnails (registry + legacy)
      BlueprintMaterialsInspector.tsx # Right-hand Materials sidebar swatch editor connected to swatchRegistry
      BlueprintOverlay.tsx       # Full-stage pointer-events-none SVG elbow leader lines & rail callout pills
      BlueprintExplodeBar.tsx    # Compact floating Explode % slider bar
    dioramaLogic/                # Pure headless room/prop specimen compilation & node:test suite
      dioramaShaderSystem.ts     # Unified lighting rig presets, 4 shader modes & @pixi/3d calibration
      dioramaSpecimens.ts        # Room specimen builder, unified prop catalog, pedestals & lighting keyframes
      dioramaSpecimens.test.ts   # Deterministic node:test suite for room, prop, lighting, blueprint & swatch registry
    dioramaStage/                # Isolated @pixi/3d specimen stage engine, swatch preview stage & mesh bridge
      dioramaMeshBridge.ts       # Geometry3D bridge, sub-mesh tagging, 0.5T wall sub-grid & adaptive pedestals
      dioramaViewportEngine.ts   # StrictMode-safe PixiJS v8 + @pixi/3d viewport, explode lerp & ray picking
      swatchPreviewEngine.ts     # StrictMode-safe 3D Material Preview stage (Sphere + Corner Block on oak plinth)
```

## Non-Negotiable Boundary Rules

1. **Shared shell purity (`src/shell/**`)**
   - MUST NOT import from `src/puppetEngine/**`, `src/puppetUi/**`, `src/diorama-core/**`, `src/dioramaUi/**`, or any future domain.
   - Keep generic utilities (`StudioSlider`, `StudioHub`, `StudioTopBar`, `download`, `zipStore`, `stage/*`, `types`) domain-agnostic.
2. **Puppet runtime export invariant (`src/puppetEngine/*.ts`)**
   - The 18 top-level engine files imported with `?raw` by `src/puppetEngine/puppetExport/runtimeBundle.ts` MUST stay **flat in the same directory** with **relative `./` imports only**.
   - MUST NOT import from `src/shell/**`, `src/puppetUi/**`, `src/diorama-core/**`, or `src/dioramaUi/**` inside those 18 files, because `style4-capsule-runtime.zip` and `puppet-system-update.zip` copy them verbatim into a flat folder.
   - Structural primitives like `Direction4` and `clamp` are intentionally kept self-contained in both `src/shell/types.ts` and `src/puppetEngine/types.ts` / `capsuleEngine.ts`.
3. **Diorama core & UI isolation (`src/diorama-core/**`, `src/dioramaUi/**`)**
   - `src/diorama-core/**` MUST NOT import from `src/puppetEngine/**`, `src/puppetUi/**`, `src/dioramaUi/**`, or `src/shell/**` (100% self-contained with only `pixi.js` and `@pixi/3d` external dependencies).
   - `src/dioramaUi/**` MUST NOT import from `src/puppetEngine/**` or `src/puppetUi/**`; it consumes only `src/diorama-core/` and `src/shell/`.
   - Pure-simulation sub-domains (`dioramaSim/`, `dioramaSpatial/`, `dioramaLogic/`) MUST remain React-, DOM-, and PixiJS-free.
   - Future export packaging should mirror `puppetExport/` (`dioramaExport/`) by reusing `src/shell/zipStore.ts` and `src/shell/download.ts` without modifying `puppetExport/`.
4. **WebGL & Route Lifecycle Hygiene**
   - Switching between `HUB`, `PUPPET`, `ROOMS`, `PROPS`, and `SWATCHES` unmounts the outgoing workbench so its `Application`, `View3D`, `MaterialRegistry`, geometries, and RAF loops are disposed cleanly with zero leaked GPU contexts.
5. **Export pipeline delegation**
   - Generic downloading (`triggerFileDownload`, `triggerBinaryDownload`) and ZIP encoding (`buildStoreZip`, `computeCrc32`, `ZipEntryInput`) live in `src/shell/`.
   - `puppetExport/exporters.ts`, `puppetExport/runtimeBundle.ts`, and `puppetExport/runtimeZipCore.ts` re-export them for backward compatibility.
6. **Unique subfolder names**
   - Never introduce duplicate folder names anywhere under `src/` (avoid generic `hooks/`, `utils/`, `components/`, `types/`, `tests/`).

## Verification Commands

- Type-check / lint: `npm run lint` (`tsc --noEmit`)
- Puppet engine & export unit tests: `npx tsx --test src/puppetEngine/puppetTests/capsuleEngine.test.ts`
- Diorama specimen unit tests: `npx tsx --test src/dioramaUi/dioramaLogic/dioramaSpecimens.test.ts`
- Production build: `npm run build` (`vite build`)
