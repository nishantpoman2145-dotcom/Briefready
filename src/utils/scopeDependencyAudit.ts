import type {
  DeliverableItem,
  DependencySeverity,
  ScopeDependencyFinding,
  StructuredBrief,
} from '../types/brief.ts';

interface DependencyRule {
  id: string;
  category: string;
  triggerPattern: RegExp;
  alreadyAddressedPattern?: RegExp;
  title: string;
  severity: DependencySeverity;
  reason: string;
  deliverableText: string;
}

const DEPENDENCY_RULES: DependencyRule[] = [
  {
    id: 'dep-payment-gateway',
    category: 'Payments & Billing',
    triggerPattern: /\b(payment|payments|stripe|paypal|razorpay|checkout|billing|subscription|pay)\b/i,
    alreadyAddressedPattern: /\b(webhook|merchant account|refund|dispute|vat|tax rate)\b/i,
    title: 'Payment Gateway Merchant Account, Tax & Webhook Setup',
    severity: 'Critical',
    reason:
      'Payments require an active merchant account, sandbox/live API keys, server-side webhook signature verification, and tax/refund rules before launch.',
    deliverableText:
      'Configure merchant payment gateway account, tax/VAT rules, and idempotent webhook verification',
  },
  {
    id: 'dep-payment-retries',
    category: 'Payments & Billing',
    triggerPattern: /\b(payment|payments|subscription|checkout|billing|stripe)\b/i,
    title: 'Failed Payment Recovery, Receipts & Refund Edge Cases',
    severity: 'Recommended',
    reason:
      'Payment flows need explicit handling for declined cards, timeout retries, duplicate submissions, and automated email receipts.',
    deliverableText:
      'Implement declined-payment fallback states, receipt emails, and webhook retry handling',
  },
  {
    id: 'dep-auth-core',
    category: 'Authentication & Access',
    triggerPattern: /\b(user accounts?|accounts?|login|sign[- ]?in|sign[- ]?up|auth\w*|profile|member\w*|portal)\b/i,
    alreadyAddressedPattern: /\b(rbac|password reset|oauth|magic link|session expiry|2fa)\b/i,
    title: 'Auth Provider, Password Reset & Role Permissions (RBAC)',
    severity: 'Critical',
    reason:
      'User accounts depend on choosing email/OAuth/magic-link sign-in, secure password reset tokens, session timeouts, and per-role access guards.',
    deliverableText:
      'Implement authentication provider, password reset lifecycle, and role-based access permissions (RBAC)',
  },
  {
    id: 'dep-auth-security',
    category: 'Authentication & Access',
    triggerPattern: /\b(user accounts?|accounts?|login|auth\w*|portal)\b/i,
    title: 'Email Verification & Brute-Force Rate Limiting',
    severity: 'Recommended',
    reason:
      'Account endpoints require verification tokens, login rate limits, and protected route middleware to avoid account abuse.',
    deliverableText:
      'Add email verification flow and auth rate-limiting safeguards',
  },
  {
    id: 'dep-booking-sync',
    category: 'Booking & Scheduling',
    triggerPattern: /\b(book\w*|appointment\w*|schedul\w*|calendar|reservation\w*|slot\w*)\b/i,
    alreadyAddressedPattern: /\b(iana|timezone|time zone|double[- ]booking|google calendar|ical)\b/i,
    title: 'Calendar Sync, Timezone Normalization & Double-Booking Lock',
    severity: 'Critical',
    reason:
      'Booking workflows break across regions unless IANA timezones, real-time slot locking, and two-way Google/Outlook calendar sync are defined.',
    deliverableText:
      'Implement timezone-aware booking slots, calendar conflict sync, and double-booking locks',
  },
  {
    id: 'dep-booking-cancellation',
    category: 'Booking & Scheduling',
    triggerPattern: /\b(book\w*|appointment\w*|schedul\w*|reservation\w*)\b/i,
    title: 'Cancellation Cutoff Window, Buffers & Reminder Alerts',
    severity: 'Recommended',
    reason:
      'Appointment systems need lead-time buffers, reschedule/cancellation cutoff policies, and automated confirmation/reminder notifications.',
    deliverableText:
      'Configure booking buffer windows, cancellation rules, and automated email/SMS reminders',
  },
  {
    id: 'dep-ecommerce-inventory',
    category: 'Commerce & Inventory',
    triggerPattern: /\b(store|shop|e-?commerce|cart|products?|catalog|inventory|sku)\b/i,
    alreadyAddressedPattern: /\b(out[- ]of[- ]stock|shipping zone|sku variant|stock locking)\b/i,
    title: 'SKU Variant Schema, Stock Locking & Shipping Zone Rules',
    severity: 'Critical',
    reason:
      'Storefronts require clear variant matrices (size/color/digital), concurrent inventory deduction, and shipping/fulfillment zone rates.',
    deliverableText:
      'Define SKU variant schema, inventory stock locking, and shipping rate calculations',
  },
  {
    id: 'dep-dashboard-data',
    category: 'Dashboards & Reporting',
    triggerPattern: /\b(dashboard|analytics|reports?|metrics|admin|kpi|export)\b/i,
    alreadyAddressedPattern: /\b(pagination|csv sanitization|schema contract)\b/i,
    title: 'Data Source Schema Contracts, Pagination & Export Safety',
    severity: 'Critical',
    reason:
      'Dashboards depend on verified API/database contracts, server-side pagination for large tables, and sanitized CSV/PDF export generation.',
    deliverableText:
      'Lock analytics data source contracts, table pagination, and sanitized CSV/PDF exports',
  },
  {
    id: 'dep-integrations-api',
    category: 'External Integrations',
    triggerPattern: /\b(integrat\w*|api|crm|slack|webhook|notif\w*|sync|email)\b/i,
    alreadyAddressedPattern: /\b(sandbox key|rate limit|backoff|dead[- ]letter)\b/i,
    title: 'External API Sandbox Credentials, Rate Limits & Error Retries',
    severity: 'Critical',
    reason:
      'Third-party integrations stall launch when API credentials, webhook secrets, rate-limit quotas, and retry queues are missing.',
    deliverableText:
      'Provision third-party API keys, rate-limit backoff, and failed-webhook error handling',
  },
  {
    id: 'dep-perf-motion',
    category: 'Performance & UX',
    triggerPattern: /\b(fast|speed|blazing|cool animations?|animations?|motion|responsive)\b/i,
    title: 'Performance SLA Budget & Reduced-Motion Accessibility',
    severity: 'Recommended',
    reason:
      'Speed and animation promises require concrete Lighthouse/LCP budgets, asset optimization, and prefers-reduced-motion fallbacks.',
    deliverableText:
      'Verify Core Web Vitals performance budget and prefers-reduced-motion accessibility compliance',
  },
  {
    id: 'dep-cms-hosting',
    category: 'CMS & Infrastructure',
    triggerPattern: /\b(cms|blog|manage pages|website|web app|store|portal)\b/i,
    alreadyAddressedPattern: /\b(dns|ssl|staging|ci\/cd|registrar)\b/i,
    title: 'Production Hosting, DNS/SSL Cutover & Staging Preview Setup',
    severity: 'Recommended',
    reason:
      'Every production launch depends on domain registrar access, SSL provisioning, environment secrets, and a client-accessible staging URL.',
    deliverableText:
      'Provision staging preview environment, production hosting, DNS records, and SSL certificate',
  },
];

