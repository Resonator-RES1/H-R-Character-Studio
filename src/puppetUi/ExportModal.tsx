import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Code2,
  Copy,
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Package,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { getPuppetSystemUpdateManifest } from '../puppetEngine/puppetExport/runtimeBundle';

type ExportTab = 'character' | 'animations' | 'system' | 'import';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopyRigJson: () => void;
  onDownloadRigJson: () => void;
  onExportLayerMap: () => void;
  onDownloadSvg: () => void;
  onExportTsBundle: () => void;
  onDownloadRuntimeZip: () => void;
  onCopyIntegrationPrompt: () => void;
  onDownloadSystemUpdateZip: () => void;
  onCopySystemUpdatePrompt: () => void;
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function ExportModal({
  isOpen,
  onClose,
  onCopyRigJson,
  onDownloadRigJson,
  onExportLayerMap,
  onDownloadSvg,
  onExportTsBundle,
  onDownloadRuntimeZip,
  onCopyIntegrationPrompt,
  onDownloadSystemUpdateZip,
  onCopySystemUpdatePrompt,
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ExportTab>('character');
  const [importError, setImportError] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const systemManifest = useMemo(
    () => (isOpen ? getPuppetSystemUpdateManifest() : null),
    [isOpen]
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
      const text = String(reader.result ?? '');
      try {
        if (text.includes('"style4-anim-v1"')) {
          onImportAnimationsJson(text);
        } else {
          onImportJson(text);
        }
        onClose();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Invalid Style 4 JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAnimFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportAnimationsJson(String(reader.result ?? ''));
        onClose();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Invalid animation sheet JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteImport = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    try {
      if (pasteText.includes('"style4-anim-v1"')) {
        onImportAnimationsJson(pasteText);
      } else {
        onImportJson(pasteText);
      }
      setPasteText('');
      setShowPasteBox(false);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid Style 4 JSON.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#131D1E] border border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-white/[0.08] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="export-modal-title" className="text-sm font-semibold text-[#F7F1E5]">
                Save &amp; Share
              </h2>
              <p className="text-[11.5px] text-[#F7F1E5]/52 mt-0.5">
                Download your character, pictures, animations, or open a saved file
              </p>
            </div>
            <button
              type="button"
              aria-label="Close save dialog"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Save options"
            className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0A1112]"
          >
            {(
              [
                { id: 'character' as const, label: 'Character' },
                { id: 'animations' as const, label: 'Clips' },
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
                  onClick={() => {
                    setActiveTab(tab.id);
                    setImportError(null);
                  }}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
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
          {activeTab === 'character' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F7F1E5]">
                    Full Character Starter Kit
                  </span>
                  <span className="text-[11px] text-[#F7F1E5]/48">
                    Includes all looks
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDownloadRuntimeZip}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left transition-colors"
                >
                  <Package className="w-4 h-4 text-[#F7F1E5] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Download Complete Starter Kit (.zip)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/85">
                      Everything needed to use your characters in a game project
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onCopyIntegrationPrompt}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.09] text-xs font-medium text-[#8AE0D4] transition-colors"
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  Copy Setup Guide
                </button>
              </div>

              <div className="pt-4 border-t border-white/[0.07] space-y-2.5">
                <div className="text-xs font-semibold text-[#F7F1E5]">
                  Save This Character
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onDownloadSvg}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#E3B261] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">4-Angle Picture</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Crisp picture file (.svg)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onDownloadRigJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Backup File</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Re-open anytime (.json)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onCopyRigJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Copy className="w-4 h-4 text-[#D4603A] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Copy Settings</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Ready to paste</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onExportLayerMap}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <FileJson className="w-4 h-4 text-[#7DD4C8] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Part Order File</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Front-to-back list</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onExportTsBundle}
                    className="sm:col-span-2 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Code2 className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">
                        Code-Ready Character File
                      </div>
                      <div className="text-[11px] text-[#F7F1E5]/50">
                        For adding directly to a game project (.ts)
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'animations' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F7F1E5]">
                    Save Your Clips
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#F7F1E5]/58">
                  Save <span className="text-[#F7F1E5]/90 font-medium">{activeClipName}</span> as a
                  picture grid or download all {activeClipCount} clips together.
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onDownloadTransparentSpriteSheetPng}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-[#F7F1E5] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Picture Sheet, Clear Background (.png)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/85">
                      Every moment lined up cleanly in a grid
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onDownloadSpriteStripPng}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#162728] hover:bg-[#1E3536] border border-white/[0.1] text-left transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-[#E3B261] shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F1E5]">
                      Preview Cards Sheet (.png)
                    </div>
                    <div className="text-[11px] text-[#F7F1E5]/60">
                      Labeled cards for quick sharing and review
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onDownloadAllClipsJson}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] text-left transition-colors"
                >
                  <Film className="w-4 h-4 text-[#0B1213] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-[#0B1213]">
                      Save All {activeClipCount} Clips (.json)
                    </div>
                    <div className="text-[11px] text-[#0B1213]/80">
                      Every starter and custom clip in one backup file
                    </div>
                  </div>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onDownloadActiveClipJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#52B3A6] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">This Clip Only</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Save as file (.json)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onCopyActiveClipJson}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.08] text-left transition-colors"
                  >
                    <Copy className="w-4 h-4 text-[#E3B261] shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#F7F1E5]">Copy This Clip</div>
                      <div className="text-[11px] text-[#F7F1E5]/50">Ready to paste</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.07] space-y-2">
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
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-dashed border-white/20 text-xs font-medium text-[#8AE0D4] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Open Saved Clip File
                </button>
                {importError && <p className="text-xs text-[#F29A7C]">{importError}</p>}
              </div>
            </div>
          )}

          {activeTab === 'system' && systemManifest && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F7F1E5]">
                    Update Pack for Your Game
                  </span>
                  <span className="text-[11px] text-[#7DD4C8]">
                    v{systemManifest.engineVersion}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#F7F1E5]/60">
                  Downloads just the character system files so you can update your game without changing any of your saved characters.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onDownloadSystemUpdateZip}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] text-left transition-colors"
                >
                  <RefreshCw className="w-4 h-4 text-[#0B1213] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-[#0B1213]">
                      Download Game Update Pack (.zip)
                    </div>
                    <div className="text-[11px] text-[#0B1213]/80">
                      {systemManifest.modules.length} updated files + simple guide
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onCopySystemUpdatePrompt}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/[0.09] text-xs font-medium text-[#8AE0D4] transition-colors"
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  Copy Update Instructions
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.07] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-medium text-[#F7F1E5]/55">
                    Included Files
                  </span>
                </div>
                <ul className="divide-y divide-white/[0.06]">
                  {systemManifest.modules.map((mod) => (
                    <li key={mod.file} className="py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11.5px] text-[#F7F1E5] truncate">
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
                  Open a Saved File
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox((v) => !v);
                    setImportError(null);
                  }}
                  className="text-[11.5px] font-medium text-[#7DD4C8] hover:underline"
                >
                  {showPasteBox ? 'Pick a File Instead' : 'Paste Text'}
                </button>
              </div>
              <p className="text-xs text-[#F7F1E5]/55 leading-relaxed">
                Choose a saved character or clip file to load it right into the studio.
              </p>

              {showPasteBox ? (
                <form onSubmit={handlePasteImport} className="space-y-2.5">
                  <textarea
                    aria-label="Paste saved character or clip text"
                    rows={6}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your saved text here..."
                    className="w-full p-3 rounded-lg bg-[#0B1213] border border-white/12 text-[11px] text-[#F7F1E5] placeholder:text-[#F7F1E5]/35"
                  />
                  <button
                    type="submit"
                    disabled={!pasteText.trim()}
                    className="w-full py-2.5 rounded-lg bg-[#52B3A6] hover:bg-[#61C2B5] disabled:opacity-40 text-xs font-bold text-[#0B1213] transition-colors"
                  >
                    Load Pasted Character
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
                    className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-lg bg-[#0B1213] hover:bg-[#192627] border border-dashed border-white/20 text-xs font-medium text-[#F7F1E5]/85 transition-colors"
                  >
                    <Upload className="w-5 h-5 text-[#52B3A6]" />
                    <span>Choose Saved File (.json)</span>
                  </button>
                </>
              )}

              {importError && <p className="text-xs text-[#F29A7C]">{importError}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
