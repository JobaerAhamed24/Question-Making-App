import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Eye,
  EyeOff,
  Monitor,
  MonitorPlay,
  Palette,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { toBanglaDigits } from '../../lib/bn';
import { parseBulkQuestionsText } from '../../lib/bulkQuestionParser';
import { renderMathInlineHtml, stripHtmlToText } from '../../lib/richText';
import type { QuestionPaper, QuestionPaperItem } from '../../types/domain';
import { SmartboardEpicPenDock } from './SmartboardEpicPenDock';
import type { EpicPenTool, PenCanvasItem } from './smartboardPenTypes';

interface ClassroomSmartboardModalProps {
  paper: QuestionPaper;
  classNameLabel: string;
  subjectLabel: string;
  onClose: () => void;
  onOpenSlides: () => void;
}

type BoardTheme = 'chalk' | 'navy' | 'white';
type ViewDeviceMode = 'desktop' | 'tab' | 'mobile';
type OptionColumnsMode = 'auto' | 1 | 2;
type SmartboardLayoutMode = 'compact' | 'classic';

interface SlideAppearanceSettings {
  layoutMode: SmartboardLayoutMode;
  showHeaderInfo: boolean;
  boxMarginTopPx: number;
  boxPaddingTopPx: number;
  boxPaddingBottomPx: number;
  boxPaddingXPx: number;
  questionFontSize: number;
  questionWidthPct: number;
  questionMinHeightPx: number;
  questionTextColor: string;
  questionBgColor: string;
  optionFontSize: number;
  optionWidthPct: number;
  optionHeightPx: number;
  optionColumns: OptionColumnsMode;
  optionBgColor: string;
  boxWidthPx: number;
  boxMinHeightPx: number;
  boxBgColor: string;
}

const DEFAULT_APPEARANCE: SlideAppearanceSettings = {
  layoutMode: 'compact',
  showHeaderInfo: false,
  boxMarginTopPx: 8,
  boxPaddingTopPx: 14,
  boxPaddingBottomPx: 24,
  boxPaddingXPx: 22,
  questionFontSize: 24,
  questionWidthPct: 100,
  questionMinHeightPx: 0,
  questionTextColor: '',
  questionBgColor: '',
  optionFontSize: 19,
  optionWidthPct: 100,
  optionHeightPx: 58,
  optionColumns: 'auto',
  optionBgColor: '',
  boxWidthPx: 880,
  boxMinHeightPx: 480,
  boxBgColor: '',
};

const QUESTION_TEXT_COLOR_SWATCHES = [
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'উষ্ণ হলুদ', value: '#FDE047' },
  { label: 'আকাশি নীল', value: '#7DD3FC' },
  { label: 'উজ্জ্বল সবুজ', value: '#6EE7B7' },
  { label: 'সফট কমলা', value: '#FDBA74' },
  { label: 'গাঢ় কালো', value: '#0F172A' },
];

const QUESTION_BG_COLOR_SWATCHES = [
  { label: 'গাঢ় স্লেট', value: '#1E293B' },
  { label: 'চকবোর্ড সবুজ', value: '#14532D' },
  { label: 'গভীর নীল', value: '#1E3A8A' },
  { label: 'মেরুন', value: '#7F1D1D' },
  { label: 'সফট ক্রিম', value: '#FEF9C3' },
  { label: 'সাদা', value: '#FFFFFF' },
];

const OPTION_COLOR_SWATCHES = [
  { label: 'গাঢ় স্লেট', value: '#1E293B' },
  { label: 'চকবোর্ড সবুজ', value: '#14532D' },
  { label: 'গভীর নীল', value: '#1E3A8A' },
  { label: 'বেগুনি', value: '#4C1D95' },
  { label: 'মেরুন', value: '#7F1D1D' },
  { label: 'হালকা ধূসর', value: '#F1F5F9' },
  { label: 'সাদা', value: '#FFFFFF' },
];

const BOX_COLOR_SWATCHES = [
  { label: 'গাঢ় পান্না', value: '#122B22' },
  { label: 'ডার্ক নেভি', value: '#0F1E38' },
  { label: 'চারকোল', value: '#18181B' },
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'সফট ক্রিম', value: '#FAF8F5' },
];

const SAMPLE_TEMP_MCQ_TEXT = `1. একটি সমকোণী ত্রিভুজের অতিভুজ ৫ সেমি এবং ভূমি ৩ সেমি হলে লম্ব কত সেমি?
ক) ২
খ) ৩
গ) ৪
ঘ) ৬

উত্তর : গ
ব্যাখ্যা : পিথাগোরাসের উপপাদ্য অনুযায়ী, লম্ব = √(৫² - ৩²) = √(২৫ - ৯) = √১৬ = ৪ সেমি।

2. একটি সংখ্যার দ্বিগুণের সাথে ৩ যোগ করলে ১৩ হয়। সংখ্যাটি কত?
ক) ৪
খ) ৫
গ) ৬
ঘ) ৭
উত্তর: খ
ব্যাখ্যা: ২x + ৩ = ১৩ ⇒ ২x = ১০ ⇒ x = ৫।`;