function extractExactClientQuote(sourceText: string, pattern: RegExp): string {
  const normalized = sourceText.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  const sentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const matchingSentence = sentences.find((sentence) => pattern.test(sentence));
  if (matchingSentence) {
    return matchingSentence.length > 180
      ? `${matchingSentence.slice(0, 177).trimEnd()}...`
      : matchingSentence;
  }

  const match = normalized.match(pattern);
  if (!match || match.index === undefined) {
    return normalized.slice(0, 140);
  }

  const start = Math.max(0, match.index - 45);
  const end = Math.min(normalized.length, match.index + match[0].length + 65);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < normalized.length ? '...' : '';
  return `${prefix}${normalized.slice(start, end).trim()}${suffix}`;
}

export function isDeliverableAlreadyInScope(
  deliverables: DeliverableItem[],
  candidateText: string,
): boolean {
  const normalizedCandidate = candidateText.trim().toLowerCase();
  const candidateTokens = normalizedCandidate
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4);

  return deliverables.some((item) => {
    const existing = item.text.trim().toLowerCase();
    if (existing === normalizedCandidate) return true;
    if (existing.includes(normalizedCandidate) || normalizedCandidate.includes(existing)) {
      return true;
    }
    const overlapCount = candidateTokens.filter((token) => existing.includes(token)).length;
    return candidateTokens.length >= 4 && overlapCount >= Math.ceil(candidateTokens.length * 0.7);
  });
}

interface ScopeDomainRule {
  id: string;
  label: string;
  pattern: RegExp;
  deliverableText: string;
}

