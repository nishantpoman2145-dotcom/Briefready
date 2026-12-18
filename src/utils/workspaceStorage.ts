import type { BriefThreadTurn } from '../types/brief.ts';

const WORKSPACE_STORAGE_KEY = 'briefready-workspace-v1';
const JUDGE_BANNER_DISMISSED_KEY = 'briefready-judge-banner-dismissed';

export type StoredWorkspaceView = 'intake' | 'example';
export type StoredAnalysisEngine = 'auto' | 'local';

export interface StoredStepChecks {
  confirm: boolean;
  missing: boolean;
  recheck: boolean;
}

export interface StoredEmailDraft {
  subject: string;
  body: string;
  isCustomized: boolean;
}

export interface PersistedWorkspaceState {
  v: 1;
  activeView: StoredWorkspaceView;
  engine: StoredAnalysisEngine;
  inputText: string;
  turns: BriefThreadTurn[];
  selectedExampleId: string;
  exampleInputText: string;
  exampleTurns: BriefThreadTurn[];
  hasAnalyzedExample?: boolean;
  stepChecksByTurnId?: Record<string, StoredStepChecks>;
  emailDraftByTurnId?: Record<string, StoredEmailDraft>;
}

function isValidTurnArray(value: unknown): value is BriefThreadTurn[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const t = item as Partial<BriefThreadTurn>;
    return (
      typeof t.id === 'string' &&
      typeof t.turnNumber === 'number' &&
      typeof t.submittedText === 'string' &&
      Boolean(t.brief) &&
      typeof t.brief === 'object' &&
      typeof t.brief?.projectTitle === 'string' &&
      Array.isArray(t.brief?.deliverables) &&
      Array.isArray(t.brief?.confirmedRequirements) &&
      Array.isArray(t.brief?.missingDecisions) &&
      Array.isArray(t.brief?.unclearWording) &&
      Array.isArray(t.brief?.clientQuestions)
    );
  });
}

function sanitizeStepChecksMap(value: unknown): Record<string, StoredStepChecks> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const output: Record<string, StoredStepChecks> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<StoredStepChecks>;
    output[key] = {
      confirm: Boolean(item.confirm),
      missing: Boolean(item.missing),
      recheck: Boolean(item.recheck),
    };
  }
  return output;
}

function sanitizeEmailDraftMap(value: unknown): Record<string, StoredEmailDraft> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const output: Record<string, StoredEmailDraft> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<StoredEmailDraft>;
    if (typeof item.subject === 'string' && typeof item.body === 'string') {
      output[key] = {
        subject: item.subject,
        body: item.body,
        isCustomized: Boolean(item.isCustomized),
      };
    }
  }
  return output;
}

export function loadWorkspaceState(): Partial<PersistedWorkspaceState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
      return null;
    }

    const result: Partial<PersistedWorkspaceState> = {};
    if (parsed.activeView === 'intake' || parsed.activeView === 'example') {
      result.activeView = parsed.activeView;
    }
    if (parsed.engine === 'auto' || parsed.engine === 'local') {
      result.engine = parsed.engine;
    }
    if (typeof parsed.inputText === 'string') {
      result.inputText = parsed.inputText;
    }
    if (isValidTurnArray(parsed.turns)) {
      result.turns = parsed.turns;
    }
    if (typeof parsed.selectedExampleId === 'string') {
      result.selectedExampleId = parsed.selectedExampleId;
    }
    if (typeof parsed.exampleInputText === 'string') {
      result.exampleInputText = parsed.exampleInputText;
    }
    if (isValidTurnArray(parsed.exampleTurns)) {
      result.exampleTurns = parsed.exampleTurns;
    }
    if (typeof parsed.hasAnalyzedExample === 'boolean') {
      result.hasAnalyzedExample = parsed.hasAnalyzedExample;
    }
    const stepChecks = sanitizeStepChecksMap(parsed.stepChecksByTurnId);
    if (stepChecks) {
      result.stepChecksByTurnId = stepChecks;
    }
    const emailDrafts = sanitizeEmailDraftMap(parsed.emailDraftByTurnId);
    if (emailDrafts) {
      result.emailDraftByTurnId = emailDrafts;
    }

    return result;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: Omit<PersistedWorkspaceState, 'v'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedWorkspaceState = {
      v: 1,
      ...state,
    };
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Gracefully ignore storage quota or private-browsing errors
  }
}

export function clearWorkspaceState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage removal failure
  }
}

export function loadJudgeBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(JUDGE_BANNER_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveJudgeBannerDismissed(dismissed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (dismissed) {
      window.localStorage.setItem(JUDGE_BANNER_DISMISSED_KEY, 'true');
    } else {
      window.localStorage.removeItem(JUDGE_BANNER_DISMISSED_KEY);
    }
  } catch {
    // Ignore storage failure
  }
}
