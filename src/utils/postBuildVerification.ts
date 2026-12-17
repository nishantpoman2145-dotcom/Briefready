import type {
  DeliverableAuditResult,
  StructuredBrief,
  VerificationStatus,
} from '../types/brief.ts';

const STOP_WORDS = new Set([
  'with',
  'from',
  'that',
  'this',
  'into',
  'your',
  'their',
  'core',
  'final',
  'full',
  'clear',
  'user',
  'users',
  'page',
  'pages',
  'flow',
  'flows',
  'view',
  'views',
  'build',
  'setup',
  'configure',
  'implement',
  'verify',
  'review',
  'confirmed',
  'production',
  'handling',
  'states',
  'state',
  'using',
]);

const SYNONYM_GROUPS: Array<{ trigger: RegExp; signals: string[] }> = [
  {
    trigger: /\b(payment|stripe|paypal|checkout|billing|tax|vat|webhook|merchant|receipt)\b/i,
    signals: ['stripe', 'paypal', 'razorpay', 'checkout', 'payment', 'pay', 'billing', 'cart', 'order', 'webhook', 'tax', 'vat', 'receipt', 'invoice'],
  },
  {
    trigger: /\b(auth|login|sign-?up|sign-?in|password|oauth|rbac|role|permission|profile|account)\b/i,
    signals: ['login', 'log in', 'sign in', 'signin', 'sign up', 'signup', 'register', 'password', 'forgot password', 'reset', 'oauth', 'google', 'auth', 'account', 'profile', 'role', 'admin', 'permission'],
  },
  {
    trigger: /\b(book|booking|calendar|schedule|timezone|slot|appointment|cancel|reminder)\b/i,
    signals: ['book', 'booking', 'calendar', 'schedule', 'slot', 'appointment', 'timezone', 'time zone', 'cancel', 'reschedule', 'reminder', 'availability'],
  },
  {
    trigger: /\b(catalog|product|sku|variant|cart|inventory|shipping|storefront)\b/i,
    signals: ['product', 'catalog', 'shop', 'store', 'cart', 'add to cart', 'sku', 'variant', 'size', 'color', 'price', 'stock', 'inventory', 'shipping'],
  },
  {
    trigger: /\b(dashboard|analytics|kpi|metric|chart|table|export|csv|pdf|report)\b/i,
    signals: ['dashboard', 'analytics', 'metric', 'kpi', 'chart', 'graph', 'table', 'filter', 'export', 'csv', 'pdf', 'report'],
  },
  {
    trigger: /\b(responsive|mobile|viewport|touch|breakpoint|accessibility|wcag|reduced-motion)\b/i,
    signals: ['viewport', 'responsive', 'mobile', 'breakpoint', 'tailwind', 'flex', 'grid', 'aria-', 'accessibility', 'prefers-reduced-motion', 'touch'],
  },
  {
    trigger: /\b(seo|semantic|html|metadata|meta|architecture|navigation|hierarchy)\b/i,
    signals: ['<title', '<meta', 'description', 'og:title', '<nav', '<header', '<main', '<h1', 'seo', 'navigation', 'footer'],
  },
  {
    trigger: /\b(cms|blog|editorial|content|publish)\b/i,
    signals: ['blog', 'article', 'post', 'cms', 'sanity', 'contentful', 'wordpress', 'markdown', 'editorial', 'publish'],
  },
  {
    trigger: /\b(staging|hosting|dns|ssl|domain|deployment|handoff|qa)\b/i,
    signals: ['https://', 'ssl', 'staging', 'vercel', 'netlify', 'cloudflare', 'deploy', 'live', 'qa', 'domain'],
  },
  {
    trigger: /\b(api|integration|crm|slack|email|notification|resend|sendgrid)\b/i,
    signals: ['api', 'webhook', 'crm', 'hubspot', 'slack', 'email', 'notification', 'sendgrid', 'resend', 'sync'],
  },
];

function normalizeBuildInput(rawBuildInput: string): string {
  const capped = rawBuildInput.slice(0, 80000);
  return capped
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTokensForDeliverable(deliverableText: string): string[] {
  const tokens = deliverableText
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));

  return Array.from(new Set(tokens));
}

function findEvidenceSnippet(buildText: string, searchTerms: string[]): string {
  if (!buildText) return '';
  const lines = buildText
    .replace(/\r\n/g, '\n')
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 6);

  for (const term of searchTerms) {
    const lowerTerm = term.toLowerCase();
    const matchedLine = lines.find((line) => line.toLowerCase().includes(lowerTerm));
    if (matchedLine) {
      return matchedLine.length > 160
        ? `${matchedLine.slice(0, 157).trimEnd()}...`
        : matchedLine;
    }
  }

  return '';
}

