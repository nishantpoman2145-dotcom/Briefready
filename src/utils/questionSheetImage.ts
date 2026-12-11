import type { StructuredBrief } from '../types/brief.ts';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderClientQuestionSheetImage(
  brief: StructuredBrief,
  turnNumber: number,
): string | null {
  if (typeof document === 'undefined') return null;

  const width = 1080;
  const paddingX = 64;
  const contentWidth = width - paddingX * 2;
  const dpr = 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;

  // Measure title
  mCtx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapText(mCtx, brief.projectTitle, contentWidth);

  // Measure Confirmed Scope summary items
  mCtx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  const confirmedLines = brief.confirmedRequirements.map((req) =>
    wrapText(mCtx, `• ${req.title}: ${req.detail}`, contentWidth - 40),
  );
  const confirmedBoxHeight =
    confirmedLines.length > 0
      ? 54 +
        confirmedLines.reduce((acc, lines) => acc + lines.length * 25 + 8, 0) +
        16
      : 0;

  // Measure Missing Decisions & Unclear Scope items
  const missingEntries: Array<{ label: string; detail: string }> = [
    ...brief.missingDecisions.map((d) => ({
      label: `[Missing Decision] ${d.topic}`,
      detail: d.impact,
    })),
    ...brief.unclearWording.map((u) => ({
      label: `[${u.riskLevel} Ambiguity] ${u.phrase}`,
      detail: u.explanation,
    })),
  ];

  const missingBlocks = missingEntries.map((entry) => {
    mCtx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    const labelLines = wrapText(mCtx, entry.label, contentWidth - 44);
    mCtx.font = '400 17px "Plus Jakarta Sans", system-ui, sans-serif';
    const detailLines = wrapText(mCtx, entry.detail, contentWidth - 44);
    const height = labelLines.length * 24 + detailLines.length * 23 + 22;
    return { labelLines, detailLines, height };
  });

  const missingSectionHeight =
    missingBlocks.length > 0
      ? 48 +
        missingBlocks.reduce((acc, b) => acc + b.height + 12, 0) +
        12
      : 0;

  // Measure Client Recheck & Follow-Up Questions
  mCtx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
  const questionBlocks = brief.clientQuestions.map((q) => {
    const lines = wrapText(mCtx, q.question, contentWidth - 72);
    return { lines, height: Math.max(48, lines.length * 28 + 24) };
  });
  const questionsSectionHeight =
    48 +
    questionBlocks.reduce((acc, b) => acc + b.height + 12, 0);

  const headerHeight = 148 + titleLines.length * 38;
  const footerHeight = 96;
  const totalHeight = Math.max(
    680,
    headerHeight +
      36 +
      (confirmedBoxHeight > 0 ? confirmedBoxHeight + 28 : 0) +
      (missingSectionHeight > 0 ? missingSectionHeight + 24 : 0) +
      questionsSectionHeight +
      footerHeight,
  );

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(dpr, dpr);

  // Canvas Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, totalHeight);

  // Top Header Band
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, headerHeight);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `BRIEFREADY  ·  CLIENT RECHECK & MISSING INFO SHEET  ·  IMAGE ${turnNumber} OF 2 MAX`,
    paddingX,
    50,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  let y = 96;
  for (const line of titleLines) {
    ctx.fillText(line, paddingX, y);
    y += 38;
  }

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${brief.confirmedRequirements.length} Confirmed   ·   ${brief.missingDecisions.length} Missing Decisions   ·   ${brief.unclearWording.length} Ambiguities   ·   ${brief.clientQuestions.length} Questions   ·   ${brief.deliverables.length} Deliverables`,
    paddingX,
    headerHeight - 26,
  );

  let cursorY = headerHeight + 36;

  // Section A: Confirmed Required Info (Green Block)
  if (confirmedLines.length > 0) {
    ctx.fillStyle = '#047857';
    drawRoundedRect(ctx, paddingX, cursorY, contentWidth, confirmedBoxHeight, 12);
    ctx.fill();

    ctx.fillStyle = '#D1FAE5';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText('CONFIRMED SCOPE & REQUIRED INFO', paddingX + 20, cursorY + 32);

    let lineY = cursorY + 60;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
    for (const lines of confirmedLines) {
      for (const line of lines) {
        ctx.fillText(line, paddingX + 20, lineY);
        lineY += 25;
      }
      lineY += 8;
    }

    cursorY += confirmedBoxHeight + 28;
  }

  // Section B: All Missing Decisions & Unclear Info (Gray Block)
  if (missingBlocks.length > 0) {
    ctx.fillStyle = '#334155';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(
      'ALL MISSING DECISIONS & UNCLEAR DETAILS TO CLARIFY',
      paddingX,
      cursorY + 18,
    );
    cursorY += 36;

    for (const block of missingBlocks) {
      ctx.fillStyle = '#475569';
      drawRoundedRect(ctx, paddingX, cursorY, contentWidth, block.height, 10);
      ctx.fill();

      let innerY = cursorY + 26;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
      for (const lLine of block.labelLines) {
        ctx.fillText(lLine, paddingX + 20, innerY);
        innerY += 24;
      }

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '400 17px "Plus Jakarta Sans", system-ui, sans-serif';
      for (const dLine of block.detailLines) {
        ctx.fillText(dLine, paddingX + 20, innerY);
        innerY += 23;
      }

      cursorY += block.height + 12;
    }

    cursorY += 16;
  }

  // Section C: Client Questions to Ask & Recheck
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText('CLIENT RECHECK & FOLLOW-UP QUESTIONS', paddingX, cursorY + 18);
  cursorY += 36;

  questionBlocks.forEach((block, index) => {
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, paddingX, cursorY, contentWidth, block.height, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2563EB';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(String(index + 1).padStart(2, '0'), paddingX + 20, cursorY + 32);

    ctx.fillStyle = '#0F172A';
    ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
    let textY = cursorY + 32;
    for (const line of block.lines) {
      ctx.fillText(line, paddingX + 64, textY);
      textY += 28;
    }

    cursorY += block.height + 12;
  });

  // Footer
  const footerY = totalHeight - 38;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(paddingX, footerY - 26);
  ctx.lineTo(width - paddingX, footerY - 26);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Please reply with your answers to the missing items and questions above so we can confirm final scope.',
    paddingX,
    footerY,
  );

  return canvas.toDataURL('image/png');
}
