import test from 'node:test';
import assert from 'node:assert/strict';
import { validateClientInput } from '../src/utils/inputValidation.ts';
import { parseBriefLocally, updateBriefLocally } from '../src/utils/localBriefParser.ts';
import { analyzeScopeDependencies } from '../src/utils/scopeDependencyAudit.ts';
import { auditBuildAgainstBrief } from '../src/utils/postBuildVerification.ts';
import {
  buildSignoffPayloadFromBrief,
  decodeSignoffPayload,
  encodeSignoffPayload,
} from '../src/utils/signoffCodec.ts';

test('validateClientInput rejects empty, too-short, and gibberish prompts', () => {
  const empty = validateClientInput('   ', false);
  assert.equal(empty.ok, false);

  const short = validateClientInput('too short', false);
  assert.equal(short.ok, false);

  const gibberish = validateClientInput('asdfasdfasdfasdfasdf qwerqwer', false);
  assert.equal(gibberish.ok, false);

  const repeated = validateClientInput('aaaaaaaaaaa bbbbbbbbbbb', false);
  assert.equal(repeated.ok, false);

  const valid = validateClientInput(
    'Build a SaaS booking portal with Stripe checkout and user login accounts.',
    false,
  );
  assert.equal(valid.ok, true);
  assert.ok(valid.sanitizedText.length >= 10);
});

test('parseBriefLocally and updateBriefLocally progress cleanly across Rounds 1 -> 3', () => {
  const round1 = parseBriefLocally(
    'We need a fast website with user login, online payments via Stripe, and a custom dashboard ASAP.',
  );
  assert.ok(round1.projectTitle.length > 0);
  assert.ok(round1.confirmedRequirements.length >= 1);
  assert.ok(round1.deliverables.length >= 1);
  assert.ok(round1.clientQuestions.length >= 1);

  const round2 = updateBriefLocally(
    round1,
    'Use Stripe Checkout with email/password login and launch phase 1 by next month.',
    undefined,
    false,
  );
  assert.ok(round2.confirmedRequirements.length >= round1.confirmedRequirements.length);

  const round3 = updateBriefLocally(
    round2,
    'Yes, all decisions are approved. Proceed with the agreed scope.',
    undefined,
    true,
  );
  assert.equal(round3.missingDecisions.length, 0);
  assert.equal(round3.unclearWording.length, 0);
});

test('analyzeScopeDependencies flags hidden dependencies, contradictions, and shifting Round 2 scope', () => {
  const baseline = parseBriefLocally(
    'Build a 5-page marketing brochure website with contact form and 6 weeks timeline.',
  );

  const round2Text =
    'Actually add Stripe subscription billing and user accounts login now, and launch urgent this week as a static site only.';
  const round2Brief = updateBriefLocally(baseline, round2Text, undefined, false);

  const findings = analyzeScopeDependencies(round2Brief, round2Text, baseline);
  const kinds = new Set(findings.map((f) => f.findingKind));

  assert.ok(kinds.has('Dependency'), 'Expected hidden dependency findings');
  assert.ok(kinds.has('Scope Conflict'), 'Expected Round 2 shifting/contradiction scope conflict findings');
  assert.ok(kinds.has('Delivery Constraint'), 'Expected tight timeline vs complexity constraint');
  assert.ok(
    findings.every((f) => typeof f.exactQuote === 'string' && f.exactQuote.length > 0),
    'Every finding should ground in an exact client quote',
  );
});

test('auditBuildAgainstBrief evaluates Verified/Partial/Missing states and empty builds safely', () => {
  const brief = parseBriefLocally(
    'Build an e-commerce store with Stripe checkout, product catalog, and user login.',
  );
  const emptyAudit = auditBuildAgainstBrief(brief, '');
  assert.equal(emptyAudit.scorePercent, 0);
  assert.equal(emptyAudit.counts.missing, brief.deliverables.length);

  const sampleHtml = `
    <html>
      <head><title>Acme Storefront</title><meta name="description" content="Shop catalog"></head>
      <body>
        <nav><a href="/login">Sign In</a><a href="/cart">Cart</a></nav>
        <main>
          <h1>Product Catalog & SKU Variants</h1>
          <button>Add to Cart</button>
          <form action="/checkout">Stripe Checkout Billing & Payment Receipt</form>
        </main>
      </body>
    </html>
  `;
  const populatedAudit = auditBuildAgainstBrief(brief, sampleHtml);
  assert.ok(populatedAudit.scorePercent > 0);
  assert.ok(populatedAudit.counts.verified + populatedAudit.counts.partial >= 1);
});

test('signoffCodec round-trips sid, deliverable approvals, inline answers, and safely rejects corrupted input', () => {
  const brief = parseBriefLocally(
    'Need a booking portal with Stripe payments and calendar scheduling.',
  );
  brief.signoffId = 'so-test-123456';
  brief.deliverables[0].approvedByClient = true;
  brief.deliverables[0].clientComment = 'Looks great for Phase 1.';
  brief.clientQuestionAnswers = [
    {
      question: brief.clientQuestions[0]?.question ?? 'Question 1',
      answer: 'Use Stripe Checkout in USD.',
    },
  ];
  brief.clientSignoff = {
    clientName: 'Jordan Taylor',
    lockedAt: '2026-12-18T12:00:00.000Z',
  };

  const payload = buildSignoffPayloadFromBrief(brief);
  const encoded = encodeSignoffPayload(payload);
  const decoded = decodeSignoffPayload(encoded);

  assert.ok(decoded !== null);
  assert.equal(decoded.sid, 'so-test-123456');
  assert.equal(decoded.clientName, 'Jordan Taylor');
  assert.equal(decoded.deliverables[0].approved, true);
  assert.equal(decoded.deliverables[0].comment, 'Looks great for Phase 1.');
  assert.ok(decoded.questionAnswers?.includes('Use Stripe Checkout in USD.'));

  assert.equal(decodeSignoffPayload(''), null);
  assert.equal(decodeSignoffPayload('corrupted-not-lz-payload!!!'), null);
});