export function auditBuildAgainstBrief(
  brief: StructuredBrief,
  rawBuildInput: string,
  manualOverrides: Record<string, VerificationStatus> = {},
): {
  results: DeliverableAuditResult[];
  scorePercent: number;
  counts: { verified: number; partial: number; missing: number };
} {
  const normalizedBuild = normalizeBuildInput(rawBuildInput);
  const lowerBuild = normalizedBuild.toLowerCase();

  // Prioritize client-approved deliverables when sign-off exists, else include all deliverables
  const hasAnyClientApproval = brief.deliverables.some((d) => d.approvedByClient);
  const targetDeliverables = hasAnyClientApproval
    ? brief.deliverables.filter((d) => d.approvedByClient)
    : brief.deliverables;

  const results: DeliverableAuditResult[] = targetDeliverables.map((del) => {
    const manualOverride = manualOverrides[del.id];

    if (!normalizedBuild) {
      return {
        deliverableId: del.id,
        deliverableText: del.text,
        approvedByClient: Boolean(del.approvedByClient),
        status: manualOverride ?? 'Missing',
        manualOverride,
        matchedTerms: [],
        evidenceSnippet: manualOverride
          ? `Manually marked as ${manualOverride}.`
          : 'No website URL output or feature list analyzed yet.',
      };
    }

    const directTokens = extractTokensForDeliverable(del.text);
    const synonymPool = new Set<string>();
    for (const group of SYNONYM_GROUPS) {
      if (group.trigger.test(del.text)) {
        group.signals.forEach((sig) => synonymPool.add(sig));
      }
    }

    const matchedDirect = directTokens.filter((token) => lowerBuild.includes(token));
    const matchedSynonyms = Array.from(synonymPool).filter((sig) => lowerBuild.includes(sig));
    const allMatched = Array.from(new Set([...matchedDirect, ...matchedSynonyms]));

    const directRatio =
      directTokens.length > 0 ? matchedDirect.length / directTokens.length : 0;

    let computedStatus: VerificationStatus = 'Missing';
    if (
      directRatio >= 0.45 ||
      (matchedDirect.length >= 2 && matchedSynonyms.length >= 2) ||
      matchedSynonyms.length >= 3
    ) {
      computedStatus = 'Verified';
    } else if (allMatched.length >= 1) {
      computedStatus = 'Partial';
    }

    const finalStatus = manualOverride ?? computedStatus;
    const evidenceSnippet =
      findEvidenceSnippet(rawBuildInput, allMatched) ||
      (finalStatus === 'Missing'
        ? 'No matching route, HTML element, or feature evidence detected in the submitted build.'
        : 'Matched deliverable terms in the inspected build.');

    return {
      deliverableId: del.id,
      deliverableText: del.text,
      approvedByClient: Boolean(del.approvedByClient),
      status: finalStatus,
      manualOverride,
      matchedTerms: allMatched.slice(0, 5),
      evidenceSnippet,
    };
  });

  const verified = results.filter((r) => r.status === 'Verified').length;
  const partial = results.filter((r) => r.status === 'Partial').length;
  const missing = results.filter((r) => r.status === 'Missing').length;

  const scorePercent =
    results.length > 0
      ? Math.round(((verified + partial * 0.5) / results.length) * 100)
      : 0;

  return {
    results,
    scorePercent,
    counts: { verified, partial, missing },
  };
}

export function formatVerificationAuditMarkdown(
  projectTitle: string,
  auditedUrl: string,
  results: DeliverableAuditResult[],
  scorePercent: number,
  counts: { verified: number; partial: number; missing: number },
): string {
  const lines: string[] = [];
  lines.push(`# Post-Build Verification Audit — ${projectTitle}`);
  lines.push(`Audited Target: ${auditedUrl.trim() || 'Pasted Build HTML / Feature List'}`);
  lines.push(`Generated: ${new Date().toLocaleString()}`);
  lines.push('');
  lines.push(`## Scope Completion Score: ${scorePercent}%`);
  lines.push(
    `- Verified: ${counts.verified} | Partial: ${counts.partial} | Missing: ${counts.missing}`,
  );
  lines.push('');
  lines.push('## Deliverable Verification Checklist');

  results.forEach((item, index) => {
    lines.push(
      `${index + 1}. **[${item.status.toUpperCase()}]** ${item.deliverableText}`,
    );
    lines.push(`   - Evidence: ${item.evidenceSnippet}`);
  });

  return lines.join('\n');
}
