import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  ScanSearch,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { BriefReadyLoader } from './BriefReadyLoader.tsx';
import type {
  PostBuildAuditState,
  StructuredBrief,
  VerificationStatus,
} from '../types/brief.ts';
import {
  capBuildAuditInput,
  validateInspectableUrl,
} from '../utils/inputValidation.ts';
import {
  auditBuildAgainstBrief,
  formatVerificationAuditMarkdown,
} from '../utils/postBuildVerification.ts';

interface PostBuildVerificationAuditProps {
  brief: StructuredBrief;
  auditState?: PostBuildAuditState;
  onAuditStateChange?: (next: PostBuildAuditState) => void;
}

export function PostBuildVerificationAudit({
  brief,
  auditState,
  onAuditStateChange,
}: PostBuildVerificationAuditProps) {
  const [localState, setLocalState] = useState<PostBuildAuditState>({
    targetUrl: '',
    buildInput: '',
    manualOverrides: {},
  });
  const [isInspectingUrl, setIsInspectingUrl] = useState(false);
  const [inspectNotice, setInspectNotice] = useState<string | null>(null);
  const [copiedAudit, setCopiedAudit] = useState(false);

  const currentAuditState = auditState ?? localState;
  const { targetUrl, buildInput, manualOverrides } = currentAuditState;

  function commitAuditState(patch: Partial<PostBuildAuditState>) {
    const next: PostBuildAuditState = {
      ...currentAuditState,
      ...patch,
    };
    if (!auditState) {
      setLocalState(next);
    }
    onAuditStateChange?.(next);
  }

  const hasAnalyzedInput =
    buildInput.trim().length > 0 || Object.keys(manualOverrides).length > 0;

  const auditSummary = useMemo(
    () => auditBuildAgainstBrief(brief, buildInput, manualOverrides),
    [brief, buildInput, manualOverrides],
  );

  async function handleInspectUrl() {
    const urlCheck = validateInspectableUrl(targetUrl);
    if (!urlCheck.ok) {
      setInspectNotice(urlCheck.error ?? 'Please enter a valid website URL.');
      return;
    }

    setIsInspectingUrl(true);
    setInspectNotice(null);

    try {
      const response = await fetch('/api/inspect-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlCheck.normalizedUrl }),
      });

      const data = (await response.json()) as {
        url?: string;
        extractedText?: string;
        error?: string;
      };

      if (!response.ok || !data.extractedText) {
        setInspectNotice(
          data.error ||
            'Could not fetch that URL directly. Paste the webpage text, HTML, or feature list below to run the audit.',
        );
        return;
      }

      const capped = capBuildAuditInput(data.extractedText);
      commitAuditState({
        targetUrl: data.url || urlCheck.normalizedUrl,
        buildInput: capped.text,
      });
      setInspectNotice(
        capped.wasTruncated
          ? 'Fetched page content was very large and trimmed to the first 80,000 characters for verification.'
          : null,
      );
    } catch {
      setInspectNotice(
        'Direct URL fetch was unavailable. Paste the rendered webpage text, HTML, or implemented feature list directly below.',
      );
    } finally {
      setIsInspectingUrl(false);
    }
  }

  function handleLoadSampleBuild() {
    const sampleLines = [
      `Page Title: ${brief.projectTitle} — Staging Build`,
      '<meta name="description" content="Production staging preview">',
      '<nav><a href="/">Home</a><a href="/features">Features</a><a href="/account">Account</a></nav>',
      'Responsive mobile-first Tailwind layout with viewport meta tag.',
      ...brief.deliverables
        .slice(0, Math.max(1, Math.ceil(brief.deliverables.length * 0.7)))
        .map((d) => `Implemented: ${d.text}`),
    ];
    commitAuditState({ buildInput: sampleLines.join('\n') });
    setInspectNotice(null);
  }

  function handleOverrideStatus(deliverableId: string, nextStatus: VerificationStatus) {
    commitAuditState({
      manualOverrides: {
        ...manualOverrides,
        [deliverableId]: nextStatus,
      },
    });
  }

  function buildReportMarkdown(): string {
    return formatVerificationAuditMarkdown(
      brief.projectTitle,
      targetUrl,
      auditSummary.results,
      auditSummary.scorePercent,
      auditSummary.counts,
    );
  }

  async function handleCopyAudit() {
    try {
      await navigator.clipboard.writeText(buildReportMarkdown());
      setCopiedAudit(true);
      setTimeout(() => setCopiedAudit(false), 2000);
    } catch {
      // Clipboard blocked gracefully
    }
  }

  function handleDownloadAudit() {
    const blob = new Blob([buildReportMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-post-build-verification-audit.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const scoreColorClass =
    auditSummary.scorePercent >= 80
      ? 'text-emerald-700 dark:text-emerald-400'
      : auditSummary.scorePercent >= 50
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-red-700 dark:text-red-400';

  const barColorClass =
    auditSummary.scorePercent >= 80
      ? 'bg-emerald-600'
      : auditSummary.scorePercent >= 50
        ? 'bg-amber-500'
        : 'bg-red-500';

  return (
    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white/80 dark:bg-[#0B1222]/80 p-5 space-y-5">
      {/* Header & Score Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1 min-w-0 flex-1">
          <h4 className="font-display text-base font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2">
            <ScanSearch className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span>Post-Build Verification Audit (Website vs. Brief)</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Inspect a live staging URL or paste rendered webpage HTML, text, or a QA feature list to score completion against your locked deliverables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-baseline gap-2 pr-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Scope Completion
            </span>
            <span className={`font-mono text-xl font-bold tabular-nums ${hasAnalyzedInput ? scoreColorClass : 'text-slate-400 dark:text-slate-500'}`}>
              {hasAnalyzedInput ? `${auditSummary.scorePercent}%` : '—'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyAudit()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedAudit ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Copied Audit</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Sign-Off Audit</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadAudit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Export (.md)</span>
          </button>
        </div>
      </div>

      {/* URL Inspection + Build Input */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => {
                commitAuditState({ targetUrl: e.target.value });
                if (inspectNotice) setInspectNotice(null);
              }}
              placeholder="https://staging.yourclientapp.com"
              aria-label="Live or staging website URL to verify"
              className="w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] pl-10 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleInspectUrl()}
            disabled={isInspectingUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInspectingUrl ? (
              <>
                <BriefReadyLoader size="sm" />
                <span>Inspecting URL...</span>
              </>
            ) : (
              <>
                <ScanSearch className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Fetch &amp; Inspect URL</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleLoadSampleBuild}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span>Load Sample Build</span>
          </button>
        </div>

        {inspectNotice && (
          <p role="status" className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{inspectNotice}</span>
          </p>
        )}

        <textarea
          rows={4}
          value={buildInput}
          onChange={(e) => {
            const capped = capBuildAuditInput(e.target.value);
            commitAuditState({ buildInput: capped.text });
            if (capped.wasTruncated) {
              setInspectNotice(
                'Pasted build text exceeded 80,000 characters and was safely capped for audit performance.',
              );
            } else if (inspectNotice) {
              setInspectNotice(null);
            }
          }}
          placeholder="Or paste raw webpage HTML, rendered page text, DOM routes, or implemented feature notes from your staging build here..."
          aria-label="Submitted website HTML, text, or feature list"
          className="textarea-inner-shadow w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] px-4 py-3 text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-none resize-y"
        />
      </div>

      {/* Progress Bar & Counts */}
      {hasAnalyzedInput && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span>
              {auditSummary.counts.verified} Verified · {auditSummary.counts.partial} Partial ·{' '}
              {auditSummary.counts.missing} Missing
            </span>
            <span>{auditSummary.results.length} Scoped Deliverables Checked</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${barColorClass}`}
              style={{ width: `${auditSummary.scorePercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Side-by-Side Deliverable vs Build Comparison */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
        {auditSummary.results.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No deliverables in this brief yet. Add deliverables on Slide 2 to verify build completion here.
          </div>
        ) : (
          auditSummary.results.map((row) => {
            const isVerified = row.status === 'Verified';
            const isPartial = row.status === 'Partial';

            return (
              <div
                key={row.deliverableId}
                className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start"
              >
                {/* Left: Brief Deliverable */}
                <div className="lg:col-span-5 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>BRIEF DELIVERABLE</span>
                    {row.approvedByClient && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Client Approved
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                    {row.deliverableText}
                  </p>
                </div>

                {/* Middle: Build Evidence */}
                <div className="lg:col-span-4 space-y-1">
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    BUILD EVIDENCE
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {row.evidenceSnippet}
                  </p>
                </div>

                {/* Right: Status & Quick Override */}
                <div className="lg:col-span-3 flex flex-col lg:items-end gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                      isVerified
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : isPartial
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isVerified ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : isPartial ? (
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{row.status}</span>
                  </span>

                  <div
                    role="group"
                    aria-label={`Override verification status for ${row.deliverableText}`}
                    className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222]"
                  >
                    {(['Verified', 'Partial', 'Missing'] as const).map((statusOption) => {
                      const active = row.status === statusOption;
                      return (
                        <button
                          key={statusOption}
                          type="button"
                          onClick={() => handleOverrideStatus(row.deliverableId, statusOption)}
                          className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {statusOption}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
