import { Check, Copy, FileText } from 'lucide-react';

interface TopBarProps {
  hasBrief: boolean;
  copiedFull: boolean;
  onCopyBrief: () => void;
  onLoadDefaultSample: () => void;
}

export function TopBar({
  hasBrief,
  copiedFull,
  onCopyBrief,
  onLoadDefaultSample,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#intake"
          className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
        >
          BriefReady
        </a>

        <nav
          aria-label="Workspace sections"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#intake"
            className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Client Intake
          </a>
          <a
            href="#section-requirements"
            className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Scope Review
          </a>
          <a
            href="#section-instructions"
            className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Recheck Steps
          </a>
          <a
            href="#section-question-image"
            className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Question Image
          </a>
        </nav>

        <div className="shrink-0">
          {hasBrief ? (
            <button
              type="button"
              onClick={onCopyBrief}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {copiedFull ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copied Brief</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Brief</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoadDefaultSample}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Load Sample</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
