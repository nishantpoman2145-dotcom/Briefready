import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type { StructuredBrief } from './src/types/brief.ts';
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
  type: Type.OBJECT,
  properties: {
    projectTitle: {
      type: Type.STRING,
      description: 'A concise, professional 3-7 word title summarizing the client project.',
    },
    confirmedRequirements: {
      type: Type.ARRAY,
      description: 'Explicit features and requirements directly stated in the client prompt.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ['title', 'detail'],
      },
    },
    unclearWording: {
      type: Type.ARRAY,
      description: 'Specific vague or subjective phrases from the prompt and why they introduce scope risk.',
      items: {
        type: Type.OBJECT,
        properties: {
          phrase: { type: Type.STRING },
          riskLevel: { type: Type.STRING, description: 'Either "High Risk" or "Medium Risk"' },
          explanation: { type: Type.STRING },
        },
        required: ['phrase', 'riskLevel', 'explanation'],
      },
    },
    missingDecisions: {
      type: Type.ARRAY,
      description: 'Critical technical, commercial, or operational decisions the client has not made yet.',
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          impact: { type: Type.STRING },
        },
        required: ['topic', 'impact'],
      },
    },
    deliverables: {
      type: Type.ARRAY,
      description: 'Concrete, actionable checklist items representing project deliverables.',
      items: {
        type: Type.STRING,
      },
    },
    clientQuestions: {
      type: Type.ARRAY,
      description: 'Polite, specific follow-up questions to send to the client to close scope gaps.',
      items: {
        type: Type.STRING,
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

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (attachment) {
    parts.push({
      inlineData: {
        mimeType: attachment.mimeType,
        data: attachment.dataBase64,
      },
    });
  }

  const promptText = requestText
    ? `Analyze the following raw client project request${attachment ? ` and the attached ${attachment.mimeType === 'application/pdf' ? 'PDF document' : 'image'} (${attachment.name})` : ''} and convert it into a structured agency project brief:\n\n"""\n${requestText}\n"""`
    : `Analyze the attached client ${attachment?.mimeType === 'application/pdf' ? 'PDF document' : 'image'} (${attachment?.name ?? 'attachment'}) and convert its requirements, ambiguities, and open questions into a structured agency project brief.`;

  parts.push({ text: promptText });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a senior digital agency technical producer and solutions architect. Analyze vague client requests (and any attached screenshot, wireframe image, or PDF brief) with crisp, pragmatic clarity. Quote exact ambiguous phrases or unclear visual/document requirements, surface concrete missing business and technical decisions, produce an actionable deliverables checklist (5-7 items), and write direct, client-ready follow-up questions (4-6 items). Avoid fluff or generic filler.',
      responseMimeType: 'application/json',
      responseSchema: briefResponseSchema,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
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
    projectTitle: parsed.projectTitle || 'Structured Project Brief',
    quotedOriginalRequest:
      requestText ||
      (attachment
        ? `No written message provided — analyzed attached file "${attachment.name}".`
        : ''),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements: (parsed.confirmedRequirements || []).map((item, idx) => ({
      id: `req-${idx + 1}`,
      title: item.title,
      detail: item.detail,
    })),
    unclearWording: (parsed.unclearWording || []).map((item, idx) => ({
      id: `amb-${idx + 1}`,
      phrase: item.phrase,
      riskLevel: item.riskLevel === 'Medium Risk' ? 'Medium Risk' : 'High Risk',
      explanation: item.explanation,
    })),
    missingDecisions: (parsed.missingDecisions || []).map((item, idx) => ({
      id: `dec-${idx + 1}`,
      topic: item.topic,
      status: 'Needs Decision',
      impact: item.impact,
    })),
    deliverables: (parsed.deliverables || []).map((text, idx) => ({
      id: `del-${idx + 1}`,
      text,
      completed: false,
    })),
    clientQuestions: (parsed.clientQuestions || []).map((question, idx) => ({
      id: `q-${idx + 1}`,
      question,
    })),
    source: 'gemini',
    generatedAt: new Date().toISOString(),
  };
}

