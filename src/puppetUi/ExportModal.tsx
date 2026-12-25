import React, { useMemo, useRef, useState } from 'react';
import {
  Code2,
  Copy,
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Layers,
  Package,
  RefreshCw,
  Upload,
  User,
} from 'lucide-react';
import {
  ExportActionTile,
  ExportImportPane,
  ExportModalShell,
  ExportPrimaryBanner,
  SystemDeltaPanel,
  computeExportDelta,
  loadExportBaseline,
  type ExportNavTab,
} from '../shell';
import {
  ENGINE_VERSION,
  PUPPET_RECENT_REVISION_HINTS,
  getPuppetExportModuleRecords,
} from './puppetExport/runtimeBundle';

type ExportTab = 'character' | 'animations' | 'system' | 'import';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetLabel?: string;
  assetSubtitle?: string;
  onCopyRigJson: () => void;
  onDownloadRigJson: () => void;
  onExportLayerMap: () => void;
  onDownloadSvg: () => void;
  onExportTsBundle: () => void;
  onDownloadRuntimeZip: () => void;
  onCopyIntegrationPrompt: () => void;
  onDownloadSystemUpdateZip: () => void;
  onCopySystemUpdatePrompt: () => void;
  onDownloadSingleSystemFile: (file: string) => void;
  onDownloadDeltaSystemZip: (selectedFiles: string[]) => void;
  onStatusMessage?: (msg: string) => void;
  onImportJson: (jsonText: string) => void;
  // Animation sheet export / import
  activeClipName: string;
  activeClipCount: number;
  onDownloadActiveClipJson: () => void;
  onCopyActiveClipJson: () => void;
  onDownloadAllClipsJson: () => void;
  onDownloadSpriteStripPng: () => void;
  onDownloadTransparentSpriteSheetPng: () => void;
  onImportAnimationsJson: (jsonText: string) => void;
}

