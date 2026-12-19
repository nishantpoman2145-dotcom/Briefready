import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  MessageSquare,
  ShieldCheck,
  Square,
  Unlock,
} from 'lucide-react';
import type { SignoffDeliverableItem, SignoffPayload } from '../types/brief.ts';
import { buildSignoffUrl } from '../utils/signoffCodec.ts';

interface ClientSignoffViewProps {
  initialPayload: SignoffPayload;
  isPreviewMode: boolean;
  onExitPreview?: () => void;
  onSyncApprovalsToBrief?: (payload: SignoffPayload) => void;
  onOpenAgencyWorkspace?: () => void;
}

export function ClientSignoffView({
  initialPayload,
  isPreviewMode,
  onExitPreview,
  onSyncApprovalsToBrief,
  onOpenAgencyWorkspace,
}: ClientSignoffViewProps) {
  const [deliverables, setDeliverables] = useState<SignoffDeliverableItem[]>(
    initialPayload.deliverables,
  );
  const [questionAnswers, setQuestionAnswers] = useState<string[]>(() =>
    initialPayload.openQuestions.map((_, idx) => initialPayload.questionAnswers?.[idx] ?? ''),
  );
  const [openCommentIds, setOpenCommentIds] = useState<Record<string, boolean>>({});
  const [clientName, setClientName] = useState(initialPayload.clientName ?? '');
  const [lockedAt, setLockedAt] = useState<string | undefined>(initialPayload.lockedAt);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copiedSignedLink, setCopiedSignedLink] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'synced'>('idle');

  const isLocked = Boolean(lockedAt);
  const approvedCount = deliverables.filter((d) => d.approved).length;
  const answeredQuestionsCount = questionAnswers.filter((ans) => ans.trim().length > 0).length;

  useEffect(() => {
    const sid = initialPayload.sid;
    if (isPreviewMode || !sid) return;
    let cancelled = false;
    void fetch(`/api/signoff/${encodeURIComponent(sid)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { payload?: SignoffPayload } | null) => {
        if (cancelled || !data?.payload) return;
        const remote = data.payload;
        if (remote.lockedAt || !initialPayload.lockedAt) {
          setDeliverables(remote.deliverables);
          setQuestionAnswers(
            initialPayload.openQuestions.map((_, idx) => remote.questionAnswers?.[idx] ?? ''),
          );
          if (remote.clientName) setClientName(remote.clientName);
          setLockedAt(remote.lockedAt);
          if (remote.lockedAt) {
            setSyncStatus('synced');
          }
        }
      })
      .catch(() => {
        // Offline / local fallback works directly from URL snapshot
      });
    return () => {
      cancelled = true;
    };
  }, [initialPayload.sid, initialPayload.openQuestions, initialPayload.lockedAt, isPreviewMode]);

  async function persistSignoffToServer(payload: SignoffPayload) {
    if (!payload.sid) return;
    setSyncStatus('saving');
    try {
      const res = await fetch('/api/signoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid: payload.sid, payload }),
      });
      if (res.ok) {
        setSyncStatus('synced');
      } else {
        setSyncStatus('idle');
      }
    } catch {
      setSyncStatus('idle');
    }
  }

  function buildCurrentPayload(
    nextLockedAt = lockedAt,
    nextDeliverables = deliverables,
    nextQuestionAnswers = questionAnswers,
  ): SignoffPayload {
    return {
      ...initialPayload,
      deliverables: nextDeliverables,
      questionAnswers: nextQuestionAnswers,
      clientName: clientName.trim() || undefined,
      lockedAt: nextLockedAt,
    };
  }

  function handleToggleDeliverable(id: string) {
    if (isLocked) return;
    const next = deliverables.map((item) =>
      item.id === id ? { ...item, approved: !item.approved } : item,
    );
    setDeliverables(next);
    if (isPreviewMode && onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(buildCurrentPayload(lockedAt, next));
    }
  }

  function handleApproveAll() {
    if (isLocked) return;
    const next = deliverables.map((item) => ({ ...item, approved: true }));
    setDeliverables(next);
    if (isPreviewMode && onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(buildCurrentPayload(lockedAt, next));
    }
  }

  function handleCommentChange(id: string, comment: string) {
    if (isLocked) return;
    const next = deliverables.map((item) =>
      item.id === id ? { ...item, comment } : item,
    );
    setDeliverables(next);
    if (isPreviewMode && onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(buildCurrentPayload(lockedAt, next));
    }
  }

  function handleQuestionAnswerChange(index: number, answer: string) {
    if (isLocked) return;
    const next = initialPayload.openQuestions.map((_, idx) =>
      idx === index ? answer : questionAnswers[idx] ?? '',
    );
    setQuestionAnswers(next);
    if (isPreviewMode && onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(buildCurrentPayload(lockedAt, deliverables, next));
    }
  }

  function handleApproveAndLock() {
    const trimmedName = clientName.trim();
    if (!trimmedName) {
      setValidationError('Please enter your name before locking scope approval.');
      return;
    }
    if (approvedCount === 0 && deliverables.length > 0) {
      setValidationError('Please check at least one deliverable to approve before locking.');
      return;
    }

    setValidationError(null);
    const nowIso = new Date().toISOString();
    setLockedAt(nowIso);

    const updatedPayload = buildCurrentPayload(nowIso, deliverables);
    const updatedUrl = buildSignoffUrl(updatedPayload);
    if (!isPreviewMode) {
      window.history.replaceState(null, '', updatedUrl);
    }
    void persistSignoffToServer(updatedPayload);
    if (onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(updatedPayload);
    }
  }

  function handleUnlockToEdit() {
    setLockedAt(undefined);
    const updatedPayload = buildCurrentPayload(undefined, deliverables);
    if (!isPreviewMode) {
      const updatedUrl = buildSignoffUrl(updatedPayload);
      window.history.replaceState(null, '', updatedUrl);
    }
    void persistSignoffToServer(updatedPayload);
    if (onSyncApprovalsToBrief) {
      onSyncApprovalsToBrief(updatedPayload);
    }
  }

  async function handleCopySignedLink() {
    const signedUrl = buildSignoffUrl(buildCurrentPayload());
    try {
      await navigator.clipboard.writeText(signedUrl);
      setCopiedSignedLink(true);
      setTimeout(() => setCopiedSignedLink(false), 2500);
    } catch {
      // Clipboard blocked gracefully
    }
  }

  const formattedLockTime = lockedAt
    ? new Date(lockedAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '';

  return (
    <div className="min-h-screen app-bg-theme text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[#090B0F]/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-17_at_8.28.34_PM_00dcff8d.jpeg"
              alt="BriefReady logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain p-0.5 bg-black border border-white/20 shrink-0"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-[-0.02em] text-white truncate">
              BriefReady · Client Scope Sign-Off
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isPreviewMode && onExitPreview ? (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Exit Client Preview</span>
              </button>
            ) : (
              onOpenAgencyWorkspace && (
                <button
                  type="button"
                  onClick={onOpenAgencyWorkspace}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Agency Workspace</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-10 space-y-8">
        {/* Approval Lock Banner when signed */}
        {isLocked && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-700 bg-emerald-700 dark:bg-emerald-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 surface-card"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm font-bold">
                <Lock className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
                <span>
                  Scope Approved &amp; Locked by {clientName || initialPayload.clientName}
                </span>
              </div>
              <p className="font-mono text-xs text-emerald-100 tabular-nums">
                Signed timestamp: {formattedLockTime} · {approvedCount} of {deliverables.length} deliverables approved · {answeredQuestionsCount}/{initialPayload.openQuestions.length} questions answered
                {syncStatus === 'synced' && ' · Synced to agency workspace'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopySignedLink()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedSignedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Signed Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Copy Signed Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleUnlockToEdit}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-emerald-400/60 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Revise</span>
              </button>
            </div>
          </div>
        )}

        {/* Project Summary Header */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 sm:p-7 space-y-4 surface-card">
          <div className="space-y-1.5">
            <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
              READ-ONLY CLIENT APPROVAL VIEW
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white text-balance">
              {initialPayload.projectTitle}
            </h1>
          </div>

          <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100 shrink-0">
              <CalendarClock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>Timeline:</span>
            </span>
            <span>{initialPayload.timeline}</span>
          </div>
        </section>

        {/* Deliverables Checklist with Inline Comments */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                Deliverables for Client Approval
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check each deliverable you approve for Phase 1 and add inline notes if any clarification is needed.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {approvedCount}/{deliverables.length} approved
              </span>
              {!isLocked && deliverables.length > 0 && (
                <button
                  type="button"
                  onClick={handleApproveAll}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Approve All
                </button>
              )}
            </div>
          </div>

          <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {deliverables.map((item) => {
              const showCommentBox = Boolean(openCommentIds[item.id] || item.comment);
              return (
                <li key={item.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleToggleDeliverable(item.id)}
                      className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer disabled:cursor-default"
                    >
                      {item.approved ? (
                        <CheckCircle2
                          className="w-5 h-5 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="w-5 h-5 mt-0.5 text-slate-400 dark:text-slate-500 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`text-sm leading-relaxed ${
                          item.approved
                            ? 'font-medium text-slate-950 dark:text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>

                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCommentIds((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{showCommentBox ? 'Hide Note' : 'Comment'}</span>
                      </button>
                    )}
                  </div>

                  {showCommentBox && (
                    <div className="pl-8">
                      {isLocked ? (
                        item.comment && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#FAFAFA] dark:bg-[#0B1222] border border-[#E5E7EB] dark:border-[#1E293B] rounded-lg px-3 py-2">
                            <span className="font-semibold">Client note:</span> {item.comment}
                          </p>
                        )
                      ) : (
                        <input
                          type="text"
                          value={item.comment ?? ''}
                          onChange={(e) => handleCommentChange(item.id, e.target.value)}
                          placeholder="Add an inline comment or preference for this deliverable..."
                          aria-label={`Inline comment for ${item.text}`}
                          className="w-full rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Assumptions, Confirmed Scope & Open Questions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-3 surface-card">
            <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-slate-950 dark:text-white pb-2 border-b border-[#E5E7EB] dark:border-[#1E293B]">
              Scope Assumptions &amp; Guardrails
            </h2>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {initialPayload.assumptions.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  • {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card">
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#E5E7EB] dark:border-[#1E293B]">
              <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                Open Questions ({initialPayload.openQuestions.length})
              </h2>
              {initialPayload.openQuestions.length > 0 && (
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {answeredQuestionsCount}/{initialPayload.openQuestions.length} answered
                </span>
              )}
            </div>
            {initialPayload.openQuestions.length === 0 ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                No open questions remaining.
              </p>
            ) : (
              <ol className="space-y-4">
                {initialPayload.openQuestions.map((q, idx) => {
                  const answerValue = questionAnswers[idx] ?? '';
                  return (
                    <li key={idx} className="space-y-2">
                      <p className="text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                        <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500 mr-2 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        {q}
                      </p>
                      {isLocked ? (
                        <p className="text-xs leading-relaxed rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3 py-2 text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            Client answer:
                          </span>{' '}
                          {answerValue.trim() ? answerValue : 'No answer provided'}
                        </p>
                      ) : (
                        <textarea
                          rows={2}
                          value={answerValue}
                          onChange={(e) => handleQuestionAnswerChange(idx, e.target.value)}
                          placeholder="Type your answer to this open question..."
                          aria-label={`Answer for open question ${idx + 1}`}
                          className="textarea-inner-shadow w-full rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 focus:outline-none resize-y"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        {/* Sign-Off Action Card */}
        {!isLocked && (
          <section className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                Final Client Sign-Off
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter your name and lock this approval to generate a verified timestamp badge and shareable sign-off URL.
              </p>
            </div>

            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                {validationError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                type="text"
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Enter your full name (e.g. Jordan Taylor)"
                aria-label="Client full name for approval"
                className="textarea-inner-shadow flex-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 focus:ring-4 focus:ring-blue-600/12 focus:outline-none"
              />

              <button
                type="button"
                onClick={handleApproveAndLock}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white shadow-xs transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Approve &amp; Lock Scope</span>
              </button>
            </div>

            <div className="pt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>State is encoded directly in the page URL — zero account or backend login needed.</span>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
