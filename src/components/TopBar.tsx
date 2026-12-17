import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Check, CheckCircle2, Copy } from 'lucide-react';

export type NavSectionId =
  | 'intake'
  | 'section-scope-review'
  | 'example-use'
  | 'section-instructions'
  | 'section-question-image';

interface TopBarProps {
  activeView: 'intake' | 'example';
  hasBrief: boolean;
  copiedFull: boolean;
  activeSection: NavSectionId;
  availableRounds: number[];
  activeRound: number;
  onSelectSection: (section: NavSectionId) => void;
  onSelectRound: (round: number) => void;
  onCopyBrief: () => void;
}

const NAV_TABS: Array<{ id: NavSectionId; label: string }> = [
  { id: 'intake', label: 'Client Intake' },
  { id: 'section-scope-review', label: 'Scope Review' },
  { id: 'section-instructions', label: 'Recheck Steps' },
  { id: 'section-question-image', label: 'Question Image' },
];

const BRIEFREADY_LOGO_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-17_at_8.28.34_PM_00dcff8d.jpeg';

function BriefReadyLogoMark() {
  return (
    <img
      src={BRIEFREADY_LOGO_SRC}
      alt="BriefReady logo"
      referrerPolicy="no-referrer"
      className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg object-contain p-0.5 bg-black border border-[#E5E7EB] dark:border-[#1E293B] shadow-2xs shrink-0"
    />
  );
}

export function TopBar({
  activeView,
  hasBrief,
  copiedFull,
  activeSection,
  availableRounds,
  activeRound,
  onSelectSection,
  onSelectRound,
  onCopyBrief,
}: TopBarProps) {
  function renderTabButtons(mobile = false) {
    return NAV_TABS.map((tab) => {
      const isActive = activeSection === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectSection(tab.id)}
          aria-current={isActive ? 'page' : undefined}
          className={`${
            mobile ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs'
          } font-medium rounded-full transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation ${
            isActive
              ? 'bg-white text-slate-950 shadow-xs'
              : 'text-slate-200 hover:text-white hover:bg-white/10'
          }`}
        >
          {tab.label}
        </button>
      );
    });
  }

  function renderRoundButtons(compact = false) {
    return (
      <AnimatePresence initial={false}>
        {availableRounds.map((roundNum) => {
          const isCurrent = activeRound === roundNum;
          const isFinalConfirmed = roundNum >= 3;
          return (
            <motion.button
              key={`${activeView}-round-${roundNum}`}
              type="button"
              initial={{ opacity: 0, y: -8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.92 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => onSelectRound(roundNum)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`pointer-events-auto inline-flex items-center justify-center gap-1.5 ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'min-w-[98px] px-3 py-1.5 text-xs'
              } font-semibold rounded-lg border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                isCurrent
                  ? isFinalConfirmed
                    ? 'border-emerald-400 bg-emerald-600 text-white shadow-md'
                    : 'border-white bg-white text-slate-950 shadow-md'
                  : 'border-white/25 bg-[#12161F]/90 text-slate-100 hover:border-blue-400/70 hover:text-white hover:-translate-y-0.5 shadow-sm backdrop-blur-md'
              }`}
            >
              {isFinalConfirmed ? (
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isCurrent ? 'text-emerald-100' : 'text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isCurrent ? 'bg-blue-600' : 'bg-slate-400'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>Round {roundNum}</span>
            </motion.button>
          );
        })}
      </AnimatePresence>
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/15 bg-[#090B0F]/80 backdrop-blur-md transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection('intake')}
            className="inline-flex items-center gap-2.5 font-display text-[19px] font-bold tracking-[-0.02em] text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 rounded-lg transition-opacity duration-200 hover:opacity-90 cursor-pointer"
          >
            <BriefReadyLogoMark />
            <span>BriefReady</span>
          </button>

          {/* Desktop Example Use button anchored directly below BriefReady logo */}
          <div className="hidden lg:flex flex-col items-start absolute left-0 top-[calc(100%+18px)] z-20 pointer-events-none">
            <button
              type="button"
              onClick={() => onSelectSection('example-use')}
              aria-current={activeView === 'example' ? 'page' : undefined}
              className={`pointer-events-auto inline-flex items-center justify-center gap-1.5 min-w-[116px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-black bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-md hover:shadow-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                activeView === 'example' ? 'ring-2 ring-blue-400/50' : ''
              }`}
            >
              <span>Example Use</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Workspace sections"
          className="hidden md:flex items-center gap-1.5 p-1 rounded-full border border-white/15 bg-white/10 shadow-2xs"
        >
          {renderTabButtons(false)}
        </nav>

        <div className="relative shrink-0">
          {hasBrief ? (
            <button
              type="button"
              onClick={onCopyBrief}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              {copiedFull ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeView === 'example' ? 'Copied Example' : 'Copied Brief'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeView === 'example' ? 'Copy Example Brief' : 'Copy Brief'}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectSection('intake')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-950 shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              <span>Client Intake</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}

          {/* Desktop vertical Round stack anchored directly below Copy Brief */}
          {availableRounds.length > 0 && (
            <div
              aria-label="Brief rounds"
              className="hidden lg:flex flex-col items-end gap-1.5 absolute right-0 top-[calc(100%+18px)] z-20 pointer-events-none"
            >
              {renderRoundButtons(false)}
            </div>
          )}
        </div>
      </div>

      <nav
        aria-label="Mobile workspace sections"
        className="md:hidden border-t border-white/12 px-4 py-2 flex items-center gap-1.5 overflow-x-auto"
      >
        {renderTabButtons(true)}
      </nav>

      {/* Mobile & tablet bar: Example Use below logo + compact Round switcher */}
      <div className="lg:hidden border-t border-white/12 px-4 sm:px-6 py-1.5 flex items-center justify-between gap-2 overflow-x-auto bg-[#090B0F]/75">
        <button
          type="button"
          onClick={() => onSelectSection('example-use')}
          aria-current={activeView === 'example' ? 'page' : undefined}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-black bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
        >
          <span>Example Use</span>
          <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
        </button>

        {availableRounds.length > 0 && (
          <div aria-label="Mobile brief rounds" className="flex items-center gap-1.5">
            {renderRoundButtons(true)}
          </div>
        )}
      </div>
    </header>
  );
}
