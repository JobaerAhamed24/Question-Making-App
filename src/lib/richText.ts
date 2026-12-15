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
  '⁺': '+',
  '⁻': '−',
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

const TO_SUP_UNICODE: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
  'n': 'ⁿ',
};

const TO_SUB_UNICODE: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

const UNIT_NUM_SET = new Set(['m', 'km', 'cm', 'mm', 'g', 'kg', 'mg', 'J', 'N', 'W', 'L', 'mL', 'mol', 'cal', 'Cal']);
const UNIT_DEN_PREFIX = /^(?:s|h|hr|min|kg|g|m|L|mol)(?:<sup>|$)/;

function readBraceGroup(str: string, openIdx: number): { content: string; endIdx: number } | null {
  if (str[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(openIdx + 1, i), endIdx: i };
      }
    }
  }
  return null;
}

function replaceLatexCommandWithTwoArgs(
  input: string,
  commandPattern: RegExp,
  formatter: (a: string, b: string) => string
): string {
  let out = input;
  for (let pass = 0; pass < 6; pass++) {
    commandPattern.lastIndex = 0;
    const match = commandPattern.exec(out);
    if (!match) break;
    let cursor = match.index + match[0].length;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    const first = readBraceGroup(out, cursor);
    if (!first) break;
    cursor = first.endIdx + 1;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    const second = readBraceGroup(out, cursor);
    if (!second) break;
    const replacement = formatter(first.content.trim(), second.content.trim());
    out = out.slice(0, match.index) + replacement + out.slice(second.endIdx + 1);
  }
  return out;
}

function replaceLatexCommandWithOneArg(
  input: string,
  commandPattern: RegExp,
  formatter: (a: string) => string
): string {
  let out = input;
  for (let pass = 0; pass < 8; pass++) {
    commandPattern.lastIndex = 0;
    const match = commandPattern.exec(out);
    if (!match) break;
    let cursor = match.index + match[0].length;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    const group = readBraceGroup(out, cursor);
    if (!group) break;
    const replacement = formatter(group.content.trim());
    out = out.slice(0, match.index) + replacement + out.slice(group.endIdx + 1);
  }
  return out;
}

function convertLatexSymbolsAndCommands(expr: string, unicodeScripts = false): string {
  let out = expr;

  // Degree notation: ^\circ or ^{\circ} or \circ
  out = out
    .replace(/\^\s*\{\s*\\circ\s*\}/g, '°')
    .replace(/\^\s*\\circ\b/g, '°')
    .replace(/\\circ\b/g, '°')
    .replace(/\\degree\b/g, '°');

  // Unwrap \text{...}, \mathrm{...}, etc.
  out = replaceLatexCommandWithOneArg(
    out,
    /\\(?:text|mathrm|mathbf|mathit|operatorname)\b/g,
    (inner) => inner
  );

  // \sqrt[n]{x} and \sqrt{x}
  out = out.replace(/\\sqrt\[([^\]]+)\]\{([^}]+)\}/g, (_m, n, body) => `${n}√(${body})`);
  out = replaceLatexCommandWithOneArg(out, /\\sqrt\b/g, (inner) =>
    /^[A-Za-z0-9০-৯]+$/.test(inner) ? `√${inner}` : `√(${inner})`
  );

  // Nested \frac{num}{den}
  out = replaceLatexCommandWithTwoArgs(out, /\\(?:d|t)?frac\b/g, (num, den) => {
    const nTrim = num.trim();
    const dTrim = den.trim();
    const nOut = /[\s+\-−×÷]/.test(nTrim) ? `(${nTrim})` : nTrim;
    const dOut = /[\s+\-−×÷]/.test(dTrim) ? `(${dTrim})` : dTrim;
    return `${nOut}/${dOut}`;
  });

  // Remove \left and \right sizing prefixes
  out = out.replace(/\\(?:left|right)(?=[()[\]|.{])/g, '');

  // Math & chemistry symbols
  out = out
    .replace(/\\times\b/g, '×')
    .replace(/\\div\b/g, '÷')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\pm\b/g, '±')
    .replace(/\\mp\b/g, '∓')
    .replace(/\\equiv\b/g, '≡')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\neq\b|\\ne\b/g, '≠')
    .replace(/\\leq\b|\\le\b/g, '≤')
    .replace(/\\geq\b|\\ge\b/g, '≥')
    .replace(/\\rightleftharpoons\b/g, '⇌')
    .replace(/\\leftrightarrow\b/g, '↔')
    .replace(/\\Rightarrow\b/g, '⇒')
    .replace(/\\rightarrow\b|\\to\b/g, '→')
    .replace(/\\leftarrow\b/g, '←')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\propto\b/g, '∝')
    .replace(/\\angle\b/g, '∠')
    .replace(/\\triangle\b/g, '△')
    .replace(/\\Delta\b/g, 'Δ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\Sigma\b/g, 'Σ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\Omega\b/g, 'Ω')
    .replace(/\\rho\b/g, 'ρ')
    .replace(/\\phi\b/g, 'φ')
    .replace(/\\(?:quad|qquad)\b/g, ' ')
    .replace(/\\[,;:!]/g, ' ')
    .replace(/\\%/g, '%')
    .replace(/\\&/g, '&');

  if (unicodeScripts) {
    out = out.replace(
      /([A-Za-z0-9০-৯)\]])\^(?:\{([^}]+)\}|([+-]|-?[A-Za-z0-9০-৯]+))/g,
      (full, base: string, braced?: string, simple?: string) => {
        const exp = (braced ?? simple ?? '').trim();
        if (!exp) return full;
        const chars = exp.split('');
        if (chars.every((c) => c in TO_SUP_UNICODE)) {
          return `${base}${chars.map((c) => TO_SUP_UNICODE[c]).join('')}`;
        }
        return full;
      }
    );
    out = out.replace(
      /([A-Za-z0-9০-৯)\]])_(?:\{([^}]+)\}|([A-Za-z0-9০-৯]+))/g,
      (full, base: string, braced?: string, simple?: string) => {
        const sub = (braced ?? simple ?? '').trim();
        if (!sub) return full;
        const chars = sub.split('');
        if (chars.every((c) => c in TO_SUB_UNICODE)) {
          return `${base}${chars.map((c) => TO_SUB_UNICODE[c]).join('')}`;
        }
        return full;
      }
    );
  }

  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Strips LaTeX math delimiters ($...$, $$...$$, \(...\), \[...\]) and converts
 * LaTeX syntax (\frac, \times, \equiv, ^\circ, ^{2-}, _{12}) into clean readable math.
 */
