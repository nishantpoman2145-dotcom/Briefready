import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Download,
  Image as ImageIcon,
  ListChecks,
  Mail,
  RotateCcw,
  Square,
  UploadCloud,
} from 'lucide-react';
import type { PostBuildAuditState, StructuredBrief } from '../types/brief.ts';
import { formatFormalClientEmail } from '../utils/exportBrief.ts';
import { renderClientQuestionSheetImage } from '../utils/questionSheetImage.ts';
import { PostBuildVerificationAudit } from './PostBuildVerificationAudit.tsx';

interface ConfirmRecheckSlideProps {
  brief: StructuredBrief;
  turnNumber: number;
  reviewAcknowledged: boolean;
  verificationAudit?: PostBuildAuditState;
  onVerificationAuditChange?: (next: PostBuildAuditState) => void;
  onToggleReviewAcknowledged: () => void;
  onOpenAnswerUpload: () => void;
  onCopyFinalBrief: () => void;
  onReset: () => void;
  copiedFull: boolean;
  isLatestTurn: boolean;
  visibleSlide?: 'all' | 'recheck-part1' | 'recheck-part2' | 'image-part1' | 'image-part2';
  stepChecks?: { confirm: boolean; missing: boolean; recheck: boolean };
  onStepChecksChange?: (next: { confirm: boolean; missing: boolean; recheck: boolean }) => void;
  emailDraft?: { subject: string; body: string; isCustomized: boolean };
  onEmailDraftChange?: (next: { subject: string; body: string; isCustomized: boolean }) => void;
}