function formatSlideNumber(index: number, isEn: boolean): string {
  const padded = String(index + 1).padStart(2, '0');
  return isEn ? padded : toBanglaDigits(padded);
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export function SmartboardOverlay({
  paper,
  classNameLabel,
  subjectLabel,
  onClose,
  onOpenSlides,
}: ClassroomSmartboardModalProps) {
  const [idx, setIdx] = useState(0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [showExp, setShowExp] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('chalk');
  const [viewMode, setViewMode] = useState<ViewDeviceMode>('desktop');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appearance, setAppearance] = useState<SlideAppearanceSettings>(DEFAULT_APPEARANCE);

  const boardRootRef = useRef<HTMLDivElement>(null);
  const boardStageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveStrokeRef = useRef<PenCanvasItem | null>(null);

  // Epic Pen Floating Dock & Canvas State (ArrowLeft/ArrowRight always keep working!)
  const [dockOpen, setDockOpen] = useState(true);
  const [activeTool, setActiveTool] = useState<EpicPenTool>('pen');
  const [inkVisible, setInkVisible] = useState(true);
  const [penColor, setPenColor] = useState('#FDE047');
  const [penSize, setPenSize] = useState(4);
  const [blankBoard, setBlankBoard] = useState(false);
  const [strokesBySlide, setStrokesBySlide] = useState<Record<string, PenCanvasItem[]>>({});
  const [pendingText, setPendingText] = useState<{ x: number; y: number; value: string } | null>(null);

  // Temporary paste-only MCQs (kept strictly local; NEVER written to main paper or DB)
  const [tempItems, setTempItems] = useState<QuestionPaperItem[]>([]);
  const [sourceMode, setSourceMode] = useState<'paper' | 'temp'>('paper');
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteInput, setPasteInput] = useState('');

  const parsedTempPreview = useMemo(() => {
    if (!pasteInput.trim()) return null;
    return parseBulkQuestionsText(pasteInput, {
      preferredType: 'auto',
      languageMode: 'auto',
      difficulty: 'medium',
      defaultMarks: 1,
    });
  }, [pasteInput]);

  const activeSource = sourceMode === 'temp' && tempItems.length > 0 ? 'temp' : 'paper';
  const items = activeSource === 'temp' ? tempItems : paper.items;
  const safeIdx = items.length === 0 ? 0 : Math.min(idx, items.length - 1);
  const current = items[safeIdx] || null;
  const slideDrawKey = current ? `${activeSource}:${current.id || safeIdx}` : '';
  const currentStrokes = useMemo(
    () => (slideDrawKey ? strokesBySlide[slideDrawKey] || [] : []),
    [slideDrawKey, strokesBySlide]
  );

  const drawCanvasItem = useCallback(
    (ctx: CanvasRenderingContext2D, item: PenCanvasItem, w: number, h: number) => {
      if (item.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (item.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = item.size * 5;
      } else if (item.tool === 'highlighter') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.36;
        ctx.strokeStyle = item.color;
        ctx.fillStyle = item.color;
        ctx.lineWidth = item.size * 3.8;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = item.color;
        ctx.fillStyle = item.color;
        ctx.lineWidth = item.size;
      }

      if (item.tool === 'text' && item.text) {
        const pt = item.points[0];
        const fontPx = Math.max(18, item.size * 4.5 + 10);
        ctx.font = `700 ${fontPx}px "Noto Sans Bengali", sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(item.text, pt.x * w, pt.y * h);
        ctx.restore();
        return;
      }

      if (item.tool === 'line' || item.tool === 'arrow' || item.tool === 'rect' || item.tool === 'circle') {
        const start = item.points[0];
        const end = item.points[item.points.length - 1];
        const x1 = start.x * w;
        const y1 = start.y * h;
        const x2 = end.x * w;
        const y2 = end.y * h;

        if (item.tool === 'line') {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else if (item.tool === 'arrow') {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLen = Math.max(12, item.size * 3.5);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(
            x2 - headLen * Math.cos(angle - Math.PI / 6),
            y2 - headLen * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(
            x2 - headLen * Math.cos(angle + Math.PI / 6),
            y2 - headLen * Math.sin(angle + Math.PI / 6)
          );
          ctx.closePath();
          ctx.fill();
        } else if (item.tool === 'rect') {
          ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        } else if (item.tool === 'circle') {
          const cx = (x1 + x2) / 2;
          const cy = (y1 + y2) / 2;
          const rx = Math.max(2, Math.abs(x2 - x1) / 2);
          const ry = Math.max(2, Math.abs(y2 - y1) / 2);
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      // Freehand pen / highlighter / eraser
      if (item.points.length === 1) {
        const pt = item.points[0];
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(item.points[0].x * w, item.points[0].y * h);
      for (let i = 1; i < item.points.length - 1; i++) {
        const midX = ((item.points[i].x + item.points[i + 1].x) * w) / 2;
        const midY = ((item.points[i].y + item.points[i + 1].y) * h) / 2;
        ctx.quadraticCurveTo(item.points[i].x * w, item.points[i].y * h, midX, midY);
      }
      const last = item.points[item.points.length - 1];
      ctx.lineTo(last.x * w, last.y * h);
      ctx.stroke();
      ctx.restore();
    },
    []
  );

  const redrawSlideCanvas = useCallback(
    (extraLiveStroke?: PenCanvasItem | null) => {
      const canvas = canvasRef.current;
      const stage = boardStageRef.current;
      if (!canvas || !stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      if (!inkVisible) return;
      for (const s of currentStrokes) {
        drawCanvasItem(ctx, s, rect.width, rect.height);
      }
      if (extraLiveStroke) {
        drawCanvasItem(ctx, extraLiveStroke, rect.width, rect.height);
      }
    },
    [currentStrokes, drawCanvasItem, inkVisible]
  );

  useEffect(() => {
    redrawSlideCanvas();
  }, [redrawSlideCanvas, appearance, viewMode, safeIdx]);

  useEffect(() => {
    const stage = boardStageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => redrawSlideCanvas(liveStrokeRef.current));
    ro.observe(stage);
    return () => ro.disconnect();
  }, [redrawSlideCanvas]);

  const handleUndoStroke = useCallback(() => {
    if (!slideDrawKey) return;
    setStrokesBySlide((prev) => {
      const list = prev[slideDrawKey] || [];
      if (list.length === 0) return prev;
      return { ...prev, [slideDrawKey]: list.slice(0, -1) };
    });
  }, [slideDrawKey]);

  const handleClearSlideDrawing = useCallback(() => {
    if (!slideDrawKey) return;
    setStrokesBySlide((prev) => {
      if (!prev[slideDrawKey]?.length) return prev;
      const next = { ...prev };
      delete next[slideDrawKey];
      return next;
    });
  }, [slideDrawKey]);

  const handleCaptureSnapshot = useCallback(() => {
    const stage = boardStageRef.current;
    const inkCanvas = canvasRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(800, Math.round(rect.width));
    const h = Math.max(540, Math.round(rect.height));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    // Background matching active board theme
    const bgHex =
      boardTheme === 'chalk' ? '#0F241D' : boardTheme === 'navy' ? '#09172E' : '#F8FAFC';
    const fgHex = boardTheme === 'white' ? '#0F172A' : '#F8FAFC';
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    if (!blankBoard && current) {
      const boxW = Math.min(w - 40, effectiveBoxWidthPx);
      const boxX = (w - boxW) / 2;
      const boxY = Math.max(12, appearance.boxMarginTopPx);
      ctx.fillStyle = appearance.boxBgColor || (boardTheme === 'white' ? '#FFFFFF' : '#143027');
      ctx.strokeStyle = boardTheme === 'white' ? '#CBD5E1' : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, Math.max(220, appearance.boxMinHeightPx), 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = appearance.questionTextColor || fgHex;
      ctx.font = `700 ${appearance.questionFontSize}px "Noto Sans Bengali", sans-serif`;
      const numLabel =
        current.customNumber || formatSlideNumber(safeIdx, current.snapshot.language === 'en');
      const qText = `${numLabel}. ${stripHtmlToText(current.snapshot.prompt)}`;
      const words = qText.split(/\s+/);
      let line = '';
      let cursorY = boxY + appearance.boxPaddingTopPx + appearance.questionFontSize;
      const maxTextW = boxW - appearance.boxPaddingXPx * 2;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxTextW && line) {
          ctx.fillText(line, boxX + appearance.boxPaddingXPx, cursorY);
          line = word;
          cursorY += appearance.questionFontSize * 1.35;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, boxX + appearance.boxPaddingXPx, cursorY);
        cursorY += appearance.questionFontSize * 1.6;
      }

      if (current.snapshot.options && current.snapshot.options.length > 0) {
        ctx.font = `600 ${appearance.optionFontSize}px "Noto Sans Bengali", sans-serif`;
        const cols = viewMode === 'mobile' ? 1 : 2;
        const colW = (maxTextW - (cols === 2 ? 12 : 0)) / cols;
        current.snapshot.options.forEach((opt, idxOpt) => {
          const col = idxOpt % cols;
          const row = Math.floor(idxOpt / cols);
          const ox = boxX + appearance.boxPaddingXPx + col * (colW + 12);
          const oy = cursorY + row * (appearance.optionHeightPx + 10);
          const isRight = revealAnswer && opt.isCorrect;
          ctx.fillStyle = isRight
            ? 'rgba(0, 168, 89, 0.28)'
            : appearance.optionBgColor || (boardTheme === 'white' ? '#F1F5F9' : 'rgba(255,255,255,0.06)');
          ctx.strokeStyle = isRight ? '#00A859' : boardTheme === 'white' ? '#CBD5E1' : 'rgba(255,255,255,0.2)';
          ctx.beginPath();
          ctx.roundRect(ox, oy, colW, appearance.optionHeightPx, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = fgHex;
          ctx.fillText(
            `${opt.label}) ${stripHtmlToText(opt.text)}`,
            ox + 14,
            oy + appearance.optionHeightPx / 2 + appearance.optionFontSize * 0.35
          );
        });
      }
    }

    if (inkCanvas && inkVisible) {
      ctx.drawImage(inkCanvas, 0, 0, w, h);
    }

    const link = document.createElement('a');
    link.download = `smartboard-slide-${safeIdx + 1}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
  }, [
    appearance,
    blankBoard,
    boardTheme,
    current,
    inkVisible,
    revealAnswer,
    safeIdx,
    viewMode,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ]);

  // Restore focus to Smartboard whenever browser/iframe regains focus or cursor returns from Epic Pen
  const reclaimBoardFocus = useCallback(() => {
    if (pasteModalOpen || pendingText) return;
    const activeEl = document.activeElement as HTMLElement | null;
    const activeTag = activeEl?.tagName;
    if (activeTag === 'TEXTAREA' || activeTag === 'INPUT' || activeTag === 'SELECT') return;
    try {
      window.focus();
    } catch {
      // ignore cross-origin restrictions
    }
    boardRootRef.current?.focus({ preventScroll: true });
  }, [pasteModalOpen, pendingText]);

  useEffect(() => {
    reclaimBoardFocus();
    window.addEventListener('focus', reclaimBoardFocus);
    document.addEventListener('visibilitychange', reclaimBoardFocus);
    return () => {
      window.removeEventListener('focus', reclaimBoardFocus);
      document.removeEventListener('visibilitychange', reclaimBoardFocus);
    };
  }, [reclaimBoardFocus]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      const inputType = tag === 'INPUT' ? ((targetEl as HTMLInputElement).type || 'text').toLowerCase() : '';
      const isTextInput =
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(targetEl?.isContentEditable) ||
        (tag === 'INPUT' && !['range', 'color', 'checkbox', 'radio', 'button', 'submit'].includes(inputType));

      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingText) {
          setPendingText(null);
          return;
        }
        if (pasteModalOpen) {
          setPasteModalOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (activeTool !== 'cursor') {
          setActiveTool('cursor');
          return;
        }
        onClose();
        return;
      }

      if (pasteModalOpen || isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.stopPropagation();
        handleUndoStroke();
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        e.stopPropagation();
        setIdx((i) => Math.min(Math.max(0, items.length - 1), i + 1));
        setRevealAnswer(false);
        setShowExp(false);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        e.stopPropagation();
        setIdx((i) => Math.max(0, i - 1));
        setRevealAnswer(false);
        setShowExp(false);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setRevealAnswer((v) => !v);
        return;
      }

      // Quick Epic Pen hotkeys
      const lower = e.key.toLowerCase();
      if (lower === 'h') setInkVisible((v) => !v);
      else if (lower === '1') setActiveTool('cursor');
      else if (lower === '2') setActiveTool('pen');
      else if (lower === '3') setActiveTool('highlighter');
      else if (lower === 'e') setActiveTool('eraser');
      else if (lower === 't') setActiveTool('text');
    };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [activeTool, handleUndoStroke, items.length, onClose, pasteModalOpen, pendingText, settingsOpen]);

  const handleLoadTempMcqs = (mode: 'replace' | 'append') => {
    if (!parsedTempPreview || parsedTempPreview.questions.length === 0) return;
    const baseStamp = Date.now().toString(36);
    const mapped: QuestionPaperItem[] = parsedTempPreview.questions.map((draft, i) => ({
      id: `temp-slide-${baseStamp}-${i}`,
      sourceQuestionId: '',
      orderIndex: mode === 'append' ? tempItems.length + i : i,
      customMarks: draft.marks || 1,
      snapshot: {
        classId: paper.classId,
        subjectId: paper.subjectId,
        chapterId: 'temp-paste',
        questionTypeCode: draft.questionTypeCode,
        difficulty: draft.difficulty,
        language: draft.language,
        prompt: draft.prompt,
        stimulus: draft.stimulus,
        equationLatex: draft.equationLatex,
        options: draft.options?.map((o) => ({ ...o })),
        subParts: draft.subParts?.map((sp) => ({ ...sp })),
        correctAnswerText: draft.correctAnswerText,
        explanation: draft.explanation,
      },
    }));

    const nextList = mode === 'append' ? [...tempItems, ...mapped] : mapped;
    setTempItems(nextList);
    setSourceMode('temp');
    setIdx(mode === 'append' ? tempItems.length : 0);
    setRevealAnswer(false);
    setShowExp(false);
    setPasteModalOpen(false);
  };

  const updateAppearance = <K extends keyof SlideAppearanceSettings>(
    key: K,
    val: SlideAppearanceSettings[K]
  ) => {
    setAppearance((prev) => ({ ...prev, [key]: val }));
  };

  const applyLayoutPreset = (mode: SmartboardLayoutMode) => {
    if (mode === 'classic') {
      setAppearance((prev) => ({
        ...prev,
        layoutMode: 'classic',
        showHeaderInfo: true,
        boxMarginTopPx: 0,
        boxPaddingTopPx: 28,
        boxPaddingBottomPx: 28,
        boxPaddingXPx: 28,
        boxMinHeightPx: 360,
      }));
    } else {
      setAppearance((prev) => ({
        ...prev,
        layoutMode: 'compact',
        showHeaderInfo: false,
        boxMarginTopPx: 8,
        boxPaddingTopPx: 14,
        boxPaddingBottomPx: 24,
        boxPaddingXPx: 22,
        boxMinHeightPx: 480,
      }));
    }
  };

  const stepFontSizes = (delta: number) => {
    setAppearance((prev) => ({
      ...prev,
      questionFontSize: Math.max(14, Math.min(46, prev.questionFontSize + delta)),
      optionFontSize: Math.max(12, Math.min(36, prev.optionFontSize + delta)),
    }));
  };

  const themeBg =
    boardTheme === 'chalk'
      ? 'bg-[#0F241D] text-[#F5FAF6]'
      : boardTheme === 'navy'
        ? 'bg-[#09172E] text-[#F8FAFC]'
        : 'bg-[#F8FAFC] text-[#0F172A]';

  const defaultBoxSurface =
    boardTheme === 'chalk'
      ? 'border-white/15 bg-[#143027]/85 text-[#F5FAF6]'
      : boardTheme === 'navy'
        ? 'border-white/15 bg-[#0E2142]/85 text-[#F8FAFC]'
        : 'border-slate-200 bg-white text-[#0F172A] shadow-sm';

  const defaultOptionSurface =
    boardTheme === 'white'
      ? 'border-slate-200 bg-slate-50 text-slate-900'
      : 'border-white/15 bg-white/5 text-white';

  const hasCustomBoxBg = Boolean(appearance.boxBgColor);
  const customBoxIsLight = hasCustomBoxBg ? isLightHexColor(appearance.boxBgColor) : boardTheme === 'white';

  const hasCustomQuestionBg = Boolean(appearance.questionBgColor);
  const customQuestionBgIsLight = hasCustomQuestionBg
    ? isLightHexColor(appearance.questionBgColor)
    : customBoxIsLight;
  const resolvedQuestionTextColor =
    appearance.questionTextColor ||
    (hasCustomQuestionBg ? (customQuestionBgIsLight ? '#0F172A' : '#F8FAFC') : undefined);

  const hasCustomOptBg = Boolean(appearance.optionBgColor);
  const customOptIsLight = hasCustomOptBg
    ? isLightHexColor(appearance.optionBgColor)
    : customBoxIsLight;

  // Responsive width by device mode, while keeping font sizes strictly unchanged
  const effectiveBoxWidthPx =
    viewMode === 'mobile'
      ? 360
      : viewMode === 'tab'
        ? 620
        : appearance.boxWidthPx;

  const effectiveColumns =
    viewMode === 'mobile'
      ? 1
      : appearance.optionColumns === 'auto'
        ? 2
        : appearance.optionColumns;

  const drawerSurface =
    boardTheme === 'white'
      ? 'border-slate-200 bg-white text-slate-900'
      : 'border-white/15 bg-[#0B1524] text-slate-100';

  return (
    <div
      ref={boardRootRef}
      tabIndex={-1}
      onPointerEnter={() => {
        if (!settingsOpen) reclaimBoardFocus();
      }}
      onPointerDownCapture={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          reclaimBoardFocus();
        }
      }}
      className={`fixed inset-0 z-50 flex flex-col font-bangla outline-none ${themeBg} no-print`}
    >
      {/* Top Smartboard Control Bar */}
      <header
        className={`flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-current/15 ${
          appearance.showHeaderInfo ? 'justify-between px-4 py-2.5' : 'justify-center px-3 py-1.5'
        }`}
      >
        {appearance.showHeaderInfo && (
          <div className="flex items-center gap-2.5 min-w-0">
            <MonitorPlay className="h-5 w-5 text-[#00A859] shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-sm sm:text-base truncate">
                {stripHtmlToText(paper.schoolName)}
              </p>
              <p className="text-xs opacity-75 truncate tabular-nums">
                {activeSource === 'temp'
                  ? `অস্থায়ী পেস্ট MCQ (প্রশ্নপত্রে যুক্ত নয়) · প্রশ্ন ${toBanglaDigits(
                      items.length ? safeIdx + 1 : 0
                    )} / ${toBanglaDigits(items.length)}`
                  : `${stripHtmlToText(classNameLabel)} · ${stripHtmlToText(subjectLabel)} · প্রশ্ন ${toBanglaDigits(
                      items.length ? safeIdx + 1 : 0
                    )} / ${toBanglaDigits(items.length)}`}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {/* Source Switcher when temporary pasted MCQs exist */}
          {tempItems.length > 0 && (
            <div className="inline-flex rounded-lg border border-current/20 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('paper');
                  setIdx(0);
                  setRevealAnswer(false);
                  setShowExp(false);
                }}
                className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                  activeSource === 'paper'
                    ? 'bg-[#00A859] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                মূল প্রশ্ন ({toBanglaDigits(paper.items.length)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode('temp');
                  setIdx(0);
                  setRevealAnswer(false);
                  setShowExp(false);
                }}
                className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                  activeSource === 'temp'
                    ? 'bg-[#00A859] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                অস্থায়ী ({toBanglaDigits(tempItems.length)})
              </button>
            </div>
          )}

          {/* Temporary MCQ Paste Trigger */}
          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#00A859]/60 bg-[#00A859]/15 px-2.5 py-1.5 text-xs font-bold text-[#00C86B] hover:bg-[#00A859]/25 whitespace-nowrap cursor-pointer"
          >
            <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
            <span>MCQ পেস্ট (অস্থায়ী)</span>
          </button>

          {/* Desktop / Tab / Mobile Device Width Switcher */}
          <div
            className="inline-flex rounded-lg border border-current/20 p-0.5 text-xs"
            title="ডিভাইস ভিউ (টেক্সট সাইজ একই রেখে প্রস্থ পরিবর্তন)"
          >
            {(
              [
                { id: 'desktop', label: 'ডেস্কটপ', Icon: Monitor },
                { id: 'tab', label: 'ট্যাব', Icon: Tablet },
                { id: 'mobile', label: 'মোবাইল', Icon: Smartphone },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                  viewMode === id
                    ? 'bg-[#00A859] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Board Theme Switch */}
          <div className="inline-flex rounded-lg border border-current/20 p-0.5 text-xs">
            {(
              [
                { id: 'chalk', label: 'চকবোর্ড' },
                { id: 'navy', label: 'ডার্ক নেভি' },
                { id: 'white', label: 'হোয়াইটবোর্ড' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBoardTheme(t.id)}
                className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                  boardTheme === t.id ? 'bg-[#00A859] text-white' : 'opacity-75 hover:opacity-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => stepFontSizes(-2)}
            className="rounded-lg border border-current/20 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
            title="টেক্সট ছোট করুন"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => stepFontSizes(2)}
            className="rounded-lg border border-current/20 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
            title="টেক্সট বড় করুন"
          >
            A+
          </button>

          {/* Layout Mode Quick Switch (স্পেস ছাড়া / আগের মতো) */}
          <div
            className="inline-flex rounded-lg border border-current/20 p-0.5 text-xs"
            title="স্লাইড বিন্যাস পরিবর্তন"
          >
            <button
              type="button"
              onClick={() => applyLayoutPreset('compact')}
              className={`rounded-md px-2 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                appearance.layoutMode === 'compact'
                  ? 'bg-[#00A859] text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              স্পেস ছাড়া
            </button>
            <button
              type="button"
              onClick={() => applyLayoutPreset('classic')}
              className={`rounded-md px-2 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                appearance.layoutMode === 'classic'
                  ? 'bg-[#00A859] text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              আগের মতো
            </button>
          </div>

          {/* Built-in Epic Pen Dock Toggle */}
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
              dockOpen
                ? 'border-[#00A8D8] bg-[#00A8D8] text-white'
                : 'border-current/25 hover:bg-white/10'
            }`}
            title="স্মার্টবোর্ড এপিক পেন টুলস (আঁকার সময়ও কিবোর্ড তীর চিহ্ন কাজ করবে)"
          >
            <PenTool className="h-3.5 w-3.5 shrink-0" />
            <span>আর্ট টুলস</span>
          </button>

          {/* Live Sliders & Color Settings Toggle */}
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              settingsOpen
                ? 'border-[#00A859] bg-[#00A859] text-white'
                : 'border-current/25 hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>স্লাইডার ও কালার</span>
          </button>

          <button
            type="button"
            onClick={onOpenSlides}
            className="rounded-lg border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            স্লাইড মেকারে নিন
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
          >
            <X className="h-4 w-4 shrink-0" />
            <span>বন্ধ করুন</span>
          </button>
        </div>
      </header>

      {/* Floating Epic Pen Vertical Dock */}
      {dockOpen && (
        <SmartboardEpicPenDock
          activeTool={activeTool}
          onSelectTool={(t) => {
            setActiveTool(t);
            if (!inkVisible && t !== 'cursor') setInkVisible(true);
            reclaimBoardFocus();
          }}
          inkVisible={inkVisible}
          onToggleInkVisible={() => setInkVisible((v) => !v)}
          penColor={penColor}
          onSelectColor={setPenColor}
          penSize={penSize}
          onSelectSize={setPenSize}
          canUndo={currentStrokes.length > 0}
          onUndo={handleUndoStroke}
          canClear={currentStrokes.length > 0}
          onClear={handleClearSlideDrawing}
          blankBoard={blankBoard}
          onToggleBlankBoard={() => {
            setBlankBoard((v) => !v);
            if (activeTool === 'cursor') setActiveTool('pen');
          }}
          onCaptureSnapshot={handleCaptureSnapshot}
          settingsOpen={settingsOpen}
          isLightTheme={boardTheme === 'white'}
          onCloseDock={() => {
            setDockOpen(false);
            setActiveTool('cursor');
          }}
        />
      )}

      {/* Main Content Area: Stage + Optional Live Customization Panel */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Slide Canvas */}
        <div className="flex-1 overflow-y-auto relative">
          {/* Quick Side Slide Arrows (accessible with stylus/mouse/cursor) */}
          {items.length > 1 && (
            <>
              <button
                type="button"
                disabled={safeIdx <= 0}
                onClick={() => {
                  setIdx((i) => Math.max(0, i - 1));
                  setRevealAnswer(false);
                  setShowExp(false);
                }}
                aria-label="পূর্ববর্তী প্রশ্ন"
                title="পূর্ববর্তী প্রশ্ন (Left Arrow)"
                className="hidden md:flex fixed left-3 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-current/20 bg-black/25 backdrop-blur-sm hover:bg-[#00A859] hover:text-white hover:border-[#00A859] disabled:opacity-20 transition-all cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                disabled={safeIdx >= items.length - 1}
                onClick={() => {
                  setIdx((i) => Math.min(items.length - 1, i + 1));
                  setRevealAnswer(false);
                  setShowExp(false);
                }}
                aria-label="পরবর্তী প্রশ্ন"
                title="পরবর্তী প্রশ্ন (Right Arrow)"
                className={`hidden md:flex fixed top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-current/20 bg-black/25 backdrop-blur-sm hover:bg-[#00A859] hover:text-white hover:border-[#00A859] disabled:opacity-20 transition-all cursor-pointer ${
                  dockOpen
                    ? settingsOpen
                      ? 'lg:right-[24.5rem] right-16'
                      : 'right-16'
                    : settingsOpen
                      ? 'lg:right-[21rem] right-3'
                      : 'right-3'
                }`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div
            ref={boardStageRef}
            className={`relative min-h-full w-full flex justify-center px-3 sm:px-5 ${
              appearance.layoutMode === 'classic' ? 'items-center py-6' : 'items-start pt-0 pb-3'
            }`}
          >
            {/* Optional Blank Scratchboard Cover (for solving long math problems on a clean sheet) */}
            {blankBoard && (
              <div className={`absolute inset-0 z-[15] ${themeBg}`} />
            )}

            {/* Full-Board Built-in Epic Pen Ink Layer */}
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                if (activeTool === 'cursor' || !boardStageRef.current || !slideDrawKey) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                const rect = boardStageRef.current.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

                if (activeTool === 'text') {
                  setPendingText({ x, y, value: '' });
                  return;
                }

                reclaimBoardFocus();
                if (!inkVisible) setInkVisible(true);
                liveStrokeRef.current = {
                  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                  tool: activeTool,
                  color: penColor,
                  size: penSize,
                  points: [{ x, y }],
                };
                redrawSlideCanvas(liveStrokeRef.current);
              }}
              onPointerMove={(e) => {
                if (activeTool === 'cursor' || !liveStrokeRef.current || !boardStageRef.current) return;
                const rect = boardStageRef.current.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                const tool = liveStrokeRef.current.tool;
                if (tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'circle') {
                  liveStrokeRef.current.points = [liveStrokeRef.current.points[0], { x, y }];
                } else {
                  liveStrokeRef.current.points.push({ x, y });
                }
                redrawSlideCanvas(liveStrokeRef.current);
              }}
              onPointerUp={() => {
                const finished = liveStrokeRef.current;
                liveStrokeRef.current = null;
                if (finished && slideDrawKey) {
                  setStrokesBySlide((prev) => ({
                    ...prev,
                    [slideDrawKey]: [...(prev[slideDrawKey] || []), finished],
                  }));
                }
                reclaimBoardFocus();
              }}
              onPointerCancel={() => {
                liveStrokeRef.current = null;
                redrawSlideCanvas();
              }}
              className={`absolute inset-0 z-20 h-full w-full ${
                activeTool !== 'cursor'
                  ? `pointer-events-auto touch-none ${
                      activeTool === 'text' ? 'cursor-text' : 'cursor-crosshair'
                    }`
                  : 'pointer-events-none'
              }`}
            />

            {/* Inline Floating Text Entry for Text Tool */}
            {pendingText && (
              <input
                type="text"
                autoFocus
                value={pendingText.value}
                onChange={(e) =>
                  setPendingText((p) => (p ? { ...p, value: e.target.value } : null))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    const txt = pendingText.value.trim();
                    if (txt && slideDrawKey) {
                      setStrokesBySlide((prev) => ({
                        ...prev,
                        [slideDrawKey]: [
                          ...(prev[slideDrawKey] || []),
                          {
                            id: `${Date.now().toString(36)}-txt`,
                            tool: 'text',
                            color: penColor,
                            size: penSize,
                            points: [{ x: pendingText.x, y: pendingText.y }],
                            text: txt,
                          },
                        ],
                      }));
                    }
                    setPendingText(null);
                    setTimeout(reclaimBoardFocus, 0);
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setPendingText(null);
                    setTimeout(reclaimBoardFocus, 0);
                  }
                }}
                onBlur={() => {
                  const txt = pendingText.value.trim();
                  if (txt && slideDrawKey) {
                    setStrokesBySlide((prev) => ({
                      ...prev,
                      [slideDrawKey]: [
                        ...(prev[slideDrawKey] || []),
                        {
                          id: `${Date.now().toString(36)}-txt`,
                          tool: 'text',
                          color: penColor,
                          size: penSize,
                          points: [{ x: pendingText.x, y: pendingText.y }],
                          text: txt,
                        },
                      ],
                    }));
                  }
                  setPendingText(null);
                }}
                placeholder="এখানে লিখুন (Enter)..."
                style={{
                  left: `${Math.min(82, pendingText.x * 100)}%`,
                  top: `${Math.min(88, pendingText.y * 100)}%`,
                  color: penColor,
                  fontSize: `${Math.max(18, penSize * 4.5 + 10)}px`,
                }}
                className="absolute z-30 min-w-[160px] rounded-lg border border-[#00A8D8] bg-black/50 px-2.5 py-1 font-bold outline-none backdrop-blur-sm"
              />
            )}

            {!current ? (
              <div className="text-center space-y-4 py-12">
                <p className="text-lg opacity-80">কোনো প্রশ্ন পাওয়া যায়নি।</p>
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-4 py-2 text-sm font-bold text-white cursor-pointer"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  <span>অস্থায়ী MCQ পেস্ট করুন</span>
                </button>
              </div>
            ) : (
              <div
                className={`relative w-full rounded-2xl border flex flex-col gap-3.5 transition-[max-width] duration-150 ${
                  appearance.layoutMode === 'classic' ? 'justify-center' : 'justify-start'
                } ${hasCustomBoxBg ? '' : defaultBoxSurface}`}
                style={{
                  maxWidth: `${effectiveBoxWidthPx}px`,
                  minHeight: `${appearance.boxMinHeightPx}px`,
                  marginTop: `${appearance.boxMarginTopPx}px`,
                  paddingTop: `${appearance.boxPaddingTopPx}px`,
                  paddingBottom: `${appearance.boxPaddingBottomPx}px`,
                  paddingLeft: `${appearance.boxPaddingXPx}px`,
                  paddingRight: `${appearance.boxPaddingXPx}px`,
                  ...(hasCustomBoxBg
                    ? {
                        backgroundColor: appearance.boxBgColor,
                        color: customBoxIsLight ? '#0F172A' : '#F8FAFC',
                        borderColor: customBoxIsLight
                          ? 'rgba(15, 23, 42, 0.14)'
                          : 'rgba(255, 255, 255, 0.16)',
                      }
                    : {}),
                }}
              >
              {/* Stimulus if present */}
              {current.snapshot.stimulus && (
                <div
                  className="rounded-xl border border-current/15 bg-current/5 p-3.5 leading-relaxed"
                  style={{
                    fontSize: `${Math.max(13, Math.round(appearance.questionFontSize * 0.85))}px`,
                    width: `${appearance.questionWidthPct}%`,
                  }}
                  dangerouslySetInnerHTML={{
                    __html: renderMathInlineHtml(current.snapshot.stimulus),
                  }}
                />
              )}

              {/* Question Prompt */}
              <div
                className={`flex items-start gap-2.5 font-bold leading-snug ${
                  hasCustomQuestionBg ? 'rounded-xl border px-3.5 py-2.5' : ''
                }`}
                style={{
                  fontSize: `${appearance.questionFontSize}px`,
                  width: `${appearance.questionWidthPct}%`,
                  minHeight:
                    appearance.questionMinHeightPx > 0
                      ? `${appearance.questionMinHeightPx}px`
                      : undefined,
                  ...(resolvedQuestionTextColor ? { color: resolvedQuestionTextColor } : {}),
                  ...(hasCustomQuestionBg
                    ? {
                        backgroundColor: appearance.questionBgColor,
                        borderColor: customQuestionBgIsLight
                          ? 'rgba(15, 23, 42, 0.14)'
                          : 'rgba(255, 255, 255, 0.18)',
                      }
                    : {}),
                }}
              >
                <span
                  className={`tabular-nums shrink-0 ${
                    appearance.questionTextColor ? '' : 'text-[#00A859]'
                  }`}
                >
                  {current.customNumber ||
                    formatSlideNumber(safeIdx, current.snapshot.language === 'en')}
                  .
                </span>
                <div
                  className="whitespace-pre-line min-w-0 break-words"
                  dangerouslySetInnerHTML={{
                    __html: renderMathInlineHtml(current.snapshot.prompt),
                  }}
                />
              </div>

              {current.snapshot.imageUrl && (
                <img
                  src={current.snapshot.imageUrl}
                  alt="প্রশ্নের চিত্র"
                  className="max-h-56 rounded-xl border border-current/20 bg-white p-2 object-contain self-start"
                />
              )}

              {/* MCQ Options */}
              {current.snapshot.options && current.snapshot.options.length > 0 && (
                <div
                  className={`grid gap-3 ${
                    effectiveColumns === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                  style={{
                    fontSize: `${appearance.optionFontSize}px`,
                    width: `${appearance.optionWidthPct}%`,
                  }}
                >
                  {current.snapshot.options.map((opt) => {
                    const isRight = revealAnswer && opt.isCorrect;
                    const customOptStyle: React.CSSProperties = {
                      minHeight: `${appearance.optionHeightPx}px`,
                    };
                    if (!isRight && hasCustomOptBg) {
                      customOptStyle.backgroundColor = appearance.optionBgColor;
                      customOptStyle.color = customOptIsLight ? '#0F172A' : '#F8FAFC';
                      customOptStyle.borderColor = customOptIsLight
                        ? 'rgba(15, 23, 42, 0.16)'
                        : 'rgba(255, 255, 255, 0.2)';
                    }

                    return (
                      <div
                        key={opt.id}
                        style={customOptStyle}
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 transition-all ${
                          isRight
                            ? 'border-[#00A859] bg-[#00A859]/22 font-bold ring-2 ring-[#00A859]'
                            : hasCustomOptBg
                              ? ''
                              : defaultOptionSurface
                        }`}
                      >
                        <span
                          className={`inline-flex h-[1.55em] w-[1.55em] shrink-0 items-center justify-center rounded-full border text-[0.82em] font-bold ${
                            isRight
                              ? 'border-[#00A859] bg-[#00A859] text-white'
                              : 'border-current/35'
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span
                          className="min-w-0 break-words leading-snug"
                          dangerouslySetInnerHTML={{
                            __html: renderMathInlineHtml(opt.text),
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Non-MCQ Answer fallback (ONLY when question has NO MCQ options) */}
              {revealAnswer &&
                (!current.snapshot.options || current.snapshot.options.length === 0) &&
                current.snapshot.correctAnswerText && (
                  <div className="rounded-xl border border-[#00A859]/50 bg-[#00A859]/15 px-4 py-3 text-base">
                    <span className="font-bold text-[#00C86B]">উত্তর: </span>
                    <span
                      className="font-bold text-[#00C86B]"
                      dangerouslySetInnerHTML={{
                        __html: renderMathInlineHtml(current.snapshot.correctAnswerText),
                      }}
                    />
                  </div>
                )}

              {/* Explanation Box (when ব্যাখ্যা দেখান is toggled — no bottom "সঠিক উত্তর:" line) */}
              {showExp && current.snapshot.explanation && (
                <div className="rounded-xl border border-[#00A859]/45 bg-[#00A859]/12 px-4 py-3 text-sm sm:text-base leading-relaxed">
                  <span className="font-bold text-[#00C86B]">ব্যাখ্যা: </span>
                  <span
                    className="whitespace-pre-line"
                    dangerouslySetInnerHTML={{
                      __html: renderMathInlineHtml(current.snapshot.explanation),
                    }}
                  />
                </div>
              )}
              </div>
            )}
          </div>
        </div>

        {/* Live Sliders & Color Customization Drawer */}
        {settingsOpen && (
          <aside
            className={`w-full max-w-xs sm:w-80 shrink-0 border-l overflow-y-auto p-4 space-y-5 z-20 absolute right-0 top-0 bottom-0 lg:static ${drawerSurface}`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-current/15 pb-3">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#00A859]" />
                <h3 className="text-sm font-bold">স্লাইড সাইজ ও কালার সেটিংস</h3>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAppearance(DEFAULT_APPEARANCE)}
                  className="inline-flex items-center gap-1 rounded-md border border-current/20 px-2 py-1 text-[11px] font-semibold hover:bg-current/10 cursor-pointer"
                  title="ডিফল্ট সেটিংসে ফিরুন"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>রিসেট</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-md p-1 opacity-75 hover:opacity-100 lg:hidden cursor-pointer"
                  aria-label="সেটিংস বন্ধ করুন"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 0. Layout, Top Margin & Padding Controls */}
            <section className="space-y-3">
              <p className="text-xs font-bold text-[#00A859]">মার্জিন, প্যাডিং ও বিন্যাস</p>

              <div className="grid grid-cols-2 gap-1 rounded-lg border border-current/20 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => applyLayoutPreset('compact')}
                  className={`rounded-md py-1.5 font-semibold cursor-pointer ${
                    appearance.layoutMode === 'compact'
                      ? 'bg-[#00A859] text-white'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  স্পেস ছাড়া (উপর থেকে)
                </button>
                <button
                  type="button"
                  onClick={() => applyLayoutPreset('classic')}
                  className={`rounded-md py-1.5 font-semibold cursor-pointer ${
                    appearance.layoutMode === 'classic'
                      ? 'bg-[#00A859] text-white'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  আগের মতো (মাঝখানে)
                </button>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span>উপরের শিরোনাম বার</span>
                <button
                  type="button"
                  onClick={() => updateAppearance('showHeaderInfo', !appearance.showHeaderInfo)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    appearance.showHeaderInfo
                      ? 'border-[#00A859] bg-[#00A859] text-white'
                      : 'border-current/25 opacity-80 hover:opacity-100'
                  }`}
                >
                  {appearance.showHeaderInfo ? 'দেখানো হচ্ছে' : 'লুকানো'}
                </button>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>উপর থেকে মার্জিন (বক্সের বাইরে)</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.boxMarginTopPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={220}
                  step={2}
                  value={appearance.boxMarginTopPx}
                  onChange={(e) => updateAppearance('boxMarginTopPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>ভেতরের উপরের প্যাডিং</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.boxPaddingTopPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={140}
                  step={2}
                  value={appearance.boxPaddingTopPx}
                  onChange={(e) => updateAppearance('boxPaddingTopPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>ভেতরের নিচের প্যাডিং (পেন স্পেস)</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.boxPaddingBottomPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={180}
                  step={4}
                  value={appearance.boxPaddingBottomPx}
                  onChange={(e) => updateAppearance('boxPaddingBottomPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>দুই পাশের প্যাডিং</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.boxPaddingXPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={64}
                  step={2}
                  value={appearance.boxPaddingXPx}
                  onChange={(e) => updateAppearance('boxPaddingXPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>
            </section>

            {/* 1. Background Box Controls */}
            <section className="space-y-3 border-t border-current/15 pt-3">
              <p className="text-xs font-bold text-[#00A859]">ব্যাকগ্রাউন্ড বক্স</p>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>বক্স প্রস্থ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(effectiveBoxWidthPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={340}
                  max={1200}
                  step={10}
                  value={appearance.boxWidthPx}
                  onChange={(e) => {
                    if (viewMode !== 'desktop') setViewMode('desktop');
                    updateAppearance('boxWidthPx', Number(e.target.value));
                  }}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>বক্স উচ্চতা (ন্যূনতম)</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.boxMinHeightPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={240}
                  max={820}
                  step={10}
                  value={appearance.boxMinHeightPx}
                  onChange={(e) => updateAppearance('boxMinHeightPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span>বক্স ব্যাকগ্রাউন্ড কালার</span>
                  {appearance.boxBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('boxBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      থিম ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={appearance.boxBgColor || '#122B22'}
                    onChange={(e) => updateAppearance('boxBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-current/25 bg-transparent cursor-pointer"
                    title="কাস্টম বক্স কালার"
                  />
                  {BOX_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('boxBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        appearance.boxBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-current/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* 2. Question Controls */}
            <section className="space-y-3 border-t border-current/15 pt-3">
              <p className="text-xs font-bold text-[#00A859]">প্রশ্ন সেটিংস</p>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>প্রশ্ন টেক্সট সাইজ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.questionFontSize)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={46}
                  step={1}
                  value={appearance.questionFontSize}
                  onChange={(e) => updateAppearance('questionFontSize', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>প্রশ্ন প্রস্থ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.questionWidthPct)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={5}
                  value={appearance.questionWidthPct}
                  onChange={(e) => updateAppearance('questionWidthPct', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>প্রশ্ন উচ্চতা</span>
                  <span className="tabular-nums opacity-80">
                    {appearance.questionMinHeightPx === 0
                      ? 'স্বয়ংক্রিয়'
                      : `${toBanglaDigits(appearance.questionMinHeightPx)} px`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={220}
                  step={10}
                  value={appearance.questionMinHeightPx}
                  onChange={(e) => updateAppearance('questionMinHeightPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span>প্রশ্ন টেক্সট কালার</span>
                  {appearance.questionTextColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('questionTextColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      থিম ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={appearance.questionTextColor || '#FFFFFF'}
                    onChange={(e) => updateAppearance('questionTextColor', e.target.value)}
                    className="h-7 w-9 rounded border border-current/25 bg-transparent cursor-pointer"
                    title="কাস্টম প্রশ্ন টেক্সট কালার"
                  />
                  {QUESTION_TEXT_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('questionTextColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        appearance.questionTextColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-current/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span>প্রশ্ন ব্যাকগ্রাউন্ড কালার</span>
                  {appearance.questionBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('questionBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      থিম ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={appearance.questionBgColor || '#1E293B'}
                    onChange={(e) => updateAppearance('questionBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-current/25 bg-transparent cursor-pointer"
                    title="কাস্টম প্রশ্ন ব্যাকগ্রাউন্ড কালার"
                  />
                  {QUESTION_BG_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('questionBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        appearance.questionBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-current/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* 3. Options Controls */}
            <section className="space-y-3 border-t border-current/15 pt-3">
              <p className="text-xs font-bold text-[#00A859]">অপশন সেটিংস</p>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>অপশন টেক্সট সাইজ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.optionFontSize)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={36}
                  step={1}
                  value={appearance.optionFontSize}
                  onChange={(e) => updateAppearance('optionFontSize', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>অপশন প্রস্থ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.optionWidthPct)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={5}
                  value={appearance.optionWidthPct}
                  onChange={(e) => updateAppearance('optionWidthPct', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>অপশন উচ্চতা</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(appearance.optionHeightPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={120}
                  step={4}
                  value={appearance.optionHeightPx}
                  onChange={(e) => updateAppearance('optionHeightPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <div className="space-y-1">
                <span className="text-xs block">অপশন কলাম</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-current/20 p-0.5 text-xs">
                  {(
                    [
                      { id: 'auto', label: 'স্বয়ংক্রিয়' },
                      { id: 1, label: '১ কলাম' },
                      { id: 2, label: '২ কলাম' },
                    ] as const
                  ).map((col) => (
                    <button
                      key={String(col.id)}
                      type="button"
                      onClick={() => updateAppearance('optionColumns', col.id)}
                      className={`rounded-md py-1 font-semibold cursor-pointer ${
                        appearance.optionColumns === col.id
                          ? 'bg-[#00A859] text-white'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {col.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span>অপশন ব্যাকগ্রাউন্ড কালার</span>
                  {appearance.optionBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('optionBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      থিম ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={appearance.optionBgColor || '#1E293B'}
                    onChange={(e) => updateAppearance('optionBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-current/25 bg-transparent cursor-pointer"
                    title="কাস্টম অপশন কালার"
                  />
                  {OPTION_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('optionBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        appearance.optionBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-current/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </section>
          </aside>
        )}
      </div>

      {/* Bottom Navigation Controls */}
      <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-current/15 px-5 py-2.5">
        <button
          type="button"
          disabled={safeIdx <= 0}
          onClick={() => {
            setIdx((i) => Math.max(0, i - 1));
            setRevealAnswer(false);
            setShowExp(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-4 py-2 text-sm font-bold disabled:opacity-35 cursor-pointer"
          title="পূর্ববর্তী প্রশ্ন (Left Arrow)"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>পূর্ববর্তী প্রশ্ন (←)</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold opacity-70 tabular-nums px-1">
            {toBanglaDigits(items.length ? safeIdx + 1 : 0)} / {toBanglaDigits(items.length)}
          </span>
          <button
            type="button"
            disabled={!current}
            onClick={() => setRevealAnswer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-5 py-2 text-sm font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            {revealAnswer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{revealAnswer ? 'উত্তর লুকান' : 'উত্তর দেখান (Space)'}</span>
          </button>

          {current?.snapshot.explanation && (
            <button
              type="button"
              onClick={() => setShowExp((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              <BookOpen className="h-4 w-4" />
              <span>{showExp ? 'ব্যাখ্যা লুকান' : 'ব্যাখ্যা দেখান'}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={safeIdx >= items.length - 1}
          onClick={() => {
            setIdx((i) => Math.min(items.length - 1, i + 1));
            setRevealAnswer(false);
            setShowExp(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-4 py-2 text-sm font-bold disabled:opacity-35 cursor-pointer"
          title="পরবর্তী প্রশ্ন (Right Arrow)"
        >
          <span>পরবর্তী প্রশ্ন (→)</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </footer>

      {/* Temporary Paste-Only MCQ Modal */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0D192B] text-slate-100 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-700 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold">অস্থায়ী MCQ পেস্ট (স্লাইড প্রদর্শনের জন্য)</h3>
                <p className="text-xs text-slate-400">
                  এখানে পেস্ট করা প্রশ্ন মূল প্রশ্নপত্র বা ডাটাবেসে যুক্ত হবে না — কেবল এই স্মার্টবোর্ডে দেখাবে।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-300">
                  ফরম্যাট: প্রশ্ন, ক/খ/গ/ঘ অপশন, উত্তর ও ঐচ্ছিক ব্যাখ্যা
                </span>
                <button
                  type="button"
                  onClick={() => setPasteInput(SAMPLE_TEMP_MCQ_TEXT)}
                  className="rounded-md border border-slate-600 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-slate-800 cursor-pointer"
                >
                  উদাহরণ লোড করুন
                </button>
              </div>

              <textarea
                rows={10}
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder={SAMPLE_TEMP_MCQ_TEXT}
                className="w-full rounded-xl border border-slate-700 bg-[#091220] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00A859] focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span className="tabular-nums">
                  {parsedTempPreview && parsedTempPreview.stats.total > 0
                    ? `শনাক্ত হয়েছে: ${toBanglaDigits(parsedTempPreview.stats.total)}টি প্রশ্ন (${toBanglaDigits(
                        parsedTempPreview.stats.withAnswers
                      )}টি উত্তরসহ, ${toBanglaDigits(parsedTempPreview.stats.withExplanations)}টি ব্যাখ্যাসহ)`
                    : 'এক বা একাধিক MCQ এখানে পেস্ট করুন'}
                </span>
                {tempItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTempItems([]);
                      setSourceMode('paper');
                      setIdx(0);
                      setRevealAnswer(false);
                      setShowExp(false);
                      setPasteModalOpen(false);
                    }}
                    className="text-rose-400 hover:underline cursor-pointer"
                  >
                    অস্থায়ী প্রশ্ন মুছুন
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-700 px-5 py-3.5 bg-[#091220]">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="rounded-lg border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                বাতিল
              </button>
              {tempItems.length > 0 && (
                <button
                  type="button"
                  disabled={!parsedTempPreview || parsedTempPreview.questions.length === 0}
                  onClick={() => handleLoadTempMcqs('append')}
                  className="rounded-lg border border-[#00A859] px-4 py-2 text-xs font-bold text-[#00C86B] hover:bg-[#00A859]/15 disabled:opacity-40 cursor-pointer"
                >
                  তালিকায় যোগ করুন
                </button>
              )}
              <button
                type="button"
                disabled={!parsedTempPreview || parsedTempPreview.questions.length === 0}
                onClick={() => handleLoadTempMcqs('replace')}
                className="rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                স্লাইডে দেখান
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
