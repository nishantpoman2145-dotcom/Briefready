import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import type { SignoffPayload, StructuredBrief } from './src/types/brief.ts';
import { parseBriefLocally, updateBriefLocally } from './src/utils/localBriefParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

const briefResponseSchema = {
  type: 'object',
  properties: {
    projectTitle: {
      type: 'string',
      description: 'A concise, professional 3-7 word title summarizing the client project.',
    },
    confirmedRequirements: {
      type: 'array',
      description: 'Explicit features and requirements directly stated in the client prompt.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['title', 'detail'],
      },
    },
    unclearWording: {
      type: 'array',
      description: 'Specific vague or subjective phrases from the prompt and why they introduce scope risk.',
      items: {
        type: 'object',
        properties: {
          phrase: { type: 'string' },
          riskLevel: { type: 'string', description: 'Either "High Risk" or "Medium Risk"' },
          explanation: { type: 'string' },
        },
        required: ['phrase', 'riskLevel', 'explanation'],
      },
    },
    missingDecisions: {
      type: 'array',
      description: 'Critical technical, commercial, or operational decisions the client has not made yet.',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          impact: { type: 'string' },
        },
        required: ['topic', 'impact'],
      },
    },
    deliverables: {
      type: 'array',
      description: 'Concrete, actionable checklist items representing project deliverables.',
      items: {
        type: 'string',
      },
    },
    clientQuestions: {
      type: 'array',
      description: 'Polite, specific follow-up questions to send to the client to close scope gaps.',
      items: {
        type: 'string',
      },
    },
  },
  required: [
    'projectTitle',
    'confirmedRequirements',
    'unclearWording',
    'missingDecisions',
    'deliverables',
    'clientQuestions',
  ],
};

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

interface ServerAttachmentInput {
  name: string;
  mimeType: string;
  dataBase64: string;
}

const GEMINI_HYDROGEN_TIMEOUT_MS = 5000;
const GEMINI_LITE_TIMEOUT_MS = 20000;
const HYDROGEN_COOLDOWN_MS = 5 * 60 * 1000;
let hydrogenCooldownUntil = 0;

function getOrderedGeminiCandidates(): Array<{ model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'; timeoutMs: number }> {
  const now = Date.now();
  if (now < hydrogenCooldownUntil) {
    return [
      { model: 'gemini-3.5-flash-lite', timeoutMs: GEMINI_LITE_TIMEOUT_MS },
      { model: 'gemini-4-hydrogen', timeoutMs: GEMINI_HYDROGEN_TIMEOUT_MS },
    ];
  }
  return [
    { model: 'gemini-4-hydrogen', timeoutMs: GEMINI_HYDROGEN_TIMEOUT_MS },
    { model: 'gemini-3.5-flash-lite', timeoutMs: GEMINI_LITE_TIMEOUT_MS },
  ];
}

type InteractionContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string };

