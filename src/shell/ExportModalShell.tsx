import React, { useEffect, useRef, useState } from 'react';
import { ClipboardList, Download, Upload, X } from 'lucide-react';

export interface ExportNavTab<T extends string = string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Quiet unboxed numeric indicator (e.g. pending updated files count) */
  count?: number;
  testId?: string;
}

export interface ExportModalShellProps<T extends string> {
  isOpen: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  assetLabel: string;
  assetSubtitle?: string;
  tabs: readonly ExportNavTab<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  /** Optional inline toast/status line rendered calmly in the sidebar/footer */
  statusMessage?: string | null;
  modalTestId?: string;
  closeTestId?: string;
  /** When true, body pane uses flex-col without outer padding scroll so children own internal scroll */
  fillBody?: boolean;
  children: React.ReactNode;
}

export function ExportModalShell<T extends string>({
  isOpen,
  onClose,
  titleId,
  title,
  assetLabel,
  assetSubtitle,
  tabs,
  activeTab,
  onSelectTab,
  statusMessage,
  modalTestId,
  closeTestId,
  fillBody = false,
  children,
}: ExportModalShellProps<T>) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid={modalTestId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl h-[min(640px,88vh)] rounded-xl bg-[#111B1C] border border-white/[0.11] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col sm:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation Rail (desktop) / Compact Top Header (mobile) */}
        <aside className="shrink-0 sm:w-[208px] bg-[#0B1213] border-b sm:border-b-0 sm:border-r border-white/[0.08] flex flex-col">
          <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-2 sm:block">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-[13.5px] font-semibold text-[#F7F1E5] leading-snug tracking-tight"
              >
                {title}
              </h2>
              <div className="mt-1.5 min-w-0">
                <div className="text-[12px] font-medium text-[#F7F1E5]/88 truncate">
                  {assetLabel}
                </div>
                {assetSubtitle && (
                  <div className="text-[11px] text-[#F7F1E5]/48 truncate mt-0.5 tabular-nums">
                    {assetSubtitle}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              aria-label="Close export modal"
              data-testid={closeTestId}
              onClick={onClose}
              className="sm:hidden p-1.5 rounded-md text-[#F7F1E5]/60 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav
            role="tablist"
            aria-label="Export sections"
            className="px-2.5 pb-2.5 sm:px-3 sm:pt-2 sm:pb-4 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-visible"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={tab.testId}
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[#19282A] text-[#F7F1E5]'
                      : 'text-[#F7F1E5]/58 hover:text-[#F7F1E5]/90 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#7DD4C8]' : 'text-[#F7F1E5]/42'
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        active ? 'text-[#7DD4C8]' : 'text-[#E8BE6A]/90'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {statusMessage && (
            <div className="hidden sm:block mt-auto px-4 py-3 border-t border-white/[0.07] text-[11px] leading-snug text-[#7DD4C8]">
              {statusMessage}
            </div>
          )}
        </aside>

        {/* Right Main Content Area */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col">
          {/* Minimal desktop top close bar */}
          <div className="hidden sm:flex shrink-0 items-center justify-between px-6 pt-4 pb-3 border-b border-white/[0.06]">
            <div className="text-[12px] font-medium text-[#F7F1E5]/55">
              {tabs.find((t) => t.id === activeTab)?.label}
            </div>
            <button
              type="button"
              aria-label="Close export modal"
              data-testid={closeTestId}
              onClick={onClose}
              className="p-1.5 -mr-1.5 rounded-md text-[#F7F1E5]/55 hover:text-[#F7F1E5] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {fillBody ? (
            <div className="flex-1 min-h-0 flex flex-col">{children}</div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-5 sm:px-6 py-5">
              {children}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export interface ExportPrimaryBannerProps {
  title: string;
  description: string;
  meta?: string;
  primaryLabel: string;
  primarySublabel: string;
  primaryIcon: React.ComponentType<{ className?: string }>;
  onPrimaryClick: () => void;
  primaryTestId?: string;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
  secondaryTestId?: string;
}

export const ExportPrimaryBanner: React.FC<ExportPrimaryBannerProps> = ({
  title,
  description,
  meta,
  primaryLabel,
  primarySublabel,
  primaryIcon: Icon,
  onPrimaryClick,
  primaryTestId,
  secondaryLabel,
  onSecondaryClick,
  secondaryTestId,
}) => (
  <div className="space-y-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-[14px] font-semibold text-[#F7F1E5] tracking-tight">{title}</h3>
      {meta && (
        <span className="text-[11px] font-mono text-[#F7F1E5]/45 tabular-nums">{meta}</span>
      )}
    </div>
    <p className="text-[12.5px] leading-relaxed text-[#F7F1E5]/60 max-w-[60ch]">{description}</p>
    <div className="flex flex-wrap items-stretch gap-2 pt-0.5">
      <button
        type="button"
        data-testid={primaryTestId}
        onClick={onPrimaryClick}
        className="flex-1 min-w-[220px] flex items-center gap-3 px-4 py-3 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] text-left transition-colors cursor-pointer"
      >
        <Icon className="w-4 h-4 text-[#F7F1E5] shrink-0" />
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[#F7F1E5] truncate">{primaryLabel}</div>
          <div className="text-[11px] text-[#F7F1E5]/85 truncate">{primarySublabel}</div>
        </div>
      </button>

      {secondaryLabel && onSecondaryClick && (
        <button
          type="button"
          data-testid={secondaryTestId}
          onClick={onSecondaryClick}
          className="px-4 py-2.5 rounded-lg bg-[#162325] hover:bg-[#1E2E30] border border-white/[0.09] text-[12px] font-medium text-[#8AE0D4] flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <ClipboardList className="w-3.5 h-3.5 shrink-0" />
          <span>{secondaryLabel}</span>
        </button>
      )}
    </div>
  </div>
);

export interface ExportActionTileProps {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass?: string;
  onClick: () => void;
  testId?: string;
  fullWidth?: boolean;
  highlighted?: boolean;
}

export const ExportActionTile: React.FC<ExportActionTileProps> = ({
  title,
  subtitle,
  icon: Icon,
  accentClass = 'text-[#7DD4C8]',
  onClick,
  testId,
  fullWidth = false,
  highlighted = false,
}) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    className={`group flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg bg-[#141F21] hover:bg-[#1A292B] border text-left transition-colors cursor-pointer min-h-[60px] ${
      highlighted ? 'border-[#52B3A6]/40 hover:border-[#52B3A6]/65' : 'border-white/[0.08] hover:border-white/[0.16]'
    } ${fullWidth ? 'sm:col-span-2' : ''}`}
  >
    <div className="flex items-center gap-3 min-w-0">
      <Icon className={`w-4 h-4 shrink-0 ${accentClass}`} />
      <div className="min-w-0">
        <div className="text-[12.5px] font-medium text-[#F7F1E5] truncate">{title}</div>
        <div className="text-[11px] text-[#F7F1E5]/52 truncate mt-0.5">{subtitle}</div>
      </div>
    </div>
    <Download className="w-3.5 h-3.5 text-[#F7F1E5]/25 group-hover:text-[#F7F1E5]/70 transition-colors shrink-0" />
  </button>
);

export interface ExportImportPaneProps {
  heading: string;
  description: React.ReactNode;
  dropzoneLabel: string;
  dropzoneHint: string;
  pastePlaceholder: string;
  pasteAriaLabel: string;
  submitLabel: string;
  onImportText: (text: string) => void;
  textareaTestId?: string;
  submitTestId?: string;
  errorTestId?: string;
}

export const ExportImportPane: React.FC<ExportImportPaneProps> = ({
  heading,
  description,
  dropzoneLabel,
  dropzoneHint,
  pastePlaceholder,
  pasteAriaLabel,
  submitLabel,
  onImportText,
  textareaTestId,
  submitTestId,
  errorTestId,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runImport = (text: string) => {
    setError(null);
    try {
      onImportText(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON file.');
    }
  };

  const readFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => runImport(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-semibold text-[#F7F1E5] tracking-tight">{heading}</h3>
          <p className="text-[12px] text-[#F7F1E5]/58 leading-relaxed mt-1 max-w-[56ch]">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1213] shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowPaste(false);
              setError(null);
            }}
            className={`px-3 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              !showPaste
                ? 'bg-[#19282A] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Upload File
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPaste(true);
              setError(null);
            }}
            className={`px-3 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              showPaste
                ? 'bg-[#19282A] text-[#F7F1E5]'
                : 'text-[#F7F1E5]/55 hover:text-[#F7F1E5]'
            }`}
          >
            Paste JSON
          </button>
        </div>
      </div>

      {showPaste ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runImport(pasteText);
            setPasteText('');
          }}
          className="space-y-3"
        >
          <textarea
            aria-label={pasteAriaLabel}
            data-testid={textareaTestId}
            rows={10}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={pastePlaceholder}
            className="w-full p-3.5 rounded-lg bg-[#0B1213] border border-white/[0.12] font-mono text-[11.5px] leading-relaxed text-[#F7F1E5] placeholder:text-[#F7F1E5]/32 focus:outline-none focus:border-[#52B3A6]"
          />
          <button
            type="submit"
            data-testid={submitTestId}
            disabled={!pasteText.trim()}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#D4603A] hover:bg-[#DF6D47] disabled:opacity-40 text-[12px] font-semibold text-[#F7F1E5] transition-colors cursor-pointer"
          >
            {submitLabel}
          </button>
        </form>
      ) : (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              readFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              readFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={`w-full flex flex-col items-center justify-center gap-2.5 py-14 px-6 rounded-xl border border-dashed text-center transition-colors cursor-pointer ${
              isDragging
                ? 'bg-[#2D9C94]/14 border-[#52B3A6] text-[#F7F1E5]'
                : 'bg-[#0B1213] hover:bg-[#10191A] border-white/[0.18] hover:border-white/[0.3] text-[#F7F1E5]/85'
            }`}
          >
            <Upload className={`w-5 h-5 ${isDragging ? 'text-[#7DD4C8]' : 'text-[#52B3A6]'}`} />
            <div className="text-[13px] font-medium">{dropzoneLabel}</div>
            <div className="text-[11.5px] text-[#F7F1E5]/48">{dropzoneHint}</div>
          </button>
        </>
      )}

      {error && (
        <p
          data-testid={errorTestId}
          className="text-[12px] text-[#F4A688] bg-[#C85A3A]/12 border border-[#C85A3A]/30 rounded-lg px-3.5 py-2.5"
        >
          {error}
        </p>
      )}
    </div>
  );
};
