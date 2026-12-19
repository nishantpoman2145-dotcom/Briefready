import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eraser,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  Moon,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { BriefOutput } from './components/BriefOutput.tsx';
import { BriefReadyLoader, BriefReadyLoadingOverlay } from './components/BriefReadyLoader.tsx';
import { ClientAnswerModal } from './components/ClientAnswerModal.tsx';
import { ClientSignoffView } from './components/ClientSignoffView.tsx';
import { ConfirmRecheckSlide } from './components/ConfirmRecheckSlide.tsx';
import { InfoPages } from './components/InfoPages.tsx';
import type { InfoPageId } from './components/InfoPages.tsx';
import { TopBar } from './components/TopBar.tsx';
import type { NavSectionId } from './components/TopBar.tsx';
import { buildJudgeDemoScenario } from './data/judgeDemoScenario.ts';
import { SAMPLE_REQUESTS } from './data/sampleRequests.ts';
import type {
  BriefAttachment,
  BriefThreadTurn,
  PostBuildAuditState,
  SignoffPayload,
  StructuredBrief,
} from './types/brief.ts';
import { formatBriefAsMarkdown, formatClientFollowUpEmail } from './utils/exportBrief.ts';
import { validateClientInput } from './utils/inputValidation.ts';
import { parseBriefLocally, updateBriefLocally } from './utils/localBriefParser.ts';
import {
  buildSignoffPayloadFromBrief,
  buildSignoffUrl,
  decodeSignoffPayload,
} from './utils/signoffCodec.ts';
import {
  clearWorkspaceState,
  loadJudgeBannerDismissed,
  loadWorkspaceState,
  saveJudgeBannerDismissed,
  saveWorkspaceState,
} from './utils/workspaceStorage.ts';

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

const API_FETCH_TIMEOUT_MS = 45000;

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = API_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

type AnalysisEngine = 'auto' | 'local';
type ThemeMode = 'light' | 'dark';
type WorkspaceView = 'intake' | 'example';
type SlideNumber = 1 | 2 | 3 | 4 | 5 | 6;

function slideToSection(slide: SlideNumber): NavSectionId {
  if (slide <= 2) return 'section-scope-review';
  if (slide <= 4) return 'section-instructions';
  return 'section-question-image';
}

function sectionToDefaultSlide(section: NavSectionId): SlideNumber {
  if (section === 'section-instructions') return 3;
  if (section === 'section-question-image') return 5;
  return 1;
}

const HERO_HEADLINE =
  'Turn vague client messages into scoped, ready-to-send project briefs.';
const HERO_WORDS = HERO_HEADLINE.split(' ');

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

function createInitialExampleTurn(): BriefThreadTurn {
  const defaultSample = SAMPLE_REQUESTS[0].text;
  return {
    id: 'example-turn-1-initial',
    turnNumber: 1,
    kind: 'initial',
    submittedText: defaultSample,
    brief: parseBriefLocally(defaultSample),
    reviewAcknowledged: false,
  };
}

