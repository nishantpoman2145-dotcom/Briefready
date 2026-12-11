import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Eraser,
  FileText,
  Image as ImageIcon,
  Loader2,
  Moon,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { BriefOutput } from './components/BriefOutput.tsx';
import { ClientAnswerModal } from './components/ClientAnswerModal.tsx';
import { ConfirmRecheckSlide } from './components/ConfirmRecheckSlide.tsx';
import { TopBar } from './components/TopBar.tsx';
import { SAMPLE_REQUESTS } from './data/sampleRequests.ts';
import type { BriefAttachment, BriefThreadTurn, StructuredBrief } from './types/brief.ts';
import { formatBriefAsMarkdown, formatClientFollowUpEmail } from './utils/exportBrief.ts';
import { parseBriefLocally, updateBriefLocally } from './utils/localBriefParser.ts';

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type AnalysisEngine = 'auto' | 'local';
type ThemeMode = 'light' | 'dark';

const PREVIEW_STEPS = [
  {
    num: '01',
    title: 'Quoted Original Request',
    description: 'Preserves the exact client email or chat message beside every scoped decision.',
  },
  {
    num: '02',
    title: 'Confirmed Requirements',
    description: 'Extracts explicit features requested by the client into concrete scope bullets.',
  },
  {
    num: '03',
    title: 'Unclear Wording & Ambiguities',
    description: 'Flags risky phrases like "fast" or "cool animations" before fixed-bid kickoff.',
  },
  {
    num: '04',
    title: 'Missing Decisions',
    description: 'Surfaces unmade technical, payment, CMS, and hosting choices early.',
  },
  {
    num: '05',
    title: 'Editable Deliverables Checklist',
    description: 'Interactive milestone checklist where items can be checked, edited inline, or added.',
  },
  {
    num: '06',
    title: 'Client Questions to Ask',
    description: 'Polite, inline-editable follow-up questions ready to copy into an email or Slack.',
  },
  {
    num: '07',
    title: 'Confirm, Missing & Recheck Slide',
    description: 'Step-by-step verification guide to confirm scope and recheck missing gaps.',
  },
  {
    num: '08',
    title: 'Client Questions Image & Reply Loop',
    description: 'Downloadable PNG question sheet plus client reply upload that appends updated rounds in order.',
  },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('briefready-theme');
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    }
    return 'light';
  });

  const [engine, setEngine] = useState<AnalysisEngine>('auto');
  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<BriefAttachment | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const latestTurnRef = useRef<HTMLDivElement | null>(null);
  const [turns, setTurns] = useState<BriefThreadTurn[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnswerModalOpen, setIsAnswerModalOpen] = useState(false);
  const [isUpdatingAnswers, setIsUpdatingAnswers] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [copiedEmailTurnId, setCopiedEmailTurnId] = useState<string | null>(null);

  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('briefready-theme', theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
    };
  }, [attachment]);

  const trimmedInput = inputText.trim();
  const wordCount = trimmedInput ? trimmedInput.split(/\s+/).length : 0;

  function handleLoadSample(text: string) {
    setInputText(text);
    setErrorMessage(null);
    setFallbackNotice(null);
  }

  function processSelectedFile(file: File) {
    if (!ACCEPTED_FILE_TYPES.has(file.type)) {
      setErrorMessage('Unsupported file format. Please upload a PNG, JPG, WEBP image or a PDF document.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMessage('File exceeds the 8 MB limit. Please upload a smaller image or PDF.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Index = result.indexOf(',');
      const dataBase64 = base64Index >= 0 ? result.slice(base64Index + 1) : '';
      if (!dataBase64) {
        setErrorMessage('Could not read the selected file. Please try again.');
        return;
      }

      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }

      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        dataBase64,
        previewUrl,
      });
      setErrorMessage(null);
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read the uploaded file.');
    };
    reader.readAsDataURL(file);
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
    e.target.value = '';
  }

  function handleFileDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  }

  function handleRemoveAttachment() {
    if (attachment?.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachment(null);
  }

  function appendTurn(
    kind: 'initial' | 'client-update',
    submittedText: string,
    submittedAttachment: BriefAttachment | null,
    generatedBrief: StructuredBrief,
  ) {
    setTurns((prev) => {
      const nextTurnNumber = prev.length + 1;
      const nextTurn: BriefThreadTurn = {
        id: `turn-${nextTurnNumber}-${Date.now()}`,
        turnNumber: nextTurnNumber,
        kind,
        submittedText,
        submittedAttachmentName: submittedAttachment?.name,
        submittedAttachmentMimeType: submittedAttachment?.mimeType,
        brief: generatedBrief,
        reviewAcknowledged: false,
      };
      return [...prev, nextTurn];
    });
    setTimeout(() => {
      latestTurnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  async function handleGenerate(overrideText?: string, forcedEngine?: AnalysisEngine) {
    const textToAnalyze = (overrideText ?? inputText).trim();
    const activeEngine = forcedEngine ?? engine;
    const activeAttachment = overrideText !== undefined ? null : attachment;

    if (textToAnalyze.length < 10 && !activeAttachment) {
      setErrorMessage('Please paste at least 10 characters or upload an image/PDF file to analyze.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setFallbackNotice(null);

    if (activeEngine === 'local') {
      const localResult = parseBriefLocally(
        textToAnalyze,
        activeAttachment
          ? { name: activeAttachment.name, mimeType: activeAttachment.mimeType }
          : undefined,
      );
      appendTurn('initial', textToAnalyze, activeAttachment, localResult);
      setIsGenerating(false);
      return;
    }

    try {
      const response = await fetch('/api/analyze-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: textToAnalyze,
          engine: activeEngine,
          attachment: activeAttachment
            ? {
                name: activeAttachment.name,
                mimeType: activeAttachment.mimeType,
                dataBase64: activeAttachment.dataBase64,
              }
            : undefined,
        }),
      });

      const data = (await response.json()) as {
        brief?: StructuredBrief;
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.brief) {
        const reason = data.error || `Server responded with status ${response.status}.`;
        const localFallback = parseBriefLocally(
          textToAnalyze,
          activeAttachment
            ? { name: activeAttachment.name, mimeType: activeAttachment.mimeType }
            : undefined,
        );
        appendTurn('initial', textToAnalyze, activeAttachment, localFallback);
        setFallbackNotice(
          `Gemini AI could not complete this request (${reason}). Showing structured brief generated by the Local Scope Parser.`,
        );
        return;
      }

      appendTurn('initial', textToAnalyze, activeAttachment, data.brief);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network error reaching backend API.';
      const localFallback = parseBriefLocally(
        textToAnalyze,
        activeAttachment
          ? { name: activeAttachment.name, mimeType: activeAttachment.mimeType }
          : undefined,
      );
      appendTurn('initial', textToAnalyze, activeAttachment, localFallback);
      setFallbackNotice(
        `Could not reach the Gemini API endpoint (${reason}). Showing structured brief generated by the Local Scope Parser.`,
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSubmitClientAnswers(
    answersText: string,
    answerAttachment: BriefAttachment | null,
  ) {
    if (!latestTurn) return;

    const nextTurnNumber = turns.length + 1;
    const isFinalRound = nextTurnNumber >= 3;

    setIsUpdatingAnswers(true);
    setErrorMessage(null);
    setFallbackNotice(null);

    if (engine === 'local') {
      const updated = updateBriefLocally(
        latestTurn.brief,
        answersText,
        answerAttachment
          ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
          : undefined,
        isFinalRound,
      );
      appendTurn('client-update', answersText, answerAttachment, updated);
      setIsUpdatingAnswers(false);
      setIsAnswerModalOpen(false);
      return;
    }

    try {
      const response = await fetch('/api/update-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousBrief: latestTurn.brief,
          answersText,
          engine,
          roundNumber: nextTurnNumber,
          attachment: answerAttachment
            ? {
                name: answerAttachment.name,
                mimeType: answerAttachment.mimeType,
                dataBase64: answerAttachment.dataBase64,
              }
            : undefined,
        }),
      });

      const data = (await response.json()) as {
        brief?: StructuredBrief;
        error?: string;
      };

      if (!response.ok || !data.brief) {
        const reason = data.error || `Server responded with status ${response.status}.`;
        const localUpdated = updateBriefLocally(
          latestTurn.brief,
          answersText,
          answerAttachment
            ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
            : undefined,
          isFinalRound,
        );
        appendTurn('client-update', answersText, answerAttachment, localUpdated);
        setFallbackNotice(
          `Gemini AI could not process the client reply (${reason}). Showing updated brief generated by the Local Scope Parser.`,
        );
        setIsAnswerModalOpen(false);
        return;
      }

      appendTurn('client-update', answersText, answerAttachment, data.brief);
      setIsAnswerModalOpen(false);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network error reaching backend API.';
      const localUpdated = updateBriefLocally(
        latestTurn.brief,
        answersText,
        answerAttachment
          ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
          : undefined,
        isFinalRound,
      );
      appendTurn('client-update', answersText, answerAttachment, localUpdated);
      setFallbackNotice(
        `Could not reach the Gemini API endpoint (${reason}). Showing updated brief generated by the Local Scope Parser.`,
      );
      setIsAnswerModalOpen(false);
    } finally {
      setIsUpdatingAnswers(false);
    }
  }

  function handleReset() {
    setInputText('');
    handleRemoveAttachment();
    setTurns([]);
    setErrorMessage(null);
    setFallbackNotice(null);
    setCopiedTurnId(null);
    setCopiedEmailTurnId(null);
  }

  async function copyToClipboard(text: string, type: 'full' | 'email', turnId: string) {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'full') {
        setCopiedTurnId(turnId);
        setTimeout(() => setCopiedTurnId((curr) => (curr === turnId ? null : curr)), 2000);
      } else {
        setCopiedEmailTurnId(turnId);
        setTimeout(() => setCopiedEmailTurnId((curr) => (curr === turnId ? null : curr)), 2000);
      }
    } catch {
      setErrorMessage('Clipboard access was denied by the browser. Please copy text manually.');
    }
  }

  function handleCopyBrief(turn: BriefThreadTurn) {
    void copyToClipboard(formatBriefAsMarkdown(turn.brief), 'full', turn.id);
  }

  function handleCopyClientEmail(turn: BriefThreadTurn) {
    void copyToClipboard(formatClientFollowUpEmail(turn.brief), 'email', turn.id);
  }

  function updateTurnBrief(turnId: string, updater: (prev: StructuredBrief) => StructuredBrief) {
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId ? { ...turn, brief: updater(turn.brief) } : turn,
      ),
    );
  }

  function handleToggleReviewAcknowledged(turnId: string) {
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId
          ? { ...turn, reviewAcknowledged: !turn.reviewAcknowledged }
          : turn,
      ),
    );
  }

  function handleToggleDeliverable(turnId: string, id: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    }));
  }

  function handleUpdateDeliverable(turnId: string, id: string, text: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((item) =>
        item.id === id ? { ...item, text } : item,
      ),
    }));
  }

  function handleAddDeliverable(turnId: string, text: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      deliverables: [
        ...prev.deliverables,
        {
          id: `del-${Date.now()}`,
          text,
          completed: false,
        },
      ],
    }));
  }

  function handleDeleteDeliverable(turnId: string, id: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.filter((item) => item.id !== id),
    }));
  }

  function handleUpdateQuestion(turnId: string, id: string, question: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.map((item) =>
        item.id === id ? { ...item, question } : item,
      ),
    }));
  }

  function handleAddQuestion(turnId: string, question: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      clientQuestions: [
        ...prev.clientQuestions,
        {
          id: `q-${Date.now()}`,
          question,
        },
      ],
    }));
  }

  function handleDeleteQuestion(turnId: string, id: string) {
    updateTurnBrief(turnId, (prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.filter((item) => item.id !== id),
    }));
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        <TopBar
          hasBrief={Boolean(latestTurn)}
          copiedFull={Boolean(latestTurn && copiedTurnId === latestTurn.id)}
          onCopyBrief={() => {
            if (latestTurn) handleCopyBrief(latestTurn);
          }}
          onLoadDefaultSample={() => handleLoadSample(SAMPLE_REQUESTS[0].text)}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-8 md:py-10 space-y-10">
          {/* Hero & Workspace Controls */}
          <section id="intake" className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
                  Turn vague client messages into scoped, ready-to-send project briefs.
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                  Paste an unstructured client email or chat prompt below. BriefReady surfaces hidden scope risks, missing technical decisions, editable deliverables, and follow-up questions with zero sign-in required.
                </p>
              </div>

              {/* Workspace Toolbar: Engine Mode & Theme Switch */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div
                  role="group"
                  aria-label="Analysis engine"
                  className="inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setEngine('auto')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      engine === 'auto'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    Gemini AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setEngine('local')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      engine === 'local'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    Local Parser
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Color theme"
                  className="inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    aria-label="Switch to light mode"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      theme === 'light'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    aria-label="Switch to dark mode"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-slate-100 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Intake Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <label
                  htmlFor="client-request-input"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Raw Client Project Request
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSample(SAMPLE_REQUESTS[0].text)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Load Sample Request</span>
                  </button>

                  {SAMPLE_REQUESTS.slice(1).map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleLoadSample(sample.text)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8 flex flex-col">
                  <textarea
                    id="client-request-input"
                    rows={6}
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Paste Vague Client Request Here... (e.g., &quot;We need a fast website for our store with some cool animations, user accounts, and payment integration ASAP.&quot;)"
                    className="w-full h-full min-h-[176px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:outline-none resize-y"
                  />
                </div>

                {/* Upload Image or PDF Slot */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleFileDrop}
                  className={`lg:col-span-4 rounded-lg border border-dashed p-4 flex flex-col justify-between transition-colors ${
                    isDraggingFile
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    onChange={handleFileInputChange}
                    aria-label="Upload client brief image or PDF"
                    className="sr-only"
                  />

                  {attachment ? (
                    <div className="flex flex-col justify-between h-full gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {attachment.name}
                          </p>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {attachment.mimeType === 'application/pdf' ? 'PDF Document' : 'Image Asset'} · {formatFileSize(attachment.size)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveAttachment}
                          aria-label="Remove uploaded file"
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      {attachment.previewUrl ? (
                        <div className="relative h-24 w-full overflow-hidden rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                          <img
                            src={attachment.previewUrl}
                            alt={`Preview of ${attachment.name}`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-24 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center gap-2.5 text-slate-600 dark:text-slate-300">
                          <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                          <span className="text-xs font-medium">PDF ready for analysis</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 text-left cursor-pointer"
                      >
                        Replace file
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center h-full min-h-[144px] gap-3">
                      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                        <ImageIcon className="w-5 h-5" aria-hidden="true" />
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Upload Image or PDF
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Drag &amp; drop a screenshot, wireframe, or PDF brief (max 8 MB)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Choose File</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{wordCount} words</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{trimmedInput.length} chars</span>
                  {attachment && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono truncate max-w-[200px]">
                        1 file attached
                      </span>
                    </>
                  )}
                  {(inputText.length > 0 || attachment) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                      >
                        <Eraser className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    disabled={isGenerating}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Analyzing Brief...</span>
                      </>
                    ) : (
                      <>
                        <span>Generate Structured Brief</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Transparent Fallback Notice if Gemini AI encountered an error or missing key */}
          {fallbackNotice && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-amber-900 dark:text-amber-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>{fallbackNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerate(undefined, 'auto')}
                className="text-xs font-semibold text-amber-900 dark:text-amber-200 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retry Gemini AI
              </button>
            </div>
          )}

          {/* Ordered Sequential Thread History or Structured Empty State */}
          {turns.length > 0 ? (
            <div className="space-y-12">
              {turns.map((turn, index) => {
                const isLatest = index === turns.length - 1;
                return (
                  <motion.div
                    key={turn.id}
                    ref={isLatest ? latestTurnRef : undefined}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-6"
                  >
                    {index > 0 && (
                      <div className="flex items-center gap-4 py-2">
                        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          ROUND {String(turn.turnNumber).padStart(2, '0')} · FOLLOW-UP REVISION
                        </span>
                        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      </div>
                    )}

                    <BriefOutput
                      brief={turn.brief}
                      turnNumber={turn.turnNumber}
                      turnKind={turn.kind}
                      isLatestTurn={isLatest}
                      copiedFull={copiedTurnId === turn.id}
                      copiedEmail={copiedEmailTurnId === turn.id}
                      onCopyBrief={() => handleCopyBrief(turn)}
                      onCopyClientEmail={() => handleCopyClientEmail(turn)}
                      onReset={handleReset}
                      onToggleDeliverable={(id) => handleToggleDeliverable(turn.id, id)}
                      onUpdateDeliverable={(id, text) => handleUpdateDeliverable(turn.id, id, text)}
                      onAddDeliverable={(text) => handleAddDeliverable(turn.id, text)}
                      onDeleteDeliverable={(id) => handleDeleteDeliverable(turn.id, id)}
                      onUpdateQuestion={(id, q) => handleUpdateQuestion(turn.id, id, q)}
                      onAddQuestion={(q) => handleAddQuestion(turn.id, q)}
                      onDeleteQuestion={(id) => handleDeleteQuestion(turn.id, id)}
                    />

                    <ConfirmRecheckSlide
                      brief={turn.brief}
                      turnNumber={turn.turnNumber}
                      reviewAcknowledged={turn.reviewAcknowledged}
                      onToggleReviewAcknowledged={() => handleToggleReviewAcknowledged(turn.id)}
                      onOpenAnswerUpload={() => setIsAnswerModalOpen(true)}
                      onCopyFinalBrief={() => handleCopyBrief(turn)}
                      onReset={handleReset}
                      copiedFull={copiedTurnId === turn.id}
                      isLatestTurn={isLatest}
                    />
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <section
              aria-label="How BriefReady structures client prompts"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 md:p-8 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                    What BriefReady generates from your client request
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Load a sample request, paste text, or upload an image/PDF above to start an ordered brief refinement thread.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const sample = SAMPLE_REQUESTS[0].text;
                    handleLoadSample(sample);
                    void handleGenerate(sample);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Try Sample Brief Now</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
                {PREVIEW_STEPS.map((step) => (
                  <div key={step.num} className="space-y-1.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                        {step.num}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        <ClientAnswerModal
          isOpen={isAnswerModalOpen}
          isSubmitting={isUpdatingAnswers}
          projectTitle={latestTurn?.brief.projectTitle ?? 'Project Brief'}
          onClose={() => setIsAnswerModalOpen(false)}
          onSubmitAnswers={handleSubmitClientAnswers}
        />

        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-5">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>BriefReady — Client Brief Review &amp; Scope Refinement Workspace</span>
            <span>Client-side session state · No sign-in required</span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