const updateBriefResponseSchema = {
  type: Type.OBJECT,
  properties: {
    ...briefResponseSchema.properties,
    resolvedDecisions: {
      type: Type.ARRAY,
      description: 'Short bullet list of missing decisions or ambiguities resolved by this client reply.',
      items: { type: Type.STRING },
    },
    newlyConfirmed: {
      type: Type.ARRAY,
      description: 'Short labels of newly confirmed requirements introduced in this update.',
      items: { type: Type.STRING },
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
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (attachment) {
    parts.push({
      inlineData: {
        mimeType: attachment.mimeType,
        data: attachment.dataBase64,
      },
    });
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

  parts.push({
    text: `Here is the PREVIOUS structured brief:\n${contextSummary}\n\nHere are the CLIENT'S UPDATED ANSWERS${attachment ? ` (along with attached ${attachment.mimeType === 'application/pdf' ? 'PDF' : 'image'} "${attachment.name}")` : ''}:\n"""\n${answersText || 'See attached file.'}\n"""\n\nUpdate the brief cleanly: keep earlier confirmed requirements, promote resolved missing decisions/clarifications into Confirmed Requirements, remove resolved items from Missing Decisions and Unclear Wording, refine the Deliverables Checklist, and leave only remaining unanswered Client Questions.${finalRoundDirective}`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a senior digital agency technical producer updating a living project brief after receiving client follow-up answers. Never lose previously confirmed requirements unless contradicted by the client. Accurately move resolved gaps into Confirmed Requirements and produce an updated deliverables checklist and remaining follow-up questions.',
      responseMimeType: 'application/json',
      responseSchema: updateBriefResponseSchema,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty update response.');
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

  const missingDecisions = (parsed.missingDecisions || []).map((item, idx) => ({
    id: `dec-${idx + 1}-${Date.now()}`,
    topic: item.topic,
    status: 'Needs Decision' as const,
    impact: item.impact,
  }));

  return {
    projectTitle: parsed.projectTitle || previousBrief.projectTitle,
    quotedOriginalRequest:
      answersText ||
      (attachment
        ? `Client submitted update attachment "${attachment.name}".`
        : previousBrief.quotedOriginalRequest),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements: (parsed.confirmedRequirements || []).map((item, idx) => ({
      id: `req-${idx + 1}-${Date.now()}`,
      title: item.title,
      detail: item.detail,
    })),
    unclearWording: (parsed.unclearWording || []).map((item, idx) => ({
      id: `amb-${idx + 1}-${Date.now()}`,
      phrase: item.phrase,
      riskLevel: item.riskLevel === 'Medium Risk' ? 'Medium Risk' : 'High Risk',
      explanation: item.explanation,
    })),
    missingDecisions,
    deliverables: (parsed.deliverables || []).map((text, idx) => {
      const priorMatch = previousBrief.deliverables.find(
        (d) => d.text.toLowerCase() === text.toLowerCase(),
      );
      return {
        id: `del-${idx + 1}-${Date.now()}`,
        text,
        completed: priorMatch ? priorMatch.completed : false,
      };
    }),
    clientQuestions: (parsed.clientQuestions || []).map((question, idx) => ({
      id: `q-${idx + 1}-${Date.now()}`,
      question,
    })),
    revisionSummary: {
      resolvedDecisions: parsed.resolvedDecisions || [],
      newlyConfirmed: parsed.newlyConfirmed || [],
      remainingOpenCount: missingDecisions.length,
    },
    source: 'gemini',
    generatedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getConfiguredApiKey()),
    });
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
      console.error('Gemini API error:', err);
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
      console.error('Gemini API update error:', err);
      res.status(502).json({
        code: 'GEMINI_API_ERROR',
        error: message,
      });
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