const SCOPE_SHIFT_DOMAINS: ScopeDomainRule[] = [
  {
    id: 'shift-payments',
    label: 'Online Payments / Subscriptions',
    pattern: /\b(payment|payments|stripe|paypal|razorpay|checkout|billing|subscription)\b/i,
    deliverableText: 'Approve change-order scope & gateway setup for newly requested payments',
  },
  {
    id: 'shift-auth',
    label: 'User Accounts & Role Permissions',
    pattern: /\b(user accounts?|login|sign[- ]?up|auth\w*|rbac|admin portal|member portal)\b/i,
    deliverableText: 'Approve change-order scope for user authentication and role permissions',
  },
  {
    id: 'shift-booking',
    label: 'Booking & Calendar Scheduling',
    pattern: /\b(book\w*|appointment\w*|schedul\w*|calendar sync|reservation\w*)\b/i,
    deliverableText: 'Approve change-order scope for calendar scheduling and conflict checks',
  },
  {
    id: 'shift-mobile',
    label: 'Native Mobile App / Cross-Platform Build',
    pattern: /\b(mobile app|ios app|android app|react native|flutter|app store|play store)\b/i,
    deliverableText: 'Separate mobile app deliverable into Phase 2 or approved change order',
  },
  {
    id: 'shift-multilang',
    label: 'Multi-Language / Localization (i18n)',
    pattern: /\b(multi[- ]?language|multilingual|localization|i18n|translate|spanish|french|arabic|hindi)\b/i,
    deliverableText: 'Confirm translation workflow and i18n routing scope boundary',
  },
  {
    id: 'shift-ai',
    label: 'AI / Chatbot Automation',
    pattern: /\b(ai[- ]?powered|chatbot|llm|gpt|gemini|recommendations engine|semantic search)\b/i,
    deliverableText: 'Bound AI feature behavior, token budget, and evaluation criteria in change order',
  },
  {
    id: 'shift-crm',
    label: 'External CRM / ERP Sync',
    pattern: /\b(salesforce|hubspot|erp|sap|netsuite|crm sync|webhook sync)\b/i,
    deliverableText: 'Scope external CRM/ERP API integration and sandbox credentials',
  },
];

interface ContradictionRule {
  id: string;
  title: string;
  patternA: RegExp;
  patternB: RegExp;
  reason: string;
  deliverableText: string;
}

const CONTRADICTION_RULES: ContradictionRule[] = [
  {
    id: 'conflict-static-vs-dynamic',
    title: 'Static / No-Backend Constraint Conflicts With Dynamic Features',
    patternA: /\b(static site|no backend|no database|brochure site|html only)\b/i,
    patternB: /\b(user accounts?|login|auth\w*|payment|checkout|dashboard|database|booking)\b/i,
    reason:
      'Client requested a static or backend-free build alongside dynamic features (auth, payments, booking, or accounts) that require server-side state and APIs.',
    deliverableText: 'Resolve static vs. server-backed architecture boundary before kickoff',
  },
  {
    id: 'conflict-out-of-scope-reintroduced',
    title: 'Previously Deferred / Out-of-Scope Item Re-Requested',
    patternA: /\b(out[- ]of[- ]scope|phase 2|later phase|exclude|without)\b/i,
    patternB: /\b(also include|actually add|need it for launch|must have in v1|include now)\b/i,
    reason:
      'Follow-up wording pulls deferred or out-of-scope items back into Version 1 launch scope, impacting fixed timeline and milestone pricing.',
    deliverableText: 'Confirm Phase 1 vs. Phase 2 scope boundary sign-off with client',
  },
];

