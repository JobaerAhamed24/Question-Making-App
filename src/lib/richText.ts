const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'sub',
  'sup',
  'mark',
  'span',
  'font',
  'br',
]);

const SAFE_COLOR_REGEX =
  /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|transparent|inherit|[a-zA-Z]{3,20})$/;

function sanitizeStyleValue(prop: string, value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (prop === 'color' || prop === 'background-color') {
    return SAFE_COLOR_REGEX.test(cleaned) ? cleaned : null;
  }
  if (prop === 'font-weight') {
    return /^(bold|bolder|normal|[1-9]00)$/.test(cleaned) ? cleaned : null;
  }
  if (prop === 'font-style') {
    return /^(italic|oblique|normal)$/.test(cleaned) ? cleaned : null;
  }
  if (prop === 'text-decoration' || prop === 'text-decoration-line') {
    return /^(underline|line-through|none|underline line-through|line-through underline)$/.test(
      cleaned
    )
      ? cleaned
      : null;
  }
  if (prop === 'font-size') {
    return /^(\d{1,2}(\.\d+)?(px|em|rem|%)|small|medium|large|x-large)$/.test(cleaned)
      ? cleaned
      : null;
  }
  return null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serializeSafeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  // Strip dangerous containers completely
  if (
    tag === 'script' ||
    tag === 'style' ||
    tag === 'iframe' ||
    tag === 'object' ||
    tag === 'embed' ||
    tag === 'svg'
  ) {
    return '';
  }

  if (tag === 'br') {
    return '<br />';
  }

  if (el.classList.contains('math-frac')) {
    const numEl = el.querySelector('.math-frac-num');
    const denEl = el.querySelector('.math-frac-den');
    const numText = numEl ? serializeSafeNode(numEl).trim() : '';
    const denText = denEl ? serializeSafeNode(denEl).trim() : '';
    if (numText && denText) {
      const nWrap = /\s/.test(stripHtmlToText(numText)) ? `(${numText})` : numText;
      const dWrap = /\s/.test(stripHtmlToText(denText)) ? `(${denText})` : denText;
      return `${nWrap}/${dWrap}`;
    }
  }

  const childrenHtml = Array.from(el.childNodes).map(serializeSafeNode).join('');

  if (tag === 'var' || el.classList.contains('math-var') || el.classList.contains('math-frac-num') || el.classList.contains('math-frac-den')) {
    return childrenHtml;
  }

  // Convert block wrappers produced by contentEditable Enter key into line breaks
  if (tag === 'div' || tag === 'p') {
    return childrenHtml ? `<br />${childrenHtml}` : '';
  }

  if (!ALLOWED_TAGS.has(tag)) {
    return childrenHtml;
  }

  // Convert legacy <font color="..."> into safe <span style="color:...">
  const safeStyles: string[] = [];
  if (tag === 'font') {
    const colorAttr = el.getAttribute('color');
    if (colorAttr) {
      const safe = sanitizeStyleValue('color', colorAttr);
      if (safe) safeStyles.push(`color:${safe}`);
    }
  }

  const rawStyle = el.getAttribute('style') || '';
  if (rawStyle) {
    rawStyle.split(';').forEach((decl) => {
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) return;
      const prop = decl.slice(0, colonIdx).trim().toLowerCase();
      const val = decl.slice(colonIdx + 1).trim();
      const safe = sanitizeStyleValue(prop, val);
      if (safe) {
        safeStyles.push(`${prop}:${safe}`);
      }
    });
  }

  const outTag = tag === 'font' ? 'span' : tag;
  const styleAttr = safeStyles.length > 0 ? ` style="${safeStyles.join(';')}"` : '';
  return `<${outTag}${styleAttr}>${childrenHtml}</${outTag}>`;
}

/**
 * Sanitizes inline rich text HTML produced by Word-style selection editing.
 * Preserves plain text and newlines while keeping only safe formatting tags and styles.
 */
export function sanitizeInlineHtml(input: string): string {
  if (!input) return '';
  // Heal any previously double-escaped &amp;nbsp; chains produced before this fix
  const healed = input.replace(/(?:&amp;)+nbsp;/gi, ' ');

  // Safe fast path ONLY when neither HTML tags nor HTML entities are present
  if (!/[<>&]/.test(healed)) {
    return healed.replace(/\r?\n/g, '<br />');
  }
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return escapeHtml(stripHtmlToText(healed));
  }
  const normalizedInput = !healed.includes('<')
    ? healed.replace(/\r?\n/g, '<br />')
    : healed;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${normalizedInput}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';
  let result = Array.from(root.childNodes).map(serializeSafeNode).join('');
  // Trim leading redundant <br /> created when contentEditable wraps first block in <div>
  if (result.startsWith('<br />') && !normalizedInput.trimStart().startsWith('<br')) {
    result = result.slice(6);
  }
  return result;
}

