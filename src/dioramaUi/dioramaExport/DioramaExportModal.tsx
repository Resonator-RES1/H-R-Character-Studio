import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ClipboardList,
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
  X,
} from 'lucide-react';
import type { DioramaExportDomain } from './dioramaExportCore';
import { getDioramaSystemUpdateManifest } from './dioramaRuntimeBundle';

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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ExportTab>('asset');
  const [importError, setImportError] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [pasteText, setPasteText] = useState<string>('');

  const isRooms = domain === 'rooms';
  const domainNoun = isRooms ? 'Room' : 'Prop';
  const domainTitle = isRooms ? 'Buildings & Rooms' : 'Props & Assets';

  const systemManifest = useMemo(
    () => (isOpen ? getDioramaSystemUpdateManifest(domain) : null),
    [isOpen, domain]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
        onClose();
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : `Invalid ${domainNoun.toLowerCase()} JSON file.`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteImport = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    try {
      onImportJson(pasteText);
      setPasteText('');
      setShowPasteBox(false);
      onClose();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : `Invalid ${domainNoun.toLowerCase()} JSON.`
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diorama-export-modal-title"
      data-testid={`diorama-export-modal-${domain}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#131D1E] border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-white/[0.08] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="diorama-export-modal-title"
                className="text-sm font-semibold text-[#F7F1E5] truncate"
              >
                {domainTitle} Export Center
              </h2>
              <p className="text-[11.5px] text-[#F7F1E5]/55 mt-0.5 truncate">
                {assetLabel} · {assetSubtitle}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close export center"
              data-testid="diorama-export-close"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Export Center Sections"
            className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0A1112]"
          >
            {(
              [
                { id: 'asset' as const, label: domainNoun },
                { id: 'materials' as const, label: 'Materials' },
                { id: 'system' as const, label: 'Game Pack' },
                { id: 'import' as const, label: 'Open File' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`export-tab-${tab.id}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setImportError(null);
                  }}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D2E30] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto studio-scroll p-5">
          {activeTab === 'asset' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F7F1E5]">
                    Full {domainTitle} Starter Kit
                  </span>
                  <span className="text-[11px] text-[#F7F1E5]/48">
                    Core + preset + OBJ + swatches
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="export-download-starter-zip"
                  onClick={onDownloadStarterKitZip}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left transition-colors cursor-pointer"
                >
                  <Package className="w-4 h-4 text-[#F7F1E5] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Download Complete Starter Kit (.zip)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/85">
                      Includes self-contained diorama-core, active {domainNoun.toLowerCase()} preset, OBJ &amp; guide
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="export-copy-integration-guide"
                  onClick={onCopyIntegrationGuide}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.09] text-xs font-medium text-[#8AE0D4] transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  Copy Integration Guide
                </button>
              </div>

              <div className="pt-4 border-t border-white/[0.07] space-y-2.5">
                <div className="text-xs font-semibold text-[#F7F1E5]">
                  Export This {domainNoun}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="export-turnaround-png"
                    onClick={onDownloadTurnaroundPng}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Grid2x2 className="w-4 h-4 text-[#E3B261] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">4-Angle Sheet</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">SE / SW / NW / NE (.png)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="export-snapshot-png"
                    onClick={onDownloadSnapshotPng}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Stage Snapshot</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Framed preview (.png)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="export-transparent-png"
                    onClick={onDownloadTransparentPng}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-[#7DD4C8] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Clear Cutout</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Transparent PNG</div>
                    </div>
                  </button>

                  {onOpenCutoutCleanup && (
                    <button
                      type="button"
                      data-testid="export-cutout-cleanup"
                      onClick={() => {
                        onClose();
                        onOpenCutoutCleanup();
                      }}
                      className="sm:col-span-2 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-[#52B3A6]/35 text-left transition-colors cursor-pointer"
                    >
                      <Eraser className="w-4 h-4 text-[#7DD4C8] shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-[#F7F1E5]">
                          Cutout Cleanup &amp; Grounding
                        </div>
                        <div className="text-[11px] text-[#F7F1E5]/55">
                          Remove #FFFFFF inner holes, Erase Hole tool, protect #F7F1E5 &amp; anchor y = 0
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="export-obj-mesh"
                    onClick={onDownloadObjMesh}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Box className="w-4 h-4 text-[#D4603A] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">3D Geometry</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Wavefront mesh (.obj)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="export-config-json"
                    onClick={onDownloadConfigJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Backup Config</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Re-open anytime (.json)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="export-copy-config-json"
                    onClick={onCopyConfigJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-[#E3B261] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Copy Config JSON</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Ready to paste</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="export-ts-preset"
                    onClick={onDownloadTsPreset}
                    className="sm:col-span-2 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                  >
                    <Code2 className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">
                        Code-Ready {domainNoun} Preset (.ts)
                      </div>
                      <div className="text-[11px] text-[#F7F1E5]/50">
                        Typed TypeScript config + Blueprint overrides for direct game import
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'materials' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-[#0B1415] border border-white/[0.08] px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F7F1E5] truncate">
                    {activePackName}
                  </div>
                  <div className="text-[11px] text-[#F7F1E5]/55 mt-0.5">
                    {slotCount} Blueprint slots ·{' '}
                    {modifiedSlotCount > 0
                      ? `${modifiedSlotCount} customized`
                      : 'Default archetype finishes'}
                  </div>
                </div>
                <Palette className="w-4 h-4 text-[#E3B261] shrink-0" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="export-blueprint-overrides-json"
                  onClick={onDownloadBlueprintOverridesJson}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left transition-colors cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-[#F7F1E5] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Download Blueprint Material Overrides (.json)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/85">
                      Per-slot swatch bindings and procedural finish tweaks for {assetLabel}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="export-copy-blueprint-overrides"
                  onClick={onCopyBlueprintOverridesJson}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.09] text-xs font-medium text-[#8AE0D4] transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  Copy Blueprint Overrides JSON
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.07] space-y-2">
                <div className="text-xs font-semibold text-[#F7F1E5]">
                  Pack &amp; Catalog Manifests
                </div>
                <button
                  type="button"
                  data-testid="export-style-pack-json"
                  onClick={onDownloadStylePackJson}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-[#E3B261] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Active Style Pack Swatches (.json)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/55">
                      All 16 swatches from {activePackName} with live studio tuning baked in
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="export-catalog-manifest-json"
                  onClick={onDownloadCatalogManifestJson}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors cursor-pointer"
                >
                  <FileJson className="w-4 h-4 text-[#52B3A6] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Full {domainTitle} Catalog (.json)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/55">
                      {catalogCountLabel}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'system' && systemManifest && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F7F1E5]">
                    {domainTitle} Engine Update Pack
                  </span>
                  <span className="text-[11px] text-[#7DD4C8] font-mono">
                    {systemManifest.engineVersion}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#F7F1E5]/60">
                  Downloads the isolated <code className="text-[#9CD4CC]">diorama-core/</code>{' '}
                  modules and CRC-32 checksum manifest so you can update your main game engine
                  without overwriting saved layouts or custom presets.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  data-testid="export-download-system-update-zip"
                  onClick={onDownloadSystemUpdateZip}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] text-left transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-[#0B1213] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-[#0B1213]">
                      Download Core Engine Update (.zip)
                    </div>
                    <div className="text-[11px] text-[#0B1213]/80">
                      {systemManifest.modules.length} modules ({formatBytes(systemManifest.totalBytes)}) + CRC-32 manifest
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="export-copy-update-guide"
                  onClick={onCopySystemUpdateGuide}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.09] text-xs font-medium text-[#8AE0D4] transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  Copy Update Instructions
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.07] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-medium text-[#F7F1E5]/55">
                    Included Core Modules ({systemManifest.modules.length})
                  </span>
                  <span className="text-[10.5px] font-mono text-[#F7F1E5]/42">
                    {formatBytes(systemManifest.totalBytes)}
                  </span>
                </div>
                <ul className="divide-y divide-white/[0.06]">
                  {systemManifest.modules.map((mod) => (
                    <li key={mod.file} className="py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-mono text-[#F7F1E5] truncate">
                          {mod.file}
                        </div>
                        <div className="text-[11px] text-[#F7F1E5]/48 truncate">{mod.role}</div>
                      </div>
                      <span className="text-[10.5px] tabular-nums text-[#F7F1E5]/45 shrink-0 pt-0.5">
                        {formatBytes(mod.bytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F7F1E5]">
                  Open Saved {domainNoun} File
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox((v) => !v);
                    setImportError(null);
                  }}
                  className="text-[11.5px] font-medium text-[#7DD4C8] hover:underline cursor-pointer"
                >
                  {showPasteBox ? 'Pick a File Instead' : 'Paste JSON'}
                </button>
              </div>
              <p className="text-xs text-[#F7F1E5]/55 leading-relaxed">
                Load a previously exported {domainNoun.toLowerCase()} config or Blueprint material
                overrides file (.json) directly into the workbench.
              </p>

              {showPasteBox ? (
                <form onSubmit={handlePasteImport} className="space-y-2.5">
                  <textarea
                    aria-label={`Paste saved ${domainNoun.toLowerCase()} JSON`}
                    data-testid="export-import-textarea"
                    rows={6}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`Paste exported ${domainNoun.toLowerCase()} or Blueprint JSON here...`}
                    className="w-full p-3 rounded-lg bg-[#0B1213] border border-white/12 text-[11px] font-mono text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
                  />
                  <button
                    type="submit"
                    data-testid="export-import-submit"
                    disabled={!pasteText.trim()}
                    className="w-full py-2.5 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] disabled:opacity-40 text-xs font-bold text-[#0B1213] transition-colors cursor-pointer"
                  >
                    Load Pasted {domainNoun} Config
                  </button>
                </form>
              ) : (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-lg bg-[#0B1213] hover:bg-[#192627] border border-dashed border-white/20 text-xs font-medium text-[#F7F1E5]/85 transition-colors cursor-pointer"
                  >
                    <Upload className="w-5 h-5 text-[#52B3A6]" />
                    <span>Choose Saved {domainNoun} File (.json)</span>
                  </button>
                </>
              )}

              {importError && (
                <p data-testid="export-import-error" className="text-xs text-[#F29A7C]">
                  {importError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
