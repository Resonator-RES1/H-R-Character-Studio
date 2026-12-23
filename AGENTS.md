# AGENTS.md — Hearth & Roast Studio Architecture & Visual Rules

## Domain Layout (Strict Unique Folder Names)

Every directory name under `src/` is globally unique to prevent import ambiguity across workbenches (`HUB`, `PUPPET`, `ROOMS`, `PROPS`, `SWATCHES`):

```
scripts/
  check-boundaries.mjs           # Automated cross-platform CI domain boundary checker
src/
  App.tsx                        # Thin multi-domain shell routing StudioRouteId & shared lightingConfig
  main.tsx                       # React root mount
  index.css                      # Global Tailwind CSS and shared studio control styling
  shell/                         # Shared, domain-agnostic studio infrastructure
    index.ts                     # Barrel export
    types.ts                     # StudioWorkbenchId, StudioRouteId, Direction4, clamp()
    studioLighting.ts            # Shared pure Studio shader modes (5) & lighting rig presets (5)
    download.ts                  # triggerFileDownload(), triggerBinaryDownload()
    zipStore.ts                  # Deterministic STORE ZIP builder & IEEE 802.3 CRC-32
    StudioSlider.tsx             # Shared range slider component
    StudioHub.tsx                # Atmospheric Title / Hub landing screen routing into workbenches
    StudioTopBar.tsx             # Compact persistent top navigation bar across active workbenches
    stage/                       # Shared PixiJS v8 2D + @pixi/3d stage & audio
      dioramaMath.ts             # Azimuth quadrant resolver, sprite height & WebGL capability probe
      pixiStageEngine.ts         # Unified 2D/3D GPU stage engine synced to StudioLightingShaderConfig
      studioAudio.ts             # Procedural @pixi/sound foley engine
  puppetEngine/                  # Isolated Character / Puppet domain engine
    index.ts                     # Barrel export (engine + exporters + storage)
    *.ts (18 flat modules)       # Self-contained runtime source files exported verbatim via Vite ?raw
    puppetExport/                # Puppet-specific exporters & persistence
      capsuleSvgExport.ts        # Style 4 vector SVG turnaround sheet renderer (World Mode ink & shadow)
      exporters.ts               # style4-capsule-v1 JSON / TS preset serializer & parser
      runtimeZipCore.ts          # Runtime & System Update ZIP manifest/entry assembler
      runtimeBundle.ts           # Vite ?raw browser packager for exported runtime ZIPs
      storage.ts                 # localStorage persistence (hearth_roast_capsule_studio_v4)
    puppetTests/
      capsuleEngine.test.ts      # Deterministic node:test suite for engine, lighting, exporters & math
  puppetUi/                      # Isolated Character / Puppet presentation layer
    index.ts                     # Barrel export
    PuppetWorkbench.tsx          # Complete Puppet Studio workspace synced to shared Studio lightingConfig
    PuppetViewport.tsx           # PixiJS stage host, pointer IK/sculpting & World/Portrait render routing
    StageToolbar.tsx             # Floating stage playback, view, lighting/shader & display controls
    TimelineDock.tsx             # Stop-motion keyframe timeline scrubber
    WardrobePanel.tsx            # Wardrobe slot & palette controls (14 body shapes, 513 modular items)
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
  diorama-core/                  # Isolated Building, Room, Prop, Swatch & Material Core
    index.ts                     # Barrel export (namespaced sub-domains + primary compilers/registries)
    swatches/                    # Unified 15-pack Swatch Registry (Packs 01–15) & procedural painters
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
  dioramaUi/                     # Isolated Buildings & Rooms + Props & Assets + Swatches workbenches
    index.ts                     # Barrel export (RoomsWorkbench, PropsWorkbench, SwatchesWorkbench, Lighting)
    DioramaStageBar.tsx          # Shared compact single-row camera, zoom, lighting & shader cycle bar
    UnifiedLightingPanel.tsx     # Shared look-dev lighting rig & 5-mode shader inspector panel
    RoomsWorkbench.tsx           # Live @pixi/3d cutaway room specimen, multi-room composites & Blueprint mode
    PropsWorkbench.tsx           # Live @pixi/3d prop inspection stage, adaptive pedestals & Blueprint mode
    SwatchesWorkbench.tsx        # Unified 15-pack Swatch Catalog & live material override studio
    dioramaBlueprint/            # Exploded-view Blueprint mode slot contracts & two-rail callout overlay
    dioramaExport/               # Rooms & Props Export Center (JSON, TS, Manifest, Runtime ZIPs)
    dioramaLogic/                # Pure headless room/prop specimen compilation & node:test suite
      dioramaShaderSystem.ts     # Unified lighting rig calibration delegating to src/shell/studioLighting.ts
      dioramaSpecimens.ts        # Room specimen builder, unified prop catalog, pedestals & lighting keyframes
      dioramaSpecimens.test.ts   # Deterministic node:test suite for room, prop, gauge & shader logic
    dioramaStage/                # Isolated @pixi/3d specimen stage engine & mesh bridge
      dioramaMeshBridge.ts       # Geometry3D bridge, 0.5T wall sub-grid overlay & adaptive mount pedestals
      dioramaViewportEngine.ts   # StrictMode-safe PixiJS v8 + @pixi/3d viewport & PropAnimator host
```

