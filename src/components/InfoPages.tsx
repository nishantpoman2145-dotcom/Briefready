import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  FileSearch,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';

export type InfoPageId = 'how-it-works' | 'features' | 'what-the-use';

interface InfoPagesProps {
  page: InfoPageId;
  onGoHome: () => void;
  onLoadDemo: () => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Paste Request or Attach Files',
    detail:
      'Drop in a vague client email, chat message, screenshot, wireframe, or PDF brief. BriefReady also includes a zero-login Quick Judge Demo and Example Use sandbox.',
  },
  {
    num: '02',
    title: 'Audit Risks & Hidden Dependencies',
    detail:
      'Slide 1 highlights confirmed scope, vague wording, and missing decisions. Slide 2 flags hidden technical dependencies, shifting Round 2 conflicts, and tight timeline risks with exact quotes.',
  },
  {
    num: '03',
    title: 'Send Shareable Client Sign-Off Link',
    detail:
      'Copy a live ?signoff= link where clients approve deliverables, leave inline comments, answer open questions directly, and lock scope approval with a timestamp that syncs back.',
  },
  {
    num: '04',
    title: 'Verify Build & Lock Final Round',
    detail:
      'Apply client answers to Round 2/3, export a clean PNG question sheet or Markdown brief, and run the Slide 4 Post-Build Website Audit against a live URL or pasted HTML before launch.',
  },
];

const FEATURE_CARDS = [
  {
    icon: FileSearch,
    title: 'Multimodal Brief Intake',
    detail: 'Parses raw client text plus PNG, JPG, WEBP, GIF, and PDF attachments up to 8 MB with a single-use Round 1 lock.',
  },
  {
    icon: ShieldCheck,
    title: 'Scope & Dependency Checker',
    detail: 'Detects hidden technical prerequisites, shifting Round 2/3 conflicts, contradictions, and timeline compression with one-click Add to Scope.',
  },
  {
    icon: Link2,
    title: 'Live Client Sign-Off Link',
    detail: 'Generates a shareable ?signoff= link with cross-device sync, inline deliverable approvals, comments, and question answers.',
  },
  {
    icon: Globe,
    title: 'Post-Build Website Audit',
    detail: 'Checks a live staging URL or pasted HTML against approved deliverables, scoring each item Verified, Partial, or Missing.',
  },
  {
    icon: ImageIcon,
    title: 'PNG & Markdown Exports',
    detail: 'Download high-DPI client question sheets (PNG), copy tailored client emails, and export full briefs or build audits (.md).',
  },
  {
    icon: Zap,
    title: 'Gemini AI + Local Fallback',
    detail: 'Combines Gemini AI analysis with an instant deterministic local parser so the app works reliably even offline or without API keys.',
  },
];

const USE_CASE_CARDS = [
  {
    icon: Briefcase,
    title: 'Web & App Agencies',
    detail: 'Eliminate vague kickoff briefs and prevent unpaid scope creep before designers or engineers begin sprint 1.',
  },
  {
    icon: Code2,
    title: 'Freelance Developers',
    detail: 'Turn messy WhatsApp or email prompts into structured deliverables, client questions, and locked sign-off agreements in minutes.',
  },
  {
    icon: Users,
    title: 'Product Managers & Studios',
    detail: 'Track Round 1 → Round 3 changes clearly, verify client answers, and catch shifting requirements before deadlines slip.',
  },
  {
    icon: Layers,
    title: 'QA & Launch Verification',
    detail: 'Audit the finished website URL against the exact brief the client signed to confirm every feature is delivered before handover.',
  },
  {
    icon: CheckCircle2,
    title: 'Non-Technical Client Alignment',
    detail: 'Share a clean visual question sheet PNG or zero-login sign-off page so clients approve scope without reading long technical docs.',
  },
  {
    icon: Sparkles,
    title: 'Startup & Hackathon Teams',
    detail: 'Quickly convert rough product ideas into crisp MVP deliverables, dependency checklists, and testable build milestones.',
  },
];

export function InfoPages({ page, onGoHome, onLoadDemo }: InfoPagesProps) {
  const headerMeta: Record<InfoPageId, { eyebrow: string; title: string; subtitle: string }> = {
    'how-it-works': {
      eyebrow: 'HOW IT WORKS',
      title: 'How BriefReady Works in 4 Simple Steps',
      subtitle: 'Go from a vague client message to a signed, verified project brief without login friction.',
    },
    features: {
      eyebrow: 'FEATURES',
      title: 'Everything Built Into BriefReady',
      subtitle: 'End-to-end scope extraction, dependency checking, client approval, and launch auditing.',
    },
    'what-the-use': {
      eyebrow: "WHAT IT'S USED FOR",
      title: 'Where BriefReady Is Used',
      subtitle: 'Practical real-world applications for teams turning client requests into finished software.',
    },
  };

  const meta = headerMeta[page];

  return (
    <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 sm:p-8 space-y-6 surface-card transition-all duration-200">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1.5 min-w-0 flex-1">
          <p className="font-mono text-xs font-semibold tracking-wide text-blue-600 dark:text-blue-400">
            {meta.eyebrow}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white text-balance">
            {meta.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            {meta.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Try Demo</span>
          </button>
        </div>
      </div>

      {page === 'how-it-works' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-5 space-y-2"
            >
              <span className="inline-flex items-center justify-center font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 tabular-nums">
                STEP {step.num}
              </span>
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                {step.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      )}

      {page === 'features' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURE_CARDS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-5 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {page === 'what-the-use' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {USE_CASE_CARDS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-5 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-600/10 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                  <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Zero sign-in required · Start directly on the Home screen.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          <span>Open Client Intake</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
