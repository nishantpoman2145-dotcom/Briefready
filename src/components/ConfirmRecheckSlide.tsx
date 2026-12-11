import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Download,
  Image as ImageIcon,
  Mail,
  RotateCcw,
  Square,
  UploadCloud,
} from 'lucide-react';
import type { StructuredBrief } from '../types/brief.ts';
import { formatFormalClientEmail } from '../utils/exportBrief.ts';
import { renderClientQuestionSheetImage } from '../utils/questionSheetImage.ts';

interface ConfirmRecheckSlideProps {
  brief: StructuredBrief;
  turnNumber: number;
  reviewAcknowledged: boolean;
  onToggleReviewAcknowledged: () => void;
  onOpenAnswerUpload: () => void;
  onCopyFinalBrief: () => void;
  onReset: () => void;
  copiedFull: boolean;
  isLatestTurn: boolean;
}

export function ConfirmRecheckSlide({
  brief,
  turnNumber,
  reviewAcknowledged,
  onToggleReviewAcknowledged,
  onOpenAnswerUpload,
  onCopyFinalBrief,
  onReset,
  copiedFull,
  isLatestTurn,
}: ConfirmRecheckSlideProps) {
  const [checkedConfirm, setCheckedConfirm] = useState(false);
  const [checkedMissing, setCheckedMissing] = useState(false);
  const [checkedRecheck, setCheckedRecheck] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const generatedEmail = useMemo(() => {
    return formatFormalClientEmail(brief, turnNumber);
  }, [brief, turnNumber]);

  const [emailSubject, setEmailSubject] = useState(generatedEmail.subject);
  const [emailBody, setEmailBody] = useState(generatedEmail.body);
  const [isEmailCustomized, setIsEmailCustomized] = useState(false);
  const [copiedFormalEmail, setCopiedFormalEmail] = useState(false);
  const [copiedBodyOnly, setCopiedBodyOnly] = useState(false);

  useEffect(() => {
    if (!isEmailCustomized) {
      setEmailSubject(generatedEmail.subject);
      setEmailBody(generatedEmail.body);
    }
  }, [generatedEmail, isEmailCustomized]);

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
    setEmailSubject(generatedEmail.subject);
    setEmailBody(generatedEmail.body);
    setIsEmailCustomized(false);
  }

  const formalEmailCard = (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white flex items-center gap-2.5">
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

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isEmailCustomized && (
            <button
              type="button"
              onClick={handleResetEmailDraft}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Reset Draft
            </button>
          )}

          {!isAllConfirmedRound && (
            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={!questionImageUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download Image</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyEmail(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              setEmailSubject(e.target.value);
              setIsEmailCustomized(true);
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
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
              setEmailBody(e.target.value);
              setIsEmailCustomized(true);
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none resize-y"
          />
        </div>
      </div>
    </article>
  );

  // Round 3+: Maximum 2 images reached -> Final All Confirmed State + Final Kickoff Email
  if (isAllConfirmedRound) {
    return (
      <div className="space-y-6">
        <article
          id={isLatestTurn ? 'section-instructions' : undefined}
          className="rounded-xl border border-emerald-800 dark:border-emerald-700 bg-emerald-700 dark:bg-emerald-900 text-white p-6 md:p-8 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-emerald-100">
                <span>ROUND {String(turnNumber).padStart(2, '0')} · FINAL STATUS</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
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

            <div className="flex flex-wrap items-center gap-3 shrink-0">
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

        {formalEmailCard}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Slide 07: Confirm, Missing & Recheck Instructions */}
      <article
        id={isLatestTurn ? 'section-instructions' : undefined}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white flex items-center gap-2.5">
              <ClipboardCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>07. Confirm, Missing &amp; Recheck Instructions</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Follow these three verification steps before sending client question image {turnNumber} of 2 max.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleReviewAcknowledged}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              allChecked
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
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
            onClick={() => setCheckedConfirm((v) => !v)}
            className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2 hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors cursor-pointer"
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
            onClick={() => setCheckedMissing((v) => !v)}
            className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2 hover:border-slate-500 dark:hover:border-slate-500 transition-colors cursor-pointer"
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
            onClick={() => setCheckedRecheck((v) => !v)}
            className="text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2 hover:border-blue-600 dark:hover:border-blue-500 transition-colors cursor-pointer"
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
      </article>

      {/* Slide 08: Client Question & Missing Info Sheet Image (Max 2 Images: Round 1 & Round 2) */}
      <article
        id={isLatestTurn ? 'section-question-image' : undefined}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white flex items-center gap-2.5">
              <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>08. Client Missing Info &amp; Recheck Image ({turnNumber} of 2)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete image with confirmed scope, all missing decisions, unclear items, and recheck questions to send to your client.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              disabled={!questionImageUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>

        {questionImageUrl ? (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-3 sm:p-4">
            <img
              src={questionImageUrl}
              alt={`Client missing information and follow-up questions sheet (image ${turnNumber} of 2) for ${brief.projectTitle}`}
              className="w-full h-auto rounded-md border border-slate-200 dark:border-slate-800"
            />
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Generating shareable client question sheet image...
          </div>
        )}
      </article>

      {/* Slide 09: Formal Client Email Draft */}
      {formalEmailCard}

      {/* Pop-up Action Trigger: Upload here your client update answers */}
      {questionImageUrl && isLatestTurn && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
            className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Upload here your client update answers</span>
          </button>
        </div>
      )}
    </div>
  );
}