export function ExportModal({
  isOpen,
  onClose,
  assetLabel = 'Character Rig',
  assetSubtitle = 'style4-capsule-v1 · L01–L16',
  onCopyRigJson,
  onDownloadRigJson,
  onExportLayerMap,
  onDownloadSvg,
  onExportTsBundle,
  onDownloadRuntimeZip,
  onCopyIntegrationPrompt,
  onDownloadSystemUpdateZip,
  onCopySystemUpdatePrompt,
  onDownloadSingleSystemFile,
  onDownloadDeltaSystemZip,
  onStatusMessage,
  onImportJson,
  activeClipName,
  activeClipCount,
  onDownloadActiveClipJson,
  onCopyActiveClipJson,
  onDownloadAllClipsJson,
  onDownloadSpriteStripPng,
  onDownloadTransparentSpriteSheetPng,
  onImportAnimationsJson,
}: ExportModalProps) {
  const animFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ExportTab>('character');
  const [animImportError, setAnimImportError] = useState<string | null>(null);
  const [revisionTick, setRevisionTick] = useState(0);
  const [railStatus, setRailStatus] = useState<string | null>(null);

  const exportModules = useMemo(
    () => (isOpen ? getPuppetExportModuleRecords() : []),
    [isOpen]
  );

  const updatedBadgeCount = useMemo(() => {
    if (!isOpen || exportModules.length === 0) return 0;
    const report = computeExportDelta('character', exportModules, {
      storedBaseline: loadExportBaseline('character'),
      recentRevisionHints: PUPPET_RECENT_REVISION_HINTS,
    });
    return report.updatedCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, exportModules, revisionTick]);

  const tabs: ExportNavTab<ExportTab>[] = [
    { id: 'character', label: 'Character', icon: User },
    { id: 'animations', label: 'Animations', icon: Film },
    { id: 'system', label: 'System Updates', icon: RefreshCw, count: updatedBadgeCount },
    { id: 'import', label: 'Import File', icon: Upload },
  ];

  const notify = (msg: string) => {
    setRailStatus(msg);
    onStatusMessage?.(msg);
  };

  const handleAnimFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnimImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportAnimationsJson(String(reader.result ?? ''));
        onClose();
      } catch (err) {
        setAnimImportError(
          err instanceof Error ? err.message : 'Invalid animation sheet JSON.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <ExportModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="export-modal-title"
      title="Character Export Center"
      assetLabel={assetLabel}
      assetSubtitle={assetSubtitle}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setActiveTab(tab);
        setAnimImportError(null);
      }}
      statusMessage={railStatus}
      fillBody={activeTab === 'system'}
    >
      {activeTab === 'character' && (
        <div className="space-y-6">
          <ExportPrimaryBanner
            title="Full Character Runtime Bundle"
            meta="Includes presets"
            description="Packages the complete 16-layer puppet engine, Canvas2D felt renderer, PixiJS v8 adapter, and all saved cast presets ready for drop-in main-game setup."
            primaryLabel="Download Runtime Folder (.zip)"
            primarySublabel="16 engine modules, adapter, presets.json & guide"
            primaryIcon={Package}
            onPrimaryClick={() => {
              onDownloadRuntimeZip();
              setRevisionTick((t) => t + 1);
              notify('Downloaded runtime folder (.zip)');
            }}
            secondaryLabel="Copy setup prompt"
            onSecondaryClick={onCopyIntegrationPrompt}
          />

          <div className="pt-5 border-t border-white/[0.07] space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#F7F1E5]/90">
              Single Character &amp; Asset Exports
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ExportActionTile
                title="Vector SVG Sheet"
                subtitle="4-way turnaround vector art"
                icon={ImageIcon}
                accentClass="text-[#E3B261]"
                onClick={onDownloadSvg}
              />
              <ExportActionTile
                title="Download Rig JSON"
                subtitle="Portable style4-capsule-v1 file"
                icon={Download}
                accentClass="text-[#52B3A6]"
                onClick={onDownloadRigJson}
              />
              <ExportActionTile
                title="Copy Rig JSON"
                subtitle="Ready to paste into configs"
                icon={Copy}
                accentClass="text-[#D4603A]"
                onClick={onCopyRigJson}
              />
              <ExportActionTile
                title="L01–L16 Layer Map"
                subtitle="Depth Z-order & culling JSON"
                icon={Layers}
                accentClass="text-[#7DD4C8]"
                onClick={onExportLayerMap}
              />
              <ExportActionTile
                title="TypeScript Preset Module (.ts)"
                subtitle="Typed preset constants and depth tables for direct import"
                icon={Code2}
                accentClass="text-[#52B3A6]"
                fullWidth
                onClick={onExportTsBundle}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'animations' && (
        <div className="space-y-6">
          <ExportPrimaryBanner
            title="Stop-Motion Sprite & Action Export"
            meta="style4-anim-v1"
            description={`Export ${activeClipName} or your full ${activeClipCount}-action sheet as transparent game sprite sheets, contact strips, or deterministic JSON.`}
            primaryLabel="Download Transparent Sprite Sheet (.png)"
            primarySublabel="Uniform frame grid for PixiJS, Phaser, Godot, or Unity"
            primaryIcon={ImageIcon}
            onPrimaryClick={onDownloadTransparentSpriteSheetPng}
            secondaryLabel="Contact sheet"
            onSecondaryClick={onDownloadSpriteStripPng}
          />

          <div className="pt-5 border-t border-white/[0.07] space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#F7F1E5]/90">
              Action Data &amp; Imports
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ExportActionTile
                title="Full Action Sheet (.json)"
                subtitle={`All ${activeClipCount} starter & saved clips`}
                icon={Film}
                accentClass="text-[#7DD4C8]"
                fullWidth
                highlighted
                onClick={onDownloadAllClipsJson}
              />
              <ExportActionTile
                title="Active Action JSON"
                subtitle={`Single clip · ${activeClipName}`}
                icon={FileJson}
                accentClass="text-[#52B3A6]"
                onClick={onDownloadActiveClipJson}
              />
              <ExportActionTile
                title="Copy Action JSON"
                subtitle="Clipboard-ready clip definition"
                icon={Copy}
                accentClass="text-[#E3B261]"
                onClick={onCopyActiveClipJson}
              />
            </div>

            <div className="pt-2">
              <input
                ref={animFileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleAnimFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => animFileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1213] hover:bg-[#152022] border border-dashed border-white/[0.18] hover:border-white/[0.3] text-[12px] font-medium text-[#8AE0D4] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Action or Sheet JSON</span>
              </button>
              {animImportError && (
                <p className="mt-2 text-[12px] text-[#F4A688]">{animImportError}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'system' && exportModules.length > 0 && (
        <SystemDeltaPanel
          domain="character"
          engineVersion={ENGINE_VERSION}
          targetRepoDir="src/puppets/style4-capsule-runtime"
          modules={exportModules}
          recentRevisionHints={PUPPET_RECENT_REVISION_HINTS}
          revisionTick={revisionTick}
          onExportSingleFile={(mod) => {
            onDownloadSingleSystemFile(mod.file);
            setRevisionTick((t) => t + 1);
            notify(`Exported ${mod.file}`);
          }}
          onExportDeltaZip={(files) => {
            onDownloadDeltaSystemZip(files);
            setRevisionTick((t) => t + 1);
            notify(`Exported ${files.length} updated files`);
          }}
          onExportFullUpdateZip={() => {
            onDownloadSystemUpdateZip();
            setRevisionTick((t) => t + 1);
            notify('Exported full puppet update (.zip)');
          }}
          onCopyUpdateGuide={onCopySystemUpdatePrompt}
          onStatusMessage={(msg) => {
            notify(msg);
            setRevisionTick((t) => t + 1);
          }}
        />
      )}

      {activeTab === 'import' && (
        <ExportImportPane
          heading="Import Character or Action File"
          description={
            <>
              Drop or paste a <span className="font-mono text-[#F7F1E5]/82">style4-capsule-v1</span>{' '}
              character preset or a{' '}
              <span className="font-mono text-[#F7F1E5]/82">style4-anim-v1</span> action sheet.
              Older character files default safely to Classic Bean.
            </>
          }
          dropzoneLabel="Drop Style 4 JSON here, or click to browse"
          dropzoneHint="Supports saved character presets and animation sheets (.json)"
          pastePlaceholder="Paste style4-capsule-v1 or style4-anim-v1 JSON here..."
          pasteAriaLabel="Paste Style 4 preset JSON"
          submitLabel="Import Pasted JSON"
          onImportText={(text) => {
            if (text.includes('"style4-anim-v1"')) {
              onImportAnimationsJson(text);
            } else {
              onImportJson(text);
            }
            onClose();
          }}
        />
      )}
    </ExportModalShell>
  );
}
