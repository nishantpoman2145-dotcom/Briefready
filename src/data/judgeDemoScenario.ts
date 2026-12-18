import type { BriefThreadTurn } from '../types/brief.ts';
import { parseBriefLocally } from '../utils/localBriefParser.ts';
import {
  analyzeScopeDependencies,
  isDeliverableAlreadyInScope,
} from '../utils/scopeDependencyAudit.ts';

export const JUDGE_DEMO_REQUEST_TEXT =
  'Hey team! We need a fast web app for our boutique wellness & fitness studio ASAP — customers should have user accounts to book studio classes, pay via online Stripe checkout, and buy studio gear from our store with some cool animations and an admin dashboard for our staff.';

const JUDGE_DEMO_SAMPLE_BUILD = [
  'Page Title: PulseFit Studio — Staging Build v1',
  '<meta name="description" content="Book boutique fitness classes, manage member accounts, and shop PulseFit studio gear.">',
  '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
  '<nav><a href="/">Home</a><a href="/classes">Book Classes</a><a href="/shop">Studio Store</a><a href="/account">Member Login</a></nav>',
  'Implemented: Responsive mobile-first catalog grid and product detail pages for studio gear.',
  'Implemented: Shopping cart state, quantity updates, and Stripe payment checkout flow with webhook order confirmation.',
  'Implemented: Sign-up, sign-in, password reset, and Google OAuth user account flows with role-based access control (RBAC).',
  'Implemented: Timezone-aware class booking calendar with slot locking and Google Calendar conflict sync.',
  'Implemented: Mobile viewport layout with interactive class cards and fade animations.',
].join('\n');

export function buildJudgeDemoScenario(): {
  inputText: string;
  turn: BriefThreadTurn;
} {
  const baseBrief = parseBriefLocally(JUDGE_DEMO_REQUEST_TEXT);
  const findings = analyzeScopeDependencies(baseBrief, JUDGE_DEMO_REQUEST_TEXT);

  // Pre-add the top 3 Critical dependencies into Scope Review deliverables
  const preAddedDependencies = findings
    .filter((f) => f.severity === 'Critical')
    .slice(0, 3)
    .filter((f) => !isDeliverableAlreadyInScope(baseBrief.deliverables, f.deliverableText))
    .map((f, idx) => ({
      id: `del-demo-dep-${idx + 1}`,
      text: f.deliverableText,
      completed: idx < 2,
      approvedByClient: true,
      clientComment:
        idx === 0
          ? 'Confirmed — Stripe USD with US sales tax & webhook receipt emails.'
          : idx === 1
            ? 'Approved — Email + Google OAuth login with Admin/Member RBAC.'
            : undefined,
    }));

  const enhancedDeliverables = baseBrief.deliverables.map((item, idx) => ({
    ...item,
    completed: idx < 3,
    approvedByClient: idx < Math.max(4, baseBrief.deliverables.length - 1),
    clientComment:
      idx === 0
        ? 'Keep Version 1 catalog to 25 core studio gear SKUs.'
        : undefined,
  }));

  const allDeliverables = [...enhancedDeliverables, ...preAddedDependencies];
  const nowIso = new Date().toISOString();

  const demoQuestionAnswers = baseBrief.clientQuestions
    .slice(0, 2)
    .map((q, idx) => ({
      question: q.question,
      answer:
        idx === 0
          ? 'Confirmed — launching with Stripe USD, Google Calendar sync, and 25 merch SKUs in Phase 1.'
          : 'Email + Google login for members; Admin RBAC access for 3 studio instructors.',
    }));

  const demoBrief = {
    ...baseBrief,
    projectTitle: 'PulseFit Studio — Class Booking & Merch Portal',
    deliverables: allDeliverables,
    clientQuestionAnswers: demoQuestionAnswers,
    clientSignoff: {
      clientName: 'Jordan Vance (Studio Founder)',
      lockedAt: nowIso,
    },
  };

  const turn: BriefThreadTurn = {
    id: `intake-judge-demo-${Date.now()}`,
    turnNumber: 1,
    kind: 'initial',
    submittedText: JUDGE_DEMO_REQUEST_TEXT,
    brief: demoBrief,
    reviewAcknowledged: true,
    verificationAudit: {
      targetUrl: 'https://staging.pulsefit-studio.app',
      buildInput: JUDGE_DEMO_SAMPLE_BUILD,
      manualOverrides: {},
    },
  };

  return {
    inputText: JUDGE_DEMO_REQUEST_TEXT,
    turn,
  };
}
