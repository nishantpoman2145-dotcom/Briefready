import type {
  ClientQuestionItem,
  ConfirmedRequirement,
  DeliverableItem,
  MissingDecisionItem,
  RiskLevel,
  StructuredBrief,
  UnclearWordingItem,
} from '../types/brief.ts';

interface PhraseRule {
  pattern: RegExp;
  displayPhrase: string;
  riskLevel: RiskLevel;
  explanation: string;
}

interface RequirementRule {
  pattern: RegExp;
  title: string;
  detail: string;
  deliverables: string[];
  missingDecision?: { topic: string; impact: string };
  question?: string;
}

const AMBIGUITY_RULES: PhraseRule[] = [
  {
    pattern: /\bfast\b|\bblazing\b|\bquick\b|\bspeedy\b/i,
    displayPhrase: 'fast / high-speed performance',
    riskLevel: 'High Risk',
    explanation:
      'No measurable Core Web Vitals, load-time target, or traffic concurrency threshold is specified. Optimization effort can expand indefinitely without clear SLA numbers.',
  },
  {
    pattern: /\bcool animations?\b|\banimations?\b|\bmotion\b|\binteractive\b/i,
    displayPhrase: 'cool animations / motion effects',
    riskLevel: 'High Risk',
    explanation:
      'Ranges anywhere from lightweight CSS hover transitions to custom WebGL or scroll-choreographed storytelling, carrying vastly different design and engineering budgets.',
  },
  {
    pattern: /\basap\b|\burgent\b|\bright away\b|\bsoon\b|\bthis week\b/i,
    displayPhrase: 'ASAP / urgent timeline',
    riskLevel: 'High Risk',
    explanation:
      'Creates schedule pressure without a target launch date, milestone review cadence, or clarity on which features can be deferred to Phase 2.',
  },
  {
    pattern: /\bmodern\b|\bsleek\b|\bclean\b|\bpremium\b|\bminimalist\b|\bworld[- ]class\b/i,
    displayPhrase: 'modern / sleek aesthetic',
    riskLevel: 'Medium Risk',
    explanation:
      'Subjective visual language without brand guidelines, typography specs, or reference sites can trigger multiple rounds of subjective design revisions.',
  },
  {
    pattern: /\bsimple\b|\beasy\b|\bintuitive\b|\buser[- ]friendly\b|\bseamless\b/i,
    displayPhrase: 'simple / seamless UX',
    riskLevel: 'Medium Risk',
    explanation:
      'Does not define user personas, accessibility standards (WCAG AA), or multi-step edge cases that determine actual UX complexity.',
  },
  {
    pattern: /\bscalable\b|\brobust\b|\benterprise\b|\bsecure\b/i,
    displayPhrase: 'scalable / secure architecture',
    riskLevel: 'High Risk',
    explanation:
      'Requires concrete specifications around expected peak users, data retention, compliance (GDPR/PCI-DSS/SOC2), and infrastructure redundancy.',
  },
  {
    pattern: /\bsmart\b|\bai[- ]powered\b|\bintelligent\b|\bautomated\b/i,
    displayPhrase: 'smart / AI-powered automation',
    riskLevel: 'High Risk',
    explanation:
      'Undefined AI behavior—whether deterministic rules, third-party LLM prompts, or custom RAG pipelines—dramatically alters API costs and evaluation criteria.',
  },
  {
    pattern: /\bsome\b|\betc\.?\b|\band more\b|\bmaybe\b|\bstuff\b|\bthings\b/i,
    displayPhrase: 'open-ended modifiers ("some", "etc.")',
    riskLevel: 'High Risk',
    explanation:
      'Leave room for unlisted features to be treated as included in the fixed scope unless explicitly bounded before kickoff.',
  },
];

