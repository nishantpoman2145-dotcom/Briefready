export const MIN_CLIENT_INPUT_CHARS = 10;
export const MAX_CLIENT_INPUT_CHARS = 25000;
export const MAX_BUILD_AUDIT_CHARS = 80000;

export interface ClientInputValidationResult {
  ok: boolean;
  sanitizedText: string;
  error?: string;
  notice?: string;
}

export function isGibberishText(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;

  const alphaChars = trimmed.match(/[a-zA-Z]/g) ?? [];
  if (alphaChars.length < 6) {
    return true;
  }

  // Repeated identical characters (e.g. "aaaaaaaaaaaa", "zzzzzzzzzzzz")
  if (/(.)\1{7,}/i.test(trimmed)) {
    const nonSpaceLen = trimmed.replace(/\s+/g, '').length;
    const repeatedRunsLen = (trimmed.match(/(.)\1{5,}/gi) ?? []).join('').length;
    if (nonSpaceLen > 0 && repeatedRunsLen / nonSpaceLen >= 0.45) {
      return true;
    }
  }

  // Extremely low unique character variety across compact alphanumeric text (e.g. "asdfasdfasdfasdf")
  const compact = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (compact.length >= 12) {
    const uniqueChars = new Set(compact).size;
    if (uniqueChars <= 4) {
      return true;
    }
  }

  // Repeated substring patterns (e.g. "asdfasdfasdf", "abcabcabc", "testtesttest")
  if (/^([a-z0-9]{1,6})\1{2,}[a-z0-9]*$/i.test(compact) && compact.length >= 9) {
    return true;
  }

  // Keyboard row mash runs
  if (/(?:asdf|sdfg|dfgh|qwer|wert|erty|zxcv|xcvb|hjkl){2,}/i.test(compact)) {
    return true;
  }

  const words = trimmed.match(/[a-zA-Z]{2,}/g) ?? [];
  if (words.length === 0) {
    return true;
  }

  // Detect pure repeated single word mash (e.g. "asdf asdf asdf" or single gibberish block with no spaces)
  const uniqueLowerWords = new Set(words.map((w) => w.toLowerCase()));
  if (words.length >= 3 && uniqueLowerWords.size === 1) {
    return true;
  }

  // Detect keyboard mash / impossible consonant runs
  const longMashes = words.filter((word) => {
    if (word.length >= 24) return true;
    if (word.length >= 7 && !/[aeiouy]/i.test(word)) return true;
    if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(word)) return true;
    return false;
  });

  if (longMashes.length > 0 && longMashes.length >= Math.ceil(words.length * 0.5)) {
    return true;
  }

  return false;
}

export function validateClientInput(
  rawText: string,
  hasAttachment: boolean,
  contextLabel: 'intake' | 'example' | 'followup' = 'intake',
): ClientInputValidationResult {
  const trimmed = rawText.trim();

  if (!trimmed && !hasAttachment) {
    return {
      ok: false,
      sanitizedText: '',
      error:
        contextLabel === 'followup'
          ? 'Please enter the client’s reply or upload an answer image/PDF before submitting.'
          : 'Input is empty. Paste a client email, chat prompt, or upload a screenshot/PDF (or click Quick Judge Demo above).',
    };
  }

  if (trimmed && trimmed.length < MIN_CLIENT_INPUT_CHARS && !hasAttachment) {
    return {
      ok: false,
      sanitizedText: trimmed,
      error: `Please enter at least ${MIN_CLIENT_INPUT_CHARS} characters describing the project (currently ${trimmed.length}), or attach an image/PDF.`,
    };
  }

  if (trimmed && isGibberishText(trimmed) && !hasAttachment) {
    return {
      ok: false,
      sanitizedText: trimmed,
      error:
        'That input looks like random characters, symbols, or repeated text. Please describe real features, pages, or goals—or click Quick Judge Demo to load a realistic brief.',
    };
  }

  if (trimmed.length > MAX_CLIENT_INPUT_CHARS) {
    const sliced = trimmed.slice(0, MAX_CLIENT_INPUT_CHARS);
    const lastSpace = sliced.lastIndexOf(' ');
    const sanitizedText =
      lastSpace > MAX_CLIENT_INPUT_CHARS * 0.8 ? sliced.slice(0, lastSpace).trimEnd() : sliced;

    return {
      ok: true,
      sanitizedText,
      notice: `Your request exceeded ${MAX_CLIENT_INPUT_CHARS.toLocaleString()} characters and was safely capped to the first ${MAX_CLIENT_INPUT_CHARS.toLocaleString()} characters to keep parsing responsive.`,
    };
  }

  return {
    ok: true,
    sanitizedText: trimmed,
  };
}

export function validateInspectableUrl(rawUrl: string): {
  ok: boolean;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      normalizedUrl: '',
      error: 'Enter a staging or live website URL (e.g., https://example.com), or paste webpage text/HTML below.',
    };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        ok: false,
        normalizedUrl: trimmed,
        error: 'Only http:// or https:// website URLs are supported.',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        ok: false,
        normalizedUrl: trimmed,
        error: 'Enter a full public domain URL (e.g., https://your-staging-site.com) or paste the page text directly below.',
      };
    }
    return { ok: true, normalizedUrl: parsed.toString() };
  } catch {
    return {
      ok: false,
      normalizedUrl: trimmed,
      error: 'That does not look like a valid URL. Check for typos or paste the page HTML/feature list directly below.',
    };
  }
}

export function capBuildAuditInput(rawBuildInput: string): {
  text: string;
  wasTruncated: boolean;
} {
  if (rawBuildInput.length <= MAX_BUILD_AUDIT_CHARS) {
    return { text: rawBuildInput, wasTruncated: false };
  }
  return {
    text: rawBuildInput.slice(0, MAX_BUILD_AUDIT_CHARS),
    wasTruncated: true,
  };
}
