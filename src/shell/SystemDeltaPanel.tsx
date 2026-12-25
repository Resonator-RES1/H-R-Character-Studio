import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCode2,
  FolderArchive,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import {
  computeExportDelta,
  getFileBasename,
  loadExportBaseline,
  parseHostSystemUpdateManifest,
  saveFullExportBaseline,
  type ExportDomainKey,
  type ExportModuleRecord,
  type ModuleDeltaEntry,
  type ParsedHostManifest,
  type RecentRevisionHint,
} from './exportDelta';

export interface SystemDeltaPanelProps {
  domain: ExportDomainKey;
  engineVersion: string;
  targetRepoDir: string;
  modules: readonly ExportModuleRecord[];
  recentRevisionHints?: Readonly<Record<string, RecentRevisionHint>>;
  /** Increment to force re-reading localStorage ledger after an external full export */
  revisionTick?: number;
  onExportSingleFile: (mod: ExportModuleRecord) => void;
  onExportDeltaZip: (selectedFiles: string[]) => void;
  onExportFullUpdateZip: () => void;
  onCopyUpdateGuide?: () => void;
  onStatusMessage?: (msg: string) => void;
  fullUpdateTestId?: string;
  copyGuideTestId?: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export const SystemDeltaPanel: React.FC<SystemDeltaPanelProps> = ({
  domain,
  engineVersion,
  targetRepoDir,
  modules,
  recentRevisionHints,
  revisionTick = 0,
  onExportSingleFile,
  onExportDeltaZip,
  onExportFullUpdateZip,
  onCopyUpdateGuide,
  onStatusMessage,
  fullUpdateTestId,
  copyGuideTestId,
}) => {
  const [localTick, setLocalTick] = useState(0);
  const [hostManifest, setHostManifest] = useState<ParsedHostManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [showOnlyUpdated, setShowOnlyUpdated] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storedBaseline = useMemo(
    () => loadExportBaseline(domain),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [domain, revisionTick, localTick]
  );

  const report = useMemo(
    () =>
      computeExportDelta(domain, modules, {
        hostManifest,
        storedBaseline,
        recentRevisionHints,
      }),
    [domain, hostManifest, modules, recentRevisionHints, storedBaseline]
  );

  // Sync default selection to all detected updated files whenever baseline/manifest changes
  useEffect(() => {
    const updated = report.entries
      .filter((e) => e.status !== 'unchanged')
      .map((e) => e.file);
    setSelectedFiles(new Set(updated));
    setShowOnlyUpdated(updated.length > 0);
  }, [report.detectionSource, report.updatedCount, report.baselineTimestamp, domain]);

  const visibleEntries = useMemo(() => {
    const base =
      showOnlyUpdated && report.updatedCount > 0
        ? report.entries.filter((e) => e.status !== 'unchanged')
        : report.entries;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (e) =>
        e.file.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        (e.changeReason ?? '').toLowerCase().includes(q)
    );
  }, [report.entries, report.updatedCount, searchQuery, showOnlyUpdated]);

  const selectedEntries = useMemo(
    () => report.entries.filter((e) => selectedFiles.has(e.file)),
    [report.entries, selectedFiles]
  );

  const totalAllBytes = useMemo(
    () => modules.reduce((sum, m) => sum + m.bytes, 0),
    [modules]
  );

  const selectedBytes = useMemo(
    () => selectedEntries.reduce((sum, e) => sum + e.bytes, 0),
    [selectedEntries]
  );

  const allVisibleSelected =
    visibleEntries.length > 0 && visibleEntries.every((e) => selectedFiles.has(e.file));