const SUP_CHAR_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  'ⁿ': 'n',
};

const SUB_CHAR_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

const UNIT_NUM_SET = new Set(['m', 'km', 'cm', 'mm', 'g', 'kg', 'mg', 'J', 'N', 'W', 'L', 'mL', 'mol', 'cal', 'Cal']);
const UNIT_DEN_PREFIX = /^(?:s|h|hr|min|kg|g|m|L|mol)(?:<sup>|$)/;

function formatMathAtom(atom: string): string {
  // Italicize single-letter Latin math variables inside fractions or next to exponents
  return atom.replace(/(^|[^A-Za-z0-9\u0980-\u09FF<])([a-zA-Z])(?=(?:<sup>|<sub>|$|[^A-Za-z]))/g, (full, pre, ch) => {
    if (ch === 'd') return full;
    return `${pre}<var class="math-var">${ch}</var>`;
  });
}

function buildFractionHtml(num: string, den: string): string {
  return `<span class="math-frac"><span class="math-frac-num">${formatMathAtom(num.trim())}</span><span class="math-frac-den">${formatMathAtom(den.trim())}</span></span>`;
}

function transformMathTextSegment(text: string): string {
  if (!text) return text;
  // Skip URLs or email-like strings
  if (/https?:\/\/|mailto:|www\./i.test(text)) return text;

  let out = text;

  // 1. Convert mathematical arrows & comparison symbols
  out = out
    .replace(/=>/g, '⇒')
    .replace(/->/g, '→')
    .replace(/!=/g, '≠')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/\+-/g, '±')
    .replace(/\bsqrt\(/g, '√(');

  // 2. Convert Unicode superscripts attached to tokens (e.g., a², m/s², 10⁻², rⁿ, )²)
  out = out.replace(/([A-Za-z0-9০-৯)\]])([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]+)/g, (_m, base, sups) => {
    const mapped = sups
      .split('')
      .map((c: string) => (c === '⁻' ? '−' : c === '⁺' ? '+' : SUP_CHAR_MAP[c] || c))
      .join('');
    return `${base}<sup>${mapped}</sup>`;
  });

  // 3. Convert Unicode subscripts attached to tokens (e.g., H₂SO₄, T₁, y₁)
  out = out.replace(/([A-Za-z0-9০-৯)\]])([₀₁₂₃₄₅₆₇₈₉]+)/g, (_m, base, subs) => {
    const mapped = subs
      .split('')
      .map((c: string) => SUB_CHAR_MAP[c] || c)
      .join('');
    return `${base}<sub>${mapped}</sub>`;
  });

  // 4. Convert caret exponents (a^2, 10^-2, x^{n+1}, (a+b)^2) & subscript notation (lim_{x→0}, T_1)
  out = out.replace(
    /([A-Za-z0-9০-৯)\]])\^(?:\{([^}]+)\}|(-?[A-Za-z0-9০-৯]+))/g,
    (_m, base, braced, simple) => `${base}<sup>${(braced ?? simple).replace(/^-/, '−')}</sup>`
  );
  out = out.replace(
    /([A-Za-z0-9০-৯)\]])_(?:\{([^}]+)\}|([A-Za-z0-9০-৯]+))/g,
    (_m, base, braced, simple) => `${base}<sub>${braced ?? simple}</sub>`
  );

  // 5. Parenthesized fractions like (sin 5x)/(3x) or (M × Q)/(n × F)
  out = out.replace(
    /\(([^()<>]{1,40})\)\s*\/\s*\(([^()<>]{1,40})\)/g,
    (_m, num, den) => buildFractionHtml(num, den)
  );

  // 6. Standard algebraic/numeric stacked fractions like 1/a, 1/a<sup>2</sup>, ২/৩, 4/9, dP/dt, T<sub>2</sub>/T<sub>1</sub>
  const atomPattern =
    '(?:[0-9০-৯]+|d[A-Za-z]|[A-Za-z](?:<sub>[^<]+<\\/sub>|<sup>[^<]+<\\/sup>|[0-9০-৯])?)';
  const fracRegex = new RegExp(
    `(?<![:/\\w\\u0980-\\u09FF])${`(${atomPattern})`}\\s*\\/\\s*${`(${atomPattern})`}(?![/\\w\\u0980-\\u09FF])`,
    'g'
  );
  out = out.replace(fracRegex, (full, num: string, den: string) => {
    const plainNum = num.replace(/<[^>]+>/g, '');
    const plainDen = den.replace(/<[^>]+>/g, '');
    // Preserve physical units like m/s, m/s², km/h, J/kg and 4-digit academic years like 2024/25
    if (UNIT_NUM_SET.has(plainNum) && UNIT_DEN_PREFIX.test(den)) return full;
    if (plainNum.length === 4 && /^(?:19|20|১৯|২০)/.test(plainNum) && plainDen.length === 2) {
      return full;
    }
    return buildFractionHtml(num, den);
  });

  // 7. Italicize isolated single-letter math variables next to math operators (=, +, −, ×, <, >) or exponents
  // Wait: skip standalone English words/units by requiring operator adjacency or explicit exponent/subscript
  out = out.replace(
    /(^|[\s(=+\-−×÷<>⇒→,])([a-zA-Z])(?=(?:<sup>|<sub>|\s*[=+\-−×÷<>⇒→]))/g,
    (full, pre: string, ch: string, offset: number, fullStr: string) => {
      // Do not italicize SI units directly after a number (e.g., "5 s =", "50 m =")
      const beforePre = fullStr.slice(Math.max(0, offset - 4), offset + pre.length);
      if (/\d\s+$/.test(beforePre) && /^[mskgWNJLKM]$/.test(ch)) return full;
      // Do not italicize chemical formulas like H₂SO₄, H₂O, CO₂
      const afterCh = fullStr.slice(offset + full.length);
      if (/^[A-Z]$/.test(ch) && /^<sub>[^<]+<\/sub>[A-Z]/.test(afterCh)) return full;
      if (/^[a-zA-Z]$/.test(ch) && /^[A-Z]/.test(pre.slice(-1))) return full;
      // Do not italicize standalone English article "a" or pronoun "I" unless followed by + - = or exponent
      if ((ch === 'a' || ch === 'A' || ch === 'I') && !/^(?:<sup>|<sub>|\s*[=+\-−×÷])/.test(afterCh)) {
        return full;
      }
      return `${pre}<var class="math-var">${ch}</var>`;
    }
  );

  // Also italicize single-letter variables on the right-hand side of = or + or - (e.g., "= 4ax", "= ut +", "= ma", "+ b")
  out = out.replace(
    /([=+\-−×÷]\s*(?:\d+\s*)?)([a-zA-Z])(?=[\s,.;?।)!<]|$)/g,
    (full, pre: string, ch: string) => {
      if (/^\d+\s+$/.test(pre) && /^[mskgWNJLKM]$/.test(ch)) return full;
      return `${pre}<var class="math-var">${ch}</var>`;
    }
  );

  return out;
}

