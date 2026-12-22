import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BrickWall,
  Building2,
  Check,
  Copy,
  Grid2x2,
  Hammer,
  Layers,
  Leaf,
  Package,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trees,
} from 'lucide-react';
import { dioramaSwatches } from '../diorama-core';
import type {
  StylePackId,
  SwatchCategory,
  SwatchDefinition,
  SwatchOverridesRecord,
  SwatchProceduralParams,
} from '../diorama-core/swatches';
import {
  StudioSlider,
  playStudioSfx,
  unlockStudioAudio,
  type StudioRouteId,
} from '../shell';
import { BlueprintSwatchThumb } from './dioramaBlueprint';
import {
  LIGHTING_RIG_PRESET_LIST,
  applyLightingPreset,
  evaluateUnifiedLightingRig,
  type UnifiedLightingShaderConfig,
} from './dioramaLogic/dioramaShaderSystem';
import {
  createSwatchPreviewEngine,
  type SwatchPreviewEngineInstance,
} from './dioramaStage/swatchPreviewEngine';

export interface SwatchesWorkbenchProps {
  activePackId: StylePackId;
  onActivePackChange: (next: StylePackId) => void;
  selectedSwatchId: string | null;
  onSelectSwatchId: (next: string) => void;
  swatchOverrides: SwatchOverridesRecord;
  onUpdateSwatchOverride: (
    packId: StylePackId,
    swatchId: string,
    patch: {
      roughness?: number;
      metalness?: number;
      proceduralParams?: Partial<SwatchProceduralParams>;
    }
  ) => void;
  onResetSwatchOverride: (packId: StylePackId, swatchId: string) => void;
  lightingConfig: UnifiedLightingShaderConfig;
  onLightingConfigChange: (next: UnifiedLightingShaderConfig) => void;
  onJumpToWorkbench?: (route: StudioRouteId) => void;
}

const CATEGORY_ICON_COMPONENTS: Record<
  SwatchCategory,
  React.ComponentType<{ className?: string }>
> = {
  plaster: Layers,
  timber: Trees,
  masonry: BrickWall,
  metals: Hammer,
  ceramic_glass: Sparkles,
  textiles_foliage: Leaf,
};

function describeRoughnessFinish(r: number): string {
  if (r >= 0.88) return 'Dead-matte';
  if (r >= 0.68) return 'Matte';
  if (r >= 0.4) return 'Satin';
  if (r >= 0.22) return 'Lustre';
  return 'Gloss';
}

/**
 * Swatches Studio Workbench (`src/dioramaUi/SwatchesWorkbench.tsx`)
 * Unified Style Pack & Swatch Registry authoring workbench featuring Packs 01–07,
 * an interactive rotating 3D Sphere & Corner Block Material Preview driven by the
 * Studio Lighting Rig, live procedural tuning sliders, and Used By references.
 */
