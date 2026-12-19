import LZString from 'lz-string';
import type { SignoffPayload, StructuredBrief } from '../types/brief.ts';

function deriveTimeline(brief: StructuredBrief): string {
  const combined = [
    brief.quotedOriginalRequest,
    ...brief.confirmedRequirements.map((r) => `${r.title}: ${r.detail}`),
    ...brief.missingDecisions.map((m) => `${m.topic}: ${m.impact}`),
  ].join(' ');

  const timelineReq = brief.confirmedRequirements.find((r) =>
    /timeline|launch|milestone|deadline|schedule|date/i.test(`${r.title} ${r.detail}`),
  );
  if (timelineReq) {
    return timelineReq.detail;
  }

  const dateMatch = combined.match(
    /\b(?:jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\b\d+\s+(?:weeks?|months?|days?)\b|\bq[1-4]\s*\d{0,4}/i,
  );
  if (dateMatch) {
    return `Target schedule referenced by client: ${dateMatch[0]}`;
  }

  return 'Pending final target launch date confirmation during kickoff.';
}

export function buildSignoffPayloadFromBrief(brief: StructuredBrief): SignoffPayload {
  const assumptions: string[] = [
    ...brief.missingDecisions.map((d) => `Open Decision — ${d.topic}: ${d.impact}`),
    ...brief.unclearWording.map((u) => `Scope Guardrail (${u.riskLevel}) — ${u.phrase}: ${u.explanation}`),
  ];

  if (assumptions.length === 0) {
    assumptions.push(
      'All core scope decisions and acceptance criteria are confirmed for Phase 1 delivery.',
    );
  }

  return {
    v: 1,
    sid: brief.signoffId,
    projectTitle: brief.projectTitle,
    timeline: deriveTimeline(brief),
    assumptions,
    confirmedScope: brief.confirmedRequirements.map((r) => ({
      title: r.title,
      detail: r.detail,
    })),
    deliverables: brief.deliverables.map((d) => ({
      id: d.id,
      text: d.text,
      approved: d.approvedByClient ?? false,
      comment: d.clientComment,
    })),
    openQuestions: brief.clientQuestions.map((q) => q.question),
    questionAnswers: brief.clientQuestions.map(
      (q) =>
        brief.clientQuestionAnswers?.find((entry) => entry.question === q.question)?.answer ?? '',
    ),
    clientName: brief.clientSignoff?.clientName,
    lockedAt: brief.clientSignoff?.lockedAt,
  };
}

export function encodeSignoffPayload(payload: SignoffPayload): string {
  const json = JSON.stringify(payload);
  return LZString.compressToEncodedURIComponent(json);
}

const MAX_ENCODED_SIGNOFF_CHARS = 60000;

export function decodeSignoffPayload(encoded: string): SignoffPayload | null {
  if (!encoded || typeof encoded !== 'string') return null;
  const trimmed = encoded.trim();
  if (!trimmed || trimmed.length > MAX_ENCODED_SIGNOFF_CHARS) return null;

  try {
    const decompressed = LZString.decompressFromEncodedURIComponent(trimmed);
    if (!decompressed || !decompressed.startsWith('{')) return null;

    const parsed = JSON.parse(decompressed) as Partial<SignoffPayload>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.projectTitle !== 'string' ||
      parsed.projectTitle.trim().length === 0
    ) {
      return null;
    }

    const safeAssumptions = Array.isArray(parsed.assumptions)
      ? parsed.assumptions.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];

    const safeConfirmedScope = Array.isArray(parsed.confirmedScope)
      ? parsed.confirmedScope
          .filter(
            (item): item is { title: string; detail: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof item.title === 'string' &&
              typeof item.detail === 'string',
          )
      : [];

    const safeDeliverables = Array.isArray(parsed.deliverables)
      ? (parsed.deliverables as unknown[])
          .filter(
            (item): item is { id?: string; text: string; approved?: boolean; comment?: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as { text?: unknown }).text === 'string' &&
              ((item as { text: string }).text).trim().length > 0,
          )
          .map((d, idx) => ({
            id: typeof d.id === 'string' && d.id.trim() ? d.id : `del-${idx + 1}`,
            text: d.text.trim(),
            approved: Boolean(d.approved),
            comment: typeof d.comment === 'string' ? d.comment : undefined,
          }))
      : [];

    const safeOpenQuestions = Array.isArray(parsed.openQuestions)
      ? parsed.openQuestions.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];

    const safeQuestionAnswers = Array.isArray(parsed.questionAnswers)
      ? safeOpenQuestions.map((_, idx) => {
          const rawAns = parsed.questionAnswers?.[idx];
          return typeof rawAns === 'string' ? rawAns.slice(0, 1000) : '';
        })
      : undefined;

    const safeLockedAt =
      typeof parsed.lockedAt === 'string' && !Number.isNaN(Date.parse(parsed.lockedAt))
        ? parsed.lockedAt
        : undefined;

    const safeSid =
      typeof parsed.sid === 'string' && /^[a-zA-Z0-9_-]{6,64}$/.test(parsed.sid.trim())
        ? parsed.sid.trim()
        : undefined;

    return {
      v: 1,
      sid: safeSid,
      projectTitle: parsed.projectTitle.trim().slice(0, 180),
      timeline: typeof parsed.timeline === 'string' && parsed.timeline.trim() ? parsed.timeline.trim() : 'TBD',
      assumptions: safeAssumptions,
      confirmedScope: safeConfirmedScope,
      deliverables: safeDeliverables,
      openQuestions: safeOpenQuestions,
      questionAnswers: safeQuestionAnswers,
      clientName:
        typeof parsed.clientName === 'string' && parsed.clientName.trim()
          ? parsed.clientName.trim().slice(0, 120)
          : undefined,
      lockedAt: safeLockedAt,
    };
  } catch {
    return null;
  }
}

export function buildSignoffUrl(payload: SignoffPayload): string {
  const encoded = encodeSignoffPayload(payload);
  const url = new URL(window.location.href);
  url.searchParams.set('signoff', encoded);
  return url.toString();
}
