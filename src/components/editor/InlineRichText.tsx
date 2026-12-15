import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Edit3,
  Highlighter,
  Italic,
  Minus,
  Palette,
  Plus,
  RefreshCw,
  RemoveFormatting,
  Strikethrough,
  Subscript,
  Superscript,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { formatMathHtml, sanitizeInlineHtml } from '../../lib/richText';

interface InlineEditableHtmlProps {
  html: string;
  onChange: (nextHtml: string) => void;
  as?: 'div' | 'span';
  className?: string;
  placeholder?: string;
  style?: React.CSSProperties;
}

/**
 * Direct on-paper rich-text editable element.
 * Lets users simply click on ANY text to edit & customize it directly in place (no forms/modals).
 */
export function InlineEditableHtml({
  html,
  onChange,
  as = 'div',
  className = '',
  placeholder,
  style,
}: InlineEditableHtmlProps) {
  const elRef = useRef<HTMLElement | null>(null);
  const lastCommittedRef = useRef<string>('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const commitCurrentHtml = useCallback(() => {
    const el = elRef.current;
    if (!el) return;
    const cleaned = sanitizeInlineHtml(el.innerHTML);
    if (cleaned !== lastCommittedRef.current) {
      lastCommittedRef.current = cleaned;
      onChangeRef.current(cleaned);
    }
    return cleaned;
  }, []);

  // Sync external html changes (e.g., question replaced, shuffled, or updated from sidebar)
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const safeHtml = sanitizeInlineHtml(html || '');
    const displayHtml = formatMathHtml(safeHtml);
    if (document.activeElement !== el && el.innerHTML !== displayHtml) {
      el.innerHTML = displayHtml;
    }
    lastCommittedRef.current = safeHtml;
  }, [html]);

  // Listen to programmatic formatting commands fired by FloatingWordToolbar
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const handleRichFormat = () => {
      commitCurrentHtml();
    };
    el.addEventListener('richformat', handleRichFormat);
    return () => el.removeEventListener('richformat', handleRichFormat);
  }, [commitCurrentHtml]);

  const handleFocus = () => {
    const el = elRef.current;
    if (!el) return;
    const rawSafe = sanitizeInlineHtml(html || '');
    if (el.innerHTML !== rawSafe) {
      el.innerHTML = rawSafe;
    }
  };

  const handleBlur = () => {
    const el = elRef.current;
    if (!el) return;
    const cleaned = commitCurrentHtml() ?? sanitizeInlineHtml(el.innerHTML);
    const displayHtml = formatMathHtml(cleaned);
    if (el.innerHTML !== displayHtml) {
      el.innerHTML = displayHtml;
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (text) {
      document.execCommand('insertText', false, text);
      commitCurrentHtml();
    }
  };

  const sharedProps = {
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: false,
    'data-rich-editable': 'true',
    'data-placeholder': placeholder,
    style,
    onFocus: handleFocus,
    onInput: commitCurrentHtml,
    onBlur: handleBlur,
    onPaste: handlePaste,
    className: `outline-none rounded-xs transition-colors hover:bg-emerald-500/10 focus:bg-emerald-50/45 focus:ring-1 focus:ring-[#00A859]/45 cursor-text ${className}`,
  };

  if (as === 'span') {
    return (
      <span
        ref={(node) => {
          elRef.current = node;
        }}
        {...sharedProps}
      />
    );
  }

  return (
    <div
      ref={(node) => {
        elRef.current = node;
      }}
      {...sharedProps}
    />
  );
}

const TEXT_COLOR_SWATCHES = [
  { label: 'কালো', value: '#111827' },
  { label: 'লাল', value: '#DC2626' },
  { label: 'নীল', value: '#2563EB' },
  { label: 'সবুজ', value: '#059669' },
  { label: 'কমলা', value: '#D97706' },
  { label: 'বেগুনি', value: '#7C3AED' },
  { label: 'মেরুন', value: '#9F1239' },
  { label: 'টিল', value: '#0F766E' },
  { label: 'ধূসর', value: '#475569' },
];

const BG_HIGHLIGHT_SWATCHES = [
  { label: 'হলুদ', value: '#FEF08A' },
  { label: 'হালকা সবুজ', value: '#BBF7D0' },
  { label: 'আকাশি', value: '#BAE6FD' },
  { label: 'গোলাপি', value: '#FBCFE8' },
  { label: 'হালকা কমলা', value: '#FED7AA' },
  { label: 'ল্যাভেন্ডার', value: '#E9D5FF' },
  { label: 'হালকা লাল', value: '#FECACA' },
  { label: 'হালকা ধূসর', value: '#E2E8F0' },
  { label: 'ব্যাকগ্রাউন্ড নেই', value: 'transparent' },
];