export function normalizeLatexMathText(input: string, unicodeScripts = false): string {
  if (!input) return input;
  let out = input;

  // 1. Block math $$...$$ and \[...\]
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner) =>
    convertLatexSymbolsAndCommands(inner, unicodeScripts)
  );
  out = out.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner) =>
    convertLatexSymbolsAndCommands(inner, unicodeScripts)
  );

  // 2. Inline math \(...\)
  out = out.replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner) =>
    convertLatexSymbolsAndCommands(inner, unicodeScripts)
  );

  // 3. Inline math $...$ (skip unrelated currency pairs spanning Bengali prose)
  out = out.replace(/(?<!\\)\$([^$\n]+?)\$/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (!trimmed) return full;
    const hasBengaliProse = /[\u0980-\u09FF]{2,}/.test(trimmed) && !/\\(?:text|mathrm)\{/.test(trimmed);
    const isCurrencyRange = /^\d[\d.,]*\s+(?:and|or|to|থেকে|ও|এবং)\b/i.test(trimmed);
    if (hasBengaliProse || isCurrencyRange) return full;
    return convertLatexSymbolsAndCommands(trimmed, unicodeScripts);
  });

  // 4. Clean any stray LaTeX commands pasted without $ delimiters
  if (/\\(?:[dt]?frac|times|div|cdot|equiv|approx|neq|leq|geq|rightarrow|Rightarrow|circ|sqrt|text|mathrm)\b|\^\s*\\circ/.test(out)) {
    out = convertLatexSymbolsAndCommands(out, unicodeScripts);
  }

  return out;
}

