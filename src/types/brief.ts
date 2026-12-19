export type RiskLevel = 'High Risk' | 'Medium Risk';
export type DependencySeverity = 'Critical' | 'Recommended';
export type VerificationStatus = 'Verified' | 'Partial' | 'Missing';

export interface ConfirmedRequirement {
  id: string;
  title: string;
  detail: string;
}

export interface UnclearWordingItem {
  id: string;
  phrase: string;
  riskLevel: RiskLevel;
  explanation: string;
}

export interface MissingDecisionItem {
  id: string;
  topic: string;
  status: 'Needs Decision';
  impact: string;
}

export interface DeliverableItem {
  id: string;
  text: string;
  completed: boolean;
  approvedByClient?: boolean;
  clientComment?: string;
}

export interface ClientQuestionItem {
  id: string;
  question: string;
}

export interface BriefAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  previewUrl?: string;
}

export interface RevisionSummary {
  resolvedDecisions: string[];
  newlyConfirmed: string[];
  remainingOpenCount: number;
}

export interface ClientSignoffLock {
  clientName: string;
  lockedAt: string;
}

export interface StructuredBrief {
  projectTitle: string;
  quotedOriginalRequest: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  confirmedRequirements: ConfirmedRequirement[];
  unclearWording: UnclearWordingItem[];
  missingDecisions: MissingDecisionItem[];
  deliverables: DeliverableItem[];
  clientQuestions: ClientQuestionItem[];
  revisionSummary?: RevisionSummary;
  clientSignoff?: ClientSignoffLock;
  signoffId?: string;
  clientQuestionAnswers?: Array<{ question: string; answer: string }>;
  source: 'gemini' | 'local-parser';
  generatedAt: string;
}

export interface PostBuildAuditState {
  targetUrl: string;
  buildInput: string;
  manualOverrides: Record<string, VerificationStatus>;
}

export interface BriefThreadTurn {
  id: string;
  turnNumber: number;
  kind: 'initial' | 'client-update';
  submittedText: string;
  submittedAttachmentName?: string;
  submittedAttachmentMimeType?: string;
  brief: StructuredBrief;
  reviewAcknowledged: boolean;
  verificationAudit?: PostBuildAuditState;
}

export interface SampleRequest {
  id: string;
  label: string;
  clientType: string;
  text: string;
}

export interface ScopeDependencyFinding {
  id: string;
  category: string;
  findingKind?: 'Dependency' | 'Scope Conflict' | 'Delivery Constraint';
  title: string;
  severity: DependencySeverity;
  reason: string;
  exactQuote: string;
  deliverableText: string;
}

export interface SignoffDeliverableItem {
  id: string;
  text: string;
  approved: boolean;
  comment?: string;
}

export interface SignoffPayload {
  v: 1;
  sid?: string;
  projectTitle: string;
  timeline: string;
  assumptions: string[];
  confirmedScope: Array<{ title: string; detail: string }>;
  deliverables: SignoffDeliverableItem[];
  openQuestions: string[];
  questionAnswers?: string[];
  clientName?: string;
  lockedAt?: string;
}

export interface DeliverableAuditResult {
  deliverableId: string;
  deliverableText: string;
  approvedByClient: boolean;
  status: VerificationStatus;
  manualOverride?: VerificationStatus;
  matchedTerms: string[];
  evidenceSnippet: string;
}
