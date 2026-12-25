import React, { useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Code2,
  Copy,
  Download,
  Eraser,
  FileJson,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  Package,
  Palette,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  ExportActionTile,
  ExportImportPane,
  ExportModalShell,
  ExportPrimaryBanner,
  SystemDeltaPanel,
  computeExportDelta,
  loadExportBaseline,
  playStudioSfx,
  type ExportNavTab,
} from '../../shell';
import {
  DIORAMA_ENGINE_VERSION,
  getDioramaRecentRevisionHints,
  type DioramaExportDomain,
} from './dioramaExportCore';
import {
  downloadDioramaDeltaUpdateZip,
  downloadDioramaSingleModuleFile,
  getDioramaExportModuleRecords,
} from './dioramaRuntimeBundle';

type ExportTab = 'asset' | 'materials' | 'system' | 'import';

export interface DioramaExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  domain: DioramaExportDomain;
  assetLabel: string;
  assetSubtitle: string;
  activePackName: string;
  slotCount: number;
  modifiedSlotCount: number;
  catalogCountLabel: string;
  // Tab 1: Asset exports
  onDownloadStarterKitZip: () => void;
  onCopyIntegrationGuide: () => void;
  onDownloadSnapshotPng: () => void;
  onDownloadTransparentPng: () => void;
  onOpenCutoutCleanup?: () => void;
  onDownloadTurnaroundPng: () => void;
  onDownloadObjMesh: () => void;
  onDownloadConfigJson: () => void;
  onCopyConfigJson: () => void;
  onDownloadTsPreset: () => void;
  // Tab 2: Materials & Catalog exports
  onDownloadBlueprintOverridesJson: () => void;
  onCopyBlueprintOverridesJson: () => void;
  onDownloadStylePackJson: () => void;
  onDownloadCatalogManifestJson: () => void;
  // Tab 3: Core System Update Pack
  onDownloadSystemUpdateZip: () => void;
  onCopySystemUpdateGuide: () => void;
  // Tab 4: Import saved config / overrides JSON
  onImportJson: (jsonText: string) => void;
}