---

## Code Domain Boundary Import Matrix (Enforced by `npm run check:boundaries`)

| Source Domain | Allowed Imports | Strictly Forbidden |
|---|---|---|
| **`src/shell/**`** | External UI/Pixi/sound packages & sibling `src/shell/**` | `puppetEngine`, `puppetUi`, `diorama-core`, `dioramaUi` |
| **`src/puppetEngine/*.ts`** *(18 flat `?raw` runtime modules, excl. `index.ts`)* | **Sibling `./` files ONLY** (zero external packages, zero `../`) | `src/shell`, `src/puppetUi`, `src/diorama-core`, `src/dioramaUi`, `../`, npm packages |
| **`src/puppetEngine/puppetExport/**` & `src/puppetUi/**`** | `src/puppetEngine/**`, `src/shell/**`, React/UI packages | `src/diorama-core`, `src/dioramaUi` |
| **`src/diorama-core/**`** | Sibling `src/diorama-core/**`, `pixi.js`, `@pixi/3d` *(rendering folders only)* | `react`, `react-dom`, `src/dioramaUi`, `src/puppetEngine`, `src/puppetUi`, `src/shell` |
| **`src/diorama-core/{dioramaSim,dioramaSpatial,swatches}/**`** | Pure headless TS modules only | `react`, `pixi.js`, `@pixi/*`, DOM APIs |
| **`src/dioramaUi/dioramaLogic/**`** | `src/diorama-core/**`, `src/shell/studioLighting` | `react`, `pixi.js`, `@pixi/*`, `pixi-filters` |
| **`src/dioramaUi/**`** | `src/diorama-core/**`, `src/shell/**`, React/UI packages | `src/puppetEngine`, `src/puppetUi` |

### Additional Lifecycle & Packaging Invariants
- **WebGL & Route Lifecycle Hygiene**: Switching between `HUB`, `PUPPET`, `ROOMS`, `PROPS`, and `SWATCHES` unmounts the outgoing workbench so its `Application`, `View3D`, `MaterialRegistry`, geometries, and RAF loops are disposed cleanly with zero leaked GPU contexts.
- **Export Pipeline Delegation**: Generic downloading (`triggerFileDownload`, `triggerBinaryDownload`) and deterministic ZIP encoding (`buildStoreZip`, `computeCrc32`) live exclusively in `src/shell/`.
- **Unique Subfolder Names**: Never introduce duplicate folder names anywhere under `src/` (avoid generic `hooks/`, `utils/`, `components/`, `types/`, `tests/`).

---

## Building 5-Domain Architectural & Visual Ruleset

1. **Domain 1 — Grid & Structural Metric Proportions**:
   - Standalone room baseline is **`8×8` tiles**; multi-room composites merge seamlessly across shared partitions and T/X-junctions.
   - Canonical structural gauges: `0.45T` wall core thickness, `1.00T` brick dado plinth height, `0.62T` corner masonry piers, `0.54T × 0.45T` timber eave headers.
2. **Domain 2 — Camera-Driven Cutaway & Enclosure**:
   - Supports 4-quadrant (`SE`, `SW`, `NW`, `NE`) **S-curve cutaway half-walls** with watertight enclosed cross-section caps, plus **Full Enclosure** inspection mode and dynamic Glasshouse roof/curtain-wall clipping behind the Cutaway Collar.
3. **Domain 3 — Ligne Claire Vector Surface Abstraction**:
   - Default Studio shader mode is **`ligne_claire`** (non-destructive alongside `storybook_toon`, `studio_pbr`, `gouache_phong`, and `clay_matte`).
   - In `ligne_claire`, micro-noise grain across all 15 Swatch Packs and procedural architectural/prop textures clamps automatically to **0** (flat matte vector fills with clamped roughness and zero specular glare) while preserving crisp architectural seams and intentional graphic motifs.