  const toggleFile = (file: string) => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(file)) next.delete(file);
      else next.add(file);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedFiles((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const e of visibleEntries) next.delete(e.file);
      } else {
        for (const e of visibleEntries) next.add(e.file);
      }
      return next;
    });
  };

  const handleUploadHostManifest = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseHostSystemUpdateManifest(String(reader.result ?? ''));
        setHostManifest(parsed);
        setManifestError(null);
        onStatusMessage?.(
          `Diffed against host manifest (${parsed.fileCount} files)`
        );
      } catch (err) {
        setManifestError(err instanceof Error ? err.message : 'Could not parse manifest.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleMarkSynced = () => {
    saveFullExportBaseline(domain, modules, engineVersion);
    setHostManifest(null);
    setManifestError(null);
    setLocalTick((t) => t + 1);
    onStatusMessage?.(`Marked all ${modules.length} files as synced`);
  };

  const handlePrimaryDeltaExport = () => {
    if (selectedEntries.length === 1) {
      onExportSingleFile(selectedEntries[0]);
      setLocalTick((t) => t + 1);
      return;
    }
    if (selectedEntries.length > 1) {
      onExportDeltaZip(selectedEntries.map((e) => e.file));
      setLocalTick((t) => t + 1);
      return;
    }
    onExportFullUpdateZip();
    setLocalTick((t) => t + 1);
  };

  const handleRowSingleDownload = (entry: ModuleDeltaEntry) => {
    onExportSingleFile(entry);
    setLocalTick((t) => t + 1);
  };

  const handleFullUpdateClick = () => {
    onExportFullUpdateZip();
    setLocalTick((t) => t + 1);
  };

  const singleTarget = selectedEntries.length === 1 ? selectedEntries[0] : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Summary Header & Controls */}
      <div className="shrink-0 px-5 sm:px-6 pt-4 pb-3 border-b border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {report.updatedCount > 0 ? (
                <RefreshCw className="w-4 h-4 text-[#E8BE6A] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#7DD4C8] shrink-0" />
              )}
              <h3 className="text-[14px] font-semibold text-[#F7F1E5] tracking-tight">
                {report.updatedCount > 0
                  ? `${report.updatedCount} updated file${report.updatedCount === 1 ? '' : 's'} detected`
                  : 'All engine files are synced'}
              </h3>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#F7F1E5]/52 tabular-nums">
              <span>{report.baselineLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#F7F1E5]/68">{targetRepoDir}/</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{engineVersion}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleUploadHostManifest}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md bg-[#141F21] hover:bg-[#1B2B2D] border border-white/[0.09] text-[11.5px] font-medium text-[#F7F1E5]/82 flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              title="Load SYSTEM_UPDATE.json from your main game repo to diff exact CRC-32 checksums"
            >
              <Upload className="w-3.5 h-3.5 text-[#7DD4C8]" />
              <span>Compare manifest</span>
            </button>

            {hostManifest ? (
              <button
                type="button"
                onClick={() => setHostManifest(null)}
                className="px-2.5 py-1.5 rounded-md bg-[#141F21] hover:bg-[#1B2B2D] border border-white/[0.09] text-[11.5px] font-medium text-[#F7F1E5]/70 flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear diff</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleMarkSynced}
                className="px-2.5 py-1.5 rounded-md text-[11.5px] font-medium text-[#F7F1E5]/58 hover:text-[#F7F1E5] hover:bg-white/[0.06] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                title="Record current file checksums as already synced in your main game"
              >
                <Check className="w-3.5 h-3.5 text-[#7DD4C8]" />
                <span>Mark synced</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter + Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1213] shrink-0">
            <button
              type="button"
              onClick={() => setShowOnlyUpdated(true)}
              disabled={report.updatedCount === 0}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                showOnlyUpdated && report.updatedCount > 0
                  ? 'bg-[#19282A] text-[#F7F1E5]'
                  : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
              }`}
            >
              Updated <span className="font-mono tabular-nums text-[#E8BE6A] ml-0.5">{report.updatedCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowOnlyUpdated(false)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                !showOnlyUpdated || report.updatedCount === 0
                  ? 'bg-[#19282A] text-[#F7F1E5]'
                  : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
              }`}
            >
              All files <span className="font-mono tabular-nums text-[#F7F1E5]/50 ml-0.5">{report.totalModules}</span>
            </button>
          </div>

          <div className="relative flex-1 min-w-[180px] max-w-[260px]">
            <Search className="w-3.5 h-3.5 text-[#F7F1E5]/38 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter modules..."
              aria-label="Filter engine modules"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B1213] border border-white/[0.08] text-[12px] text-[#F7F1E5] placeholder:text-[#F7F1E5]/35 focus:outline-none focus:border-[#52B3A6]"
            />
          </div>
        </div>

        {manifestError && (
          <div className="text-[11.5px] text-[#F4A688] bg-[#C85A3A]/12 border border-[#C85A3A]/30 rounded-lg px-3 py-2">
            {manifestError}
          </div>
        )}
      </div>

      {/* Scrollable Module Table */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
        {/* Sticky Table Header */}
        <div className="sticky top-0 z-10 px-5 sm:px-6 py-2 bg-[#111B1C]/95 backdrop-blur-xs border-b border-white/[0.06] flex items-center gap-3 text-[11px] font-medium text-[#F7F1E5]/45">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAllVisible}
            aria-label="Select all visible modules"
            className="w-3.5 h-3.5 rounded accent-[#52B3A6] cursor-pointer shrink-0"
          />
          <span className="flex-1 min-w-0">Module</span>
          <span className="w-[62px] shrink-0 hidden sm:inline">Status</span>
          <span className="w-[58px] shrink-0 text-right hidden sm:inline">Size</span>
          <span className="w-[34px] shrink-0 text-right" aria-hidden="true" />
        </div>

        {visibleEntries.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <div className="text-[12.5px] font-medium text-[#F7F1E5]/75">
              No modules match "{searchQuery}"
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[11.5px] font-medium text-[#7DD4C8] hover:underline cursor-pointer"
            >
              Clear filter
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {visibleEntries.map((entry) => {
              const isChecked = selectedFiles.has(entry.file);
              const statusLabel =
                entry.status === 'added'
                  ? 'New'
                  : entry.status === 'modified'
                    ? 'Updated'
                    : 'Synced';
              const statusClass =
                entry.status === 'added'
                  ? 'text-[#7DD4C8]'
                  : entry.status === 'modified'
                    ? 'text-[#E8BE6A]'
                    : 'text-[#F7F1E5]/38';

              return (
                <div
                  key={entry.file}
                  className={`px-5 sm:px-6 py-2.5 flex items-center gap-3 transition-colors ${
                    isChecked ? 'bg-[#52B3A6]/[0.07]' : 'hover:bg-white/[0.025]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleFile(entry.file)}
                    aria-label={`Select ${entry.file}`}
                    className="w-3.5 h-3.5 rounded accent-[#52B3A6] cursor-pointer shrink-0"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[12px] text-[#F7F1E5] truncate">
                      {entry.file}
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/48 truncate mt-0.5">
                      {entry.changeReason ?? entry.role}
                    </div>
                  </div>

                  <span
                    className={`w-[62px] shrink-0 text-[11px] font-medium hidden sm:inline ${statusClass}`}
                  >
                    {statusLabel}
                  </span>

                  <span className="w-[58px] shrink-0 text-right font-mono text-[11px] tabular-nums text-[#F7F1E5]/45 hidden sm:inline">
                    {formatSize(entry.bytes)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleRowSingleDownload(entry)}
                    className="w-[34px] h-[30px] rounded-md flex items-center justify-center text-[#F7F1E5]/52 hover:text-[#7DD4C8] hover:bg-[#52B3A6]/15 shrink-0 transition-colors cursor-pointer"
                    title={`Download ${getFileBasename(entry.file)}`}
                    aria-label={`Download ${getFileBasename(entry.file)}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Anchored Footer Action Bar */}
      <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-[#0D1516] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-[11.5px] text-[#F7F1E5]/52 tabular-nums">
          {selectedEntries.length > 0 ? (
            <>
              <span className="text-[#F7F1E5]/88 font-medium">
                {selectedEntries.length} selected
              </span>
              <span aria-hidden="true"> · </span>
              <span>{formatSize(selectedBytes)}</span>
            </>
          ) : (
            <>
              <span>{report.totalModules} modules</span>
              <span aria-hidden="true"> · </span>
              <span>{formatSize(totalAllBytes)}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onCopyUpdateGuide && (
            <button
              type="button"
              data-testid={copyGuideTestId}
              onClick={onCopyUpdateGuide}
              className="px-3 py-2 rounded-lg text-[12px] font-medium text-[#F7F1E5]/70 hover:text-[#F7F1E5] hover:bg-white/[0.06] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Copy guide</span>
            </button>
          )}

          {selectedEntries.length > 0 && (
            <button
              type="button"
              data-testid={fullUpdateTestId}
              onClick={handleFullUpdateClick}
              className="px-3 py-2 rounded-lg bg-[#162325] hover:bg-[#1E2E30] border border-white/[0.09] text-[12px] font-medium text-[#F7F1E5]/90 whitespace-nowrap transition-colors cursor-pointer"
            >
              Full pack ({report.totalModules})
            </button>
          )}

          {singleTarget ? (
            <button
              type="button"
              onClick={handlePrimaryDeltaExport}
              className="px-4 py-2 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-[12px] font-semibold text-[#F7F1E5] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 shrink-0" />
              <span>Export {getFileBasename(singleTarget.file)}</span>
            </button>
          ) : selectedEntries.length > 1 ? (
            <button
              type="button"
              onClick={handlePrimaryDeltaExport}
              className="px-4 py-2 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-[12px] font-semibold text-[#F7F1E5] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <FolderArchive className="w-3.5 h-3.5 shrink-0" />
              <span>Export {selectedEntries.length} files (.zip)</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid={fullUpdateTestId}
              onClick={handleFullUpdateClick}
              className="px-4 py-2 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-[12px] font-semibold text-[#F7F1E5] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <FolderArchive className="w-3.5 h-3.5 shrink-0" />
              <span>Export full update (.zip)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