const REQUIREMENT_RULES: RequirementRule[] = [
  {
    pattern: /\bstore\b|\bshop\b|\be-?commerce\b|\bproducts?\b|\bcart\b|\bcheckout\b|\bcatalog\b/i,
    title: 'E-Commerce Storefront & Catalog',
    detail: 'Public product browsing experience with item details, cart management, and purchase flow.',
    deliverables: [
      'Responsive product catalog grid and product detail pages',
      'Shopping cart state, quantity updates, and checkout flow',
    ],
    missingDecision: {
      topic: 'Product Catalog Size & Inventory Management',
      impact: 'SKU count, product variants, and stock tracking determine whether a headless CMS, Shopify backend, or custom catalog is needed.',
    },
    question: 'Approximately how many products/SKUs will you launch with, and do items have variants (sizes, colors, digital vs. physical)?',
  },
  {
    pattern: /\bpayment\b|\bstripe\b|\bcheckout\b|\bbilling\b|\bsubscription\b|\bpay\b/i,
    title: 'Online Payment Integration',
    detail: 'Secure payment collection flow integrated into the purchase or subscription lifecycle.',
    deliverables: [
      'Payment gateway integration with test/live webhook verification',
      'Order confirmation state and receipt handling',
    ],
    missingDecision: {
      topic: 'Payment Gateway, Currencies & Tax Handling',
      impact: 'Gateway choice (Stripe, Razorpay, PayPal) and regional tax/VAT rules directly affect compliance and checkout UX.',
    },
    question: 'Which payment provider(s) and currencies must be supported at launch, and do you need one-time payments, subscriptions, or both?',
  },
  {
    pattern: /\buser accounts?\b|\blogin\b|\bsign[- ]?up\b|\bauth\b|\bprofile\b|\bmember\b/i,
    title: 'User Accounts & Authentication',
    detail: 'Customer registration, sign-in, and authenticated personal account area.',
    deliverables: [
      'Sign-up, sign-in, and password reset user flows',
      'Authenticated user profile and account history view',
    ],
    missingDecision: {
      topic: 'Authentication Methods & Role Permissions',
      impact: 'Choosing email/password vs. Google/Apple OAuth or magic links and defining user roles affects security architecture.',
    },
    question: 'What sign-in methods do users need (email/password, Google OAuth, magic link), and what actions should logged-in users perform?',
  },
  {
    pattern: /\bdashboard\b|\banalytics\b|\breports?\b|\bmetrics\b|\badmin\b|\bportal\b/i,
    title: 'Admin / Analytics Dashboard',
    detail: 'Centralized workspace for monitoring metrics, managing records, and reviewing operational status.',
    deliverables: [
      'Core KPI summary and filterable data table views',
      'Role-gated management controls for operational workflows',
    ],
    missingDecision: {
      topic: 'Data Sources, Export Formats & Access Tiers',
      impact: 'Clarifying whether data comes from live APIs, CSV imports, or internal databases shapes backend endpoints.',
    },
    question: 'Who will use the dashboard (internal admins vs. end clients), and which specific metrics or CSV/PDF exports are essential for Day 1?',
  },
  {
    pattern: /\bmobile\b|\bapp\b|\bios\b|\bandroid\b|\bresponsive\b/i,
    title: 'Mobile & Cross-Device Experience',
    detail: 'Interface engineered for smooth usability across mobile viewports and desktop browsers.',
    deliverables: [
      'Mobile-first responsive layouts across breakpoints',
      'Touch-friendly navigation and interactive controls',
    ],
    missingDecision: {
      topic: 'Target Platforms (Responsive Web vs. Native Mobile)',
      impact: 'Building a responsive web app vs. native iOS/Android apps multiplies engineering timeline and app-store review overhead.',
    },
    question: 'Is a mobile-responsive web application sufficient for launch, or are native iOS/Android App Store builds required?',
  },
  {
    pattern: /\bcms\b|\bblog\b|\bcontent\b|\bedit\b|\bmanage pages\b/i,
    title: 'Content Management Capability',
    detail: 'Ability for non-technical team members to update copy, media, or listings independently.',
    deliverables: [
      'Structured content model and editorial publishing workflow',
    ],
    missingDecision: {
      topic: 'CMS Platform & Content Ownership',
      impact: 'Selecting Sanity, Contentful, WordPress, or static markdown determines editor setup time and hosting dependencies.',
    },
    question: 'Who will update site copy and images after launch, and do you already use a preferred CMS?',
  },
  {
    pattern: /\bintegrat\w*\b|\bapi\b|\bcrm\b|\bslack\b|\bemail\b|\bwebhook\b|\bnotif\w*\b/i,
    title: 'Third-Party Integrations & Notifications',
    detail: 'Automated data sync or transactional notifications connected to external tools.',
    deliverables: [
      'External service integration layer with error handling',
      'Transactional notification triggers for key user events',
    ],
    missingDecision: {
      topic: 'External APIs, Credentials & Rate Limits',
      impact: 'Undocumented third-party APIs or missing sandbox keys are a leading cause of launch delays.',
    },
    question: 'Which exact third-party tools (CRM, email provider, ERP) must be integrated at launch, and do you have API access ready?',
  },
  {
    pattern: /\bwebsite\b|\blanding\b|\bsite\b|\bweb app\b/i,
    title: 'Core Web Application & Brand Presence',
    detail: 'Primary web presence structured around core user journeys and clear calls to action.',
    deliverables: [
      'Production-ready web application with semantic HTML and SEO metadata',
      'Core page architecture and navigation hierarchy',
    ],
  },
];

