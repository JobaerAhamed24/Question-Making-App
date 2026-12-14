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

  const childrenHtml = Array.from(el.childNodes).map(serializeSafeNode).join('');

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
