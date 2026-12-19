import { useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleHelp,
  Copy,
  Download,
  Eye,
  Link2,
  ListChecks,
  Lock,
  Mail,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { StructuredBrief } from '../types/brief.ts';
import { ScopeDependencyAuditPanel } from './ScopeDependencyAuditPanel.tsx';

interface BriefOutputProps {
  brief: StructuredBrief;
  submittedText?: string;
  baselineBrief?: StructuredBrief;
  turnNumber: number;
  turnKind: 'initial' | 'client-update';
  isLatestTurn: boolean;
  visiblePart?: 'all' | 'part1' | 'part2';
  copiedFull: boolean;
  copiedEmail: boolean;
  onCopyBrief: () => void;
  onDownloadBrief?: () => void;
  onCopyClientEmail: () => void;
  onGenerateSignoffLink: () => void;
  onPreviewClientView: () => void;
  onReset: () => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverable: (id: string, text: string) => void;
  onAddDeliverable: (text: string) => void;
  onDeleteDeliverable: (id: string) => void;
  onUpdateQuestion: (id: string, question: string) => void;
  onAddQuestion: (question: string) => void;
  onDeleteQuestion: (id: string) => void;
  onApplySignoffAnswersToNextRound?: () => void;
}

export function BriefOutput({
  brief,
  submittedText,
  baselineBrief,
  turnNumber,
  turnKind,
  isLatestTurn,
  visiblePart = 'all',
  copiedFull,
  copiedEmail,
  onCopyBrief,
  onDownloadBrief,
  onCopyClientEmail,
  onGenerateSignoffLink,
  onPreviewClientView,
  onReset,
  onToggleDeliverable,
  onUpdateDeliverable,
  onAddDeliverable,
  onDeleteDeliverable,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onApplySignoffAnswersToNextRound,
}: BriefOutputProps) {
  const [editingDeliverableId, setEditingDeliverableId] = useState<string | null>(null);
  const [deliverableDraft, setDeliverableDraft] = useState('');
  const [newDeliverableText, setNewDeliverableText] = useState('');

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [questionDraft, setQuestionDraft] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');

  const completedCount = brief.deliverables.filter((item) => item.completed).length;

  function startEditDeliverable(id: string, currentText: string) {
    setEditingDeliverableId(id);
    setDeliverableDraft(currentText);
  }

  function commitDeliverableEdit(id: string) {
    const trimmed = deliverableDraft.trim();
    if (trimmed) {
      onUpdateDeliverable(id, trimmed);
    }
    setEditingDeliverableId(null);
    setDeliverableDraft('');
  }

  function handleDeliverableKeyDown(e: KeyboardEvent<HTMLInputElement>, id: string) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitDeliverableEdit(id);
    } else if (e.key === 'Escape') {
      setEditingDeliverableId(null);
      setDeliverableDraft('');
    }
  }

  function handleAddDeliverableSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = newDeliverableText.trim();
    if (!trimmed) return;
    onAddDeliverable(trimmed);
    setNewDeliverableText('');
  }

  function startEditQuestion(id: string, currentQuestion: string) {
    setEditingQuestionId(id);
    setQuestionDraft(currentQuestion);
  }

  function commitQuestionEdit(id: string) {
    const trimmed = questionDraft.trim();
    if (trimmed) {
      onUpdateQuestion(id, trimmed);
    }
    setEditingQuestionId(null);
    setQuestionDraft('');
  }

  function handleQuestionKeyDown(e: KeyboardEvent<HTMLTextAreaElement>, id: string) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitQuestionEdit(id);
    } else if (e.key === 'Escape') {
      setEditingQuestionId(null);
      setQuestionDraft('');
    }
  }

  function handleAddQuestionSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;
    onAddQuestion(trimmed);
    setNewQuestionText('');
  }

  const showPart1 = visiblePart === 'all' || visiblePart === 'part1';
  const showPart2 = visiblePart === 'all' || visiblePart === 'part2';

  return (
    <section
      id={isLatestTurn ? 'section-scope-review' : undefined}
      aria-label={`Round ${turnNumber} structured project brief`}
      className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 space-y-6"
    >
      {visiblePart === 'part2' && (
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 surface-card">
          <div className="space-y-0.5 min-w-0 flex-1">
            <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
              ROUND {String(turnNumber).padStart(2, '0')} · SLIDE 2 · SCOPE AUDIT &amp; DELIVERABLES
            </p>
            <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white truncate">
              {brief.projectTitle}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGenerateSignoffLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Generate Client Sign-Off Link</span>
            </button>
            <button
              type="button"
              onClick={onPreviewClientView}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Preview Client View</span>
            </button>
          </div>
        </div>
      )}

      {/* Summary & Action Toolbar */}
      {showPart1 && (
      <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 sm:p-7 flex flex-col gap-5 surface-card transition-all duration-200">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
            <span>ROUND {String(turnNumber).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span>
              {turnNumber >= 3
                ? 'ALL CONFIRMED · FINAL BRIEF'
                : turnKind === 'initial'
                  ? 'INITIAL BRIEF'
                  : 'UPDATED FROM CLIENT ANSWERS'}
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white text-balance">
            {brief.projectTitle}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>
              Engine: {brief.source === 'gemini' ? 'Gemini AI' : 'Local Scope Parser'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{brief.confirmedRequirements.length} Confirmed</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{brief.unclearWording.length} Ambiguities</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{brief.missingDecisions.length} Scope Gaps</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{brief.deliverables.length} Deliverables</span>
          </div>
          {brief.clientSignoff && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Scope Approved &amp; Locked by {brief.clientSignoff.clientName} ·{' '}
                {new Date(brief.clientSignoff.lockedAt).toLocaleString()}
              </span>
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGenerateSignoffLink}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-xs hover:shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Generate Client Sign-Off Link</span>
            </button>

            <button
              type="button"
              onClick={onPreviewClientView}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Preview Client View</span>
            </button>

            <button
              type="button"
              onClick={onCopyBrief}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {copiedFull ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Copied Markdown</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Brief to Clipboard</span>
                </>
              )}
            </button>

            {onDownloadBrief && (
              <button
                type="button"
                onClick={onDownloadBrief}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Download .md</span>
              </button>
            )}

            <button
              type="button"
              onClick={onCopyClientEmail}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Copied Email Draft</span>
                </>
              ) : (
                <>
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Follow-Up Email</span>
                </>
              )}
            </button>

            {isLatestTurn && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Reset Thread</span>
              </button>
            )}
        </div>
      </div>
      )}

      {/* Revision Changes Summary for Client Update Rounds */}
      {showPart1 && brief.revisionSummary && (
        <article className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-3 surface-card transition-all duration-200">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <h3 className="font-display text-base font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
              What Changed in Round {String(turnNumber).padStart(2, '0')}
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {brief.revisionSummary.remainingOpenCount} missing decisions remaining
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Resolved &amp; Clarified
              </p>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                {brief.revisionSummary.resolvedDecisions.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-1 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            {brief.revisionSummary.newlyConfirmed.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  Newly Confirmed Scope
                </p>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                  {brief.revisionSummary.newlyConfirmed.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 mt-1 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>
      )}

      {/* Section 01: Quoted Original Request */}
      {showPart1 && (
      <article
        id={isLatestTurn ? 'section-quote' : undefined}
        className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-3 surface-card transition-all duration-200"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
            <Quote className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              {turnKind === 'initial' ? '01. Quoted Original Request' : '01. Quoted Client Update Answers'}
            </span>
          </h3>
          <div className="flex items-center gap-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {brief.attachmentName && (
              <>
                <span>
                  Attachment: {brief.attachmentName}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>
              {brief.quotedOriginalRequest.split(/\s+/).filter(Boolean).length} words
            </span>
          </div>
        </div>
        <blockquote className="textarea-inner-shadow rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
          {brief.quotedOriginalRequest}
        </blockquote>
      </article>
      )}

      {/* Grid for Sections 02 & 03 */}
      {showPart1 && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Section 02: Confirmed Requirements (Full Green) */}
        <article
          id={isLatestTurn ? 'section-requirements' : undefined}
          className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-emerald-800 dark:border-emerald-700 bg-emerald-700 dark:bg-emerald-900 text-white p-6 flex flex-col gap-4 surface-card transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-emerald-600/80 dark:border-emerald-800">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-white flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-100 shrink-0" aria-hidden="true" />
              <span>02. Confirmed Requirements</span>
            </h3>
            <span className="font-mono text-xs text-emerald-100 tabular-nums whitespace-nowrap">
              {brief.confirmedRequirements.length} items
            </span>
          </div>

          <ul className="divide-y divide-emerald-600/80 dark:divide-emerald-800">
            {brief.confirmedRequirements.map((req) => (
              <li key={req.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <p className="text-sm font-semibold text-white">
                  {req.title}
                </p>
                <p className="text-sm leading-relaxed text-emerald-50">
                  {req.detail}
                </p>
              </li>
            ))}
          </ul>
        </article>

        {/* Section 03: Unclear Wording & Ambiguities */}
        <article
          id={isLatestTurn ? 'section-ambiguities' : undefined}
          className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 flex flex-col gap-4 surface-card transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>03. Unclear Wording &amp; Ambiguities</span>
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {brief.unclearWording.length} flags
            </span>
          </div>

          {brief.unclearWording.length === 0 ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium py-2">
              0 ambiguities remaining — all scope phrasing has been clarified.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
              {brief.unclearWording.map((item) => {
                const isHigh = item.riskLevel === 'High Risk';
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.phrase}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                          isHigh
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.riskLevel}</span>
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.explanation}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </div>
      )}

      {/* Section 04: Missing Decisions (Full Gray) */}
      {showPart1 && (
      <article
        id={isLatestTurn ? 'section-missing-decisions' : undefined}
        className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-slate-700 dark:border-slate-700 bg-slate-600 dark:bg-slate-800 text-white p-6 space-y-4 surface-card transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-500/80 dark:border-slate-700">
          <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2.5">
            <CircleHelp className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
            <span>04. Missing Decisions (Scope Gaps)</span>
          </h3>
          <span className="font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
            {brief.missingDecisions.length} open
          </span>
        </div>

        {brief.missingDecisions.length === 0 ? (
          <p className="text-sm text-slate-100 font-medium py-1">
            0 missing decisions remaining — all open gaps are resolved and confirmed.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
            {brief.missingDecisions.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    {item.topic}
                  </h4>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 whitespace-nowrap">
                    <CircleHelp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.status}</span>
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-100">
                  {item.impact}
                </p>
              </div>
            ))}
          </div>
        )}
      </article>
      )}

      {/* Reference-Grounded Scope & Dependency Audit */}
      {showPart2 && (
      <ScopeDependencyAuditPanel
        brief={brief}
        submittedText={submittedText}
        baselineBrief={baselineBrief}
        onAddDeliverable={onAddDeliverable}
      />
      )}

      {/* Grid for Sections 05 & 06 (Interactive Inline Editing) */}
      {showPart2 && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Section 05: Interactive Deliverables Checklist */}
        <article
          id={isLatestTurn ? 'section-deliverables' : undefined}
          className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
              <ListChecks className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" aria-hidden="true" />
              <span>05. Interactive Deliverables Checklist</span>
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {completedCount} / {brief.deliverables.length} done
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any deliverable text to edit it inline, check off scoped milestones, or add new items.
          </p>

          <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {brief.deliverables.map((item) => {
              const isEditing = editingDeliverableId === item.id;
              return (
                <li key={item.id} className="py-2.5 first:pt-0 flex items-start gap-3 group">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggleDeliverable(item.id)}
                    aria-label={`Mark "${item.text}" as ${item.completed ? 'incomplete' : 'complete'}`}
                    className="mt-1 h-4 w-4 rounded border-[#E5E7EB] dark:border-[#1E293B] text-blue-600 focus:ring-blue-600 cursor-pointer transition-colors duration-200 shrink-0"
                  />

                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={deliverableDraft}
                        onChange={(e) => setDeliverableDraft(e.target.value)}
                        onKeyDown={(e) => handleDeliverableKeyDown(e, item.id)}
                        autoFocus
                        aria-label="Edit deliverable item"
                        className="flex-1 rounded-lg border border-blue-500 bg-[#FAFAFA] dark:bg-[#0B1222] px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:ring-4 focus:ring-blue-600/12 focus:outline-none transition-all duration-200"
                      />
                      <button
                        type="button"
                        onClick={() => commitDeliverableEdit(item.id)}
                        aria-label="Save deliverable edit"
                        className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors duration-200 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDeliverableId(null)}
                        aria-label="Cancel deliverable edit"
                        className="p-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0 space-y-1">
                        <button
                          type="button"
                          onClick={() => startEditDeliverable(item.id, item.text)}
                          className={`w-full text-left text-sm leading-relaxed transition-colors duration-200 cursor-text ${
                            item.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400'
                          }`}
                        >
                          {item.text}
                        </button>
                        {(item.approvedByClient || item.clientComment) && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.approvedByClient && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                Client Approved
                              </span>
                            )}
                            {item.approvedByClient && item.clientComment ? ' · ' : ''}
                            {item.clientComment && <span>Note: {item.clientComment}</span>}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          type="button"
                          onClick={() => startEditDeliverable(item.id, item.text)}
                          aria-label={`Edit "${item.text}"`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDeliverable(item.id)}
                          aria-label={`Remove "${item.text}"`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>

          <form onSubmit={handleAddDeliverableSubmit} className="pt-2 flex items-center gap-2">
            <input
              type="text"
              value={newDeliverableText}
              onChange={(e) => setNewDeliverableText(e.target.value)}
              placeholder="Add new deliverable item..."
              aria-label="New deliverable item"
              className="textarea-inner-shadow flex-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200"
            />
            <button
              type="submit"
              disabled={!newDeliverableText.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-40 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-2xs transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Add Item</span>
            </button>
          </form>
        </article>

        {/* Section 06: Client Questions to Ask */}
        <article
          id={isLatestTurn ? 'section-questions' : undefined}
          className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" aria-hidden="true" />
              <span>06. Client Questions to Ask</span>
            </h3>
            <button
              type="button"
              onClick={onCopyClientEmail}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer transition-opacity duration-200 hover:opacity-80"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Questions</span>
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any question to refine wording inline before pasting into your client email or Slack thread.
          </p>

          <ol className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {brief.clientQuestions.map((item, idx) => {
              const isEditing = editingQuestionId === item.id;
              return (
                <li key={item.id} className="py-3 first:pt-0 flex items-start gap-3 group">
                  <span className="font-mono text-xs font-medium text-slate-400 dark:text-slate-500 mt-1 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  {isEditing ? (
                    <div className="flex-1 space-y-2">
                      <textarea
                        rows={2}
                        value={questionDraft}
                        onChange={(e) => setQuestionDraft(e.target.value)}
                        onKeyDown={(e) => handleQuestionKeyDown(e, item.id)}
                        autoFocus
                        aria-label="Edit client question"
                        className="textarea-inner-shadow w-full rounded-lg border border-blue-500 bg-[#FAFAFA] dark:bg-[#0B1222] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:ring-4 focus:ring-blue-600/12 focus:outline-none transition-all duration-200"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => commitQuestionEdit(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors duration-200 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingQuestionId(null)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => startEditQuestion(item.id, item.question)}
                          className="w-full text-left text-sm leading-relaxed text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 transition-colors duration-200 cursor-text"
                        >
                          {item.question}
                        </button>
                        {(() => {
                          const syncedAnswer = brief.clientQuestionAnswers?.find(
                            (qa) => qa.question === item.question && qa.answer.trim().length > 0,
                          )?.answer;
                          if (!syncedAnswer) return null;
                          return (
                            <p className="text-xs leading-relaxed rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-emerald-900 dark:text-emerald-200">
                              <span className="font-semibold">Client sign-off answer:</span> {syncedAnswer}
                            </p>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          type="button"
                          onClick={() => startEditQuestion(item.id, item.question)}
                          aria-label={`Edit question ${idx + 1}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteQuestion(item.id)}
                          aria-label={`Remove question ${idx + 1}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ol>

          {isLatestTurn &&
            turnNumber < 3 &&
            onApplySignoffAnswersToNextRound &&
            (brief.clientQuestionAnswers?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  Client provided {brief.clientQuestionAnswers?.length} answer(s) via the Sign-Off view. Generate Round {turnNumber + 1} directly from these answers.
                </p>
                <button
                  type="button"
                  onClick={onApplySignoffAnswersToNextRound}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Apply Answers to Round {turnNumber + 1}</span>
                </button>
              </div>
            )}

          <form onSubmit={handleAddQuestionSubmit} className="pt-2 flex items-center gap-2">
            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Add follow-up question..."
              aria-label="New client question"
              className="textarea-inner-shadow flex-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200"
            />
            <button
              type="submit"
              disabled={!newQuestionText.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-40 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-2xs transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Add Question</span>
            </button>
          </form>
        </article>
      </div>
      )}
    </section>
  );
}