function buildAttachmentBlock(attachment: ServerAttachmentInput): InteractionContentBlock {
  if (attachment.mimeType === 'application/pdf') {
    return {
      type: 'document',
      mime_type: attachment.mimeType,
      data: attachment.dataBase64,
    };
  }
  return {
    type: 'image',
    mime_type: attachment.mimeType,
    data: attachment.dataBase64,
  };
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fencedMatch ? fencedMatch[1].trim() : trimmed;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function analyzeWithGemini(
  requestText: string,
  attachment: ServerAttachmentInput | undefined,
  apiKey: string,
): Promise<StructuredBrief> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const inputBlocks: InteractionContentBlock[] = [];

  if (attachment) {
    inputBlocks.push(buildAttachmentBlock(attachment));
  }

  const promptText = requestText
    ? `Analyze the following raw client project request${attachment ? ` and the attached ${attachment.mimeType === 'application/pdf' ? 'PDF document' : 'image'} (${attachment.name})` : ''} and convert it into a structured agency project brief:\n\n"""\n${requestText}\n"""`
    : `Analyze the attached client ${attachment?.mimeType === 'application/pdf' ? 'PDF document' : 'image'} (${attachment?.name ?? 'attachment'}) and convert its requirements, ambiguities, and open questions into a structured agency project brief.`;

  inputBlocks.push({ type: 'text', text: promptText });

  let rawText = '';
  let lastError: unknown = null;

  for (const { model, timeoutMs } of getOrderedGeminiCandidates()) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model,
          input: inputBlocks,
          system_instruction:
            'You are a senior digital agency technical producer and solutions architect. Analyze vague client requests (and any attached screenshot, wireframe image, or PDF brief) with crisp, pragmatic clarity. Quote exact ambiguous phrases or unclear visual/document requirements, surface concrete missing business and technical decisions, produce an actionable deliverables checklist (5-7 items), and write direct, client-ready follow-up questions (4-6 items). Avoid fluff or generic filler.',
          ...(model === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'low' as const } }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: briefResponseSchema,
          },
          store: false,
        }),
        timeoutMs,
        `Gemini ${model}`,
      );
      const candidateText = interaction.output_text?.trim();
      if (candidateText) {
        rawText = stripJsonCodeFence(candidateText);
        break;
      }
      lastError = new Error(`Gemini (${model}) returned an empty response.`);
    } catch (err) {
      if (model === 'gemini-4-hydrogen') {
        hydrogenCooldownUntil = Date.now() + HYDROGEN_COOLDOWN_MS;
      }
      lastError = err;
    }
  }

  if (!rawText) {
    throw lastError instanceof Error ? lastError : new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as {
    projectTitle: string;
    confirmedRequirements: Array<{ title: string; detail: string }>;
    unclearWording: Array<{ phrase: string; riskLevel: string; explanation: string }>;
    missingDecisions: Array<{ topic: string; impact: string }>;
    deliverables: string[];
    clientQuestions: string[];
  };

  return {
    projectTitle:
      typeof parsed.projectTitle === 'string' && parsed.projectTitle.trim()
        ? parsed.projectTitle.trim()
        : 'Structured Project Brief',
    quotedOriginalRequest:
      requestText ||
      (attachment
        ? `No written message provided — analyzed attached file "${attachment.name}".`
        : ''),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements: (Array.isArray(parsed.confirmedRequirements)
      ? parsed.confirmedRequirements
      : []
    )
      .filter((item) => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: `req-${idx + 1}`,
        title:
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : `Requirement ${idx + 1}`,
        detail: typeof item.detail === 'string' ? item.detail.trim() : '',
      })),
    unclearWording: (Array.isArray(parsed.unclearWording) ? parsed.unclearWording : [])
      .filter((item) => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: `amb-${idx + 1}`,
        phrase: typeof item.phrase === 'string' ? item.phrase.trim() : 'Unclear requirement',
        riskLevel: item.riskLevel === 'Medium Risk' ? 'Medium Risk' : 'High Risk',
        explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
      })),
    missingDecisions: (Array.isArray(parsed.missingDecisions) ? parsed.missingDecisions : [])
      .filter((item) => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: `dec-${idx + 1}`,
        topic: typeof item.topic === 'string' ? item.topic.trim() : 'Open Decision',
        status: 'Needs Decision',
        impact: typeof item.impact === 'string' ? item.impact.trim() : '',
      })),
    deliverables: (Array.isArray(parsed.deliverables) ? parsed.deliverables : [])
      .filter((text): text is string => typeof text === 'string' && text.trim().length > 0)
      .map((text, idx) => ({
        id: `del-${idx + 1}`,
        text: text.trim(),
        completed: false,
      })),
    clientQuestions: (Array.isArray(parsed.clientQuestions) ? parsed.clientQuestions : [])
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
      .map((question, idx) => ({
        id: `q-${idx + 1}`,
        question: question.trim(),
      })),
    source: 'gemini',
    generatedAt: new Date().toISOString(),
  };
}

