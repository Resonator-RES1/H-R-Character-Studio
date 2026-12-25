import { lazy, Suspense, useCallback, useState } from 'react';
import { dioramaSwatches } from './diorama-core';
import type {
  StylePackId,
  SwatchOverridesRecord,
  SwatchProceduralParams,
} from './diorama-core/swatches';
import {
  createDefaultLightingShaderConfig,
  type UnifiedLightingShaderConfig,
} from './dioramaUi/dioramaLogic/dioramaShaderSystem';
import {
  StudioHub,
  StudioTopBar,
  type StudioRouteId,
} from './shell';

const PuppetWorkbench = lazy(() =>
  import('./puppetUi/PuppetWorkbench').then((m) => ({ default: m.PuppetWorkbench }))
);
const RoomsWorkbench = lazy(() =>
  import('./dioramaUi/RoomsWorkbench').then((m) => ({ default: m.RoomsWorkbench }))
);
const PropsWorkbench = lazy(() =>
  import('./dioramaUi/PropsWorkbench').then((m) => ({ default: m.PropsWorkbench }))
);
const SwatchesWorkbench = lazy(() =>
  import('./dioramaUi/SwatchesWorkbench').then((m) => ({ default: m.SwatchesWorkbench }))
);

function resolveInitialRoute(): StudioRouteId {
  if (typeof window === 'undefined') return 'HUB';
  const params = new URLSearchParams(window.location.search);
  const wb = params.get('workbench')?.toUpperCase();
  if (wb === 'PUPPET' || wb === 'ROOMS' || wb === 'PROPS' || wb === 'SWATCHES') {
    return wb;
  }
  if (params.get('autostart') === '1') {
    return 'PUPPET';
  }
  return 'HUB';
}

/**
 * Multi-domain Studio Shell entry point.
 * Routes between the Title/Hub landing screen and four isolated workbenches
 * (Puppet Studio, Buildings & Rooms, Props & Assets, Swatches Registry).
 * Unmounting the outgoing workbench cleanly releases its WebGL/PixiJS context
 * before the next mounts. Shares Unified Lighting & Shader config plus the
 * active Style Pack and tuned swatch overrides across Studio workbenches.
 */
export default function App() {
  const [route, setRoute] = useState<StudioRouteId>(resolveInitialRoute);
  const [lightingConfig, setLightingConfig] = useState<UnifiedLightingShaderConfig>(() =>
    createDefaultLightingShaderConfig('golden_hour', 'ligne_claire')
  );
  const [activePackId, setActivePackId] = useState<StylePackId>(
    dioramaSwatches.DEFAULT_STYLE_PACK_ID
  );
  const [selectedSwatchId, setSelectedSwatchId] = useState<string | null>(
    'plaster.mottled_cream'
  );
  const [swatchOverrides, setSwatchOverrides] = useState<SwatchOverridesRecord>({});

  const handleUpdateSwatchOverride = useCallback(
    (
      packId: StylePackId,
      swatchId: string,
      patch: {
        roughness?: number;
        metalness?: number;
        proceduralParams?: Partial<SwatchProceduralParams>;
      }
    ) => {
      const key = dioramaSwatches.makeSwatchOverrideKey(packId, swatchId);
      setSwatchOverrides((prev) => {
        const existing = prev[key];
        return {
          ...prev,
          [key]: {
            roughness: patch.roughness ?? existing?.roughness,
            metalness: patch.metalness ?? existing?.metalness,
            proceduralParams: {
              ...(existing?.proceduralParams ?? {}),
              ...(patch.proceduralParams ?? {}),
            },
          },
        };
      });
    },
    []
  );

  const handleResetSwatchOverride = useCallback(
    (packId: StylePackId, swatchId: string) => {
      const key = dioramaSwatches.makeSwatchOverrideKey(packId, swatchId);
      setSwatchOverrides((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    []
  );

  const handleManageInSwatches = useCallback(
    (swatchId?: string) => {
      if (swatchId) {
        const canonical = dioramaSwatches.resolveLegacySwatchId(swatchId, activePackId);
        setSelectedSwatchId(canonical);
      }
      setRoute('SWATCHES');
    },
    [activePackId]
  );

  if (route === 'HUB') {
    return <StudioHub onEnterWorkbench={(id) => setRoute(id)} />;
  }

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#0A1313] text-[#F7F1E5]">
      <StudioTopBar activeWorkbench={route} onNavigate={setRoute} />
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center text-xs font-mono text-[#D6C9B4]">
            Loading workbench…
          </div>
        }
      >
        {route === 'PUPPET' && (
          <PuppetWorkbench
            key="PUPPET"
            lightingConfig={lightingConfig}
            onExitToHub={() => setRoute('HUB')}
          />
        )}
        {route === 'ROOMS' && (
          <RoomsWorkbench
            key="ROOMS"
            lightingConfig={lightingConfig}
            onLightingConfigChange={setLightingConfig}
            activePackId={activePackId}
            onActivePackChange={setActivePackId}
            swatchOverrides={swatchOverrides}
            onManageInSwatches={handleManageInSwatches}
          />
        )}
        {route === 'PROPS' && (
          <PropsWorkbench
            key="PROPS"
            lightingConfig={lightingConfig}
            onLightingConfigChange={setLightingConfig}
            activePackId={activePackId}
            onActivePackChange={setActivePackId}
            swatchOverrides={swatchOverrides}
            onManageInSwatches={handleManageInSwatches}
          />
        )}
        {route === 'SWATCHES' && (
          <SwatchesWorkbench
            key="SWATCHES"
            activePackId={activePackId}
            onActivePackChange={setActivePackId}
            selectedSwatchId={selectedSwatchId}
            onSelectSwatchId={setSelectedSwatchId}
            swatchOverrides={swatchOverrides}
            onUpdateSwatchOverride={handleUpdateSwatchOverride}
            onResetSwatchOverride={handleResetSwatchOverride}
            lightingConfig={lightingConfig}
            onLightingConfigChange={setLightingConfig}
            onJumpToWorkbench={setRoute}
          />
        )}
      </Suspense>
    </div>
  );
}