export interface FloatingQuestionActions {
  onReplace: (itemId: string) => void;
  onMoveUp: (itemId: string) => void;
  onMoveDown: (itemId: string) => void;
  onEdit: (itemId: string) => void;
  onDelete: (itemId: string) => void;
  canMoveUp: (itemId: string) => boolean;
  canMoveDown: (itemId: string) => boolean;
}

interface ToolbarState {
  visible: boolean;
  top: number;
  left: number;
  itemId: string | null;
  fontSizePx: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  superscript: boolean;
  subscript: boolean;
}

function getElementOrRangeFontSizePx(range: Range | null, editableEl: HTMLElement): number {
  let target: HTMLElement | null = editableEl;
  if (range) {
    const startNode = range.startContainer;
    if (startNode.nodeType === Node.TEXT_NODE) {
      target = startNode.parentElement;
    } else if (startNode instanceof HTMLElement) {
      target = startNode;
    }
  }
  if (target === editableEl && editableEl.firstElementChild instanceof HTMLElement) {
    const childSize = editableEl.firstElementChild.style.fontSize;
    if (childSize) {
      target = editableEl.firstElementChild;
    }
  }
  if (!target) return 14;
  const parsed = parseFloat(window.getComputedStyle(target).fontSize);
  return Number.isFinite(parsed) ? Math.round(parsed) : 14;
}

function getElementStyleFlags(editableEl: HTMLElement) {
  const computed = window.getComputedStyle(editableEl);
  const weight = parseInt(computed.fontWeight, 10);
  const hasBoldTag = Boolean(editableEl.querySelector('b, strong'));
  const hasItalicTag = Boolean(editableEl.querySelector('i, em'));
  const hasUnderlineTag = Boolean(editableEl.querySelector('u'));
  const hasStrikeTag = Boolean(editableEl.querySelector('s, strike'));
  return {
    bold: document.queryCommandState('bold') || hasBoldTag || (!Number.isNaN(weight) && weight >= 600),
    italic: document.queryCommandState('italic') || hasItalicTag || computed.fontStyle === 'italic',
    underline:
      document.queryCommandState('underline') ||
      hasUnderlineTag ||
      computed.textDecorationLine.includes('underline'),
    strike:
      document.queryCommandState('strikeThrough') ||
      hasStrikeTag ||
      computed.textDecorationLine.includes('line-through'),
    superscript: document.queryCommandState('superscript'),
    subscript: document.queryCommandState('subscript'),
  };
}

function computeToolbarCoords(
  anchorRect: DOMRect,
  hasQuestionActions: boolean
): { top: number; left: number } {
  const estimatedWidth = hasQuestionActions ? 430 : 300;
  const toolbarWidth = Math.min(estimatedWidth, window.innerWidth - 16);
  const rawLeft = anchorRect.left + anchorRect.width / 2 - toolbarWidth / 2;
  const clampedLeft = Math.max(8, Math.min(window.innerWidth - toolbarWidth - 8, rawLeft));
  const preferTop = anchorRect.top - 38;
  const top = preferTop < 8 ? Math.min(window.innerHeight - 44, anchorRect.bottom + 8) : preferTop;
  return { top, left: clampedLeft };
}

/**
 * Unified Word-style Formatting + Question Action Inspector.
 * Appears cleanly when clicking OR selecting any editable text on the paper — NEVER on mouse hover.
 * Supports right-sidebar inspector mode (`mode="sidebar"`) so the right panel shows these controls
 * while text is active and restores normal paper settings as soon as text is unselected.
 */