export function ConfirmRecheckSlide({
  brief,
  turnNumber,
  reviewAcknowledged,
  verificationAudit,
  onVerificationAuditChange,
  onToggleReviewAcknowledged,
  onOpenAnswerUpload,
  onCopyFinalBrief,
  onReset,
  copiedFull,
  isLatestTurn,
  visibleSlide = 'all',
  stepChecks,
  onStepChecksChange,
  emailDraft,
  onEmailDraftChange,
}: ConfirmRecheckSlideProps) {
  const [localStepChecks, setLocalStepChecks] = useState({
    confirm: false,
    missing: false,
    recheck: false,
  });
  const [copiedImage, setCopiedImage] = useState(false);

  const generatedEmail = useMemo(() => {
    return formatFormalClientEmail(brief, turnNumber);
  }, [brief, turnNumber]);

  const [localEmailDraft, setLocalEmailDraft] = useState({
    subject: generatedEmail.subject,
    body: generatedEmail.body,
    isCustomized: false,
  });
  const [copiedFormalEmail, setCopiedFormalEmail] = useState(false);
  const [copiedBodyOnly, setCopiedBodyOnly] = useState(false);

  const activeStepChecks = stepChecks ?? localStepChecks;
  const checkedConfirm = activeStepChecks.confirm;
  const checkedMissing = activeStepChecks.missing;
  const checkedRecheck = activeStepChecks.recheck;

  function updateStepCheck(key: 'confirm' | 'missing' | 'recheck') {
    const next = { ...activeStepChecks, [key]: !activeStepChecks[key] };
    if (!stepChecks) setLocalStepChecks(next);
    onStepChecksChange?.(next);
  }

  const activeEmailDraft = emailDraft ?? localEmailDraft;
  const emailSubject = activeEmailDraft.isCustomized ? activeEmailDraft.subject : generatedEmail.subject;
  const emailBody = activeEmailDraft.isCustomized ? activeEmailDraft.body : generatedEmail.body;
  const isEmailCustomized = activeEmailDraft.isCustomized;

  function updateEmailDraft(next: { subject: string; body: string; isCustomized: boolean }) {
    if (!emailDraft) setLocalEmailDraft(next);
    onEmailDraftChange?.(next);
  }

  useEffect(() => {
    if (!emailDraft && !localEmailDraft.isCustomized) {
      setLocalEmailDraft({
        subject: generatedEmail.subject,
        body: generatedEmail.body,
        isCustomized: false,
      });
    }
  }, [generatedEmail, emailDraft, localEmailDraft.isCustomized]);

  const isAllConfirmedRound = turnNumber >= 3;

  const questionImageUrl = useMemo(() => {
    if (isAllConfirmedRound) return null;
    return renderClientQuestionSheetImage(brief, turnNumber);
  }, [brief, turnNumber, isAllConfirmedRound]);

  const allChecked = reviewAcknowledged || (checkedConfirm && checkedMissing && checkedRecheck);

  function handleDownloadImage() {
    if (!questionImageUrl) return;
    const link = document.createElement('a');
    link.href = questionImageUrl;
    link.download = `briefready-client-questions-image-${turnNumber}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleCopyImage() {
    if (!questionImageUrl || typeof ClipboardItem === 'undefined') return;
    try {
      const response = await fetch(questionImageUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 2000);
    } catch {
      handleDownloadImage();
    }
  }

  async function handleCopyEmail(includeSubject: boolean) {
    const payload = includeSubject
      ? `Subject: ${emailSubject}\n\n${emailBody}`
      : emailBody;
    try {
      await navigator.clipboard.writeText(payload);
      if (includeSubject) {
        setCopiedFormalEmail(true);
        setTimeout(() => setCopiedFormalEmail(false), 2000);
      } else {
        setCopiedBodyOnly(true);
        setTimeout(() => setCopiedBodyOnly(false), 2000);
      }
    } catch {
      // Ignore browser clipboard block silently if user denies permission
    }
  }

  function handleResetEmailDraft() {
    updateEmailDraft({
      subject: generatedEmail.subject,
      body: generatedEmail.body,
      isCustomized: false,
    });
  }

  const formalEmailCard = (
    <article className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card transition-all duration-200">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1 min-w-0 flex-1">
          <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <span>
              {isAllConfirmedRound
                ? '07. Formal Client Confirmation Email'
                : `09. Formal Client Email Draft (Pair with Image ${turnNumber} of 2)`}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAllConfirmedRound
              ? 'Ready-to-send formal kickoff confirmation email summarizing locked requirements and deliverables.'
              : 'Customize the formal email below, copy it to your mail client, and attach the downloaded summary image.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEmailCustomized && (
            <button
              type="button"
              onClick={handleResetEmailDraft}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap transition-colors duration-200"
            >
              Reset Draft
            </button>
          )}

          {!isAllConfirmedRound && (
            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={!questionImageUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download Image</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyEmail(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedBodyOnly ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Copied Body</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Body</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyEmail(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedFormalEmail ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copied Full Email</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Subject &amp; Body</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <label
            htmlFor={`email-subject-${turnNumber}`}
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Subject Line
          </label>
          <input
            id={`email-subject-${turnNumber}`}
            type="text"
            value={emailSubject}
            onChange={(e) => {
              updateEmailDraft({
                subject: e.target.value,
                body: emailBody,
                isCustomized: true,
              });
            }}
            className="textarea-inner-shadow w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`email-body-${turnNumber}`}
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Formal Email Message
          </label>
          <textarea
            id={`email-body-${turnNumber}`}
            rows={11}
            value={emailBody}
            onChange={(e) => {
              updateEmailDraft({
                subject: emailSubject,
                body: e.target.value,
                isCustomized: true,
              });
            }}
            className="textarea-inner-shadow w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3.5 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200 resize-y"
          />
        </div>
      </div>
    </article>
  );

  const totalMissingAndRiskCount =
    brief.missingDecisions.length + brief.unclearWording.length;

  const unifiedScopeOverview = (
    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-0.5">
          <h4 className="font-display text-sm font-semibold tracking-[-0.01em] text-slate-950 dark:text-white">
            Round {String(turnNumber).padStart(2, '0')} Complete Snapshot — Confirmed, Missing &amp; Declared Together
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All confirmed requirements, missing decisions, risk flags, and declared deliverables side by side.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{brief.confirmedRequirements.length} Confirmed</span>
          <span aria-hidden="true">·</span>
          <span>{totalMissingAndRiskCount} Missing &amp; Flags</span>
          <span aria-hidden="true">·</span>
          <span>{brief.deliverables.length} Declared</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Column 1: All Confirmed Requirements */}
        <div className="rounded-xl border border-emerald-700/30 dark:border-emerald-700/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-700/15 dark:border-emerald-700/40">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>All Confirmed ({brief.confirmedRequirements.length})</span>
            </span>
          </div>
          <ul className="space-y-2">
            {brief.confirmedRequirements.map((req) => (
              <li key={req.id} className="text-xs space-y-0.5">
                <p className="font-semibold text-emerald-950 dark:text-emerald-100">
                  {req.title}
                </p>
                <p className="text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
                  {req.detail}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 2: All Missing Decisions & Declared Ambiguities */}
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Missing &amp; Unclear ({totalMissingAndRiskCount})</span>
            </span>
          </div>
          {totalMissingAndRiskCount === 0 ? (
            <div className="space-y-2 text-xs">
              <p className="font-medium text-emerald-700 dark:text-emerald-400">
                All missing decisions and ambiguities are resolved.
              </p>
              {brief.revisionSummary && brief.revisionSummary.resolvedDecisions.length > 0 && (
                <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                  {brief.revisionSummary.resolvedDecisions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <Check className="w-3 h-3 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <ul className="space-y-2 text-xs">
              {brief.missingDecisions.map((gap) => (
                <li key={gap.id} className="space-y-0.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    [Missing] {gap.topic}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {gap.impact}
                  </p>
                </li>
              ))}
              {brief.unclearWording.map((flag) => (
                <li key={flag.id} className="space-y-0.5">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    [{flag.riskLevel}] {flag.phrase}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {flag.explanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Column 3: All Declared Deliverables & Recheck Questions */}
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
              <ListChecks className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Declared Scope &amp; Questions ({brief.deliverables.length})</span>
            </span>
          </div>
          <div className="space-y-3 text-xs">
            <ul className="space-y-1.5">
              {brief.deliverables.map((item) => (
                <li key={item.id} className="flex items-start gap-1.5 text-slate-800 dark:text-slate-200">
                  <span
                    className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                      item.completed ? 'bg-emerald-500' : 'bg-blue-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={item.completed ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
            {brief.clientQuestions.length > 0 && (
              <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-1.5">
                <p className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  QUESTIONS ({brief.clientQuestions.length})
                </p>
                <ol className="space-y-1 text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  {brief.clientQuestions.map((q) => (
                    <li key={q.id} className="leading-relaxed">
                      {q.question}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // Round 3+: Maximum 2 images reached -> Final All Confirmed State + Final Kickoff Email
  if (isAllConfirmedRound) {
    const showRecheckPart1 = visibleSlide === 'all' || visibleSlide === 'recheck-part1';
    const showRecheckPart2 = visibleSlide === 'all' || visibleSlide === 'recheck-part2';
    const showFinalEmail =
      visibleSlide === 'all' || visibleSlide === 'image-part1' || visibleSlide === 'image-part2';

    return (
      <div className="space-y-6">
        {showRecheckPart1 && (
          <>
            <article
              id={isLatestTurn ? 'section-instructions' : undefined}
              className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-emerald-800 dark:border-emerald-700 bg-emerald-700 dark:bg-emerald-900 text-white p-6 md:p-8 space-y-5 surface-card transition-all duration-200"
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-2 max-w-2xl min-w-0 flex-1">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-100">
                    <span>ROUND {String(turnNumber).padStart(2, '0')} · FINAL STATUS</span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white flex items-center gap-3">
                    <CheckCircle2 className="w-7 h-7 text-emerald-100 shrink-0" aria-hidden="true" />
                    <span>All Confirmed</span>
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed text-emerald-50">
                    All client clarifications from both follow-up image rounds are locked in. Your project brief, confirmed requirements, and deliverables checklist are finalized and ready for execution.
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono text-xs text-emerald-100 tabular-nums">
                    <span>{brief.confirmedRequirements.length} Confirmed Requirements</span>
                    <span aria-hidden="true">·</span>
                    <span>{brief.deliverables.length} Deliverables Scoped</span>
                    <span aria-hidden="true">·</span>
                    <span>0 Remaining Question Rounds</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onCopyFinalBrief}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-white text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedFull ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Copied Final Brief</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Copy Final Confirmed Brief</span>
                      </>
                    )}
                  </button>

                  {isLatestTurn && (
                    <button
                      type="button"
                      onClick={onReset}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-emerald-500/70 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Start New Brief</span>
                    </button>
                  )}
                </div>
              </div>
            </article>

            {unifiedScopeOverview}
          </>
        )}

        {showRecheckPart2 && (
          <div className="rounded-2xl border border-blue-200/75 dark:border-slate-700/80 bg-gradient-to-br from-blue-50/85 via-pink-50/80 to-emerald-50/85 dark:from-blue-950/40 dark:via-pink-950/30 dark:to-emerald-950/40 p-6 surface-card transition-all duration-200">
            <PostBuildVerificationAudit
              brief={brief}
              auditState={verificationAudit}
              onAuditStateChange={onVerificationAuditChange}
            />
          </div>
        )}

        {showFinalEmail && formalEmailCard}
      </div>
    );
  }

  const showRecheckPart1 = visibleSlide === 'all' || visibleSlide === 'recheck-part1';
  const showRecheckPart2 = visibleSlide === 'all' || visibleSlide === 'recheck-part2';
  const showImagePart1 = visibleSlide === 'all' || visibleSlide === 'image-part1';
  const showImagePart2 = visibleSlide === 'all' || visibleSlide === 'image-part2';

  return (
    <div className="space-y-6">
      {/* Slide 3: Confirm, Missing & Recheck Instructions + Round Snapshot */}
      {showRecheckPart1 && (
      <article
        id={isLatestTurn ? 'section-instructions' : undefined}
        className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-blue-200/75 dark:border-slate-700/80 bg-gradient-to-br from-blue-50/85 via-pink-50/80 to-emerald-50/85 dark:from-blue-950/40 dark:via-pink-950/30 dark:to-emerald-950/40 p-6 space-y-5 surface-card transition-all duration-200"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-700/70">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
              <ClipboardCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>07. Confirm, Missing &amp; Recheck Instructions</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Follow these three verification steps before sending client question image {turnNumber} of 2 max.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleReviewAcknowledged}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              allChecked
                ? 'border-emerald-700 bg-emerald-700 text-white shadow-xs'
                : 'border-slate-200/90 dark:border-slate-700 bg-white/85 dark:bg-[#0F172A]/85 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 shadow-2xs'
            }`}
          >
            {allChecked ? (
              <>
                <CheckSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Recheck Verified</span>
              </>
            ) : (
              <>
                <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mark All Rechecked</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => updateStepCheck('confirm')}
            className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white/80 dark:bg-[#0B1222]/80 p-4 space-y-2 hover:border-emerald-600 dark:hover:border-emerald-500 hover:bg-white dark:hover:bg-[#0F172A] transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                STEP 01 · CONFIRM
              </span>
              {checkedConfirm || reviewAcknowledged ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Verify {brief.confirmedRequirements.length} Confirmed Requirements
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Check the green Confirmed Requirements card above to verify every explicit item matches Phase 1 scope.
            </p>
          </button>

          <button
            type="button"
            onClick={() => updateStepCheck('missing')}
            className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white/80 dark:bg-[#0B1222]/80 p-4 space-y-2 hover:border-slate-500 dark:hover:border-slate-500 hover:bg-white dark:hover:bg-[#0F172A] transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                STEP 02 · MISSING
              </span>
              {checkedMissing || reviewAcknowledged ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lock {brief.missingDecisions.length} Missing &amp; {brief.unclearWording.length} Risk Flags
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Review the gray Missing Decisions card and ambiguous phrases before committing to any fixed quote.
            </p>
          </button>

          <button
            type="button"
            onClick={() => updateStepCheck('recheck')}
            className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white/80 dark:bg-[#0B1222]/80 p-4 space-y-2 hover:border-blue-600 dark:hover:border-blue-500 hover:bg-white dark:hover:bg-[#0F172A] transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                STEP 03 · RECHECK
              </span>
              {checkedRecheck || reviewAcknowledged ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recheck Deliverables &amp; Questions
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Edit deliverables or refine questions inline—both the summary image and formal email update live.
            </p>
          </button>
        </div>

        {unifiedScopeOverview}
      </article>
      )}

      {/* Slide 4: Post-Build Verification Audit (Recheck Steps Part 2) */}
      {showRecheckPart2 && (
      <article className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-blue-200/75 dark:border-slate-700/80 bg-gradient-to-br from-blue-50/85 via-pink-50/80 to-emerald-50/85 dark:from-blue-950/40 dark:via-pink-950/30 dark:to-emerald-950/40 p-6 space-y-4 surface-card transition-all duration-200">
        <PostBuildVerificationAudit
          brief={brief}
          auditState={verificationAudit}
          onAuditStateChange={onVerificationAuditChange}
        />
      </article>
      )}

      {(showImagePart1 || showImagePart2) && (
      <div className={visibleSlide === 'all' ? 'pt-10 md:pt-14 mt-4 border-t border-[#E5E7EB]/80 dark:border-[#1E293B]/80 space-y-6' : 'space-y-6'}>
      {/* Slide 5: Client Question & Missing Info Sheet Image (Max 2 Images: Round 1 & Round 2) */}
      {showImagePart1 && (
      <article
        id={isLatestTurn ? 'section-question-image' : undefined}
        className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card transition-all duration-200"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="space-y-1 min-w-0 flex-1">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
              <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>08. Client Missing Info &amp; Recheck Image ({turnNumber} of 2)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete image with confirmed scope, all missing decisions, unclear items, and recheck questions to send to your client.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              disabled={!questionImageUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedImage ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Image Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Image</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={!questionImageUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-xs transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>

        {questionImageUrl ? (
          <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-3 sm:p-4">
            <img
              src={questionImageUrl}
              alt={`Client missing information and follow-up questions sheet (image ${turnNumber} of 2) for ${brief.projectTitle}`}
              className="w-full h-auto rounded-lg border border-[#E5E7EB] dark:border-[#1E293B]"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Generating shareable client question sheet image...
          </div>
        )}
      </article>
      )}

      {/* Slide 6: Formal Client Email Draft + Upload Reply */}
      {showImagePart2 && (
        <>
          {formalEmailCard}

          {/* Pop-up Action Trigger: Upload here your client update answers */}
          {questionImageUrl && isLatestTurn && (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/90 dark:bg-blue-950/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 surface-card transition-all duration-200">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {turnNumber === 1
                    ? 'Sent Image 1 & formal email to your client?'
                    : 'Sent Image 2 & formal email to your client?'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {turnNumber === 1
                    ? 'Upload their reply to generate Round 02 (final recheck image & email if any gaps remain).'
                    : 'Upload their reply to finalize Round 03 and mark the entire brief All Confirmed.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenAnswerUpload}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Upload here your client update answers</span>
              </button>
            </div>
          )}
        </>
      )}
      </div>
      )}
    </div>
  );
}
