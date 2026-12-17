import React, { useEffect, useRef, useState } from 'react';
import { Code2, Copy, Download, FileJson, Upload, X } from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopyRigJson: () => void;
  onExportLayerMap: () => void;
  onDownloadSvg: () => void;
  onExportTsBundle: () => void;
  onImportJson: (jsonText: string) => void;
}

export function ExportModal({
  isOpen,
  onClose,
  onCopyRigJson,
  onExportLayerMap,
  onDownloadSvg,
  onExportTsBundle,
  onImportJson,
}: ExportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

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
        setImportError(err instanceof Error ? err.message : 'Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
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
        className="w-full max-w-md rounded-xl bg-[#131D1E] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 id="export-modal-title" className="text-sm font-semibold text-[#F7F1E5]">
              Export &amp; Import Puppet
            </h2>
            <p className="text-[11px] text-[#F7F1E5]/50">
              Download pure-vector sheets or portable rig data
            </p>
          </div>
          <button
            type="button"
            aria-label="Close export modal"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onDownloadSvg}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left text-xs font-semibold text-[#F7F1E5] transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <div>
                <div>Vector SVG Sheet</div>
                <div className="text-[10.5px] font-normal text-[#F7F1E5]/80">
                  4-way turnaround .svg
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onCopyRigJson}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/10 text-left text-xs font-semibold text-[#F7F1E5] transition-colors"
            >
              <Copy className="w-4 h-4 text-[#52B3A6] shrink-0" />
              <div>
                <div>Copy Rig JSON</div>
                <div className="text-[10.5px] font-normal text-[#F7F1E5]/55">
                  Skin, pose &amp; rig data
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onExportLayerMap}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/10 text-left text-xs font-semibold text-[#F7F1E5] transition-colors"
            >
              <FileJson className="w-4 h-4 text-[#E3B261] shrink-0" />
              <div>
                <div>Layer Depth Map</div>
                <div className="text-[10.5px] font-normal text-[#F7F1E5]/55">
                  23-layer Z-order .json
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onExportTsBundle}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-white/10 text-left text-xs font-semibold text-[#F7F1E5] transition-colors"
            >
              <Code2 className="w-4 h-4 text-[#7DD4C8] shrink-0" />
              <div>
                <div>TypeScript Bundle</div>
                <div className="text-[10.5px] font-normal text-[#F7F1E5]/55">
                  Ready-to-import .ts
                </div>
              </div>
            </button>
          </div>

          <div className="pt-3 border-t border-white/[0.08] space-y-2">
            <div className="text-xs font-medium text-[#F7F1E5]/75">Import Character JSON</div>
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
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0E1617] hover:bg-[#192627] border border-dashed border-white/20 text-xs font-medium text-[#F7F1E5]/85 transition-colors"
            >
              <Upload className="w-4 h-4 text-[#52B3A6]" />
              Load Saved Rig JSON File
            </button>
            {importError && <p className="text-xs text-[#F29A7C]">{importError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