export const SwatchesWorkbench: React.FC<SwatchesWorkbenchProps> = ({
  activePackId,
  onActivePackChange,
  selectedSwatchId,
  onSelectSwatchId,
  swatchOverrides,
  onUpdateSwatchOverride,
  onResetSwatchOverride,
  lightingConfig,
  onLightingConfigChange,
  onJumpToWorkbench,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<SwatchCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });

  const previewHostRef = useRef<HTMLDivElement | null>(null);
  const previewEngineRef = useRef<SwatchPreviewEngineInstance | null>(null);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const [engineReady, setEngineReady] = useState<boolean>(false);

  const stylePacks = useMemo(() => dioramaSwatches.getStylePacks(), []);
  const activePack = useMemo(
    () => dioramaSwatches.getStylePack(activePackId),
    [activePackId]
  );

  const allPackSwatches = useMemo(
    () => dioramaSwatches.getSwatchesByCategory('all', activePackId, swatchOverrides),
    [activePackId, swatchOverrides]
  );

  const filteredSwatches = useMemo(
    () =>
      dioramaSwatches.searchSwatches(
        searchQuery,
        selectedCategory,
        activePackId,
        swatchOverrides
      ),
    [searchQuery, selectedCategory, activePackId, swatchOverrides]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allPackSwatches.length };
    for (const cat of dioramaSwatches.SWATCH_CATEGORIES) {
      counts[cat.id] = allPackSwatches.filter((s) => s.category === cat.id).length;
    }
    return counts;
  }, [allPackSwatches]);

  const activeSwatch: SwatchDefinition = useMemo(() => {
    if (selectedSwatchId) {
      const resolved = dioramaSwatches.getSwatch(
        selectedSwatchId,
        activePackId,
        swatchOverrides
      );
      if (resolved && resolved.id in activePack.swatches) {
        return resolved;
      }
    }
    return filteredSwatches[0] ?? allPackSwatches[0];
  }, [selectedSwatchId, activePackId, swatchOverrides, activePack, filteredSwatches, allPackSwatches]);

  const basePackSwatch = activePack.swatches[activeSwatch.id] ?? activeSwatch;
  const overrideKey = dioramaSwatches.makeSwatchOverrideKey(activePackId, activeSwatch.id);
  const isModified = Boolean(swatchOverrides[overrideKey]);
  const isFlat2d = activeSwatch.shadingModel === 'flat_2d';

  const evaluatedRig = useMemo(
    () => evaluateUnifiedLightingRig(lightingConfig),
    [lightingConfig]
  );

  const usageRefs = useMemo(
    () => dioramaSwatches.getSwatchUsageReferences(activeSwatch.id, activePackId),
    [activeSwatch.id, activePackId]
  );

  const initialSwatchRef = useRef<SwatchDefinition>(activeSwatch);
  const initialRigRef = useRef(evaluatedRig);

  // StrictMode-safe mount & teardown of isolated @pixi/3d Swatch Preview stage
  useEffect(() => {
    const host = previewHostRef.current;
    if (!host) return;

    let cancelled = false;
    let instance: SwatchPreviewEngineInstance | null = null;
    const initPromise = createSwatchPreviewEngine(
      host,
      initialSwatchRef.current,
      initialRigRef.current
    );

    initPromise
      .then((created) => {
        if (cancelled) {
          created.destroy();
          return;
        }
        instance = created;
        previewEngineRef.current = created;
        setEngineReady(true);
      })
      .catch((err) => {
        console.error('[SwatchesWorkbench] Failed to initialize 3D preview:', err);
      });

    return () => {
      cancelled = true;
      setEngineReady(false);
      previewEngineRef.current = null;
      if (instance) {
        instance.destroy();
      } else {
        void initPromise.then((late) => late.destroy()).catch(() => {});
      }
    };
  }, []);

  // Push live swatch changes to 3D sphere + corner block
  useEffect(() => {
    if (!engineReady || !previewEngineRef.current) return;
    previewEngineRef.current.setSwatch(activeSwatch);
  }, [engineReady, activeSwatch]);

  // Push shared Studio Lighting Rig updates to 3D preview
  useEffect(() => {
    if (!engineReady || !previewEngineRef.current) return;
    previewEngineRef.current.setUnifiedLighting(evaluatedRig);
  }, [engineReady, evaluatedRig]);

  useEffect(() => {
    if (!engineReady || !previewEngineRef.current) return;
    previewEngineRef.current.setAutoRotate(autoRotate);
  }, [engineReady, autoRotate]);

  useEffect(() => {
    if (!engineReady || !previewEngineRef.current) return;
    previewEngineRef.current.setOrbitOffset(orbit.yaw, orbit.pitch);
  }, [engineReady, orbit]);

  const handleCopySwatchJson = async () => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.8);
    const payload = JSON.stringify(
      {
        schema: 'hearth-roast-swatch-v1',
        packId: activePackId,
        packName: activePack.name,
        swatch: activeSwatch,
        modified: isModified,
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: orbit.yaw,
      pitch: orbit.pitch,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    setOrbit({
      yaw: d.yaw - dx * 0.45,
      pitch: Math.max(-18, Math.min(28, d.pitch + dy * 0.25)),
    });
  };

  const handlePreviewPointerEnd = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  const activeCategoryLabel =
    selectedCategory === 'all'
      ? 'All Swatches'
      : dioramaSwatches.SWATCH_CATEGORY_MAP[selectedCategory].label;

  return (
    <div
      className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#0A1313]"
      data-testid="swatches-workbench"
    >
      {/* Left Sidebar: Style Pack Switcher + Search + Categories */}
      <aside className="w-full lg:w-[248px] shrink-0 bg-[#0E1819] border-b lg:border-b-0 lg:border-r border-[#1E3130] overflow-y-auto p-3.5 space-y-4">
        <div className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#8FA8A7] px-0.5">
            Swatch Registry
          </div>

          {/* Style Pack Dropdown */}
          <div className="space-y-1.5">
            <label
              htmlFor="swatches-pack-select"
              className="block text-[10px] font-semibold uppercase tracking-[0.09em] text-[#728E8C] px-0.5"
            >
              Style Pack
            </label>
            <select
              id="swatches-pack-select"
              data-testid="swatches-pack-select"
              value={activePackId}
              onChange={(e) => {
                unlockStudioAudio();
                playStudioSfx('switch_mode', 0.72);
                const nextPackId = e.target.value as StylePackId;
                onActivePackChange(nextPackId);
                const first = Object.values(dioramaSwatches.getStylePack(nextPackId).swatches)[0];
                if (first) onSelectSwatchId(first.id);
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-[#0A1313] border border-[#243B3A] text-[11.5px] font-medium text-[#F5EFE2] focus:outline-none focus:border-[#D4603A] cursor-pointer"
            >
              {stylePacks.map((pack) => (
                <option key={pack.id} value={pack.id}>
                  {pack.name}
                </option>
              ))}
            </select>
            <p className="text-[10.5px] leading-relaxed text-[#7D9896] px-0.5">
              {activePack.description}
            </p>
          </div>

          {/* Search Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#66807E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search swatches..."
              data-testid="swatches-search-input"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0A1313] border border-[#1E3130] text-[11.5px] text-[#F7F1E5] placeholder:text-[#5E7876] focus:outline-none focus:border-[#52B3A6]"
            />
          </div>
        </div>

        <div className="h-px bg-[#1C2F2E]" />

        {/* Category Navigation */}
        <section className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[#728E8C] px-1">
            Categories
          </div>
          <nav className="space-y-1" aria-label="Swatch Categories">
            <button
              type="button"
              data-testid="swatch-cat-all"
              onClick={() => {
                unlockStudioAudio();
                playStudioSfx('key_tick', 0.65);
                setSelectedCategory('all');
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#172829] border-[#31504E] text-[#FFF5EA]'
                  : 'bg-transparent border-transparent text-[#9FB8B6] hover:bg-[#132223] hover:text-[#EAE4D6]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Grid2x2 className="w-3.5 h-3.5 text-[#85A6A3] shrink-0" />
                <span className="truncate">All Swatches</span>
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#0A1313] border border-[#1E3130] font-mono text-[10px] text-[#8AA7A5]">
                {categoryCounts.all}
              </span>
            </button>

            {dioramaSwatches.SWATCH_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON_COMPONENTS[cat.id];
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`swatch-cat-${cat.id}`}
                  onClick={() => {
                    unlockStudioAudio();
                    playStudioSfx('key_tick', 0.65);
                    setSelectedCategory(cat.id);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#172829] border-[#D4603A]/70 text-[#FFF5EA]'
                      : 'bg-transparent border-transparent text-[#9FB8B6] hover:bg-[#132223] hover:text-[#EAE4D6]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0 border border-black/30"
                      style={{ backgroundColor: cat.badgeColor }}
                    />
                    <Icon className="w-3.5 h-3.5 text-[#85A6A3] shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#0A1313] border border-[#1E3130] font-mono text-[10px] text-[#8AA7A5]">
                    {categoryCounts[cat.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </nav>
        </section>
      </aside>

      {/* Center Area: 3D Material Preview Card + Responsive Swatch Catalog Grid */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col xl:flex-row gap-3.5 p-3.5 overflow-y-auto xl:overflow-hidden bg-[#091213]">
        {/* Interactive 3D Material Preview Card */}
        <section className="w-full xl:w-[44%] min-h-[340px] xl:min-h-0 flex flex-col rounded-xl bg-[#0D1819] border border-[#1D302F] overflow-hidden shrink-0">
          <div className="px-4 py-2.5 border-b border-[#1A2C2B] flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B8CBC9]">
              3D Material Preview
            </span>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              title={autoRotate ? 'Pause turntable rotation' : 'Resume turntable rotation'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0A1313] border border-[#1E3130] text-[10px] font-mono text-[#9FB8B6] hover:text-[#FFF5EA] hover:border-[#3A5E5B] cursor-pointer"
            >
              {autoRotate ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              <span>{autoRotate ? 'Spin' : 'Paused'}</span>
            </button>
          </div>

          <div
            className={`relative flex-1 min-h-[240px] bg-[radial-gradient(circle_at_50%_46%,#182A2C_0%,#0B1516_70%,#070D0E_100%)] ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            onPointerDown={handlePreviewPointerDown}
            onPointerMove={handlePreviewPointerMove}
            onPointerUp={handlePreviewPointerEnd}
            onPointerCancel={handlePreviewPointerEnd}
          >
            <div ref={previewHostRef} className="absolute inset-0" />
            <div className="pointer-events-none absolute bottom-2.5 left-3 text-[10px] font-mono text-[#7C9896]/80">
              Drag to orbit
            </div>
          </div>

          {/* Lighting Rig Bar */}
          <div className="px-3.5 py-3 border-t border-[#1A2C2B] bg-[#0B1415] space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7A9694]">
              Lighting Rig
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {LIGHTING_RIG_PRESET_LIST.map((preset) => {
                const active = lightingConfig.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`swatch-lighting-${preset.id}`}
                    onClick={() => {
                      unlockStudioAudio();
                      playStudioSfx('key_tick', 0.68);
                      onLightingConfigChange(applyLightingPreset(lightingConfig, preset.id));
                    }}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#D4603A] border-[#E8855E] text-[#FFF8F0]'
                        : 'bg-[#0E191A] border-[#213534] text-[#9BB4B2] hover:text-[#FFF5EA] hover:border-[#395B58]'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
            <div className="text-[10.5px] text-[#779290] pt-0.5">
              Model: Sphere &amp; Corner Block · {evaluatedRig.presetLabel}
            </div>
          </div>
        </section>

        {/* Responsive Swatch Catalog Grid */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl bg-[#0D1819] border border-[#1D302F] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#1A2C2B] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D9E5E3] truncate">
                {activeCategoryLabel}
              </div>
              <div className="text-[10.5px] text-[#789492] truncate">
                {activePack.shortLabel} · {filteredSwatches.length} active swatches
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[#0A1313] border border-[#1E3130] font-mono text-[10px] text-[#8EA9A7] shrink-0">
              {activePack.shadingDefault}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">
            {filteredSwatches.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[12px] text-[#748F8D] py-12">
                No swatches match “{searchQuery}” in {activeCategoryLabel}.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-2.5">
                {filteredSwatches.map((swatch) => {
                  const selected = swatch.id === activeSwatch.id;
                  const catMeta = dioramaSwatches.SWATCH_CATEGORY_MAP[swatch.category];
                  const tileOverride = Boolean(
                    swatchOverrides[dioramaSwatches.makeSwatchOverrideKey(activePackId, swatch.id)]
                  );
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      data-testid={`swatch-tile-${swatch.id}`}
                      onClick={() => {
                        unlockStudioAudio();
                        playStudioSfx('key_tick', 0.68);
                        onSelectSwatchId(swatch.id);
                      }}
                      className={`group relative flex flex-col text-left p-2 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#192B2C] border-[#E07955] shadow-[0_0_0_1px_rgba(224,121,85,0.48),0_10px_22px_rgba(3,8,9,0.52)]'
                          : 'bg-[#0A1313] border-[#1D302F] hover:border-[#395B58] hover:bg-[#101E1F]'
                      }`}
                    >
                      <div className="relative w-full aspect-square rounded-lg overflow-hidden border border-[#2A4240] bg-[#081011]">
                        <BlueprintSwatchThumb
                          swatchId={swatch.id}
                          swatchDefinition={swatch}
                          size={120}
                          className="!w-full !h-full !rounded-none !border-0 object-cover"
                        />
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#E07955] text-[#0B1415] flex items-center justify-center shadow">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        {tileOverride && !selected && (
                          <span
                            title="Modified from pack default"
                            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E07955] shadow"
                          />
                        )}
                      </div>

                      <div className="pt-2 min-w-0 space-y-1">
                        <div className="text-[11.5px] font-semibold text-[#F5EFE2] truncate leading-tight">
                          {swatch.label}
                        </div>
                        <div className="text-[9.5px] font-mono text-[#789492] truncate">
                          {swatch.id}
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wide"
                            style={{
                              backgroundColor: `${catMeta.badgeColor}22`,
                              color: catMeta.badgeColor,
                              border: `1px solid ${catMeta.badgeColor}44`,
                            }}
                          >
                            {catMeta.shortLabel}
                          </span>
                          <span className="text-[9.5px] font-mono text-[#6F8B89]">
                            {swatch.baseColor}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Right Sidebar: Swatch Inspector + Procedural Sliders + Used By */}
      <aside className="w-full lg:w-[300px] shrink-0 bg-[#0E1819] border-t lg:border-t-0 lg:border-l border-[#1E3130] overflow-y-auto p-4 space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#8FA8A7]">
          Swatch Inspector
        </div>

        {/* Hero Swatch Card */}
        <div className="space-y-2.5">
          <div className="w-full h-[126px] rounded-xl overflow-hidden border border-[#2C4745] bg-[#091213]">
            <BlueprintSwatchThumb
              swatchId={activeSwatch.id}
              swatchDefinition={activeSwatch}
              size={140}
              className="!w-full !h-full !rounded-none !border-0 object-cover"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2
                data-testid="swatch-inspector-title"
                className="text-[16px] font-semibold text-[#FFF5EA] truncate"
              >
                {activeSwatch.label}
              </h2>
              <span className="text-[10.5px] font-mono text-[#8AA7A5] shrink-0">
                {activeSwatch.baseColor}
              </span>
            </div>
            <div className="text-[10.5px] font-mono text-[#7C9896] truncate">
              ID: {activeSwatch.id}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="px-2 py-0.5 rounded-md bg-[#142324] border border-[#294341] text-[10px] font-medium text-[#CFE0DE]">
                {activePack.shortLabel}
              </span>
              <span
                data-testid="swatch-shading-badge"
                className={`px-2 py-0.5 rounded-md border text-[10px] font-mono ${
                  isFlat2d
                    ? 'bg-[#211A29] border-[#5D4B78] text-[#DFCFF8]'
                    : 'bg-[#0A1313] border-[#1E3130] text-[#8FA8A7]'
                }`}
              >
                {isFlat2d ? 'flat_2d · 2D Illustrated' : activeSwatch.shadingModel}
              </span>
            </div>
            {activeSwatch.description && (
              <p className="text-[11px] leading-relaxed text-[#9DB5B3] pt-1">
                {activeSwatch.description}
              </p>
            )}
          </div>
        </div>

        <div className="h-px bg-[#1C2F2E]" />

        {/* Live Procedural Parameters */}
        <section className="space-y-3">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#8FA8A7]">
            Procedural Parameters
          </div>

          <StudioSlider
            compact
            tone="warm"
            label="Brush Grain"
            value={activeSwatch.proceduralParams.brushGrain}
            defaultValue={basePackSwatch.proceduralParams.brushGrain}
            min={0}
            max={2}
            step={0.05}
            formatValue={(v) => `${v.toFixed(2)}×`}
            onChange={(v) =>
              onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                proceduralParams: { brushGrain: v },
              })
            }
          />
          <StudioSlider
            compact
            tone="warm"
            label="Seam Contrast"
            value={activeSwatch.proceduralParams.seamContrast}
            defaultValue={basePackSwatch.proceduralParams.seamContrast}
            min={0}
            max={2}
            step={0.05}
            formatValue={(v) => `${v.toFixed(2)}×`}
            onChange={(v) =>
              onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                proceduralParams: { seamContrast: v },
              })
            }
          />
          <StudioSlider
            compact
            tone="warm"
            label="Stipple Density"
            value={activeSwatch.proceduralParams.stippleDensity}
            defaultValue={basePackSwatch.proceduralParams.stippleDensity}
            min={0}
            max={2}
            step={0.05}
            formatValue={(v) => `${v.toFixed(2)}×`}
            onChange={(v) =>
              onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                proceduralParams: { stippleDensity: v },
              })
            }
          />
          <StudioSlider
            compact
            tone="warm"
            label="Ink Weight"
            value={activeSwatch.proceduralParams.inkWeight}
            defaultValue={basePackSwatch.proceduralParams.inkWeight}
            min={0}
            max={2}
            step={0.05}
            formatValue={(v) => `${v.toFixed(2)}×`}
            onChange={(v) =>
              onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                proceduralParams: { inkWeight: v },
              })
            }
          />
          {isFlat2d ? (
            <div data-testid="swatch-flat2d-controls" className="space-y-3">
              <StudioSlider
                compact
                tone="teal"
                label="Flatness"
                value={activeSwatch.proceduralParams.flatness ?? 1.0}
                defaultValue={basePackSwatch.proceduralParams.flatness ?? 1.0}
                min={0}
                max={1}
                step={0.02}
                formatValue={(v) =>
                  v >= 0.72 ? `${Math.round(v * 100)}% (2D)` : `${Math.round(v * 100)}% · Soft`
                }
                onChange={(v) =>
                  onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                    proceduralParams: { flatness: v },
                  })
                }
              />
              <StudioSlider
                compact
                tone="teal"
                label="Paper Texture"
                value={activeSwatch.proceduralParams.paperTexture ?? 1.2}
                defaultValue={basePackSwatch.proceduralParams.paperTexture ?? 1.2}
                min={0.2}
                max={1.8}
                step={0.05}
                formatValue={(v) => `${v.toFixed(2)}×`}
                onChange={(v) =>
                  onUpdateSwatchOverride(activePackId, activeSwatch.id, {
                    proceduralParams: { paperTexture: v },
                  })
                }
              />
            </div>
          ) : (
            <div data-testid="swatch-pbr-controls" className="space-y-3">
              <StudioSlider
                compact
                tone="teal"
                label="Roughness"
                value={activeSwatch.roughness}
                defaultValue={basePackSwatch.roughness}
                min={0.05}
                max={1}
                step={0.02}
                formatValue={(v) => `${v.toFixed(2)} · ${describeRoughnessFinish(v)}`}
                onChange={(v) =>
                  onUpdateSwatchOverride(activePackId, activeSwatch.id, { roughness: v })
                }
              />
              <StudioSlider
                compact
                tone="teal"
                label="Metalness"
                value={activeSwatch.metalness}
                defaultValue={basePackSwatch.metalness}
                min={0}
                max={1}
                step={0.02}
                formatValue={(v) => v.toFixed(2)}
                onChange={(v) =>
                  onUpdateSwatchOverride(activePackId, activeSwatch.id, { metalness: v })
                }
              />
            </div>
          )}
        </section>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            data-testid="swatch-reset-default"
            disabled={!isModified}
            onClick={() => {
              unlockStudioAudio();
              playStudioSfx('key_tick', 0.65);
              onResetSwatchOverride(activePackId, activeSwatch.id);
            }}
            className={`w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-medium border transition-colors ${
              isModified
                ? 'bg-[#142324] border-[#2C4846] text-[#EAE4D6] hover:bg-[#1B2F30] cursor-pointer'
                : 'bg-[#0B1415] border-[#1A2B2A] text-[#536D6B] cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Pack Default
          </button>

          <button
            type="button"
            data-testid="swatch-copy-json"
            onClick={handleCopySwatchJson}
            className="w-full inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold bg-[#D4603A] border border-[#E8855E] text-[#FFF8F0] hover:bg-[#DF6D46] transition-colors cursor-pointer"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied Swatch JSON
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Swatch JSON
              </>
            )}
          </button>
        </div>

        <div className="h-px bg-[#1C2F2E]" />

        {/* Used By Reference List */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#8FA8A7]">
            <span>Used By</span>
            <span className="font-mono text-[10px] text-[#738F8D]">
              {usageRefs.length} {usageRefs.length === 1 ? 'reference' : 'references'}
            </span>
          </div>
          <div className="space-y-1.5">
            {usageRefs.map((ref, idx) => (
              <button
                key={`${ref.domain}-${ref.assetLabel}-${ref.slotLabel}-${idx}`}
                type="button"
                onClick={() => {
                  unlockStudioAudio();
                  playStudioSfx('key_tick', 0.65);
                  onJumpToWorkbench?.(ref.domain === 'room' ? 'ROOMS' : 'PROPS');
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#0A1313] border border-[#1D302F] hover:border-[#395B58] text-left transition-colors cursor-pointer"
              >
                {ref.domain === 'room' ? (
                  <Building2 className="w-3.5 h-3.5 text-[#7CA8A4] shrink-0" />
                ) : (
                  <Package className="w-3.5 h-3.5 text-[#D69B66] shrink-0" />
                )}
                <span className="text-[11px] text-[#D7E3E1] truncate">
                  {ref.assetLabel} — {ref.slotLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
};