export function FloatingWordToolbar({
  containerRef,
  questionActions,
  onVisibilityChange,
  getQuestionLabel,
  mode = 'sidebar',
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  questionActions?: FloatingQuestionActions;
  onVisibilityChange?: (activeItemId: string | null) => void;
  getQuestionLabel?: (itemId: string) => string;
  mode?: 'sidebar' | 'floating';
}) {
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const activeEditableRef = useRef<HTMLElement | null>(null);
  const selectionCollapsedRef = useRef<boolean>(true);
  const onVisibilityChangeRef = useRef(onVisibilityChange);
  onVisibilityChangeRef.current = onVisibilityChange;

  const [openMenu, setOpenMenu] = useState<'none' | 'text' | 'bg'>('none');
  const [lastTextColor, setLastTextColor] = useState('#DC2626');
  const [lastBgColor, setLastBgColor] = useState('#FEF08A');
  const [state, setState] = useState<ToolbarState>({
    visible: false,
    top: 0,
    left: 0,
    itemId: null,
    fontSizePx: 14,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    superscript: false,
    subscript: false,
  });

  const hideToolbar = useCallback((clearFocus = false) => {
    const prevEl = activeEditableRef.current;
    activeEditableRef.current = null;
    savedRangeRef.current = null;
    if (clearFocus) {
      try {
        if (prevEl && document.activeElement === prevEl) {
          prevEl.blur();
        }
        window.getSelection()?.removeAllRanges();
      } catch {
        // Ignore selection clear error
      }
    }
    setState((prev) => {
      if (prev.visible) {
        onVisibilityChangeRef.current?.(null);
        return { ...prev, visible: false, itemId: null };
      }
      return prev;
    });
    setOpenMenu('none');
  }, []);

  const findEditableAncestor = useCallback((node: Node | null): HTMLElement | null => {
    let curr: Node | null = node;
    while (curr) {
      if (curr instanceof HTMLElement && curr.dataset.richEditable === 'true') {
        return curr;
      }
      curr = curr.parentNode;
    }
    return null;
  }, []);

  const syncToolbarForElement = useCallback(
    (editableEl: HTMLElement, range: Range | null, isCollapsed: boolean) => {
      const container = containerRef.current;
      if (!container || !container.contains(editableEl)) return;

      let rect: DOMRect | null = null;
      if (range && !isCollapsed) {
        const rangeRect = range.getBoundingClientRect();
        if (rangeRect.width > 0 || rangeRect.height > 0) {
          rect = rangeRect;
        }
      }
      if (!rect) {
        rect = editableEl.getBoundingClientRect();
      }
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        hideToolbar();
        return;
      }

      savedRangeRef.current = range ? range.cloneRange() : null;
      activeEditableRef.current = editableEl;
      selectionCollapsedRef.current = isCollapsed;

      const questionWrapper = editableEl.closest('[data-question-item-id]') as HTMLElement | null;
      const itemId = questionWrapper?.dataset.questionItemId || null;

      const { top, left } = computeToolbarCoords(rect, Boolean(questionActions && itemId));
      const flags = getElementStyleFlags(editableEl);

      onVisibilityChangeRef.current?.(itemId || '__active__');

      setState({
        visible: true,
        top,
        left,
        itemId,
        fontSizePx: getElementOrRangeFontSizePx(range, editableEl),
        ...flags,
      });
    },
    [containerRef, hideToolbar, questionActions]
  );

  const refreshFromActiveContext = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const activeEl = document.activeElement;
    if (activeEl && toolbarRef.current?.contains(activeEl)) {
      return;
    }

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const editableEl = findEditableAncestor(range.commonAncestorContainer);
      if (editableEl && container.contains(editableEl)) {
        const hasTextSel = !sel.isCollapsed && Boolean(sel.toString().trim());
        syncToolbarForElement(editableEl, range, !hasTextSel);
        return;
      }
    }

    if (activeEl instanceof HTMLElement) {
      const editableEl = findEditableAncestor(activeEl);
      if (editableEl && container.contains(editableEl)) {
        syncToolbarForElement(editableEl, null, true);
        return;
      }
    }
  }, [containerRef, findEditableAncestor, syncToolbarForElement]);

  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      const container = containerRef.current;
      const activeEl = document.activeElement;

      if (activeEl && toolbarRef.current?.contains(activeEl)) {
        return;
      }

      if (!container) return;

      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const editableEl = findEditableAncestor(range.commonAncestorContainer);
        if (editableEl && container.contains(editableEl)) {
          const hasTextSel = !sel.isCollapsed && Boolean(sel.toString().trim());
          syncToolbarForElement(editableEl, range, !hasTextSel);
          return;
        }
      }

      if (activeEl instanceof HTMLElement) {
        const editableEl = findEditableAncestor(activeEl);
        if (editableEl && container.contains(editableEl)) {
          syncToolbarForElement(editableEl, null, true);
          return;
        }
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const target = e.target as Node | null;
      if (target && toolbarRef.current?.contains(target)) return;

      const editableEl = findEditableAncestor(target);
      if (editableEl && container.contains(editableEl)) {
        const sel = window.getSelection();
        const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
        const hasTextSel = Boolean(sel && !sel.isCollapsed && sel.toString().trim());
        syncToolbarForElement(editableEl, range, !hasTextSel);
      }
    };

    const handleScroll = () => {
      if (mode === 'sidebar') return;
      const editableEl = activeEditableRef.current;
      if (!editableEl || !document.contains(editableEl)) {
        hideToolbar();
        return;
      }
      const range = !selectionCollapsedRef.current ? savedRangeRef.current : null;
      const rect = range ? range.getBoundingClientRect() : editableEl.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        hideToolbar();
        return;
      }
      const questionWrapper = editableEl.closest('[data-question-item-id]') as HTMLElement | null;
      const itemId = questionWrapper?.dataset.questionItemId || null;
      const { top, left } = computeToolbarCoords(rect, Boolean(questionActions && itemId));
      setState((prev) => (prev.visible ? { ...prev, top, left } : prev));
    };

    const handleMouseDownOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (toolbarRef.current && target && toolbarRef.current.contains(target)) {
        return;
      }
      setOpenMenu('none');
      const editableEl = findEditableAncestor(target);
      const container = containerRef.current;
      if (!editableEl || !container || !container.contains(editableEl)) {
        hideToolbar(true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hideToolbar(true);
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    document.addEventListener('focusin', handleFocusIn);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('mousedown', handleMouseDownOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
      document.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('mousedown', handleMouseDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    containerRef,
    findEditableAncestor,
    hideToolbar,
    mode,
    questionActions,
    refreshFromActiveContext,
    syncToolbarForElement,
  ]);

  /**
   * Prepare selection before applying any toolbar command:
   * - If user highlighted a sub-range, restore that exact highlighted range.
   * - If user simply clicked on text (collapsed caret), apply cleanly across the whole clicked element,
   *   then collapse caret back to end so subsequent typing never overwrites the text.
   */
  const withTargetSelection = (fn: (sel: Selection, editableEl: HTMLElement, wasCollapsed: boolean) => void) => {
    const sel = window.getSelection();
    const editableEl = activeEditableRef.current;
    if (!editableEl || !sel) return;

    const wasCollapsed = selectionCollapsedRef.current;
    editableEl.focus({ preventScroll: true });

    if (!wasCollapsed && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    } else {
      const fullRange = document.createRange();
      fullRange.selectNodeContents(editableEl);
      sel.removeAllRanges();
      sel.addRange(fullRange);
    }

    fn(sel, editableEl, wasCollapsed);

    if (wasCollapsed) {
      // Collapse selection back to end so typing appends normally while repeated toolbar clicks still affect whole text
      const collapseRange = document.createRange();
      collapseRange.selectNodeContents(editableEl);
      collapseRange.collapse(false);
      sel.removeAllRanges();
      sel.addRange(collapseRange);
      savedRangeRef.current = collapseRange.cloneRange();
      selectionCollapsedRef.current = true;
    } else if (sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      selectionCollapsedRef.current = false;
    }

    editableEl.dispatchEvent(new Event('richformat', { bubbles: true }));
    const activeRange = sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    const flags = getElementStyleFlags(editableEl);
    setState((prev) => ({
      ...prev,
      fontSizePx: getElementOrRangeFontSizePx(activeRange, editableEl),
      ...flags,
    }));
  };

  const applyFormat = (command: string, value?: string) => {
    withTargetSelection((_sel, editableEl, wasCollapsed) => {
      try {
        document.execCommand('styleWithCSS', false, 'true');
      } catch {
        // Ignore if unsupported
      }

      if (command === 'removeFormat' && wasCollapsed) {
        // Clean reset for the entire clicked text element while preserving line breaks
        const normalized = editableEl.innerHTML
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, '');
        editableEl.textContent = '';
        normalized.split('\n').forEach((line, idx) => {
          if (idx > 0) editableEl.appendChild(document.createElement('br'));
          editableEl.appendChild(document.createTextNode(line));
        });
        return;
      }

      if (command === 'hiliteColor') {
        const ok = document.execCommand('hiliteColor', false, value);
        if (!ok) {
          document.execCommand('backColor', false, value);
        }
      } else {
        document.execCommand(command, false, value);
      }
    });
  };

  /** Increase or decrease font size of selected text OR the whole clicked text element */
  const applySelectedFontSize = (deltaPx: number) => {
    withTargetSelection((sel, editableEl, wasCollapsed) => {
      if (sel.rangeCount === 0) return;

      const currentPx = getElementOrRangeFontSizePx(
        wasCollapsed ? null : sel.getRangeAt(0),
        editableEl
      );
      const nextPx = Math.max(9, Math.min(44, currentPx + deltaPx));

      try {
        document.execCommand('styleWithCSS', false, 'false');
      } catch {
        // Ignore
      }
      document.execCommand('fontSize', false, '7');

      const markers = Array.from(editableEl.querySelectorAll('font[size="7"]'));
      const createdSpans: HTMLSpanElement[] = [];

      markers.forEach((fontNode) => {
        const span = document.createElement('span');
        span.style.fontSize = `${nextPx}px`;
        while (fontNode.firstChild) {
          const child = fontNode.firstChild;
          if (child instanceof HTMLElement) {
            child.style.removeProperty('font-size');
            child.querySelectorAll<HTMLElement>('[style*="font-size"]').forEach((nested) => {
              nested.style.removeProperty('font-size');
            });
          }
          span.appendChild(child);
        }
        fontNode.parentNode?.replaceChild(span, fontNode);
        createdSpans.push(span);
      });

      if (!wasCollapsed && createdSpans.length > 0) {
        const nextRange = document.createRange();
        nextRange.setStartBefore(createdSpans[0]);
        nextRange.setEndAfter(createdSpans[createdSpans.length - 1]);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    });
  };

  if (!state.visible) return null;

  const currentItemId = state.itemId;
  const canUp = currentItemId && questionActions ? questionActions.canMoveUp(currentItemId) : false;
  const canDown =
    currentItemId && questionActions ? questionActions.canMoveDown(currentItemId) : false;
  const questionLabel =
    currentItemId && getQuestionLabel ? getQuestionLabel(currentItemId) : '';

  if (mode === 'sidebar') {
    return (
      <div
        ref={toolbarRef}
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).tagName.toLowerCase() !== 'input') {
            e.preventDefault();
          }
        }}
        className="space-y-2"
      >
        {/* Inspector Header */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-50/75 dark:bg-emerald-950/35 px-2.5 py-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="h-2 w-2 rounded-full bg-[#00A859] shrink-0" />
            <span className="text-xs font-bold text-slate-900 dark:text-emerald-200 truncate">
              টেক্সট কাস্টমাইজ
            </span>
            {questionLabel && (
              <span className="rounded bg-[#00A859]/15 border border-[#00A859]/35 px-1.5 py-0.5 text-[11px] leading-none font-bold text-[#008F4B] dark:text-emerald-300 shrink-0">
                #{questionLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            title="মূল সেটিংসে ফিরুন"
            onClick={() => hideToolbar(true)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-[#112240] px-2 py-1 text-[11px] leading-none font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-3 w-3" />
            <span>বন্ধ</span>
          </button>
        </div>

        {/* Section 1: Font Size & Formatting */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/75 dark:bg-[#0D1A30] p-2 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <div className="inline-flex items-center rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240]">
              <button
                type="button"
                title="লেখার ফন্ট ছোট করুন"
                onClick={() => applySelectedFontSize(-2)}
                className="flex h-7 w-7 items-center justify-center rounded-l-md hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-100 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span
                title="বর্তমান ফন্ট সাইজ"
                className="px-2 text-[12px] font-bold tabular-nums text-[#008F4B] dark:text-emerald-300 select-none leading-none"
              >
                {state.fontSizePx}px
              </span>
              <button
                type="button"
                title="লেখার ফন্ট বড় করুন"
                onClick={() => applySelectedFontSize(2)}
                className="flex h-7 w-7 items-center justify-center rounded-r-md hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              title="ফরম্যাটিং মুছুন"
              onClick={() => {
                applyFormat('removeFormat');
                if (!selectionCollapsedRef.current) {
                  applyFormat('hiliteColor', 'transparent');
                }
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] px-2 text-[11px] leading-none font-semibold text-slate-700 dark:text-slate-200 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
            >
              <RemoveFormatting className="h-3.5 w-3.5" />
              <span>রিসেট</span>
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            <button
              type="button"
              title="বোল্ড (Bold)"
              onClick={() => applyFormat('bold')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.bold
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="ইটালিক (Italic)"
              onClick={() => applyFormat('italic')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.italic
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="আন্ডারলাইন (Underline)"
              onClick={() => applyFormat('underline')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.underline
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="স্ট্রাইকথ্রু (Strikethrough)"
              onClick={() => applyFormat('strikeThrough')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.strike
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="সুপারস্ক্রিপ্ট (x²)"
              onClick={() => applyFormat('superscript')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.superscript
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Superscript className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="সাবস্ক্রিপ্ট (H₂O)"
              onClick={() => applyFormat('subscript')}
              className={`flex h-7 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                state.subscript
                  ? 'border-[#00A859] bg-[#00A859] text-white'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-100 hover:border-[#00A859]'
              }`}
            >
              <Subscript className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Section 2: Text Color & Background Highlight */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/75 dark:bg-[#0D1A30] p-2 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <Palette className="h-3.5 w-3.5 text-[#00A859]" />
              <span>লেখার রঙ</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {TEXT_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  title={sw.label}
                  onClick={() => {
                    setLastTextColor(sw.value);
                    applyFormat('foreColor', sw.value);
                  }}
                  className={`h-6 w-full rounded-md border transition-transform hover:scale-105 cursor-pointer ${
                    lastTextColor === sw.value
                      ? 'border-[#00A859] ring-1 ring-[#00A859]'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                  style={{ backgroundColor: sw.value }}
                />
              ))}
              <label
                title="কাস্টম রঙ"
                className="flex h-6 w-full items-center justify-center rounded-md border border-dashed border-slate-400 dark:border-slate-500 bg-white dark:bg-[#112240] text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#00A859] cursor-pointer overflow-hidden"
              >
                +
                <input
                  type="color"
                  value={lastTextColor}
                  onChange={(e) => {
                    setLastTextColor(e.target.value);
                    applyFormat('foreColor', e.target.value);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <Highlighter className="h-3.5 w-3.5 text-amber-500" />
              <span>হাইলাইট রঙ</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {BG_HIGHLIGHT_SWATCHES.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  title={sw.label}
                  onClick={() => {
                    setLastBgColor(sw.value);
                    applyFormat('hiliteColor', sw.value);
                  }}
                  className={`relative flex h-6 w-full items-center justify-center rounded-md border transition-transform hover:scale-105 cursor-pointer ${
                    lastBgColor === sw.value
                      ? 'border-[#00A859] ring-1 ring-[#00A859]'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                  style={{
                    backgroundColor: sw.value === 'transparent' ? '#FFFFFF' : sw.value,
                  }}
                >
                  {sw.value === 'transparent' && (
                    <span className="block h-4 w-0.5 rotate-45 bg-rose-500" />
                  )}
                </button>
              ))}
              <label
                title="কাস্টম হাইলাইট"
                className="flex h-6 w-full items-center justify-center rounded-md border border-dashed border-slate-400 dark:border-slate-500 bg-white dark:bg-[#112240] text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#00A859] cursor-pointer overflow-hidden"
              >
                +
                <input
                  type="color"
                  value={lastBgColor === 'transparent' ? '#FEF08A' : lastBgColor}
                  onChange={(e) => {
                    setLastBgColor(e.target.value);
                    applyFormat('hiliteColor', e.target.value);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Section 3: Question Controls (Only when editing inside a question) */}
        {questionActions && currentItemId && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/75 dark:bg-[#0D1A30] p-2 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
              প্রশ্ন নিয়ন্ত্রণ {questionLabel ? `(#${questionLabel})` : ''}
            </p>

            <button
              type="button"
              onClick={() => {
                hideToolbar(true);
                questionActions.onReplace(currentItemId);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#00A859] hover:bg-[#008F4B] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>প্রশ্ন বদলান</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!canUp}
                onClick={() => questionActions.onMoveUp(currentItemId)}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-100 hover:border-[#00A859] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
                <span>উপরে নিন</span>
              </button>

              <button
                type="button"
                disabled={!canDown}
                onClick={() => questionActions.onMoveDown(currentItemId)}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-100 hover:border-[#00A859] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
                <span>নিচে নিন</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hideToolbar(true);
                  questionActions.onEdit(currentItemId);
                }}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-sky-500/40 bg-sky-50 dark:bg-sky-950/40 px-2 py-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors cursor-pointer"
              >
                <Edit3 className="h-3 w-3" />
                <span>নম্বর ও ছবি</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hideToolbar(true);
                  questionActions.onDelete(currentItemId);
                }}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 px-2 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={toolbarRef}
      style={{ top: `${state.top}px`, left: `${state.left}px` }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName.toLowerCase() !== 'input') {
          e.preventDefault();
        }
      }}
      className="no-print fixed z-50 flex flex-wrap items-center gap-[1px] max-w-[calc(100vw-16px)] rounded-lg border border-slate-700/90 bg-[#0F172A]/95 px-1 py-0.5 text-slate-100 shadow-xl backdrop-blur-md"
    >
      {/* Font Size Stepper (A- / 14 / A+) */}
      <div className="inline-flex items-center rounded border border-slate-600/80 bg-slate-800/80">
        <button
          type="button"
          title="লেখার ফন্ট ছোট করুন"
          onClick={() => applySelectedFontSize(-2)}
          className="flex h-5 w-4.5 items-center justify-center rounded hover:bg-white/15 text-slate-100 cursor-pointer"
        >
          <Minus className="h-2.5 w-2.5" />
        </button>
        <span
          title="বর্তমান ফন্ট সাইজ"
          className="px-0.5 text-[10px] font-bold tabular-nums text-emerald-300 select-none leading-none"
        >
          {state.fontSizePx}
        </span>
        <button
          type="button"
          title="লেখার ফন্ট বড় করুন"
          onClick={() => applySelectedFontSize(2)}
          className="flex h-5 w-4.5 items-center justify-center rounded hover:bg-white/15 text-slate-100 cursor-pointer"
        >
          <Plus className="h-2.5 w-2.5" />
        </button>
      </div>

      <span className="mx-0.5 h-3.5 w-px bg-slate-600/80" />

      {/* Bold */}
      <button
        type="button"
        title="বোল্ড (Bold)"
        onClick={() => applyFormat('bold')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.bold ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Bold className="h-3 w-3" />
      </button>

      {/* Italic */}
      <button
        type="button"
        title="ইটালিক (Italic)"
        onClick={() => applyFormat('italic')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.italic ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Italic className="h-3 w-3" />
      </button>

      {/* Underline */}
      <button
        type="button"
        title="আন্ডারলাইন (Underline)"
        onClick={() => applyFormat('underline')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.underline ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Underline className="h-3 w-3" />
      </button>

      {/* Strikethrough */}
      <button
        type="button"
        title="স্ট্রাইকথ্রু (Strikethrough)"
        onClick={() => applyFormat('strikeThrough')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.strike ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Strikethrough className="h-3 w-3" />
      </button>

      <span className="mx-0.5 h-3.5 w-px bg-slate-600/80" />

      {/* Superscript & Subscript */}
      <button
        type="button"
        title="সুপারস্ক্রিপ্ট (x²)"
        onClick={() => applyFormat('superscript')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.superscript ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Superscript className="h-3 w-3" />
      </button>
      <button
        type="button"
        title="সাবস্ক্রিপ্ট (H₂O)"
        onClick={() => applyFormat('subscript')}
        className={`flex h-5.5 w-5.5 items-center justify-center rounded transition-colors cursor-pointer ${
          state.subscript ? 'bg-[#00A859] text-white' : 'hover:bg-white/15 text-slate-100'
        }`}
      >
        <Subscript className="h-3 w-3" />
      </button>

      <span className="mx-0.5 h-3.5 w-px bg-slate-600/80" />

      {/* Text Color Picker */}
      <div className="relative">
        <button
          type="button"
          title="লেখার রঙ (Text Color)"
          onClick={() => setOpenMenu((m) => (m === 'text' ? 'none' : 'text'))}
          className={`flex h-5.5 items-center gap-0.5 rounded px-1 transition-colors cursor-pointer ${
            openMenu === 'text' ? 'bg-white/20' : 'hover:bg-white/15'
          }`}
        >
          <Palette className="h-3 w-3" />
          <span
            className="h-2 w-2 rounded-full border border-white/50"
            style={{ backgroundColor: lastTextColor }}
          />
        </button>

        {openMenu === 'text' && (
          <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2 rounded-xl border border-slate-700 bg-[#0F172A] p-2.5 shadow-2xl w-48 space-y-2 z-50">
            <p className="text-[11px] font-semibold text-slate-300">লেখার রঙ বাছাই করুন</p>
            <div className="grid grid-cols-5 gap-1.5">
              {TEXT_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  title={sw.label}
                  onClick={() => {
                    setLastTextColor(sw.value);
                    applyFormat('foreColor', sw.value);
                    setOpenMenu('none');
                  }}
                  className="h-6 w-6 rounded-full border-2 border-white/30 hover:scale-110 transition-transform cursor-pointer"
                  style={{ backgroundColor: sw.value }}
                />
              ))}
              <label
                title="কাস্টম রঙ"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-400 text-[10px] font-bold text-slate-200 hover:border-white cursor-pointer overflow-hidden"
              >
                +
                <input
                  type="color"
                  value={lastTextColor}
                  onChange={(e) => {
                    setLastTextColor(e.target.value);
                    applyFormat('foreColor', e.target.value);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Background Highlight Color Picker */}
      <div className="relative">
        <button
          type="button"
          title="ব্যাকগ্রাউন্ড হাইলাইট (Background Color)"
          onClick={() => setOpenMenu((m) => (m === 'bg' ? 'none' : 'bg'))}
          className={`flex h-5.5 items-center gap-0.5 rounded px-1 transition-colors cursor-pointer ${
            openMenu === 'bg' ? 'bg-white/20' : 'hover:bg-white/15'
          }`}
        >
          <Highlighter className="h-3 w-3" />
          <span
            className="h-2 w-2 rounded-full border border-white/50"
            style={{
              backgroundColor: lastBgColor === 'transparent' ? '#FEF08A' : lastBgColor,
            }}
          />
        </button>

        {openMenu === 'bg' && (
          <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2 rounded-xl border border-slate-700 bg-[#0F172A] p-2.5 shadow-2xl w-48 space-y-2 z-50">
            <p className="text-[11px] font-semibold text-slate-300">ব্যাকগ্রাউন্ড রঙ বাছাই করুন</p>
            <div className="grid grid-cols-5 gap-1.5">
              {BG_HIGHLIGHT_SWATCHES.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  title={sw.label}
                  onClick={() => {
                    setLastBgColor(sw.value);
                    applyFormat('hiliteColor', sw.value);
                    setOpenMenu('none');
                  }}
                  className="relative h-6 w-6 rounded-full border-2 border-white/40 hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                  style={{
                    backgroundColor: sw.value === 'transparent' ? '#FFFFFF' : sw.value,
                  }}
                >
                  {sw.value === 'transparent' && (
                    <span className="block h-5 w-0.5 rotate-45 bg-rose-500" />
                  )}
                </button>
              ))}
              <label
                title="কাস্টম ব্যাকগ্রাউন্ড"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-400 text-[10px] font-bold text-slate-200 hover:border-white cursor-pointer overflow-hidden"
              >
                +
                <input
                  type="color"
                  value={lastBgColor === 'transparent' ? '#FEF08A' : lastBgColor}
                  onChange={(e) => {
                    setLastBgColor(e.target.value);
                    applyFormat('hiliteColor', e.target.value);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Clear Formatting */}
      <button
        type="button"
        title="ফরম্যাটিং মুছুন (Clear Format)"
        onClick={() => {
          applyFormat('removeFormat');
          if (!selectionCollapsedRef.current) {
            applyFormat('hiliteColor', 'transparent');
          }
        }}
        className="flex h-5.5 w-5.5 items-center justify-center rounded text-slate-200 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
      >
        <RemoveFormatting className="h-3 w-3" />
      </button>

      {/* Unified Question Actions Section (বদলান / ↑ / ↓ / এডিট / মুছুন) inside the SAME toolbar */}
      {questionActions && currentItemId && (
        <>
          <span className="mx-0.5 h-3.5 w-px bg-slate-600/80" />

          <button
            type="button"
            onClick={() => {
              hideToolbar(true);
              questionActions.onReplace(currentItemId);
            }}
            title="প্রশ্নব্যাংক থেকে বাছাই করে বদলান"
            className="inline-flex h-5.5 items-center gap-0.5 rounded px-1.5 text-[11px] leading-none font-bold text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="h-2.5 w-2.5" />
            <span>বদলান</span>
          </button>

          <button
            type="button"
            disabled={!canUp}
            onClick={() => {
              questionActions.onMoveUp(currentItemId);
            }}
            title="উপরে নিন"
            className="flex h-5.5 w-5.5 items-center justify-center rounded text-slate-200 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <ArrowUp className="h-3 w-3" />
          </button>

          <button
            type="button"
            disabled={!canDown}
            onClick={() => {
              questionActions.onMoveDown(currentItemId);
            }}
            title="নিচে নিন"
            className="flex h-5.5 w-5.5 items-center justify-center rounded text-slate-200 hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <ArrowDown className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideToolbar(true);
              questionActions.onEdit(currentItemId);
            }}
            title="নম্বর/ছবি/অপশন সেটিংস"
            className="flex h-5.5 w-5.5 items-center justify-center rounded text-slate-200 hover:bg-sky-600 hover:text-white transition-colors cursor-pointer"
          >
            <Edit3 className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideToolbar(true);
              questionActions.onDelete(currentItemId);
            }}
            title="মুছে ফেলুন"
            className="flex h-5.5 w-5.5 items-center justify-center rounded text-slate-200 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </>
      )}

      <span className="mx-0.5 h-3.5 w-px bg-slate-700/80" />
      <button
        type="button"
        title="টুলবার বন্ধ করুন"
        onClick={() => hideToolbar(true)}
        className="flex h-5.5 w-4.5 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