export function analyzeScopeDependencies(
  brief: StructuredBrief,
  rawSubmissionText?: string,
  baselineBrief?: StructuredBrief,
): ScopeDependencyFinding[] {
  const groundedClientText = [
    rawSubmissionText ?? '',
    brief.quotedOriginalRequest ?? '',
  ]
    .filter(Boolean)
    .join('\n')
    .trim()
    .slice(0, 25000);

  const fullContextText = [
    groundedClientText,
    ...brief.confirmedRequirements.map((r) => `${r.title} ${r.detail}`),
    ...brief.missingDecisions.map((m) => `${m.topic} ${m.impact}`),
  ]
    .join('\n')
    .trim()
    .slice(0, 25000);

  const findings: ScopeDependencyFinding[] = [];

  // 1. Flag shifting/new client requests in follow-up rounds vs. Round 1 baseline scope
  if (baselineBrief) {
    const baselineCorpus = [
      baselineBrief.quotedOriginalRequest ?? '',
      ...baselineBrief.confirmedRequirements.map((r) => `${r.title} ${r.detail}`),
      ...baselineBrief.deliverables.map((d) => d.text),
    ]
      .join('\n')
      .toLowerCase();

    for (const domain of SCOPE_SHIFT_DOMAINS) {
      const requestedNow = domain.pattern.test(groundedClientText);
      const existedInBaseline = domain.pattern.test(baselineCorpus);
      if (requestedNow && !existedInBaseline) {
        findings.push({
          id: domain.id,
          category: 'Scope Boundary Conflict',
          findingKind: 'Scope Conflict',
          title: `New / Shifting Request Outside Round 1 Scope: ${domain.label}`,
          severity: 'Critical',
          reason:
            'This capability was not part of the Round 1 baseline request. Adding it mid-stream alters architecture, QA effort, and delivery dates unless approved as a formal scope addition.',
          exactQuote: extractExactClientQuote(groundedClientText, domain.pattern),
          deliverableText: domain.deliverableText,
        });
      }
    }

    // Flag timeline compression in follow-up rounds
    const round1HadRelaxedSchedule =
      /\b(\d+\s*months?|q[2-4]|flexible|phase 2|6\+?\s*weeks?|8\s*weeks?)\b/i.test(baselineCorpus);
    const followUpTightensDeadline =
      /\b(asap|urgent|sooner|earlier|this week|next week|within \d+ days?|cut timeline)\b/i.test(
        groundedClientText,
      );
    if (round1HadRelaxedSchedule && followUpTightensDeadline) {
      findings.push({
        id: 'shift-timeline-compression',
        category: 'Delivery Constraint Conflict',
        findingKind: 'Delivery Constraint',
        title: 'Compressed Launch Deadline Conflicts With Round 1 Schedule',
        severity: 'Critical',
        reason:
          'Follow-up reply accelerates the target launch date compared to the Round 1 schedule without reducing scoped deliverables.',
        exactQuote: extractExactClientQuote(
          groundedClientText,
          /\b(asap|urgent|sooner|earlier|this week|next week|within \d+ days?|cut timeline)\b/i,
        ),
        deliverableText:
          'Re-align MVP launch deliverables or confirm phased rollout for accelerated deadline',
      });
    }
  }

  // 2. Flag delivery constraint compression (urgent/tight budget + high-complexity scope)
  const urgencyOrBudgetPattern =
    /\b(asap|urgent|within (?:a |1 |2 )?(?:week|weeks|days)|tight budget|fixed budget|no extra cost|low budget)\b/i;
  if (urgencyOrBudgetPattern.test(groundedClientText)) {
    const activeDomains = SCOPE_SHIFT_DOMAINS.filter((d) => d.pattern.test(fullContextText));
    if (activeDomains.length >= 2) {
      findings.push({
        id: 'constraint-timeline-vs-complexity',
        category: 'Delivery Constraint Conflict',
        findingKind: 'Delivery Constraint',
        title: `Tight Timeline / Budget Constraint vs. ${activeDomains.length} Complex Subsystems`,
        severity: 'Critical',
        reason: `Client cited an urgent schedule or strict budget cap while requesting multiple complex subsystems (${activeDomains
          .map((d) => d.label)
          .slice(0, 3)
          .join(', ')}), creating high delivery risk.`,
        exactQuote: extractExactClientQuote(groundedClientText, urgencyOrBudgetPattern),
        deliverableText:
          'Define strict Version 1 MVP scope boundary and defer secondary features to Phase 2',
      });
    }
  }

  // 3. Flag direct technical / scope contradictions
  for (const conflict of CONTRADICTION_RULES) {
    if (conflict.patternA.test(fullContextText) && conflict.patternB.test(fullContextText)) {
      findings.push({
        id: conflict.id,
        category: 'Scope Boundary Conflict',
        findingKind: 'Scope Conflict',
        title: conflict.title,
        severity: 'Critical',
        reason: conflict.reason,
        exactQuote:
          extractExactClientQuote(groundedClientText, conflict.patternA) ||
          extractExactClientQuote(fullContextText, conflict.patternB),
        deliverableText: conflict.deliverableText,
      });
    }
  }

  // 4. Flag hidden technical dependencies grounded in exact client quotes
  for (const rule of DEPENDENCY_RULES) {
    const clientMatch = rule.triggerPattern.test(groundedClientText);
    const contextMatch = rule.triggerPattern.test(fullContextText);
    if (!clientMatch && !contextMatch) continue;

    if (
      rule.alreadyAddressedPattern &&
      rule.alreadyAddressedPattern.test(groundedClientText)
    ) {
      continue;
    }

    const quoteSource = clientMatch ? groundedClientText : fullContextText;
    const exactQuote = extractExactClientQuote(quoteSource, rule.triggerPattern);

    findings.push({
      id: rule.id,
      category: rule.category,
      findingKind: 'Dependency',
      title: rule.title,
      severity: rule.severity,
      reason: rule.reason,
      exactQuote,
      deliverableText: rule.deliverableText,
    });
  }

  return findings;
}