export default function App() {
  const [initialWorkspace] = useState(() => loadWorkspaceState());

  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('briefready-theme');
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    }
    return 'light';
  });

  const [engine, setEngine] = useState<AnalysisEngine>(
    () => initialWorkspace?.engine ?? 'auto',
  );
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>(
    () => initialWorkspace?.activeView ?? 'intake',
  );
  const [activeSection, setActiveSection] = useState<NavSectionId>(() =>
    initialWorkspace?.activeView === 'example' ? 'example-use' : 'intake',
  );
  const [activeInfoPage, setActiveInfoPage] = useState<InfoPageId | null>(null);

  // Client Intake State (completely isolated from Example Use)
  const [inputText, setInputText] = useState(() => initialWorkspace?.inputText ?? '');
  const [attachment, setAttachment] = useState<BriefAttachment | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const latestTurnRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollSectionRef = useRef<NavSectionId | null>(null);
  const [turns, setTurns] = useState<BriefThreadTurn[]>(
    () => initialWorkspace?.turns ?? [],
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUpdatingAnswers, setIsUpdatingAnswers] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Example Use State (completely isolated from Client Intake)
  const [selectedExampleId, setSelectedExampleId] = useState(
    () => initialWorkspace?.selectedExampleId ?? SAMPLE_REQUESTS[0].id,
  );
  const [exampleInputText, setExampleInputText] = useState(
    () => initialWorkspace?.exampleInputText ?? SAMPLE_REQUESTS[0].text,
  );
  const [exampleTurns, setExampleTurns] = useState<BriefThreadTurn[]>(() =>
    initialWorkspace?.exampleTurns && initialWorkspace.exampleTurns.length > 0
      ? initialWorkspace.exampleTurns
      : [createInitialExampleTurn()],
  );
  const [isExampleGenerating, setIsExampleGenerating] = useState(false);
  const [isExampleUpdatingAnswers, setIsExampleUpdatingAnswers] = useState(false);
  const [exampleErrorMessage, setExampleErrorMessage] = useState<string | null>(null);
  const [hasAnalyzedExample, setHasAnalyzedExample] = useState<boolean>(
    () => initialWorkspace?.hasAnalyzedExample ?? false,
  );
  const latestExampleTurnRef = useRef<HTMLDivElement | null>(null);

  // Shared UI modal, post-generation scroll, round switcher & slide pagination
  const [activeRoundByView, setActiveRoundByView] = useState<Record<WorkspaceView, number>>({
    intake: Math.max(1, initialWorkspace?.turns?.length ?? 1),
    example: Math.max(1, initialWorkspace?.exampleTurns?.length ?? 1),
  });
  const [activeSlideByView, setActiveSlideByView] = useState<Record<WorkspaceView, SlideNumber>>({
    intake: 1,
    example: 1,
  });
  const [stepChecksByTurnId, setStepChecksByTurnId] = useState<
    Record<string, { confirm: boolean; missing: boolean; recheck: boolean }>
  >(() => initialWorkspace?.stepChecksByTurnId ?? {});
  const [emailDraftByTurnId, setEmailDraftByTurnId] = useState<
    Record<string, { subject: string; body: string; isCustomized: boolean }>
  >(() => initialWorkspace?.emailDraftByTurnId ?? {});
  const [pendingReportScroll, setPendingReportScroll] = useState<{
    target: WorkspaceView;
    nonce: number;
  } | null>(null);
  const [answerModalTarget, setAnswerModalTarget] = useState<WorkspaceView | null>(null);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [copiedEmailTurnId, setCopiedEmailTurnId] = useState<string | null>(null);

  const [initialSignoffCheck] = useState<{
    payload: SignoffPayload | null;
    malformed: boolean;
  }>(() => {
    if (typeof window === 'undefined') return { payload: null, malformed: false };
    const params = new URLSearchParams(window.location.search);
    if (!params.has('signoff')) return { payload: null, malformed: false };
    const raw = params.get('signoff') ?? '';
    const decoded = raw ? decodeSignoffPayload(raw) : null;
    return { payload: decoded, malformed: decoded === null };
  });

  const [externalSignoffPayload, setExternalSignoffPayload] = useState<SignoffPayload | null>(
    () => initialSignoffCheck.payload,
  );
  const [malformedSignoffError, setMalformedSignoffError] = useState<boolean>(
    () => initialSignoffCheck.malformed,
  );
  const [judgeBannerDismissed, setJudgeBannerDismissed] = useState<boolean>(() =>
    loadJudgeBannerDismissed(),
  );
  const [previewSignoffTarget, setPreviewSignoffTarget] = useState<{
    workspace: WorkspaceView;
    turnId: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const latestExampleTurn = exampleTurns.length > 0 ? exampleTurns[exampleTurns.length - 1] : null;
  const activeTurns = activeView === 'example' ? exampleTurns : turns;
  const availableRounds = activeTurns.map((turn) => turn.turnNumber);
  const activeRound = activeRoundByView[activeView];

  const [visibleHeroWords, setVisibleHeroWords] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return HERO_WORDS.length;
    }
    return 1;
  });

  useEffect(() => {
    if (visibleHeroWords >= HERO_WORDS.length) return;
    const timer = window.setTimeout(() => {
      setVisibleHeroWords((count) => Math.min(HERO_WORDS.length, count + 1));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [visibleHeroWords]);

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
    let cancelled = false;
    void fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { geminiConfigured?: boolean } | null) => {
        if (cancelled || !data || typeof data.geminiConfigured !== 'boolean') return;
        setGeminiConfigured(data.geminiConfigured);
        if (!data.geminiConfigured) {
          setEngine('local');
        }
      })
      .catch(() => {
        // Keep current toggle state if health endpoint is temporarily unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveWorkspaceState({
      activeView,
      engine,
      inputText,
      turns,
      selectedExampleId,
      exampleInputText,
      exampleTurns,
      hasAnalyzedExample,
      stepChecksByTurnId,
      emailDraftByTurnId,
    });
  }, [
    activeView,
    engine,
    inputText,
    turns,
    selectedExampleId,
    exampleInputText,
    exampleTurns,
    hasAnalyzedExample,
    stepChecksByTurnId,
    emailDraftByTurnId,
  ]);

  useEffect(() => {
    setActiveRoundByView((prev) => ({
      ...prev,
      intake: Math.max(1, turns.length),
    }));
  }, [turns.length]);

  useEffect(() => {
    setActiveRoundByView((prev) => ({
      ...prev,
      example: Math.max(1, exampleTurns.length),
    }));
  }, [exampleTurns.length]);

  useEffect(() => {
    return () => {
      if (attachment?.previewUrl) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
    };
  }, [attachment]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const trackedSignoffsKey = [
    ...turns
      .filter((t) => Boolean(t.brief.signoffId))
      .map((t) => `intake:${t.id}:${t.brief.signoffId}`),
    ...exampleTurns
      .filter((t) => Boolean(t.brief.signoffId))
      .map((t) => `example:${t.id}:${t.brief.signoffId}`),
  ].join('|');

  useEffect(() => {
    if (externalSignoffPayload || previewSignoffTarget || !trackedSignoffsKey) return;

    const tracked = trackedSignoffsKey.split('|').map((entry) => {
      const [workspace, turnId, sid] = entry.split(':');
      return { workspace: workspace as WorkspaceView, turnId, sid };
    });

    let cancelled = false;
    async function syncAllTrackedSignoffs() {
      for (const item of tracked) {
        try {
          const res = await fetch(`/api/signoff/${encodeURIComponent(item.sid)}`);
          if (!res.ok || cancelled) continue;
          const data = (await res.json()) as { payload?: SignoffPayload };
          if (!data.payload || cancelled) continue;
          const remote = data.payload;
          const hasClientActivity =
            Boolean(remote.lockedAt) ||
            Boolean(remote.questionAnswers?.some((ans) => ans.trim().length > 0)) ||
            remote.deliverables.some((d) => d.approved || Boolean(d.comment?.trim()));
          if (hasClientActivity) {
            handleSyncSignoffToTurn(item.workspace, item.turnId, remote);
          }
        } catch {
          // Ignore transient network failures
        }
      }
    }

    void syncAllTrackedSignoffs();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncAllTrackedSignoffs();
      }
    }, 6000);
    const onFocus = () => void syncAllTrackedSignoffs();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [trackedSignoffsKey, externalSignoffPayload, previewSignoffTarget]);

  useEffect(() => {
    if (!pendingReportScroll) return;
    const { target } = pendingReportScroll;
    if (target !== activeView) return;
    if (target === 'intake' && isGenerating) return;
    if (target === 'example' && isExampleGenerating) return;

    setPendingReportScroll(null);
    const requestedSection = pendingScrollSectionRef.current;
    pendingScrollSectionRef.current = null;

    const targetSlide = requestedSection
      ? sectionToDefaultSlide(requestedSection)
      : (1 as SlideNumber);
    setActiveSlideByView((prev) => ({ ...prev, [target]: targetSlide }));
    setActiveSection(slideToSection(targetSlide));

    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [
    pendingReportScroll,
    activeView,
    isGenerating,
    isExampleGenerating,
    turns.length,
    exampleTurns.length,
  ]);

  const trimmedInput = inputText.trim();
  const wordCount = trimmedInput ? trimmedInput.split(/\s+/).length : 0;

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


  function handleSelectSlide(target: WorkspaceView, slide: SlideNumber) {
    setActiveSlideByView((prev) => ({ ...prev, [target]: slide }));
    setActiveSection(slideToSection(slide));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectInfoPage(page: InfoPageId | null) {
    setActiveInfoPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectSection(section: NavSectionId) {
    setActiveInfoPage(null);
    if (section === 'intake') {
      pendingScrollSectionRef.current = null;
      setActiveView('intake');
      setActiveSection('intake');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (section === 'example-use') {
      pendingScrollSectionRef.current = null;
      setActiveView('example');
      setActiveSection('example-use');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Scope Review, Recheck Steps, or Question Image
    if (activeView === 'example') {
      handleSelectSlide('example', sectionToDefaultSlide(section));
      return;
    }

    if (turns.length > 0) {
      handleSelectSlide('intake', sectionToDefaultSlide(section));
      return;
    }

    // If user is in Client Intake and has typed/attached a real prompt, analyze it and jump to that slide
    if (trimmedInput.length >= 10 || attachment) {
      setActiveSection(section);
      pendingScrollSectionRef.current = section;
      if (!isGenerating) {
        void handleGenerate();
      }
      return;
    }

    // Client Intake is blank: switch to Example Use slides instead of polluting Client Intake
    pendingScrollSectionRef.current = null;
    setActiveView('example');
    handleSelectSlide('example', sectionToDefaultSlide(section));
  }

  function handleSelectRound(roundNumber: number) {
    setActiveInfoPage(null);
    setActiveRoundByView((prev) => ({ ...prev, [activeView]: roundNumber }));

    if (activeView === 'intake' && turns.length === 0) {
      setActiveSection('intake');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    handleSelectSlide(activeView, 1);
  }

  function appendTurn(
    target: WorkspaceView,
    kind: 'initial' | 'client-update',
    submittedText: string,
    submittedAttachment: BriefAttachment | null,
    generatedBrief: StructuredBrief,
    replaceThread = false,
  ) {
    const setter = target === 'intake' ? setTurns : setExampleTurns;
    setter((prev) => {
      const base = replaceThread ? [] : prev;
      const nextTurnNumber = base.length + 1;
      const nextTurn: BriefThreadTurn = {
        id: `${target}-turn-${nextTurnNumber}-${Date.now()}`,
        turnNumber: nextTurnNumber,
        kind,
        submittedText,
        submittedAttachmentName: submittedAttachment?.name,
        submittedAttachmentMimeType: submittedAttachment?.mimeType,
        brief: generatedBrief,
        reviewAcknowledged: false,
      };
      return [...base, nextTurn];
    });
    setPendingReportScroll({ target, nonce: Date.now() });
  }

  async function handleGenerate(forcedEngine?: AnalysisEngine) {
    if (isGenerating || turns.length > 0) return;
    const validation = validateClientInput(inputText, Boolean(attachment), 'intake');
    if (!validation.ok) {
      setErrorMessage(validation.error ?? 'Please enter a valid client request before generating.');
      return;
    }

    const textToAnalyze = validation.sanitizedText;
    const activeEngine = forcedEngine ?? engine;

    setIsGenerating(true);
    setErrorMessage(null);
    if (validation.notice) {
      showToast(validation.notice);
    }

    if (activeEngine === 'local') {
      const localResult = parseBriefLocally(
        textToAnalyze,
        attachment ? { name: attachment.name, mimeType: attachment.mimeType } : undefined,
      );
      setIsGenerating(false);
      appendTurn('intake', 'initial', textToAnalyze, attachment, localResult);
      return;
    }

    try {
      const response = await fetchWithTimeout('/api/analyze-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: textToAnalyze,
          engine: activeEngine,
          attachment: attachment
            ? {
                name: attachment.name,
                mimeType: attachment.mimeType,
                dataBase64: attachment.dataBase64,
              }
            : undefined,
        }),
      });

      const data = (await response.json()) as {
        brief?: StructuredBrief;
        error?: string;
      };

      if (!response.ok || !data.brief) {
        const localFallback = parseBriefLocally(
          textToAnalyze,
          attachment ? { name: attachment.name, mimeType: attachment.mimeType } : undefined,
        );
        appendTurn('intake', 'initial', textToAnalyze, attachment, localFallback);
        return;
      }

      appendTurn('intake', 'initial', textToAnalyze, attachment, data.brief);
    } catch {
      const localFallback = parseBriefLocally(
        textToAnalyze,
        attachment ? { name: attachment.name, mimeType: attachment.mimeType } : undefined,
      );
      appendTurn('intake', 'initial', textToAnalyze, attachment, localFallback);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleAnalyzeExample(overrideText?: string, forcedEngine?: AnalysisEngine) {
    if (isExampleGenerating || hasAnalyzedExample) return;
    const rawCandidate = overrideText ?? exampleInputText;
    const validation = validateClientInput(rawCandidate, false, 'example');
    if (!validation.ok) {
      setExampleErrorMessage(validation.error ?? 'Please enter a valid example prompt.');
      return;
    }

    const textToAnalyze = validation.sanitizedText;
    const activeEngine = forcedEngine ?? engine;

    setIsExampleGenerating(true);
    setExampleErrorMessage(null);
    if (validation.notice) {
      showToast(validation.notice);
    }

    if (activeEngine === 'local') {
      const localResult = parseBriefLocally(textToAnalyze);
      setIsExampleGenerating(false);
      setHasAnalyzedExample(true);
      appendTurn('example', 'initial', textToAnalyze, null, localResult, true);
      return;
    }

    try {
      const response = await fetchWithTimeout('/api/analyze-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestText: textToAnalyze,
          engine: activeEngine,
        }),
      });

      const data = (await response.json()) as {
        brief?: StructuredBrief;
        error?: string;
      };

      if (!response.ok || !data.brief) {
        const localFallback = parseBriefLocally(textToAnalyze);
        setHasAnalyzedExample(true);
        appendTurn('example', 'initial', textToAnalyze, null, localFallback, true);
        return;
      }

      setHasAnalyzedExample(true);
      appendTurn('example', 'initial', textToAnalyze, null, data.brief, true);
    } catch {
      const localFallback = parseBriefLocally(textToAnalyze);
      setHasAnalyzedExample(true);
      appendTurn('example', 'initial', textToAnalyze, null, localFallback, true);
    } finally {
      setIsExampleGenerating(false);
    }
  }

  async function submitFollowUpAnswers(
    target: WorkspaceView,
    answersText: string,
    answerAttachment: BriefAttachment | null,
  ) {
    const currentTurns = target === 'intake' ? turns : exampleTurns;
    const currentLatest = currentTurns.length > 0 ? currentTurns[currentTurns.length - 1] : null;
    if (!currentLatest) return;

    const nextTurnNumber = currentTurns.length + 1;
    const isFinalRound = nextTurnNumber >= 3;

    if (target === 'intake') {
      setIsUpdatingAnswers(true);
      setErrorMessage(null);
    } else {
      setIsExampleUpdatingAnswers(true);
    }

    const setBusy = target === 'intake' ? setIsUpdatingAnswers : setIsExampleUpdatingAnswers;

    if (engine === 'local') {
      const updated = updateBriefLocally(
        currentLatest.brief,
        answersText,
        answerAttachment
          ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
          : undefined,
        isFinalRound,
      );
      setBusy(false);
      setAnswerModalTarget(null);
      appendTurn(target, 'client-update', answersText, answerAttachment, updated);
      return;
    }

    try {
      const response = await fetchWithTimeout('/api/update-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousBrief: currentLatest.brief,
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
        const localUpdated = updateBriefLocally(
          currentLatest.brief,
          answersText,
          answerAttachment
            ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
            : undefined,
          isFinalRound,
        );
        appendTurn(target, 'client-update', answersText, answerAttachment, localUpdated);
        setAnswerModalTarget(null);
        return;
      }

      appendTurn(target, 'client-update', answersText, answerAttachment, data.brief);
      setAnswerModalTarget(null);
    } catch {
      const localUpdated = updateBriefLocally(
        currentLatest.brief,
        answersText,
        answerAttachment
          ? { name: answerAttachment.name, mimeType: answerAttachment.mimeType }
          : undefined,
        isFinalRound,
      );
      appendTurn(target, 'client-update', answersText, answerAttachment, localUpdated);
      setAnswerModalTarget(null);
    } finally {
      setBusy(false);
    }
  }

  function handleResetIntake() {
    setInputText('');
    handleRemoveAttachment();
    setTurns([]);
    setErrorMessage(null);
    setCopiedTurnId(null);
    setCopiedEmailTurnId(null);
    setActiveSlideByView((prev) => ({ ...prev, intake: 1 }));
    if (activeView === 'intake') {
      setActiveSection('intake');
    }
  }

  function handleResetExample() {
    const defaultSample = SAMPLE_REQUESTS[0];
    setSelectedExampleId(defaultSample.id);
    setExampleInputText(defaultSample.text);
    setExampleTurns([createInitialExampleTurn()]);
    setExampleErrorMessage(null);
    setHasAnalyzedExample(false);
    setActiveSlideByView((prev) => ({ ...prev, example: 1 }));
    if (activeView === 'example') {
      setActiveSection('example-use');
    }
  }

  function handleResetWorkspace() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('signoff')) {
        url.searchParams.delete('signoff');
        window.history.replaceState(null, '', url.toString());
      }
    }
    clearWorkspaceState();
    setExternalSignoffPayload(null);
    setMalformedSignoffError(false);
    setPreviewSignoffTarget(null);
    setAnswerModalTarget(null);
    setStepChecksByTurnId({});
    setEmailDraftByTurnId({});
    setActiveView('intake');
    setActiveSection('intake');
    handleResetIntake();
    handleResetExample();
    showToast('Workspace reset to a clean slate');
  }

  function handleLoadJudgeDemo() {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('signoff')) {
        url.searchParams.delete('signoff');
        window.history.replaceState(null, '', url.toString());
      }
    }
    const { inputText: demoText, turn: demoTurn } = buildJudgeDemoScenario();
    handleRemoveAttachment();
    setExternalSignoffPayload(null);
    setMalformedSignoffError(false);
    setPreviewSignoffTarget(null);
    setErrorMessage(null);
    setActiveInfoPage(null);
    setActiveView('intake');
    setInputText(demoText);
    setTurns([demoTurn]);
    setActiveRoundByView((prev) => ({ ...prev, intake: 1 }));
    setActiveSlideByView((prev) => ({ ...prev, intake: 1 }));
    setActiveSection('section-scope-review');
    setPendingReportScroll({ target: 'intake', nonce: Date.now() });
    showToast('Quick Judge Demo loaded — browse Slides 1 to 6 across Scope Review, Recheck Steps, and Question Image');
  }

  function handleDismissJudgeBanner() {
    setJudgeBannerDismissed(true);
    saveJudgeBannerDismissed(true);
  }

  function handleUpdateVerificationAudit(
    target: WorkspaceView,
    turnId: string,
    nextAudit: PostBuildAuditState,
  ) {
    const setter = target === 'intake' ? setTurns : setExampleTurns;
    setter((prev) =>
      prev.map((turn) =>
        turn.id === turnId ? { ...turn, verificationAudit: nextAudit } : turn,
      ),
    );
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

  function showToast(message: string) {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }

  function handleCopyBrief(turn: BriefThreadTurn) {
    void copyToClipboard(formatBriefAsMarkdown(turn.brief), 'full', turn.id);
  }

  function handleDownloadBrief(turn: BriefThreadTurn) {
    const markdown = formatBriefAsMarkdown(turn.brief);
    const slug =
      turn.brief.projectTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'project-brief';
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `briefready-${slug}-round-${turn.turnNumber}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded Round ${turn.turnNumber} brief (.md)`);
  }

  function handleCopyClientEmail(turn: BriefThreadTurn) {
    void copyToClipboard(formatClientFollowUpEmail(turn.brief), 'email', turn.id);
  }

  async function publishSignoffSnapshot(payload: SignoffPayload) {
    if (!payload.sid) return;
    try {
      await fetch('/api/signoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid: payload.sid, payload }),
      });
    } catch {
      // Non-fatal: URL snapshot remains self-contained fallback
    }
  }

  function ensureSignoffId(target: WorkspaceView, turn: BriefThreadTurn): StructuredBrief {
    if (turn.brief.signoffId) return turn.brief;
    const sid = `so-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const nextBrief: StructuredBrief = { ...turn.brief, signoffId: sid };
    updateTurnBrief(target, turn.id, (prev) => ({ ...prev, signoffId: prev.signoffId ?? sid }));
    return nextBrief;
  }

  async function handleGenerateSignoffLink(target: WorkspaceView, turn: BriefThreadTurn) {
    const briefWithSid = ensureSignoffId(target, turn);
    const payload = buildSignoffPayloadFromBrief(briefWithSid);
    const signoffUrl = buildSignoffUrl(payload);
    void publishSignoffSnapshot(payload);
    try {
      await navigator.clipboard.writeText(signoffUrl);
      showToast('Live Client Sign-Off link copied to clipboard');
    } catch {
      setErrorMessage('Clipboard access was denied by the browser. Please copy text manually.');
    }
  }

  function handleSyncSignoffToTurn(
    target: WorkspaceView,
    turnId: string,
    payload: SignoffPayload,
  ) {
    const byId = new Map(payload.deliverables.map((item) => [item.id, item]));
    const syncedQuestionAnswers = payload.openQuestions
      .map((question, idx) => ({
        question,
        answer: (payload.questionAnswers?.[idx] ?? '').trim(),
      }))
      .filter((entry) => entry.answer.length > 0);

    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      signoffId: payload.sid ?? prev.signoffId,
      deliverables: prev.deliverables.map((item) => {
        const updated = byId.get(item.id);
        if (!updated) return item;
        return {
          ...item,
          approvedByClient: updated.approved,
          clientComment: updated.comment?.trim() ? updated.comment.trim() : undefined,
        };
      }),
      clientQuestionAnswers:
        syncedQuestionAnswers.length > 0 ? syncedQuestionAnswers : undefined,
      clientSignoff:
        payload.lockedAt && payload.clientName
          ? {
              clientName: payload.clientName,
              lockedAt: payload.lockedAt,
            }
          : undefined,
    }));
  }

  function handleApplySignoffAnswersToNextRound(target: WorkspaceView, turn: BriefThreadTurn) {
    const answers = turn.brief.clientQuestionAnswers?.filter((qa) => qa.answer.trim().length > 0) ?? [];
    if (answers.length === 0) return;
    const formatted = answers
      .map((qa, idx) => `${idx + 1}. ${qa.question}\nClient Answer: ${qa.answer}`)
      .join('\n\n');
    void submitFollowUpAnswers(target, formatted, null);
  }

  function handleOpenAgencyWorkspace() {
    const url = new URL(window.location.href);
    url.searchParams.delete('signoff');
    window.history.replaceState(null, '', url.toString());
    setExternalSignoffPayload(null);
  }

  function updateTurnBrief(
    target: WorkspaceView,
    turnId: string,
    updater: (prev: StructuredBrief) => StructuredBrief,
  ) {
    const setter = target === 'intake' ? setTurns : setExampleTurns;
    setter((prev) =>
      prev.map((turn) =>
        turn.id === turnId ? { ...turn, brief: updater(turn.brief) } : turn,
      ),
    );
  }

  function handleToggleReviewAcknowledged(target: WorkspaceView, turnId: string) {
    const setter = target === 'intake' ? setTurns : setExampleTurns;
    setter((prev) =>
      prev.map((turn) =>
        turn.id === turnId
          ? { ...turn, reviewAcknowledged: !turn.reviewAcknowledged }
          : turn,
      ),
    );
  }

  function handleToggleDeliverable(target: WorkspaceView, turnId: string, id: string) {
    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    }));
  }

  function handleUpdateDeliverable(target: WorkspaceView, turnId: string, id: string, text: string) {
    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((item) =>
        item.id === id ? { ...item, text } : item,
      ),
    }));
  }

  function handleAddDeliverable(target: WorkspaceView, turnId: string, text: string) {
    updateTurnBrief(target, turnId, (prev) => ({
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

  function handleDeleteDeliverable(target: WorkspaceView, turnId: string, id: string) {
    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      deliverables: prev.deliverables.filter((item) => item.id !== id),
    }));
  }

  function handleUpdateQuestion(target: WorkspaceView, turnId: string, id: string, question: string) {
    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.map((item) =>
        item.id === id ? { ...item, question } : item,
      ),
    }));
  }

  function handleAddQuestion(target: WorkspaceView, turnId: string, question: string) {
    updateTurnBrief(target, turnId, (prev) => ({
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

  function handleDeleteQuestion(target: WorkspaceView, turnId: string, id: string) {
    updateTurnBrief(target, turnId, (prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.filter((item) => item.id !== id),
    }));
  }

  const activeLatestTurn = activeView === 'example' ? latestExampleTurn : latestTurn;

  function renderWorkspaceToolbar() {
    return (
      <div className="flex flex-wrap items-center gap-3 shrink-0">
        <div
          role="group"
          aria-label="Analysis engine"
          className="inline-flex items-center p-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] shadow-2xs transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => {
              if (geminiConfigured === false) {
                showToast('GEMINI_API_KEY is not configured on this server — using Local Scope Parser.');
                return;
              }
              setEngine('auto');
            }}
            title={
              geminiConfigured === false
                ? 'GEMINI_API_KEY is not configured on this server — using Local Scope Parser'
                : 'Use Gemini AI with automatic Local Scope Parser fallback'
            }
            aria-disabled={geminiConfigured === false}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              engine === 'auto' && geminiConfigured !== false
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-2xs'
                : geminiConfigured === false
                  ? 'text-slate-400 dark:text-slate-500 opacity-70 hover:text-slate-600 dark:hover:text-slate-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Gemini AI
          </button>
          <button
            type="button"
            onClick={() => setEngine('local')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              engine === 'local'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Local Parser
          </button>
        </div>

        <div
          role="group"
          aria-label="Color theme"
          className="inline-flex items-center p-1 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] shadow-2xs transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to light mode"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              theme === 'light'
                ? 'bg-slate-900 text-white shadow-2xs'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              theme === 'dark'
                ? 'bg-white text-slate-950 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Dark</span>
          </button>
        </div>
      </div>
    );
  }

  function renderRoundSlideDeck(target: WorkspaceView, workspaceTurns: BriefThreadTurn[]) {
    if (workspaceTurns.length === 0) return null;

    const targetRound = activeRoundByView[target];
    const selectedTurn =
      workspaceTurns.find((t) => t.turnNumber === targetRound) ??
      workspaceTurns[workspaceTurns.length - 1];
    const isLatestTurn = selectedTurn.id === workspaceTurns[workspaceTurns.length - 1].id;
    const isAllConfirmedRound = selectedTurn.turnNumber >= 3;
    const isRoundRequirementsConfirmed =
      isAllConfirmedRound ||
      Boolean(selectedTurn.brief.clientSignoff) ||
      (selectedTurn.brief.missingDecisions.length === 0 &&
        selectedTurn.brief.unclearWording.length === 0 &&
        selectedTurn.brief.confirmedRequirements.length > 0);
    const maxSlide: SlideNumber = isAllConfirmedRound ? 5 : 6;
    const currentSlide = Math.min(activeSlideByView[target], maxSlide) as SlideNumber;

    const slideDefs: Array<{
      num: SlideNumber;
      title: string;
      subtitle: string;
    }> = [
      { num: 1, title: 'Slide 1', subtitle: 'Scope & Risks' },
      { num: 2, title: 'Slide 2', subtitle: 'Audit & Deliverables' },
      { num: 3, title: 'Slide 3', subtitle: 'Recheck Steps' },
      { num: 4, title: 'Slide 4', subtitle: 'Post-Build Audit' },
      {
        num: 5,
        title: 'Slide 5',
        subtitle: isAllConfirmedRound ? 'Final Email' : 'Question Image',
      },
      ...(!isAllConfirmedRound
        ? [{ num: 6 as SlideNumber, title: 'Slide 6', subtitle: 'Email & Reply' }]
        : []),
    ];

    const resetHandler = target === 'example' ? handleResetExample : handleResetIntake;
    const backLabel = target === 'example' ? 'Back to Example Use' : 'Back to Client Intake';
    const backSection: NavSectionId = target === 'example' ? 'example-use' : 'intake';

    return (
      <div
        id={`${target}-round-${selectedTurn.turnNumber}`}
        ref={
          isLatestTurn
            ? target === 'intake'
              ? latestTurnRef
              : latestExampleTurnRef
            : undefined
        }
        className="space-y-6"
      >
        {/* Slide Navigation Bar */}
        <div className="rounded-2xl border border-white/20 bg-[#0D111A]/85 backdrop-blur-md p-3.5 sm:p-4 flex flex-col gap-3 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectSection(backSection)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{backLabel}</span>
              </button>

              <span className="font-mono text-xs font-semibold text-blue-300 tabular-nums">
                ROUND {String(selectedTurn.turnNumber).padStart(2, '0')} · {currentSlide} / {maxSlide} SLIDES
              </span>
            </div>

            <span className="text-xs font-medium text-slate-300 truncate max-w-md">
              {selectedTurn.brief.projectTitle}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Brief slide pages"
            className={`grid grid-cols-2 sm:grid-cols-3 ${
              isAllConfirmedRound ? 'lg:grid-cols-5' : 'lg:grid-cols-6'
            } gap-2`}
          >
            {slideDefs.map((slide) => {
              const isSelected = currentSlide === slide.num;
              return (
                <button
                  key={slide.num}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectSlide(target, slide.num)}
                  className={`text-left px-3 py-2 rounded-xl border transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-blue-400 bg-blue-600 text-white shadow-sm'
                      : 'border-white/15 bg-white/5 hover:bg-white/12 text-slate-200'
                  }`}
                >
                  <p className="font-mono text-[11px] font-bold tracking-wide uppercase tabular-nums">
                    {slide.title}
                  </p>
                  <p
                    className={`text-xs truncate ${
                      isSelected ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {slide.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div
          aria-label={
            isRoundRequirementsConfirmed
              ? 'All requirements confirmed — All Done'
              : 'Requirements not yet confirmed — Not Yet Done'
          }
          className={`relative w-full h-10 overflow-hidden rounded-xl border backdrop-blur-md shadow-md flex items-center ${
            isRoundRequirementsConfirmed
              ? 'border-green-500/70 bg-green-950/90'
              : 'border-red-500/70 bg-red-950/90'
          }`}
        >
          <div className="all-done-slide-track gap-2 whitespace-nowrap px-4">
            {isRoundRequirementsConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm sm:text-base font-bold tracking-wide text-green-400">
                  All Done
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm sm:text-base font-bold tracking-wide text-red-400">
                  Not Yet Done
                </span>
              </>
            )}
          </div>
        </div>

        {/* Active Half-Page Slide Content */}
        <motion.div
          key={`${selectedTurn.id}-slide-${currentSlide}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {currentSlide <= 2 ? (
            <BriefOutput
              brief={selectedTurn.brief}
              submittedText={selectedTurn.submittedText}
              baselineBrief={selectedTurn.turnNumber > 1 ? workspaceTurns[0]?.brief : undefined}
              turnNumber={selectedTurn.turnNumber}
              turnKind={selectedTurn.kind}
              isLatestTurn={isLatestTurn}
              visiblePart={currentSlide === 1 ? 'part1' : 'part2'}
              copiedFull={copiedTurnId === selectedTurn.id}
              copiedEmail={copiedEmailTurnId === selectedTurn.id}
              onCopyBrief={() => handleCopyBrief(selectedTurn)}
              onDownloadBrief={() => handleDownloadBrief(selectedTurn)}
              onCopyClientEmail={() => handleCopyClientEmail(selectedTurn)}
              onGenerateSignoffLink={() => void handleGenerateSignoffLink(target, selectedTurn)}
              onPreviewClientView={() => {
                const briefWithSid = ensureSignoffId(target, selectedTurn);
                void publishSignoffSnapshot(buildSignoffPayloadFromBrief(briefWithSid));
                setPreviewSignoffTarget({ workspace: target, turnId: selectedTurn.id });
              }}
              onReset={resetHandler}
              onToggleDeliverable={(id) => handleToggleDeliverable(target, selectedTurn.id, id)}
              onUpdateDeliverable={(id, text) =>
                handleUpdateDeliverable(target, selectedTurn.id, id, text)
              }
              onAddDeliverable={(text) => handleAddDeliverable(target, selectedTurn.id, text)}
              onDeleteDeliverable={(id) => handleDeleteDeliverable(target, selectedTurn.id, id)}
              onUpdateQuestion={(id, q) => handleUpdateQuestion(target, selectedTurn.id, id, q)}
              onAddQuestion={(q) => handleAddQuestion(target, selectedTurn.id, q)}
              onDeleteQuestion={(id) => handleDeleteQuestion(target, selectedTurn.id, id)}
              onApplySignoffAnswersToNextRound={() =>
                handleApplySignoffAnswersToNextRound(target, selectedTurn)
              }
            />
          ) : (
            <ConfirmRecheckSlide
              brief={selectedTurn.brief}
              turnNumber={selectedTurn.turnNumber}
              reviewAcknowledged={selectedTurn.reviewAcknowledged}
              verificationAudit={selectedTurn.verificationAudit}
              onVerificationAuditChange={(nextAudit) =>
                handleUpdateVerificationAudit(target, selectedTurn.id, nextAudit)
              }
              onToggleReviewAcknowledged={() =>
                handleToggleReviewAcknowledged(target, selectedTurn.id)
              }
              onOpenAnswerUpload={() => setAnswerModalTarget(target)}
              onCopyFinalBrief={() => handleCopyBrief(selectedTurn)}
              onReset={resetHandler}
              copiedFull={copiedTurnId === selectedTurn.id}
              isLatestTurn={isLatestTurn}
              stepChecks={
                stepChecksByTurnId[selectedTurn.id] ?? {
                  confirm: false,
                  missing: false,
                  recheck: false,
                }
              }
              onStepChecksChange={(nextChecks) =>
                setStepChecksByTurnId((prev) => ({ ...prev, [selectedTurn.id]: nextChecks }))
              }
              emailDraft={emailDraftByTurnId[selectedTurn.id]}
              onEmailDraftChange={(nextDraft) =>
                setEmailDraftByTurnId((prev) => ({ ...prev, [selectedTurn.id]: nextDraft }))
              }
              visibleSlide={
                currentSlide === 3
                  ? 'recheck-part1'
                  : currentSlide === 4
                    ? 'recheck-part2'
                    : currentSlide === 5
                      ? 'image-part1'
                      : 'image-part2'
              }
            />
          )}
        </motion.div>

        {/* Bottom Slide Pagination Controls */}
        <div className="rounded-2xl border border-white/20 bg-[#0D111A]/85 backdrop-blur-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <button
            type="button"
            onClick={() => {
              if (currentSlide === 1) {
                handleSelectSection(backSection);
              } else {
                handleSelectSlide(target, (currentSlide - 1) as SlideNumber);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{currentSlide === 1 ? backLabel : `Previous (Slide ${currentSlide - 1})`}</span>
          </button>

          <span className="font-mono text-xs font-semibold text-slate-300 tabular-nums">
            Slide {currentSlide} of {maxSlide} · Round {String(selectedTurn.turnNumber).padStart(2, '0')}
          </span>

          {currentSlide < maxSlide ? (
            <button
              type="button"
              onClick={() => handleSelectSlide(target, (currentSlide + 1) as SlideNumber)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next (Slide {currentSlide + 1})</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectSection(backSection)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{backLabel}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const isIntakeRound1Locked = turns.length > 0;

  const previewTurn = previewSignoffTarget
    ? (previewSignoffTarget.workspace === 'example' ? exampleTurns : turns).find(
        (t) => t.id === previewSignoffTarget.turnId,
      ) ?? null
    : null;

  if (externalSignoffPayload) {
    return (
      <MotionConfig reducedMotion="user">
        <ClientSignoffView
          initialPayload={externalSignoffPayload}
          isPreviewMode={false}
          onOpenAgencyWorkspace={handleOpenAgencyWorkspace}
        />
      </MotionConfig>
    );
  }

  if (previewTurn && previewSignoffTarget) {
    return (
      <MotionConfig reducedMotion="user">
        <ClientSignoffView
          initialPayload={buildSignoffPayloadFromBrief(previewTurn.brief)}
          isPreviewMode={true}
          onExitPreview={() => setPreviewSignoffTarget(null)}
          onSyncApprovalsToBrief={(payload) =>
            handleSyncSignoffToTurn(previewSignoffTarget.workspace, previewTurn.id, payload)
          }
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col app-bg-theme text-slate-900 dark:text-slate-100 transition-colors duration-200">
        <TopBar
          activeView={activeView}
          hasBrief={Boolean(activeLatestTurn)}
          copiedFull={Boolean(activeLatestTurn && copiedTurnId === activeLatestTurn.id)}
          activeSection={activeSection}
          activeInfoPage={activeInfoPage}
          availableRounds={availableRounds}
          activeRound={activeRound}
          onSelectSection={handleSelectSection}
          onSelectInfoPage={handleSelectInfoPage}
          onSelectRound={handleSelectRound}
          onCopyBrief={() => {
            if (activeLatestTurn) handleCopyBrief(activeLatestTurn);
          }}
        />

        <main
          className={`flex-1 w-full max-w-7xl mx-auto px-6 lg:pl-40 ${
            availableRounds.length > 0 ? 'lg:pr-36' : ''
          } py-8 md:py-10 space-y-10`}
        >
          {malformedSignoffError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                    Shareable Client Sign-Off link could not be decoded
                  </p>
                  <p className="text-xs leading-relaxed text-red-800 dark:text-red-300">
                    This <code className="font-mono">?signoff=</code> URL appears incomplete, corrupted, or truncated. Reset the workspace to clear the URL or load the Quick Judge Demo.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleLoadJudgeDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                  <span>Quick Judge Demo</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetWorkspace}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Reset Workspace</span>
                </button>
              </div>
            </div>
          )}

          {!judgeBannerDismissed && (
            <div
              role="region"
              aria-label="Quick Judge Demo"
              className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 surface-card transition-all duration-200"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 sm:mt-0 shrink-0" aria-hidden="true" />
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <span className="font-semibold text-slate-950 dark:text-white">
                    Evaluating BriefReady?
                  </span>{' '}
                  Load a complete end-to-end sample (messy client prompt, added dependencies, client sign-off lock, and build verification) in one click.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLoadJudgeDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Quick Judge Demo</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissJudgeBanner}
                  aria-label="Dismiss Quick Judge Demo banner"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {activeInfoPage ? (
            <InfoPages
              page={activeInfoPage}
              onGoHome={() => {
                setActiveInfoPage(null);
                setActiveView('intake');
                setActiveSection('intake');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onLoadDemo={handleLoadJudgeDemo}
            />
          ) : activeView === 'intake' ? (
            activeSection === 'intake' || turns.length === 0 ? (
              <>
                {/* Hero & Client Intake Controls (White Slide) */}
                <section
                  id="intake"
                  className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 sm:p-8 space-y-6 surface-card transition-all duration-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 lg:gap-8">
                    <div className="space-y-4 flex-1 min-w-0">
                      <h1
                        aria-label={HERO_HEADLINE}
                        className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white text-balance"
                      >
                        {HERO_WORDS.map((word, idx) => {
                          const isVisible = idx < visibleHeroWords;
                          const isLastVisible =
                            idx === visibleHeroWords - 1 &&
                            visibleHeroWords < HERO_WORDS.length;
                          return (
                            <span
                              key={`${word}-${idx}`}
                              aria-hidden="true"
                              className={`transition-opacity duration-200 ${
                                isVisible ? 'opacity-100' : 'opacity-0 select-none'
                              }`}
                            >
                              {idx > 0 ? ' ' : ''}
                              {word}
                              {isLastVisible && (
                                <span className="inline-block w-[3px] h-[0.88em] ml-1 align-[-0.08em] bg-blue-600 dark:bg-blue-400 animate-pulse rounded-xs" />
                              )}
                            </span>
                          );
                        })}
                      </h1>
                      <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                        Paste your real client email or chat prompt below. BriefReady surfaces hidden scope risks, missing technical decisions, editable deliverables, and follow-up questions with zero sign-in required.
                      </p>
                      <div className="pt-1">
                        {renderWorkspaceToolbar()}
                      </div>
                    </div>

                    <div
                      className="relative flex flex-col items-center justify-center shrink-0 sm:w-[230px] md:w-[270px] lg:w-[330px] xl:w-[380px] w-full py-2 [perspective:1100px]"
                      aria-hidden="true"
                    >
                      {/* Soft ambient 3D glow behind sculpture */}
                      <div className="pointer-events-none absolute inset-6 rounded-full bg-radial from-blue-400/20 via-cyan-300/10 to-transparent dark:from-cyan-400/20 dark:via-blue-500/10 dark:to-transparent blur-2xl" />

                      {/* 3D Floating & Tilted Sculpture Stage */}
                      <motion.div
                        className="relative w-full max-w-[230px] sm:max-w-[250px] md:max-w-[270px] lg:max-w-[330px] xl:max-w-[360px] aspect-[6/5] flex items-center justify-center select-none [transform-style:preserve-3d]"
                        animate={{
                          y: [0, -8, 0],
                          rotateX: [7, 12, 7],
                        }}
                        transition={{
                          duration: 4.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      >
                        {/* Back-tilted 3D orbital track ring */}
                        <div
                          className="pointer-events-none absolute inset-[-6%] [transform-style:preserve-3d]"
                          style={{ transform: 'rotateX(74deg) rotateZ(-8deg)' }}
                        >
                          <motion.div
                            className="w-full h-full rounded-full border border-blue-500/30 dark:border-cyan-300/35 shadow-[0_0_18px_rgba(59,130,246,0.2)]"
                            animate={{ rotate: [0, 360] }}
                            transition={{
                              duration: 10,
                              repeat: Infinity,
                              ease: 'linear',
                            }}
                          >
                            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.95)]" />
                          </motion.div>
                        </div>

                        {/* Continuous calm left-to-right 3D spin wrapper (starts seamlessly after 1.5s) */}
                        <motion.div
                          className="relative w-full h-full flex items-center justify-center will-change-transform [transform-style:preserve-3d]"
                          initial={{ rotateY: 0 }}
                          animate={{ rotateY: 360 }}
                          transition={{
                            delay: 1.5,
                            duration: 14,
                            repeat: Infinity,
                            ease: 'linear',
                          }}
                        >
                          {/* Initial 1.5s rapid left-to-right full 3D double-round burst */}
                          <motion.div
                            className="relative w-full h-full flex items-center justify-center will-change-transform [transform-style:preserve-3d]"
                            initial={{ rotateY: 0 }}
                            animate={{ rotateY: 720 }}
                            transition={{
                              duration: 1.5,
                              ease: 'easeOut',
                            }}
                          >
                            {/* Subtle rear depth slice for true 3D thickness when rotating edge-on */}
                            <img
                              src="/assets/hero-pen-icon.png"
                              alt=""
                              draggable={false}
                              className="pointer-events-none absolute inset-0 w-full h-full object-contain opacity-35 brightness-75 blur-[0.4px] [transform:translateZ(-10px)] [backface-visibility:visible]"
                            />
                            {/* Mid depth slice */}
                            <img
                              src="/assets/hero-pen-icon.png"
                              alt=""
                              draggable={false}
                              className="pointer-events-none absolute inset-0 w-full h-full object-contain opacity-55 brightness-90 [transform:translateZ(-4px)] [backface-visibility:visible]"
                            />
                            {/* Crisp front 3D face */}
                            <img
                              src="/assets/hero-pen-icon.png"
                              alt=""
                              draggable={false}
                              className="relative w-full h-full object-contain drop-shadow-[0_18px_28px_rgba(37,99,235,0.28)] [transform:translateZ(6px)] [backface-visibility:visible]"
                            />
                          </motion.div>
                        </motion.div>

                        {/* Counter-angled secondary subtle 3D orbit ring */}
                        <div
                          className="pointer-events-none absolute inset-[2%] [transform-style:preserve-3d]"
                          style={{ transform: 'rotateX(70deg) rotateZ(12deg)' }}
                        >
                          <motion.div
                            className="w-full h-full rounded-full border border-dashed border-sky-400/35 dark:border-blue-300/30"
                            animate={{ rotate: [360, 0] }}
                            transition={{
                              duration: 16,
                              repeat: Infinity,
                              ease: 'linear',
                            }}
                          />
                        </div>
                      </motion.div>

                      {/* Dynamic 3D ground contact shadow below floating sculpture */}
                      <motion.div
                        className="mt-1 h-3 w-2/3 rounded-full bg-slate-900/20 dark:bg-cyan-400/20 blur-md"
                        animate={{
                          scaleX: [1, 0.84, 1],
                          opacity: [0.65, 0.35, 0.65],
                        }}
                        transition={{
                          duration: 4.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                    </div>
                  </div>

                  {/* Client Intake Workspace Controls */}
                  <div className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <label
                        htmlFor="client-request-input"
                        className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                      >
                        Raw Client Project Request
                      </label>
                      {isIntakeRound1Locked && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Round 1 brief analyzed &amp; locked (Reset Workspace to analyze a new project)</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                      <div className="lg:col-span-8 flex flex-col">
                        <textarea
                          id="client-request-input"
                          rows={6}
                          value={inputText}
                          readOnly={isIntakeRound1Locked}
                          onChange={(e) => {
                            if (isIntakeRound1Locked) return;
                            setInputText(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="Paste Vague Client Request Here... (e.g., &quot;We need a fast website for our store with some cool animations, user accounts, and payment integration ASAP.&quot;)"
                          className={`textarea-inner-shadow w-full h-full min-h-[176px] rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-4 py-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200 resize-y ${
                            isIntakeRound1Locked ? 'opacity-75 cursor-not-allowed' : ''
                          }`}
                        />
                      </div>

                      {/* Upload Image or PDF Slot */}
                      <div
                        onDragOver={(e) => {
                          if (isIntakeRound1Locked) return;
                          e.preventDefault();
                          setIsDraggingFile(true);
                        }}
                        onDragLeave={() => setIsDraggingFile(false)}
                        onDrop={(e) => {
                          if (isIntakeRound1Locked) {
                            e.preventDefault();
                            return;
                          }
                          handleFileDrop(e);
                        }}
                        className={`lg:col-span-4 rounded-xl border border-dashed p-4 flex flex-col justify-between transition-all duration-200 ${
                          isIntakeRound1Locked ? 'opacity-75' : ''
                        } ${
                          isDraggingFile
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-4 ring-blue-600/10'
                            : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          disabled={isIntakeRound1Locked}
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
                              {!isIntakeRound1Locked && (
                                <button
                                  type="button"
                                  onClick={handleRemoveAttachment}
                                  aria-label="Remove uploaded file"
                                  className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>

                            {attachment.previewUrl ? (
                              <div className="relative h-24 w-full overflow-hidden rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31]">
                                <img
                                  src={attachment.previewUrl}
                                  alt={`Preview of ${attachment.name}`}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="h-24 w-full rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] flex items-center justify-center gap-2.5 text-slate-600 dark:text-slate-300">
                                <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                                <span className="text-xs font-medium">PDF ready for analysis</span>
                              </div>
                            )}

                            {!isIntakeRound1Locked && (
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 text-left cursor-pointer transition-colors duration-200"
                              >
                                Replace file
                              </button>
                            )}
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
                              disabled={isIntakeRound1Locked}
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 shadow-2xs text-slate-800 dark:text-slate-100 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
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
                        className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-red-800 dark:text-red-300"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                          <span>{errorMessage}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handleLoadJudgeDemo}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-[#131C31] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                            <span>Quick Judge Demo</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleResetWorkspace}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Reset Workspace</span>
                          </button>
                        </div>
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
                        {!isIntakeRound1Locked && (inputText.length > 0 || attachment) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={handleResetIntake}
                              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors duration-200 cursor-pointer"
                            >
                              <Eraser className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Clear</span>
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex flex-col items-stretch sm:items-end gap-1.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={handleResetWorkspace}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Reset Workspace</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleGenerate()}
                            disabled={isGenerating || isIntakeRound1Locked}
                            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                              isIntakeRound1Locked
                                ? 'bg-emerald-700/90 text-white opacity-80 cursor-not-allowed'
                                : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 text-white shadow-xs hover:shadow-sm cursor-pointer disabled:cursor-wait'
                            }`}
                          >
                            {isGenerating ? (
                              <>
                                <BriefReadyLoader size="sm" />
                                <span>Analyzing Brief...</span>
                              </>
                            ) : isIntakeRound1Locked ? (
                              <>
                                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Round 1 Analyzed · Locked</span>
                              </>
                            ) : (
                              <>
                                <span>Generate Structured Brief</span>
                                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                        {isIntakeRound1Locked && (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300 text-left sm:text-right">
                            Note: 1st remove 1st workspace or open new tab
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Keep Scope Review completely out of Client Intake */}
                {turns.length > 0 ? (
                  <section
                    aria-label="Analyzed brief ready"
                    className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#131C31] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 surface-card"
                  >
                    <div className="space-y-1">
                      <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        ROUND {String(turns.length).padStart(2, '0')} ACTIVE · {latestTurn?.brief.projectTitle}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Your Scope Review, Recheck Steps, and Question Image are organized into Slide 1 through Slide {turns.length >= 3 ? 5 : 6} so Client Intake stays clean.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSlide('intake', 1)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Open Slide 1 (Scope Review)</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </section>
                ) : (
                  <section
                    aria-label="How BriefReady structures client prompts"
                    className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131C31] p-6 md:p-8 space-y-6 surface-card transition-colors duration-200"
                  >
                    <div className="pb-5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
                      <div className="space-y-1">
                        <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
                          What BriefReady generates from your client request
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Paste your own client message above, or use Example Use below the BriefReady logo to test a sample brief without affecting Client Intake.
                        </p>
                      </div>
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
              </>
            ) : (
              renderRoundSlideDeck('intake', turns)
            )
          ) : activeSection === 'example-use' ? (
            <>
              {/* Dedicated Example Use Workspace (Soft Warm Amber Slide, isolated from Client Intake) */}
              <section
                id="example-use"
                className="scroll-mt-36 md:scroll-mt-28 lg:scroll-mt-20 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/75 via-orange-50/35 to-white dark:from-amber-950/30 dark:via-[#131C31] dark:to-[#131C31] p-6 sm:p-8 space-y-6 surface-card transition-all duration-200"
              >
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                  <div className="space-y-2.5 max-w-2xl">
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-950 dark:text-white text-balance">
                      Example Use: See a complete brief review workflow in action.
                    </h1>
                    <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                      Pick a sample client message below and run the brief analyzing step here. Anything you edit or generate in Example Use stays completely separate from your Client Intake workspace.
                    </p>
                  </div>

                  {renderWorkspaceToolbar()}
                </div>

                {/* Example Prompt Selector & Analyzing Controls */}
                <div className="pt-6 border-t border-amber-200/70 dark:border-amber-900/40 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Sample Client Scenarios
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Isolated sandbox — Client Intake remains clean for your own client work.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {SAMPLE_REQUESTS.map((sample, idx) => {
                        const isSelected = selectedExampleId === sample.id;
                        const SampleIcon =
                          idx === 0 ? ShoppingBag : sample.id === 'saas-portal' ? LayoutDashboard : CalendarCheck;
                        const chipLabel = idx === 0 ? 'Load Sample Request' : sample.label;
                        return (
                          <button
                            key={sample.id}
                            type="button"
                            disabled={hasAnalyzedExample || isExampleGenerating}
                            onClick={() => {
                              if (hasAnalyzedExample || isExampleGenerating) return;
                              setSelectedExampleId(sample.id);
                              setExampleInputText(sample.text);
                              void handleAnalyzeExample(sample.text);
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-full border shadow-2xs transition-all duration-200 whitespace-nowrap shrink-0 ${
                              hasAnalyzedExample
                                ? 'opacity-55 cursor-not-allowed'
                                : 'hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 cursor-pointer'
                            } ${
                              isSelected
                                ? 'border-blue-600/40 dark:border-blue-500/50 bg-blue-50/90 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                                : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0F172A] hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium'
                            }`}
                          >
                            <SampleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{chipLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <textarea
                    id="example-request-input"
                    rows={4}
                    value={exampleInputText}
                    readOnly={hasAnalyzedExample}
                    onChange={(e) => {
                      if (hasAnalyzedExample) return;
                      setExampleInputText(e.target.value);
                      if (exampleErrorMessage) setExampleErrorMessage(null);
                    }}
                    aria-label="Example client request prompt"
                    className={`textarea-inner-shadow w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFAFA] dark:bg-[#0B1222] px-4 py-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-600 dark:focus:border-blue-500 focus:ring-4 focus:ring-blue-600/12 dark:focus:ring-blue-500/20 focus:outline-none transition-all duration-200 resize-y ${
                      hasAnalyzedExample ? 'opacity-75 cursor-not-allowed' : ''
                    }`}
                  />

                  {exampleErrorMessage && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-red-800 dark:text-red-300"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{exampleErrorMessage}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetWorkspace}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Reset Workspace</span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => handleSelectSection('intake')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors duration-200 cursor-pointer"
                    >
                      <span>Switch to Client Intake for your real brief</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>

                    <div className="flex flex-col items-stretch sm:items-end gap-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleResetExample}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Reset Example</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleAnalyzeExample()}
                          disabled={isExampleGenerating || hasAnalyzedExample}
                          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                            hasAnalyzedExample
                              ? 'bg-emerald-700/90 text-white opacity-80 cursor-not-allowed'
                              : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 text-white shadow-xs hover:shadow-sm cursor-pointer disabled:cursor-wait'
                          }`}
                        >
                          {isExampleGenerating ? (
                            <>
                              <BriefReadyLoader size="sm" />
                              <span>Analyzing Example Brief...</span>
                            </>
                          ) : hasAnalyzedExample ? (
                            <>
                              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Round 1 Analyzed · Locked</span>
                            </>
                          ) : (
                            <>
                              <span>Analyze Example Brief</span>
                              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      </div>
                      {hasAnalyzedExample && (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 text-left sm:text-right">
                          Note: 1st remove 1st workspace or open new tab
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {exampleTurns.length > 0 && (
                <section
                  aria-label="Example brief ready"
                  className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-white dark:bg-[#131C31] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 surface-card"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      EXAMPLE ROUND {String(exampleTurns.length).padStart(2, '0')} · {latestExampleTurn?.brief.projectTitle}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Open Slide 1 through Slide {exampleTurns.length >= 3 ? 5 : 6} to walk through Scope Review, Recheck Steps, and Question Image in divided half-page slides.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectSlide('example', 1)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open Example Slide 1</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </section>
              )}
            </>
          ) : (
            renderRoundSlideDeck('example', exampleTurns)
          )}
        </main>

        <ClientAnswerModal
          isOpen={answerModalTarget !== null}
          isSubmitting={answerModalTarget === 'example' ? isExampleUpdatingAnswers : isUpdatingAnswers}
          projectTitle={
            answerModalTarget === 'example'
              ? latestExampleTurn?.brief.projectTitle ?? 'Example Brief'
              : latestTurn?.brief.projectTitle ?? 'Project Brief'
          }
          onClose={() => setAnswerModalTarget(null)}
          onSubmitAnswers={(answersText, answerAttachment) =>
            submitFollowUpAnswers(answerModalTarget ?? 'intake', answersText, answerAttachment)
          }
        />

        <footer className="border-t border-white/15 bg-[#090B0F]/80 backdrop-blur-md py-5 transition-colors duration-200">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-300">
            <span>BriefReady — Client Brief Review &amp; Scope Refinement Workspace</span>
            <span>Client-side session state · No sign-in required</span>
          </div>
        </footer>

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#131C31] px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white shadow-lg"
          >
            <CheckCircle2
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <span>{toastMessage}</span>
          </div>
        )}

        {(isGenerating || isExampleGenerating || isUpdatingAnswers || isExampleUpdatingAnswers) && (
          <BriefReadyLoadingOverlay />
        )}
      </div>
    </MotionConfig>
  );
}
