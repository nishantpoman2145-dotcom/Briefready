import { AlertOctagon, AlertTriangle, Check, Plus, ShieldAlert } from 'lucide-react';
import type { StructuredBrief } from '../types/brief.ts';
import {
  analyzeScopeDependencies,
  isDeliverableAlreadyInScope,
} from '../utils/scopeDependencyAudit.ts';

interface ScopeDependencyAuditPanelProps {
  brief: StructuredBrief;
  submittedText?: string;
  baselineBrief?: StructuredBrief;
  onAddDeliverable: (text: string) => void;
}

export function ScopeDependencyAuditPanel({
  brief,
  submittedText,
  baselineBrief,
  onAddDeliverable,
}: ScopeDependencyAuditPanelProps) {
  const findings = analyzeScopeDependencies(brief, submittedText, baselineBrief);
  const criticalCount = findings.filter((f) => f.severity === 'Critical').length;
  const recommendedCount = findings.filter((f) => f.severity === 'Recommended').length;

  return (
    <article
      id="section-scope-audit"
      className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 space-y-4 surface-card transition-all duration-200"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>Scope, Conflict &amp; Dependency Audit</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reference-grounded checker flagging shifting scope conflicts, delivery constraint risks, and hidden technical dependencies.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          <span>{criticalCount} Critical</span>
          <span aria-hidden="true">·</span>
          <span>{recommendedCount} Recommended</span>
        </div>
      </div>

      {findings.length === 0 ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium py-2">
          No scope boundary conflicts, delivery constraint risks, or hidden dependencies detected.
        </p>
      ) : (
        <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
          {findings.map((finding) => {
            const alreadyAdded = isDeliverableAlreadyInScope(
              brief.deliverables,
              finding.deliverableText,
            );
            const isCritical = finding.severity === 'Critical';
            const kindLabel = finding.findingKind ?? 'Dependency';

            return (
              <li
                key={finding.id}
                className="py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                        isCritical
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isCritical ? (
                        <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{finding.severity}</span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      {kindLabel}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {finding.category}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {finding.title}
                  </p>

                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {finding.reason}
                  </p>

                  {finding.exactQuote && (
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 pt-0.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Triggered by quote:
                      </span>{' '}
                      <span className="italic">&ldquo;{finding.exactQuote}&rdquo;</span>
                    </p>
                  )}
                </div>

                <div className="shrink-0 lg:pt-1">
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => onAddDeliverable(finding.deliverableText)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 ${
                      alreadyAdded
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-blue-600 hover:border-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:border-blue-600 dark:hover:text-white text-slate-800 dark:text-slate-100 shadow-2xs cursor-pointer active:scale-[0.98]'
                    }`}
                  >
                    {alreadyAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Added to Scope</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Add to Scope</span>
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