function createId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

function inferProjectTitle(text: string): string {
  const lower = text.toLowerCase();
  if (/\bstore\b|\bshop\b|\be-?commerce\b|\bcheckout\b/.test(lower)) {
    return 'E-Commerce Storefront & Account Platform';
  }
  if (/\bdashboard\b|\bportal\b|\bcrm\b|\bsaas\b/.test(lower)) {
    return 'Web Portal & Operations Dashboard';
  }
  if (/\bmobile\b|\bios\b|\bandroid\b/.test(lower)) {
    return 'Cross-Platform Mobile & Web Application';
  }
  if (/\blanding\b|\bmarketing\b|\bportfolio\b/.test(lower)) {
    return 'Brand Website & Conversion Experience';
  }
  return 'Custom Web Application Brief';
}

export interface LocalAttachmentMeta {
  name: string;
  mimeType: string;
}

export function parseBriefLocally(
  rawInput: string,
  attachment?: LocalAttachmentMeta,
): StructuredBrief {
  const cleanedInput = rawInput.trim();
  const effectiveText =
    cleanedInput || (attachment ? `Uploaded client document: ${attachment.name}` : '');
  const confirmedRequirements: ConfirmedRequirement[] = [];
  const unclearWording: UnclearWordingItem[] = [];
  const missingDecisions: MissingDecisionItem[] = [];
  const deliverablesList: string[] = [];
  const questionsList: string[] = [];

  if (attachment) {
    const isPdf = attachment.mimeType === 'application/pdf';
    confirmedRequirements.push({
      id: 'req-attachment',
      title: isPdf ? 'Client Specification PDF Attached' : 'Visual Reference / Screenshot Attached',
      detail: `Client supplied "${attachment.name}" (${isPdf ? 'PDF document' : 'image asset'}) as part of the project intake.`,
    });
    deliverablesList.push(
      isPdf
        ? `Audit and extract detailed line items from "${attachment.name}"`
        : `Review layout, copy, and visual annotations from "${attachment.name}"`,
    );
  }

  for (const rule of REQUIREMENT_RULES) {
    if (rule.pattern.test(cleanedInput)) {
      confirmedRequirements.push({
        id: createId('req', confirmedRequirements.length),
        title: rule.title,
        detail: rule.detail,
      });
      for (const deliv of rule.deliverables) {
        if (!deliverablesList.includes(deliv)) {
          deliverablesList.push(deliv);
        }
      }
      if (rule.missingDecision) {
        missingDecisions.push({
          id: createId('dec', missingDecisions.length),
          topic: rule.missingDecision.topic,
          status: 'Needs Decision',
          impact: rule.missingDecision.impact,
        });
      }
      if (rule.question && !questionsList.includes(rule.question)) {
        questionsList.push(rule.question);
      }
    }
  }

  // Extract fallback confirmed requirement from sentence structure if sparse
  if (confirmedRequirements.length === 0) {
    const clauses = cleanedInput
      .split(/[.!?\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);

    clauses.slice(0, 3).forEach((clause, idx) => {
      confirmedRequirements.push({
        id: createId('req', idx),
        title: `Primary Request Scope ${idx + 1}`,
        detail: clause,
      });
    });

    if (confirmedRequirements.length === 0) {
      confirmedRequirements.push({
        id: 'req-1',
        title: 'Custom Solution Scope',
        detail: cleanedInput,
      });
    }
  }

  for (const rule of AMBIGUITY_RULES) {
    const match = cleanedInput.match(rule.pattern);
    if (match) {
      const exactQuote = match[0];
      unclearWording.push({
        id: createId('amb', unclearWording.length),
        phrase: `"${exactQuote}" (${rule.displayPhrase})`,
        riskLevel: rule.riskLevel,
        explanation: rule.explanation,
      });
    }
  }

  if (unclearWording.length === 0) {
    unclearWording.push({
      id: 'amb-1',
      phrase: 'Unspecified Acceptance Criteria',
      riskLevel: 'Medium Risk',
      explanation:
        'The prompt outlines high-level intent without measurable success criteria, edge-case behavior, or explicit out-of-scope boundaries.',
    });
  }

  // Always check core foundational decisions if missing
  if (!missingDecisions.some((d) => /hosting|deployment|infrastructure/i.test(d.topic))) {
    missingDecisions.push({
      id: createId('dec', missingDecisions.length),
      topic: 'Hosting, Domain & Deployment Ownership',
      status: 'Needs Decision',
      impact: 'Determines cloud infrastructure setup, ongoing monthly hosting costs, and CI/CD handoff.',
    });
  }

  if (!missingDecisions.some((d) => /brand|design|assets/i.test(d.topic))) {
    missingDecisions.push({
      id: createId('dec', missingDecisions.length),
      topic: 'Brand Assets, Copywriting & Design System',
      status: 'Needs Decision',
      impact: 'Clarifies whether logo files, brand colors, photography, and final copy are client-supplied or part of agency scope.',
    });
  }

  if (!missingDecisions.some((d) => /budget|timeline|phase/i.test(d.topic))) {
    missingDecisions.push({
      id: createId('dec', missingDecisions.length),
      topic: 'Target Launch Date & Budget Guardrails',
      status: 'Needs Decision',
      impact: 'Establishes whether an MVP launch is preferred over full feature delivery to meet timeline constraints.',
    });
  }

  if (deliverablesList.length < 3) {
    deliverablesList.push(
      'Discovery & technical architecture specification',
      'Interactive UI/UX wireframes and design approval',
      'Core application implementation and QA verification',
      'Staging preview deployment and final production handoff',
    );
  } else {
    deliverablesList.push('Staging review environment and production launch checklist');
  }

  if (questionsList.length < 3) {
    questionsList.push(
      'What is your target launch date and is there a fixed deadline driving the timeline (e.g., campaign or event)?',
      'Do you have existing brand guidelines, copy, and visual assets ready, or should content creation be scoped separately?',
      'Which 2–3 core features are strict must-haves for Version 1 versus nice-to-haves for a follow-up phase?',
    );
  } else if (!questionsList.some((q) => /launch|deadline|timeline/i.test(q))) {
    questionsList.push(
      'What is your target launch date, and which features are non-negotiable for Version 1 if we phase the rollout?',
    );
  }

  const deliverables: DeliverableItem[] = deliverablesList.map((text, idx) => ({
    id: createId('del', idx),
    text,
    completed: false,
  }));

  const clientQuestions: ClientQuestionItem[] = questionsList.map((question, idx) => ({
    id: createId('q', idx),
    question,
  }));

  return {
    projectTitle: inferProjectTitle(effectiveText),
    quotedOriginalRequest:
      cleanedInput ||
      (attachment
        ? `No written message provided — client submitted file "${attachment.name}".`
        : ''),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements,
    unclearWording,
    missingDecisions,
    deliverables,
    clientQuestions,
    source: 'local-parser',
    generatedAt: new Date().toISOString(),
  };
}

interface AnswerResolutionRule {
  topicPattern: RegExp;
  answerPattern: RegExp;
  confirmedTitle: string;
  deliverableAddition?: string;
}

const ACCEPTANCE_CRITERIA_PATTERN =
  /\b(?:acceptance criteria|success criteria|definition of done|out[- ]of[- ]scope)\b/i;

const ACCEPTANCE_AMBIGUITY_PATTERN =
  /acceptance\s*criteria|success\s*criteria|definition\s*of\s*done|out[- ]of[- ]scope/i;

const GREETING_OR_BOILERPLATE_LINE =
  /^(?:(?:hi|hello|hey|dear|greetings|good\s+(?:morning|afternoon|evening))(?:\b[^.!?\n]*)?|(?:thanks|thank you|cheers|best(?:\s+regards)?|kind\s+regards|regards|sincerely|warmly)(?:\b[^.!?\n]*)?|(?:here\s+(?:are|is)\s+(?:our|the|my)\s+(?:answers?|updates?|details?|responses?|notes?)|please\s+find\s+(?:below|our\s+answers?)|see\s+(?:below|attached)))[,:!.\s]*$/i;

const LEADING_INLINE_GREETING =
  /^(?:hi|hello|hey|dear)(?:\s+[^,!.\n]{1,35})?[,!]\s+/i;

const EXPLICIT_HEADER_LINE = /^([A-Za-z0-9 &/,()'-]{2,65}):(?:\s+(.*))?$/;
const BULLET_OR_NUMBERED_LINE = /^(?:[-*•]+|\d+[.)])\s+(.*)$/;

interface ReplySection {
  header?: string;
  body: string;
  fullText: string;
}

function isGreetingOrBoilerplateLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return GREETING_OR_BOILERPLATE_LINE.test(trimmed);
}

function stripLeadingGreeting(text: string): string {
  return text.replace(LEADING_INLINE_GREETING, '').trim();
}

function splitIntoSentences(paragraph: string): string[] {
  const normalized = paragraph.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseReplySections(rawText: string): ReplySection[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const sections: Array<{ header?: string; bodyLines: string[]; expectingBodyAfterBareHeader: boolean }> = [];
  let current: { header?: string; bodyLines: string[]; expectingBodyAfterBareHeader: boolean } | null = null;

  const flush = () => {
    if (!current) return;
    const body = current.bodyLines.join(' ').replace(/\s+/g, ' ').trim();
    if (current.header || body) {
      sections.push(current);
    }
    current = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flush();
      continue;
    }

    if (isGreetingOrBoilerplateLine(trimmed)) {
      continue;
    }

    const cleanedLine = stripLeadingGreeting(trimmed);
    if (!cleanedLine) continue;

    const headerMatch = cleanedLine.match(EXPLICIT_HEADER_LINE);
    const bulletMatch = cleanedLine.match(BULLET_OR_NUMBERED_LINE);

    if (headerMatch && !/^https?$/i.test(headerMatch[1].trim())) {
      flush();
      const header = headerMatch[1].trim();
      const inlineBody = (headerMatch[2] ?? '').trim();
      current = {
        header,
        bodyLines: inlineBody ? [inlineBody] : [],
        expectingBodyAfterBareHeader: inlineBody.length === 0,
      };
      continue;
    }

    if (bulletMatch) {
      const bulletContent = bulletMatch[1].trim();
      if (current && current.expectingBodyAfterBareHeader) {
        current.bodyLines.push(bulletContent);
        continue;
      }
      flush();
      const inlineBulletHeader = bulletContent.match(EXPLICIT_HEADER_LINE);
      if (inlineBulletHeader && !/^https?$/i.test(inlineBulletHeader[1].trim())) {
        const header = inlineBulletHeader[1].trim();
        const inlineBody = (inlineBulletHeader[2] ?? '').trim();
        current = {
          header,
          bodyLines: inlineBody ? [inlineBody] : [],
          expectingBodyAfterBareHeader: inlineBody.length === 0,
        };
      } else {
        current = {
          bodyLines: [bulletContent],
          expectingBodyAfterBareHeader: false,
        };
      }
      continue;
    }

    if (!current) {
      current = {
        bodyLines: [cleanedLine],
        expectingBodyAfterBareHeader: false,
      };
    } else {
      current.bodyLines.push(cleanedLine);
      current.expectingBodyAfterBareHeader = false;
    }
  }

  flush();

  return sections.map((sec) => {
    const body = sec.bodyLines.join(' ').replace(/\s+/g, ' ').trim();
    const fullText = sec.header
      ? body
        ? `${sec.header}: ${body}`
        : sec.header
      : body;
    return {
      header: sec.header,
      body,
      fullText,
    };
  });
}

function extractMatchedDetail(cleanedAnswers: string, pattern: RegExp): string | undefined {
  if (!cleanedAnswers) return undefined;

  const sections = parseReplySections(cleanedAnswers);
  const extractedParts: string[] = [];

  for (const section of sections) {
    if (section.header && pattern.test(section.header)) {
      const value = section.body || section.fullText;
      if (value) {
        const formatted =
          extractedParts.length > 0 && section.header
            ? `${section.header}: ${value}`
            : value;
        extractedParts.push(formatted);
      }
      continue;
    }

    if (!pattern.test(section.fullText)) continue;

    const sentences = splitIntoSentences(section.body || section.fullText);
    if (sentences.length <= 1) {
      const value = section.body || section.fullText;
      if (value) extractedParts.push(value);
      continue;
    }

    const matchingIndices: number[] = [];
    sentences.forEach((sentence, idx) => {
      if (pattern.test(sentence)) {
        matchingIndices.push(idx);
      }
    });

    if (matchingIndices.length === 0) {
      const value = section.body || section.fullText;
      if (value) extractedParts.push(value);
      continue;
    }

    const firstMatchIdx = matchingIndices[0];
    if (firstMatchIdx === 0 && (sentences[0].endsWith(':') || sentences.length <= 3)) {
      extractedParts.push(sentences.join(' '));
    } else {
      extractedParts.push(matchingIndices.map((idx) => sentences[idx]).join(' '));
    }
  }

  return extractedParts.length > 0 ? extractedParts.join(' ') : undefined;
}

const ANSWER_RESOLUTION_RULES: AnswerResolutionRule[] = [
  {
    topicPattern: /payment|gateway|currenc|tax/i,
    answerPattern: /\bstripe\b|\brazorpay\b|\bpaypal\b|\bsquare\b|\busd\b|\beur\b|\binr\b|\bsubscription\b|\bone-time\b|\btax\b|\bvat\b/i,
    confirmedTitle: 'Payment Provider & Billing Model Confirmed',
    deliverableAddition: 'Implement confirmed payment gateway checkout & tax rules',
  },
  {
    topicPattern: /catalog|inventory|sku/i,
    answerPattern: /\bsku\b|\bproducts?\b|\bvariants?\b|\bsizes?\b|\bcolors?\b|\bphysical\b|\bdigital\b|\b\d+\b/i,
    confirmedTitle: 'Product Catalog & Variant Scope Confirmed',
    deliverableAddition: 'Configure product schema and confirmed catalog variants',
  },
  {
    topicPattern: /auth|role|permission|sign/i,
    answerPattern: /\boauth\b|\bgoogle\b|\bapple\b|\bmagic link\b|\bemail\b|\bpassword\b|\broles?\b|\badmin\b/i,
    confirmedTitle: 'Authentication & Role Access Confirmed',
    deliverableAddition: 'Build confirmed authentication flow and user role guards',
  },
  {
    topicPattern: /hosting|deployment|infrastructure|domain/i,
    answerPattern: /\bvercel\b|\bnetlify\b|\baws\b|\bshopify\b|\bcloudflare\b|\bhost\w*\b|\bdomain\b|\bheroku\b|\bcloud run\b/i,
    confirmedTitle: 'Hosting & Deployment Target Confirmed',
    deliverableAddition: 'Configure production deployment on confirmed hosting stack',
  },
  {
    topicPattern: /brand|design|assets|copy/i,
    answerPattern: /\bbrand\b|\blogo\b|\bfigma\b|\bcopy\b|\bfont\b|\bcolor\b|\bguidelines?\b|\bassets\b|\bready\b/i,
    confirmedTitle: 'Brand Guidelines & Content Ownership Confirmed',
  },
  {
    topicPattern: /launch|budget|timeline|date|phase/i,
    answerPattern: /\bjan\w*\b|\bfeb\w*\b|\bmar\w*\b|\bapr\w*\b|\bmay\b|\bjun\w*\b|\bjul\w*\b|\baug\w*\b|\bsep\w*\b|\boct\w*\b|\bnov\w*\b|\bdec\w*\b|\bweeks?\b|\bmonths?\b|\bdays?\b|\$\d+|\bbudget\b|\bdeadline\b|\bphase\b|\bq[1-4]\b/i,
    confirmedTitle: 'Timeline & Release Milestones Confirmed',
  },
  {
    topicPattern: /cms|content/i,
    answerPattern: /\bsanity\b|\bcontentful\b|\bwordpress\b|\bstrapi\b|\bmarkdown\b|\bcms\b|\bstatic\b/i,
    confirmedTitle: 'CMS & Editorial Workflow Confirmed',
    deliverableAddition: 'Set up confirmed CMS collections and editorial publishing',
  },
  {
    topicPattern: /platform|mobile|native/i,
    answerPattern: /\bresponsive\b|\bweb\b|\bnative\b|\bios\b|\bandroid\b|\bpwa\b/i,
    confirmedTitle: 'Target Platform Architecture Confirmed',
  },
  {
    topicPattern: /api|integrat|crm|external|data/i,
    answerPattern: /\bhubspot\b|\bsalesforce\b|\bslack\b|\bwebhook\b|\bcsv\b|\bpdf\b|\bapi\b|\bsendgrid\b|\bresend\b|\bmailchimp\b/i,
    confirmedTitle: 'External Integrations & Data Flow Confirmed',
    deliverableAddition: 'Wire confirmed third-party API / export integrations',
  },
];

export function updateBriefLocally(
  previousBrief: StructuredBrief,
  rawAnswers: string,
  attachment?: LocalAttachmentMeta,
  isFinalConfirmation = false,
): StructuredBrief {
  const cleanedAnswers = rawAnswers.trim();
  const resolvedDecisions: string[] = [];
  const newlyConfirmed: string[] = [];

  const confirmedRequirements = [...previousBrief.confirmedRequirements];
  const deliverables = previousBrief.deliverables.map((d) => ({ ...d }));

  if (attachment) {
    const isPdf = attachment.mimeType === 'application/pdf';
    const attTitle = isPdf
      ? `Client Answers PDF Attached (${attachment.name})`
      : `Client Answers Image Attached (${attachment.name})`;
    confirmedRequirements.push({
      id: `req-${Date.now()}-att`,
      title: attTitle,
      detail: `Reviewed updated client response file "${attachment.name}" alongside follow-up notes.`,
    });
    newlyConfirmed.push(attTitle);
  }

  let remainingMissingDecisions: MissingDecisionItem[] = [];
  for (const decision of previousBrief.missingDecisions) {
    const matchedRule = ANSWER_RESOLUTION_RULES.find(
      (rule) =>
        rule.topicPattern.test(decision.topic) &&
        cleanedAnswers &&
        rule.answerPattern.test(cleanedAnswers),
    );

    if (matchedRule || isFinalConfirmation) {
      resolvedDecisions.push(decision.topic);
      const title = matchedRule
        ? matchedRule.confirmedTitle
        : `Confirmed: ${decision.topic}`;
      newlyConfirmed.push(title);
      if (!confirmedRequirements.some((r) => r.title === title)) {
        const snippetMatch = matchedRule
          ? extractMatchedDetail(cleanedAnswers, matchedRule.answerPattern)
          : undefined;
        confirmedRequirements.push({
          id: `req-${confirmedRequirements.length + 1}-${Date.now()}`,
          title,
          detail:
            snippetMatch ||
            (isFinalConfirmation && cleanedAnswers
              ? `Finalized in Round 3 confirmation: ${cleanedAnswers}`
              : `Clarified by client regarding ${decision.topic}.`),
        });
      }
      if (
        matchedRule?.deliverableAddition &&
        !deliverables.some(
          (d) => d.text.toLowerCase() === matchedRule.deliverableAddition!.toLowerCase(),
        )
      ) {
        deliverables.push({
          id: `del-${deliverables.length + 1}-${Date.now()}`,
          text: matchedRule.deliverableAddition,
          completed: false,
        });
      }
    } else {
      remainingMissingDecisions.push(decision);
    }
  }

  // Resolve clarified ambiguities (including Unspecified Acceptance Criteria)
  let acceptanceAmbiguityResolved = false;
  let remainingAmbiguities = previousBrief.unclearWording.filter((item) => {
    if (isFinalConfirmation) {
      resolvedDecisions.push(`Finalized ambiguity (${item.phrase})`);
      return false;
    }
    if (!cleanedAnswers) return true;
    if (
      ACCEPTANCE_AMBIGUITY_PATTERN.test(item.phrase) &&
      ACCEPTANCE_CRITERIA_PATTERN.test(cleanedAnswers)
    ) {
      acceptanceAmbiguityResolved = true;
      resolvedDecisions.push(`Resolved [${item.riskLevel} Ambiguity] ${item.phrase}`);
      return false;
    }
    if (/fast|speed/i.test(item.phrase) && /\b\d+\s?(s|sec|seconds|ms)\b|\blighthouse\b|\bunder\b/i.test(cleanedAnswers)) {
      resolvedDecisions.push(`Clarified performance expectation (${item.phrase})`);
      return false;
    }
    if (/animation|motion/i.test(item.phrase) && /\bsubtle\b|\bfade\b|\bhover\b|\bno animation\b|\blottie\b|\bminimal\b/i.test(cleanedAnswers)) {
      resolvedDecisions.push(`Clarified motion scope (${item.phrase})`);
      return false;
    }
    if (/asap|urgent|soon/i.test(item.phrase) && /\bjan\w*\b|\bfeb\w*\b|\bmar\w*\b|\bapr\w*\b|\bmay\b|\bjun\w*\b|\bjul\w*\b|\baug\w*\b|\bsep\w*\b|\boct\w*\b|\bnov\w*\b|\bdec\w*\b|\bweeks?\b|\bdays?\b/i.test(cleanedAnswers)) {
      resolvedDecisions.push(`Clarified launch timeline (${item.phrase})`);
      return false;
    }
    return true;
  });

  if (cleanedAnswers && (acceptanceAmbiguityResolved || ACCEPTANCE_CRITERIA_PATTERN.test(cleanedAnswers))) {
    const acceptanceDetail =
      extractMatchedDetail(cleanedAnswers, ACCEPTANCE_CRITERIA_PATTERN) || cleanedAnswers;
    const acceptanceTitle = 'Acceptance Criteria & Out-of-Scope Boundaries Confirmed';
    if (!confirmedRequirements.some((r) => r.title === acceptanceTitle)) {
      confirmedRequirements.push({
        id: `req-acceptance-${Date.now()}`,
        title: acceptanceTitle,
        detail: acceptanceDetail,
      });
    }
    if (!newlyConfirmed.includes(acceptanceTitle)) {
      newlyConfirmed.push(acceptanceTitle);
    }
  }

  // Also check if client provided concrete paragraphs/sentences that weren't captured by specific rules
  if (cleanedAnswers && newlyConfirmed.length === 0) {
    const answerSections = parseReplySections(cleanedAnswers)
      .map((sec) => sec.body || sec.fullText)
      .filter((text) => text.length > 10);

    answerSections.slice(0, 2).forEach((clause, idx) => {
      const title = `Client Clarification ${idx + 1}`;
      confirmedRequirements.push({
        id: `req-clar-${Date.now()}-${idx}`,
        title,
        detail: clause,
      });
      newlyConfirmed.push(clause);
    });
  }

  if (isFinalConfirmation) {
    remainingMissingDecisions = [];
    remainingAmbiguities = [];
  }

  // Update remaining client questions based on what is still open
  const updatedQuestions: ClientQuestionItem[] =
    isFinalConfirmation || remainingMissingDecisions.length === 0
      ? [
          {
            id: `q-signoff-${Date.now()}`,
            question:
              'All core technical and scope decisions are confirmed—ready for project kickoff and milestone execution.',
          },
        ]
      : remainingMissingDecisions.map((gap, idx) => ({
          id: `q-upd-${idx + 1}-${Date.now()}`,
          question: `Regarding ${gap.topic}: could you confirm your preference so we can lock this into the final milestone plan?`,
        }));

  return {
    projectTitle: previousBrief.projectTitle,
    quotedOriginalRequest:
      cleanedAnswers ||
      (attachment
        ? `Client submitted update attachment "${attachment.name}".`
        : previousBrief.quotedOriginalRequest),
    attachmentName: attachment?.name,
    attachmentMimeType: attachment?.mimeType,
    confirmedRequirements,
    unclearWording: remainingAmbiguities,
    missingDecisions: remainingMissingDecisions,
    deliverables,
    clientQuestions: updatedQuestions,
    revisionSummary: {
      resolvedDecisions:
        resolvedDecisions.length > 0
          ? resolvedDecisions
          : ['Client update notes incorporated into brief context'],
      newlyConfirmed,
      remainingOpenCount: remainingMissingDecisions.length,
    },
    source: 'local-parser',
    generatedAt: new Date().toISOString(),
  };
}