4. **Domain 4 — 3-Tier Espresso Ink Ribbon Hierarchy**:
   - All architectural silhouettes, structural junctions, and bevel edges use warm dark-espresso ink **`#2B1B17`** (`0x2b1b17`) organized in 3-tier curve-safe 3D ink ribbons (Tier 1 heavy outer silhouette, Tier 2 medium structural seams/openings, Tier 3 subtle interior surface lines).
5. **Domain 5 — Data-Driven 22-Component Master Registry**:
   - All structural, glazing, fixture, and trim slots map cleanly to the 22-component Master Registry and shared Blueprint Exploded-View Material Slot contract without room-specific hardcoded overrides.

---

## Puppet Studio & Prop 5-Domain Alignment Ruleset

1. **Domain 1 — Grid Scale & Spatial Footprints**:
   - Characters occupy a canonical **`1×1` tile** navigation footprint (`PUPPET_WORLD_FOOTPRINT_TILES = 1`) anchored at foot ground root `(0, 0)`.
   - Café furniture, counters, and interactive stations align to half-tile (`0.5T`) or integer-tile (`1T`, `2T`) multiples on the `8×8` room grid.
2. **Domain 2 — Silhouette Readability & Minimum Gauge**:
   - All 14 Body Shapes, 513 modular wardrobe items, and prop definitions remain strictly data-driven and swappable.
   - Thin puppet accessories (`Glasses`, `Clips`, `Held Items`, mug handles, apron straps) enforce `PUPPET_MIN_DETAIL_GAUGE` (`>= 2.2` px inner fill) and thin 3D prop rods/handles/rails/stretchers/cords enforce `MIN_PROP_STRUCTURAL_GAUGE` (`>= 0.016` tile units) in `PropMeshCollector.addRod()` so every small element holds a solid color fill cleanly between dark outlines at game zoom.
3. **Domain 3 — Vector Surface Abstraction & `Hearth & Roast` Palette**:
   - In `ligne_claire` mode, puppet surface overlays (`felted_wool`, `woven_canvas`, `pastel_chalk`, `watercolor`, `oil_painting`, `copic_marker` wash) and Pack 05A prop textures (`prop_brass`, `prop_copper`, `prop_burlap`, `prop_chalkboard`, `prop_ceramic`, `prop_terracotta_pot`, `prop_rug`) flatten micro-noise speckles/mottles/grain to **0** (flat **Matte** vector fills) without mutating non-`ligne_claire` shader modes.
   - Intentional crisp graphic details (`striped_cotton`, `ribbed_knit`, pockets, chalkboard menu lettering, burlap coffee-bean emblem, woven rug diamond geometry) remain sharp.
4. **Domain 4 — Stroke Parity, Zero Specular & World Mode Sticker Auto-Disable**:
   - Outer puppet and prop silhouettes unify to Tier 1 warm dark-espresso ink **`#2B1B17`** (`LIGNE_CLAIRE_INK_HEX`) with Tier 2 interior seams and `0` specular glare / fuzzy felt halos in `ligne_claire`.
   - **World Mode Sticker Border Invariant**: `resolveEffectiveStickerEnabled(requested, renderContext)` automatically disables the white/cream die-cut Sticker Border whenever `renderContext === 'world_3d'` (3D diorama turntable, transparent game-world sprite-sheet exports, and world SVG sheets). Sticker Border is permitted strictly in `'portrait_ui'` mode.
5. **Domain 5 — 12-Layer Automatic Z-Order & Shared Studio Lighting Reactivity**:
   - The 12-layer Automatic Z-order stack (`L01` Floor Shadow → `L12` Held Props in front views, deterministic back-view re-rank in `NE`/`NW`) remains symmetrical across `SE` (Front Right) and `SW` (Front Left) mirror flips with high-contrast facial readability and grounded `L01` foot shadows.
   - Both 2D puppets, 3D puppet turntables (`pixiStageEngine.applyStudioLighting`), rooms, and props consume the single shared `StudioLightingShaderConfig` contract in `src/shell/studioLighting.ts` — reacting live to all 5 Shader Modes, all 5 Lighting Rigs (`Morning`, `Midday`, `Golden`, `Twilight`, `Studio`), Sun Angle, Elevation, Exposure, Ink Lines, and Ground Shadow toggles.

---

## Verification Commands

- Domain boundary guardrails: `npm run check:boundaries`
- Combined lint (boundaries + TypeScript): `npm run lint`
- Puppet engine, lighting & export unit tests: `npx tsx --test src/puppetEngine/puppetTests/capsuleEngine.test.ts`
- Diorama specimen, prop gauge & shader unit tests: `npx tsx --test src/dioramaUi/dioramaLogic/dioramaSpecimens.test.ts`
- Production build: `npm run build`