function formatMathAtom(atom: string): string {
  // Italicize single-letter Latin math variables inside fractions or next to exponents (skip uppercase chemical symbols with numeric subscripts/ion charges)
  return atom.replace(/(^|[^A-Za-z0-9\u0980-\u09FF<])([a-zA-Z])(?=(?:<sup>|<sub>|$|[^A-Za-z]))/g, (full, pre, ch, offset, fullStr) => {
    if (ch === 'd') return full;
    const after = fullStr.slice(offset + full.length);
    if (/^[A-Z]$/.test(ch) && /^(?:<sub>\d+<\/sub>|<sup>[0-9]*[+−]<\/sup>)/.test(after)) {
      return full;
    }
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

  let out = normalizeLatexMathText(text, false);

  // 1. Convert mathematical arrows & comparison symbols
  out = out
    .replace(/=>/g, '⇒')
    .replace(/->/g, '→')
    .replace(/!=/g, '≠')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/\+-/g, '±')
    .replace(/\bsqrt\(/g, '√(');

  // 2. Convert Unicode superscripts attached to tokens (e.g., a², m/s², 10⁻², SO₃²⁻, K⁺, Cl⁻)
  out = out.replace(/([A-Za-z0-9০-৯)\]]|[₀₁₂₃₄₅₆₇₈₉]+)([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺]+)/g, (_m, base, sups) => {
    const mapped = sups
      .split('')
      .map((c: string) => SUP_CHAR_MAP[c] || c)
      .join('');
    return `${base}<sup>${mapped}</sup>`;
  });

  // 3. Convert Unicode subscripts attached to tokens (e.g., H₂SO₄, T₁, y₁, CO₂)
  out = out.replace(/([A-Za-z0-9০-৯)\]])([₀₁₂₃₄₅₆₇₈₉]+)/g, (_m, base, subs) => {
    const mapped = subs
      .split('')
      .map((c: string) => SUB_CHAR_MAP[c] || c)
      .join('');
    return `${base}<sub>${mapped}</sub>`;
  });

  // 4. Convert caret exponents (a^2, 10^-2, K^+, Cl^-, Fe^{2+}, x^{n+1}) & subscript notation (T_1, C_5H_{12}, SO_3)
  out = out.replace(
    /([A-Za-z0-9০-৯)\]])\^(?:\{([^}]+)\}|([+-]|-?[0-9০-৯]+|[A-Za-z]))/g,
    (_m, base, braced, simple) => `${base}<sup>${(braced ?? simple).replace(/-/g, '−')}</sup>`
  );
  out = out.replace(
    /([A-Za-z0-9০-৯)\]])_(?:\{([^}]+)\}|([0-9০-৯]+|[A-Za-z]))/g,
    (_m, base, braced, simple) => `${base}<sub>${braced ?? simple}</sub>`
  );

  // 5. Parenthesized fractions like (sin 5x)/(3x), (6.02 × 10<sup>23</sup> × 22)/44
  const parenGroup = String.raw`\(((?:[^()]|<(?:sup|sub)>[^<]*<\/(?:sup|sub)>){1,120})\)`;
  const simpleDenAtom = String.raw`([0-9০-৯]+|[A-Za-z](?:<sub>[^<]+<\/sub>|<sup>[^<]+<\/sup>)?)`;
  out = out.replace(
    new RegExp(`${parenGroup}\\s*\\/\\s*${parenGroup}`, 'g'),
    (_m, num, den) => buildFractionHtml(num, den)
  );
  out = out.replace(
    new RegExp(`${parenGroup}\\s*\\/\\s*${simpleDenAtom}(?![/\\w\\u0980-\\u09FF])`, 'g'),
    (_m, num, den) => buildFractionHtml(num, den)
  );

  // 6. Standard algebraic/numeric stacked fractions like 1/a, 1/a<sup>2</sup>, ২/৩, 4/9, w/M, 10/100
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
  out = out.replace(
    /(^|[\s(=+\-−×÷⇒→,])([a-zA-Z])(?=(?:<sup>|<sub>|\s*(?:[=+\-−×÷⇒→]|<(?!\/?(?:sup|sub|var|span|br)\b)|(?<!["a-zA-Z0-9-])>)))/g,
    (full, pre: string, ch: string, offset: number, fullStr: string) => {
      // Do not italicize SI units directly after a number (e.g., "5 s =", "50 m =")
      const beforePre = fullStr.slice(Math.max(0, offset - 4), offset + pre.length);
      if (/\d\s+$/.test(beforePre) && /^[mskgWNJLKM]$/.test(ch)) return full;
      // Do not italicize chemical formulas/ions like H₂SO₄, N₂, CO₂, C₅H₁₂, K⁺, Cl⁻
      const afterCh = fullStr.slice(offset + full.length);
      if (/^[A-Z]$/.test(ch) && /^(?:<sub>\d+<\/sub>|<sup>[0-9]*[+−]<\/sup>)/.test(afterCh)) return full;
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
    /([=+\-−×÷]\s*(?:\d+\s*)?)([a-zA-Z])(?=[\s,.;?।)!]|<(?!\/?(?:sup|sub|var|span|br)\b)|$)/g,
    (full, pre: string, ch: string) => {
      if (/\d\s+$/.test(pre) && /^[mskgWNJLKM]$/.test(ch)) return full;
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