const updateBriefResponseSchema = {
  type: 'object',
  properties: {
    ...briefResponseSchema.properties,
    resolvedDecisions: {
      type: 'array',
      description: 'Short bullet list of missing decisions or ambiguities resolved by this client reply.',
      items: { type: 'string' },
    },
    newlyConfirmed: {
      type: 'array',
      description: 'Short labels of newly confirmed requirements introduced in this update.',
      items: { type: 'string' },
    },
  },
  required: [...briefResponseSchema.required, 'resolvedDecisions', 'newlyConfirmed'],
};

async function updateWithGemini(
  previousBrief: StructuredBrief,
  answersText: string,
  attachment: ServerAttachmentInput | undefined,
  roundNumber: number,
  apiKey: string,
): Promise<StructuredBrief> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const isFinalRound = roundNumber >= 3;
  const inputBlocks: InteractionContentBlock[] = [];
  if (attachment) {
    inputBlocks.push(buildAttachmentBlock(attachment));
  }

  const contextSummary = JSON.stringify(
    {
      projectTitle: previousBrief.projectTitle,
      confirmedRequirements: previousBrief.confirmedRequirements,
      unclearWording: previousBrief.unclearWording,
      missingDecisions: previousBrief.missingDecisions,
      deliverables: previousBrief.deliverables,
      clientQuestions: previousBrief.clientQuestions,
    },
    null,
    2,
  );

  const finalRoundDirective = isFinalRound
    ? ' This is ROUND 3 (FINAL CONFIRMATION ROUND): finalize and confirm ALL remaining scope decisions and clarifications into Confirmed Requirements so missingDecisions and unclearWording are empty arrays ([]) and the project brief is 100% confirmed.'
    : '';

  inputBlocks.push({
    type: 'text',
    text: `Here is the PREVIOUS structured brief:\n${contextSummary}\n\nHere are the CLIENT'S UPDATED ANSWERS${attachment ? ` (along with attached ${attachment.mimeType === 'application/pdf' ? 'PDF' : 'image'} "${attachment.name}")` : ''}:\n"""\n${answersText || 'See attached file.'}\n"""\n\nUpdate the brief cleanly: keep earlier confirmed requirements, extract complete sentence or paragraph details following any matched keyword/header (do not truncate at newlines or greetings), promote resolved missing decisions/clarifications into Confirmed Requirements, remove resolved items from Missing Decisions and Unclear Wording (specifically resolving "Unspecified Acceptance Criteria" if the client addresses acceptance criteria, success criteria, definition of done, or out of scope), refine the Deliverables Checklist, and leave only remaining unanswered Client Questions.${finalRoundDirective}`,
  });

  let rawText = '';
  let lastError: unknown = null;

  for (const { model, timeoutMs } of getOrderedGeminiCandidates()) {
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model,
          input: inputBlocks,
          system_instruction:
            'You are a senior digital agency technical producer updating a living project brief after receiving client follow-up answers. Never lose previously confirmed requirements unless contradicted by the client. Accurately move resolved gaps into Confirmed Requirements and produce an updated deliverables checklist and remaining follow-up questions.',
          ...(model === 'gemini-4-hydrogen'
            ? { generation_config: { thinking_level: 'low' as const } }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: updateBriefResponseSchema,
          },
          store: false,
        }),
        timeoutMs,
        `Gemini ${model}`,
      );
      const candidateText = interaction.output_text?.trim();
      if (candidateText) {
        rawText = stripJsonCodeFence(candidateText);
        break;
      }
      lastError = new Error(`Gemini (${model}) returned an empty update response.`);
    } catch (err) {
      if (model === 'gemini-4-hydrogen') {
        hydrogenCooldownUntil = Date.now() + HYDROGEN_COOLDOWN_MS;
      }
      lastError = err;
    }
  }

  if (!rawText) {
    throw lastError instanceof Error ? lastError : new Error('Gemini returned an empty update response.');
  }

  const parsed = JSON.parse(rawText) as {
    projectTitle: string;
    confirmedRequirements: Array<{ title: string; detail: string }>;
    unclearWording: Array<{ phrase: string; riskLevel: string; explanation: string }>;
    missingDecisions: Array<{ topic: string; impact: string }>;
    deliverables: string[];
    clientQuestions: string[];
    resolvedDecisions: string[];
    newlyConfirmed: string[];
  };

  const missingDecisions = (Array.isArray(parsed.missingDecisions) ? parsed.missingDecisions : [])
    .filter((item) => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: `dec-${idx + 1}-${Date.now()}`,
      topic: typeof item.topic === 'string' ? item.topic.trim() : 'Open Decision',
      status: 'Needs Decision' as const,
      impact: typeof item.impact === 'string' ? item.impact.trim() : '',
    }));

  const nextConfirmed = (Array.isArray(parsed.confirmedRequirements)
    ? parsed.confirmedRequirements
    : []
  )
    .filter((item) => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: `req-${idx + 1}-${Date.now()}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim()
          : `Requirement ${idx + 1}`,
      detail: typeof item.detail === 'string' ? item.detail.trim() : '',
    }));

  const existingTitles = new Set(nextConfirmed.map((r) => r.title.trim().toLowerCase()));
  const priorConfirmed = Array.isArray(previousBrief.confirmedRequirements)
    ? previousBrief.confirmedRequirements.filter(
        (prevReq) =>
          Boolean(prevReq && typeof prevReq === 'object' && typeof prevReq.title === 'string'),
      )
    : [];
  const preservedPrior = priorConfirmed.filter(
    (prevReq) => !existingTitles.has(prevReq.title.trim().toLowerCase()),
  );
  const mergedConfirmedRequirements = [...preservedPrior, ...nextConfirmed];

  const priorDeliverables = Array.isArray(previousBrief.deliverables)
    ? previousBrief.deliverables
    : [];

  return {
    projectTitle:
      typeof parsed.projectTitle === 'string' && parsed.projectTitle.trim()
        ? parsed.projectTitle.trim()
        : previousBrief.projectTitle,
    quotedOriginalRequest:
      answersText ||
      (attachment
        ? `Client submitted update attachment "${attachment.name}".`
        : previousBrief.quotedOriginalRequest),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements: mergedConfirmedRequirements,
    unclearWording: (Array.isArray(parsed.unclearWording) ? parsed.unclearWording : [])
      .filter((item) => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: `amb-${idx + 1}-${Date.now()}`,
        phrase: typeof item.phrase === 'string' ? item.phrase.trim() : 'Unclear requirement',
        riskLevel: item.riskLevel === 'Medium Risk' ? 'Medium Risk' : 'High Risk',
        explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
      })),
    missingDecisions,
    deliverables: (Array.isArray(parsed.deliverables) ? parsed.deliverables : [])
      .filter((text): text is string => typeof text === 'string' && text.trim().length > 0)
      .map((text, idx) => {
        const cleanText = text.trim();
        const priorMatch = priorDeliverables.find(
          (d) => typeof d.text === 'string' && d.text.toLowerCase() === cleanText.toLowerCase(),
        );
        return {
          id: `del-${idx + 1}-${Date.now()}`,
          text: cleanText,
          completed: priorMatch ? priorMatch.completed : false,
        };
      }),
    clientQuestions: (Array.isArray(parsed.clientQuestions) ? parsed.clientQuestions : [])
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
      .map((question, idx) => ({
        id: `q-${idx + 1}-${Date.now()}`,
        question: question.trim(),
      })),
    revisionSummary: {
      resolvedDecisions: Array.isArray(parsed.resolvedDecisions)
        ? parsed.resolvedDecisions.filter((s): s is string => typeof s === 'string')
        : [],
      newlyConfirmed: Array.isArray(parsed.newlyConfirmed)
        ? parsed.newlyConfirmed.filter((s): s is string => typeof s === 'string')
        : [],
      remainingOpenCount: missingDecisions.length,
    },
    source: 'gemini',
    generatedAt: new Date().toISOString(),
  };
}

const SIGNOFF_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const MAX_STORED_SIGNOFFS = 500;
const SIGNOFF_STORE_PATH = path.resolve(__dirname, '.data', 'signoffs.json');
const signoffStore = new Map<string, { payload: SignoffPayload; updatedAt: string }>();

function loadSignoffStoreFromDisk() {
  try {
    if (!fs.existsSync(SIGNOFF_STORE_PATH)) return;
    const raw = fs.readFileSync(SIGNOFF_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, { payload: SignoffPayload; updatedAt: string }>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [sid, entry] of Object.entries(parsed)) {
      if (SIGNOFF_ID_RE.test(sid) && entry && typeof entry === 'object' && entry.payload) {
        signoffStore.set(sid, entry);
      }
    }
  } catch {
    // Non-fatal if .data/signoffs.json does not exist or cannot be read
  }
}

function persistSignoffStoreToDisk() {
  try {
    fs.mkdirSync(path.dirname(SIGNOFF_STORE_PATH), { recursive: true });
    const obj: Record<string, { payload: SignoffPayload; updatedAt: string }> = {};
    for (const [sid, entry] of signoffStore.entries()) {
      obj[sid] = entry;
    }
    fs.writeFileSync(SIGNOFF_STORE_PATH, JSON.stringify(obj), 'utf8');
  } catch {
    // Ignore disk write failure on read-only hosts; in-memory store still serves active process
  }
}

function sanitizeServerSignoffPayload(raw: unknown, sid: string): SignoffPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Partial<SignoffPayload>;
  if (typeof candidate.projectTitle !== 'string' || !candidate.projectTitle.trim()) return null;

  const deliverables = Array.isArray(candidate.deliverables)
    ? (candidate.deliverables as unknown[])
        .filter(
          (item): item is { id?: string; text: string; approved?: boolean; comment?: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { text?: unknown }).text === 'string' &&
            (item as { text: string }).text.trim().length > 0,
        )
        .slice(0, 100)
        .map((d, idx) => ({
          id: typeof d.id === 'string' && d.id.trim() ? d.id.trim().slice(0, 80) : `del-${idx + 1}`,
          text: d.text.trim().slice(0, 500),
          approved: Boolean(d.approved),
          comment: typeof d.comment === 'string' && d.comment.trim() ? d.comment.trim().slice(0, 1000) : undefined,
        }))
    : [];

  const openQuestions = Array.isArray(candidate.openQuestions)
    ? candidate.openQuestions
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .slice(0, 50)
        .map((q) => q.trim().slice(0, 500))
    : [];

  const questionAnswers = Array.isArray(candidate.questionAnswers)
    ? openQuestions.map((_, idx) => {
        const val = candidate.questionAnswers?.[idx];
        return typeof val === 'string' ? val.trim().slice(0, 1000) : '';
      })
    : undefined;

  return {
    v: 1,
    sid,
    projectTitle: candidate.projectTitle.trim().slice(0, 180),
    timeline:
      typeof candidate.timeline === 'string' && candidate.timeline.trim()
        ? candidate.timeline.trim().slice(0, 400)
        : 'TBD',
    assumptions: Array.isArray(candidate.assumptions)
      ? candidate.assumptions
          .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
          .slice(0, 50)
          .map((a) => a.trim().slice(0, 500))
      : [],
    confirmedScope: Array.isArray(candidate.confirmedScope)
      ? candidate.confirmedScope
          .filter(
            (item): item is { title: string; detail: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof item.title === 'string' &&
              typeof item.detail === 'string',
          )
          .slice(0, 60)
          .map((item) => ({
            title: item.title.trim().slice(0, 200),
            detail: item.detail.trim().slice(0, 600),
          }))
      : [],
    deliverables,
    openQuestions,
    questionAnswers,
    clientName:
      typeof candidate.clientName === 'string' && candidate.clientName.trim()
        ? candidate.clientName.trim().slice(0, 120)
        : undefined,
    lockedAt:
      typeof candidate.lockedAt === 'string' && !Number.isNaN(Date.parse(candidate.lockedAt))
        ? candidate.lockedAt
        : undefined,
  };
}

async function startServer() {
  loadSignoffStoreFromDisk();
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  app.get('/api/signoff/:sid', (req: Request, res: Response) => {
    const sid = typeof req.params.sid === 'string' ? req.params.sid.trim() : '';
    if (!SIGNOFF_ID_RE.test(sid)) {
      res.status(400).json({ error: 'Invalid sign-off identifier.' });
      return;
    }
    const existing = signoffStore.get(sid);
    if (!existing) {
      res.status(404).json({ error: 'Sign-off record not found.' });
      return;
    }
    res.json({
      sid,
      payload: existing.payload,
      updatedAt: existing.updatedAt,
    });
  });

  app.post('/api/signoff', (req: Request, res: Response) => {
    const body = req.body as { sid?: unknown; payload?: unknown };
    const candidatePayload = body?.payload ?? body;
    const rawSid =
      typeof body?.sid === 'string'
        ? body.sid.trim()
        : typeof (candidatePayload as { sid?: unknown })?.sid === 'string'
          ? String((candidatePayload as { sid?: unknown }).sid).trim()
          : '';

    const sid = SIGNOFF_ID_RE.test(rawSid)
      ? rawSid
      : `so-${crypto.randomBytes(6).toString('hex')}`;

    const sanitized = sanitizeServerSignoffPayload(candidatePayload, sid);
    if (!sanitized) {
      res.status(400).json({ error: 'Invalid sign-off payload.' });
      return;
    }

    if (signoffStore.size >= MAX_STORED_SIGNOFFS && !signoffStore.has(sid)) {
      const oldestKey = signoffStore.keys().next().value;
      if (oldestKey) {
        signoffStore.delete(oldestKey);
      }
    }

    const updatedAt = new Date().toISOString();
    signoffStore.set(sid, { payload: sanitized, updatedAt });
    persistSignoffStoreToDisk();

    res.json({ sid, payload: sanitized, updatedAt });
  });

  app.post('/api/analyze-brief', async (req: Request, res: Response) => {
    const body = req.body as {
      requestText?: unknown;
      engine?: unknown;
      attachment?: unknown;
    };
    const requestText = typeof body?.requestText === 'string' ? body.requestText.trim() : '';
    const requestedEngine = body?.engine === 'local' ? 'local' : 'auto';

    let attachment: ServerAttachmentInput | undefined;
    if (body?.attachment && typeof body.attachment === 'object') {
      const rawAtt = body.attachment as Record<string, unknown>;
      const name = typeof rawAtt.name === 'string' ? rawAtt.name.trim() : '';
      const mimeType = typeof rawAtt.mimeType === 'string' ? rawAtt.mimeType.trim() : '';
      const dataBase64 = typeof rawAtt.dataBase64 === 'string' ? rawAtt.dataBase64.trim() : '';
      if (name && dataBase64 && ALLOWED_MIME_TYPES.has(mimeType)) {
        attachment = { name, mimeType, dataBase64 };
      } else if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported file format. Please upload a PNG, JPG, WEBP image or a PDF document.',
        });
        return;
      }
    }

    if (requestText.length < 10 && !attachment) {
      res.status(400).json({
        error: 'Please enter at least 10 characters or upload an image/PDF file to analyze.',
      });
      return;
    }

    if (requestedEngine === 'local') {
      const brief = parseBriefLocally(
        requestText,
        attachment ? { name: attachment.name, mimeType: attachment.mimeType } : undefined,
      );
      res.json({ brief });
      return;
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_API_KEY_MISSING',
        error: 'Gemini API key is not configured in environment secrets.',
      });
      return;
    }

    try {
      const brief = await analyzeWithGemini(requestText, attachment, apiKey);
      res.json({ brief });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to analyze brief with Gemini API.';
      console.warn('Gemini API fallback notice:', message);
      res.status(502).json({
        code: 'GEMINI_API_ERROR',
        error: message,
      });
    }
  });

  app.post('/api/update-brief', async (req: Request, res: Response) => {
    const body = req.body as {
      previousBrief?: StructuredBrief;
      answersText?: unknown;
      engine?: unknown;
      attachment?: unknown;
      roundNumber?: unknown;
    };
    const previousBrief = body?.previousBrief;
    const answersText = typeof body?.answersText === 'string' ? body.answersText.trim() : '';
    const requestedEngine = body?.engine === 'local' ? 'local' : 'auto';
    const roundNumber = typeof body?.roundNumber === 'number' && body.roundNumber >= 2 ? body.roundNumber : 2;
    const isFinalRound = roundNumber >= 3;

    if (!previousBrief || typeof previousBrief !== 'object') {
      res.status(400).json({ error: 'Missing previous brief context for update.' });
      return;
    }

    let attachment: ServerAttachmentInput | undefined;
    if (body?.attachment && typeof body.attachment === 'object') {
      const rawAtt = body.attachment as Record<string, unknown>;
      const name = typeof rawAtt.name === 'string' ? rawAtt.name.trim() : '';
      const mimeType = typeof rawAtt.mimeType === 'string' ? rawAtt.mimeType.trim() : '';
      const dataBase64 = typeof rawAtt.dataBase64 === 'string' ? rawAtt.dataBase64.trim() : '';
      if (name && dataBase64 && ALLOWED_MIME_TYPES.has(mimeType)) {
        attachment = { name, mimeType, dataBase64 };
      } else if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported file format. Please upload a PNG, JPG, WEBP image or a PDF document.',
        });
        return;
      }
    }

    if (answersText.length < 5 && !attachment) {
      res.status(400).json({
        error: 'Please enter client answer notes or upload an image/PDF of their reply.',
      });
      return;
    }

    if (requestedEngine === 'local') {
      const brief = updateBriefLocally(
        previousBrief,
        answersText,
        attachment ? { name: attachment.name, mimeType: attachment.mimeType } : undefined,
        isFinalRound,
      );
      res.json({ brief });
      return;
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        code: 'GEMINI_API_KEY_MISSING',
        error: 'Gemini API key is not configured in environment secrets.',
      });
      return;
    }

    try {
      const brief = await updateWithGemini(previousBrief, answersText, attachment, roundNumber, apiKey);
      res.json({ brief });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update brief with Gemini API.';
      console.warn('Gemini API update fallback notice:', message);
      res.status(502).json({
        code: 'GEMINI_API_ERROR',
        error: message,
      });
    }
  });

  app.post('/api/inspect-url', async (req: Request, res: Response) => {
    const body = req.body as { url?: unknown };
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';

    if (!rawUrl) {
      res.status(400).json({ error: 'Please provide a website URL to inspect.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`);
    } catch {
      res.status(400).json({ error: 'Invalid website URL format.' });
      return;
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      res.status(400).json({ error: 'Only HTTP and HTTPS URLs can be inspected.' });
      return;
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    const isPrivateHost =
      hostname === 'localhost' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.endsWith('.local') ||
      hostname.startsWith('127.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);

    if (isPrivateHost) {
      res.status(400).json({ error: 'Local or private network URLs cannot be fetched by the inspector. Please paste the page HTML or feature text directly.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'BriefReady-Audit-Inspector/1.0',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        },
      });

      if (!response.ok) {
        res.status(502).json({
          error: `Website returned HTTP ${response.status}. Paste the webpage text or HTML directly below to run the audit.`,
        });
        return;
      }

      const rawHtml = (await response.text()).slice(0, 500_000);
      const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch =
        rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
        rawHtml.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);

      const strippedText = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<(h1|h2|h3|nav|button|a|form|input|label|li|p|footer|header)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s*\n+/g, '\n')
        .trim()
        .slice(0, 24_000);

      const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
      const metaDescription = descMatch ? descMatch[1].replace(/\s+/g, ' ').trim() : '';

      const combinedSummary = [
        title ? `Page Title: ${title}` : '',
        metaDescription ? `Meta Description: ${metaDescription}` : '',
        strippedText,
      ]
        .filter(Boolean)
        .join('\n\n');

      res.json({
        url: parsedUrl.toString(),
        title,
        metaDescription,
        extractedText: combinedSummary,
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Timed out waiting for the target URL.'
          : 'Could not fetch this URL directly (blocked by CORS/bot protection or offline).';
      res.status(502).json({
        error: `${msg} Paste the webpage text, HTML, or feature list directly below to run the audit.`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BriefReady server:', err);
  process.exit(1);
});
