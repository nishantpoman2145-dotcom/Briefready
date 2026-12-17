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

export function analyzeScopeDependencies(
  brief: StructuredBrief,
  rawSubmissionText?: string,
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
      title: rule.title,
      severity: rule.severity,
      reason: rule.reason,
      exactQuote,
      deliverableText: rule.deliverableText,
    });
  }

  return findings;
}