export const DioramaExportModal: React.FC<DioramaExportModalProps> = ({
  isOpen,
  onClose,
  domain,
  assetLabel,
  assetSubtitle,
  activePackName,
  slotCount,
  modifiedSlotCount,
  catalogCountLabel,
  onDownloadStarterKitZip,
  onCopyIntegrationGuide,
  onDownloadSnapshotPng,
  onDownloadTransparentPng,
  onOpenCutoutCleanup,
  onDownloadTurnaroundPng,
  onDownloadObjMesh,
  onDownloadConfigJson,
  onCopyConfigJson,
  onDownloadTsPreset,
  onDownloadBlueprintOverridesJson,
  onCopyBlueprintOverridesJson,
  onDownloadStylePackJson,
  onDownloadCatalogManifestJson,
  onDownloadSystemUpdateZip,
  onCopySystemUpdateGuide,
  onImportJson,
}) => {
  const [activeTab, setActiveTab] = useState<ExportTab>('asset');
  const [revisionTick, setRevisionTick] = useState<number>(0);
  const [railStatus, setRailStatus] = useState<string | null>(null);

  const isRooms = domain === 'rooms';
  const domainNoun = isRooms ? 'Room' : 'Prop';
  const domainTitle = isRooms ? 'Buildings & Rooms' : 'Props & Assets';

  const exportModules = useMemo(
    () => (isOpen ? getDioramaExportModuleRecords(domain) : []),
    [isOpen, domain]
  );

  const recentHints = useMemo(() => getDioramaRecentRevisionHints(domain), [domain]);

  const updatedBadgeCount = useMemo(() => {
    if (!isOpen || exportModules.length === 0) return 0;
    const report = computeExportDelta(domain, exportModules, {
      storedBaseline: loadExportBaseline(domain),
      recentRevisionHints: recentHints,
    });
    return report.updatedCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, domain, exportModules, recentHints, revisionTick]);

  const tabs: ExportNavTab<ExportTab>[] = [
    { id: 'asset', label: domainNoun, icon: Package, testId: 'export-tab-asset' },
    { id: 'materials', label: 'Materials', icon: Palette, testId: 'export-tab-materials' },
    {
      id: 'system',
      label: 'Game Pack',
      icon: RefreshCw,
      count: updatedBadgeCount,
      testId: 'export-tab-system',
    },
    { id: 'import', label: 'Open File', icon: Upload, testId: 'export-tab-import' },
  ];

  return (
    <ExportModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="diorama-export-modal-title"
      title={`${domainTitle} Export Center`}
      assetLabel={assetLabel}
      assetSubtitle={assetSubtitle}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      statusMessage={railStatus}
      modalTestId={`diorama-export-modal-${domain}`}
      closeTestId="diorama-export-close"
      fillBody={activeTab === 'system'}
    >
      {activeTab === 'asset' && (
        <div className="space-y-6">
          <ExportPrimaryBanner
            title={`Complete ${domainTitle} Starter Kit`}
            meta="Core + preset + OBJ + styles"
            description={`Bundles the self-contained diorama-core engine, active ${domainNoun.toLowerCase()} preset, Wavefront OBJ mesh, Blueprint overrides, style presets, and integration guide.`}
            primaryLabel="Download Starter Kit (.zip)"
            primarySublabel={`Includes diorama-core, ${domainNoun.toLowerCase()} preset, OBJ & SYSTEM_UPDATE.json`}
            primaryIcon={Package}
            primaryTestId="export-download-starter-zip"
            onPrimaryClick={() => {
              onDownloadStarterKitZip();
              setRevisionTick((t) => t + 1);
              setRailStatus(`Downloaded ${domainNoun.toLowerCase()} starter kit`);
            }}
            secondaryLabel="Copy guide"
            secondaryTestId="export-copy-integration-guide"
            onSecondaryClick={onCopyIntegrationGuide}
          />

          <div className="pt-5 border-t border-white/[0.07] space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#F7F1E5]/90">
              Export This {domainNoun}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ExportActionTile
                title="4-Angle Sheet (.png)"
                subtitle="SE / SW / NW / NE turnaround"
                icon={Grid2x2}
                accentClass="text-[#E3B261]"
                testId="export-turnaround-png"
                onClick={onDownloadTurnaroundPng}
              />
              <ExportActionTile
                title="Stage Snapshot (.png)"
                subtitle="Framed preview render"
                icon={Camera}
                accentClass="text-[#52B3A6]"
                testId="export-snapshot-png"
                onClick={onDownloadSnapshotPng}
              />
              <ExportActionTile
                title="Clear Cutout (.png)"
                subtitle="Transparent background export"
                icon={ImageIcon}
                accentClass="text-[#7DD4C8]"
                testId="export-transparent-png"
                onClick={onDownloadTransparentPng}
              />
              <ExportActionTile
                title="3D Geometry (.obj)"
                subtitle="Wavefront mesh export"
                icon={Box}
                accentClass="text-[#D4603A]"
                testId="export-obj-mesh"
                onClick={onDownloadObjMesh}
              />
              {onOpenCutoutCleanup && (
                <ExportActionTile
                  title="Cutout Cleanup & Grounding"
                  subtitle="Erase inner holes, protect #F7F1E5 cream & anchor y = 0"
                  icon={Eraser}
                  accentClass="text-[#7DD4C8]"
                  testId="export-cutout-cleanup"
                  fullWidth
                  highlighted
                  onClick={() => {
                    onClose();
                    onOpenCutoutCleanup();
                  }}
                />
              )}
              <ExportActionTile
                title="Backup Config (.json)"
                subtitle="Re-open this specimen anytime"
                icon={Download}
                accentClass="text-[#52B3A6]"
                testId="export-config-json"
                onClick={onDownloadConfigJson}
              />
              <ExportActionTile
                title="Copy Config JSON"
                subtitle="Ready to paste"
                icon={Copy}
                accentClass="text-[#E3B261]"
                testId="export-copy-config-json"
                onClick={onCopyConfigJson}
              />
              <ExportActionTile
                title={`Code-Ready ${domainNoun} Preset (.ts)`}
                subtitle="Typed TypeScript config + Blueprint overrides for direct game import"
                icon={Code2}
                accentClass="text-[#52B3A6]"
                testId="export-ts-preset"
                fullWidth
                onClick={onDownloadTsPreset}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'materials' && (
        <div className="space-y-6">
          <ExportPrimaryBanner
            title={activePackName}
            meta={`${slotCount} slots · ${
              modifiedSlotCount > 0 ? `${modifiedSlotCount} customized` : 'defaults'
            }`}
            description={`Export per-slot Blueprint swatch bindings and procedural finish overrides configured for ${assetLabel}, or download full pack and catalog manifests.`}
            primaryLabel="Download Blueprint Overrides (.json)"
            primarySublabel={`Slot bindings and material tuning for ${assetLabel}`}
            primaryIcon={Layers}
            primaryTestId="export-blueprint-overrides-json"
            onPrimaryClick={onDownloadBlueprintOverridesJson}
            secondaryLabel="Copy JSON"
            secondaryTestId="export-copy-blueprint-overrides"
            onSecondaryClick={onCopyBlueprintOverridesJson}
          />

          <div className="pt-5 border-t border-white/[0.07] space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#F7F1E5]/90">
              Pack &amp; Catalog Manifests
            </h3>
            <div className="grid grid-cols-1 gap-2.5">
              <ExportActionTile
                title="Active Style Pack Swatches (.json)"
                subtitle={`All 16 swatches from ${activePackName} with live studio tuning baked in`}
                icon={Palette}
                accentClass="text-[#E3B261]"
                testId="export-style-pack-json"
                onClick={onDownloadStylePackJson}
              />
              <ExportActionTile
                title={`Full ${domainTitle} Catalog (.json)`}
                subtitle={catalogCountLabel}
                icon={FileJson}
                accentClass="text-[#52B3A6]"
                testId="export-catalog-manifest-json"
                onClick={onDownloadCatalogManifestJson}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'system' && exportModules.length > 0 && (
        <SystemDeltaPanel
          domain={domain}
          engineVersion={DIORAMA_ENGINE_VERSION}
          targetRepoDir="src/diorama-core"
          modules={exportModules}
          recentRevisionHints={recentHints}
          revisionTick={revisionTick}
          fullUpdateTestId="export-download-system-update-zip"
          copyGuideTestId="export-copy-update-guide"
          onExportSingleFile={(mod) => {
            const basename = downloadDioramaSingleModuleFile(domain, mod.file);
            if (basename) {
              playStudioSfx('snap_capture', 1.0);
              setRailStatus(`Exported ${basename}`);
              setRevisionTick((t) => t + 1);
            }
          }}
          onExportDeltaZip={(files) => {
            const result = downloadDioramaDeltaUpdateZip(domain, files);
            if (result) {
              playStudioSfx('snap_capture', 1.0);
              setRailStatus(
                result.exportedCount === 1
                  ? `Exported ${result.filename}`
                  : `Exported ${result.exportedCount} updated files`
              );
              setRevisionTick((t) => t + 1);
            }
          }}
          onExportFullUpdateZip={() => {
            onDownloadSystemUpdateZip();
            setRevisionTick((t) => t + 1);
            setRailStatus(`Exported full ${domain} update (.zip)`);
          }}
          onCopyUpdateGuide={onCopySystemUpdateGuide}
          onStatusMessage={(msg) => {
            setRailStatus(msg);
            setRevisionTick((t) => t + 1);
          }}
        />
      )}

      {activeTab === 'import' && (
        <ExportImportPane
          heading={`Open Saved ${domainNoun} File`}
          description={`Drop or paste a previously exported ${domainNoun.toLowerCase()} config or Blueprint material overrides file (.json) directly into the workbench.`}
          dropzoneLabel={`Drop saved ${domainNoun.toLowerCase()} JSON here, or click to browse`}
          dropzoneHint={`Supports exported ${domainNoun.toLowerCase()} presets and Blueprint overrides (.json)`}
          pastePlaceholder={`Paste exported ${domainNoun.toLowerCase()} or Blueprint JSON here...`}
          pasteAriaLabel={`Paste saved ${domainNoun.toLowerCase()} JSON`}
          submitLabel={`Load Pasted ${domainNoun} Config`}
          textareaTestId="export-import-textarea"
          submitTestId="export-import-submit"
          errorTestId="export-import-error"
          onImportText={(text) => {
            onImportJson(text);
            onClose();
          }}
        />
      )}
    </ExportModalShell>
  );
};