/**
 * Formats sanitized inline HTML to render genuine textbook mathematical notation
 * (stacked vertical fractions, clean superscripts/subscripts, italic math variables, and arrows).
 * Safe & idempotent: only transforms plain text outside existing HTML tags & rendered math spans.
 */
export function formatMathHtml(sanitizedHtml: string): string {
  if (!sanitizedHtml) return '';
  if (sanitizedHtml.includes('class="math-frac"')) return sanitizedHtml;

  // Split by HTML tags so attributes and tags are never altered
  const parts = sanitizedHtml.split(/(<[^>]+>)/g);
  let insideSupOrSub = 0;

  return parts
    .map((part) => {
      if (!part) return '';
      if (part.startsWith('<') && part.endsWith('>')) {
        if (/^<(?:sup|sub|var)\b/i.test(part)) insideSupOrSub++;
        else if (/^<\/(?:sup|sub|var)>/i.test(part)) insideSupOrSub = Math.max(0, insideSupOrSub - 1);
        return part;
      }
      if (insideSupOrSub > 0) return part;
      return transformMathTextSegment(part);
    })
    .join('');
}

/**
 * Sanitizes and applies real textbook math formatting in a single step for read-only displays.
 */
export function renderMathInlineHtml(input: string): string {
  return formatMathHtml(sanitizeInlineHtml(input));
}

/**
 * Converts plain text or inline-formatted HTML into clean plain text
 * (useful for DOCX export, answer keys, search, and option length heuristics).
 */
export function stripHtmlToText(input: string): string {
  if (!input) return '';
  const healed = input.replace(/(?:&amp;)+nbsp;/gi, ' ');
  if (!/[<>&]/.test(healed)) return healed;
  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      healed.replace(/<br\s*\/?>/gi, '\n'),
      'text/html'
    );
    return (doc.body.textContent || '').trim();
  }
  return healed
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}
