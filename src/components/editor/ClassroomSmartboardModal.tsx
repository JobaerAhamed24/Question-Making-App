import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Download,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Monitor,
  MonitorPlay,
  Palette,
  PenTool,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { toBanglaDigits } from '../../lib/bn';
import { parseBulkQuestionsText } from '../../lib/bulkQuestionParser';
import { renderMathInlineHtml, stripHtmlToText } from '../../lib/richText';
import type { QuestionPaper, QuestionPaperItem } from '../../types/domain';
import { SmartboardClassRecorder } from './SmartboardClassRecorder';
import { SmartboardEpicPenDock } from './SmartboardEpicPenDock';
import { SmartboardHandCursor, type HandCursorHandle } from './SmartboardHandCursor';
import {
  exportSmartboardDeckToPdf,
  exportSmartboardDeckToPptx,
  captureSmartboardSlideCanvas,
} from './smartboardExport';
import {
  DEFAULT_APPEARANCE,
  type BoardTheme,
  type EpicPenTool,
  type PenCanvasItem,
  type SavedSmartboardWorkspace,
  type SlideAppearanceSettings,
  type SmartboardLayoutMode,
  type ViewDeviceMode,
} from './smartboardPenTypes';
import {
  drawPenCanvasItem,
  loadSmartboardWorkspace,
  saveSmartboardWorkspace,
} from './smartboardStorage';

interface ClassroomSmartboardModalProps {
  paper: QuestionPaper;
  classNameLabel: string;
  subjectLabel: string;
  onClose: () => void;
  onOpenSlides: () => void;
}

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
  const workspacePaperKey = paper.id || 'default';
  const [initialSaved] = useState<SavedSmartboardWorkspace | null>(() =>
    loadSmartboardWorkspace(workspacePaperKey)
  );

  const [idx, setIdx] = useState(() => initialSaved?.lastIdx ?? 0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [showExp, setShowExp] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(
    () => initialSaved?.boardTheme ?? 'chalk'
  );
  const [viewMode, setViewMode] = useState<ViewDeviceMode>(
    () => initialSaved?.viewMode ?? 'desktop'
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appearance, setAppearance] = useState<SlideAppearanceSettings>(
    () => initialSaved?.appearance ?? DEFAULT_APPEARANCE
  );
  const [exportIncludeAnswers, setExportIncludeAnswers] = useState<boolean>(
    () => initialSaved?.exportIncludeAnswers ?? false
  );

  const boardRootRef = useRef<HTMLDivElement>(null);
  const boardStageRef = useRef<HTMLDivElement>(null);
  const exportStageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveStrokeRef = useRef<PenCanvasItem | null>(null);
  const handCursorRef = useRef<HandCursorHandle>(null);

  // Epic Pen Floating Dock & Canvas State (ArrowLeft/ArrowRight always keep working!)
  const [dockOpen, setDockOpen] = useState(true);
  const [activeTool, setActiveTool] = useState<EpicPenTool>('pen');
  const [inkVisible, setInkVisible] = useState(true);
  const [penColor, setPenColor] = useState('#FDE047');
  const [penSize, setPenSize] = useState(4);
  const [blankSlides, setBlankSlides] = useState<Record<string, boolean>>(
    () => initialSaved?.blankSlides ?? {}
  );
  const [strokesBySlide, setStrokesBySlide] = useState<Record<string, PenCanvasItem[]>>(
    () => initialSaved?.strokesBySlide ?? {}
  );
  const [pendingText, setPendingText] = useState<{ x: number; y: number; value: string } | null>(null);

  // Temporary paste-only MCQs (persisted locally for Smartboard; NEVER written to main paper or DB)
  const [tempItems, setTempItems] = useState<QuestionPaperItem[]>(
    () => initialSaved?.tempItems ?? []
  );
  const [sourceMode, setSourceMode] = useState<'paper' | 'temp'>(() =>
    initialSaved?.sourceMode === 'temp' && (initialSaved.tempItems?.length ?? 0) > 0
      ? 'temp'
      : 'paper'
  );
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteInput, setPasteInput] = useState('');

  // Auto-save & full-deck PDF/PPTX export state
  const [autoSaveTick, setAutoSaveTick] = useState<'saved' | 'saving'>('saved');
  const [exportState, setExportState] = useState<{
    format: 'pdf' | 'pptx';
    done: number;
    total: number;
  } | null>(null);
  const [exportStageView, setExportStageView] = useState<{
    index: number;
    width: number;
    height: number;
  } | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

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
  const blankBoard = Boolean(slideDrawKey && blankSlides[slideDrawKey]);
  const currentStrokes = useMemo(
    () => (slideDrawKey ? strokesBySlide[slideDrawKey] || [] : []),
    [slideDrawKey, strokesBySlide]
  );

  const totalSavedStrokesCount = useMemo(
    () => Object.values(strokesBySlide).reduce((sum, list) => sum + list.length, 0),
    [strokesBySlide]
  );

  // Auto-save workspace (all strokes, blank scratchboards, temp MCQs, colors/layout) to localStorage
  const latestWorkspaceRef = useRef<SavedSmartboardWorkspace>({
    version: 1,
    updatedAt: new Date().toISOString(),
    strokesBySlide,
    blankSlides,
    tempItems,
    sourceMode,
    boardTheme,
    viewMode,
    lastIdx: safeIdx,
    exportIncludeAnswers,
    appearance,
  });

  latestWorkspaceRef.current = {
    version: 1,
    updatedAt: new Date().toISOString(),
    strokesBySlide,
    blankSlides,
    tempItems,
    sourceMode,
    boardTheme,
    viewMode,
    lastIdx: safeIdx,
    exportIncludeAnswers,
    appearance,
  };

  const flushAutoSave = useCallback(() => {
    saveSmartboardWorkspace(workspacePaperKey, latestWorkspaceRef.current);
  }, [workspacePaperKey]);

  useEffect(() => {
    setAutoSaveTick('saving');
    const timer = window.setTimeout(() => {
      flushAutoSave();
      setAutoSaveTick('saved');
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    strokesBySlide,
    blankSlides,
    tempItems,
    sourceMode,
    boardTheme,
    viewMode,
    safeIdx,
    exportIncludeAnswers,
    appearance,
    flushAutoSave,
  ]);

  useEffect(() => {
    const onUnload = () => flushAutoSave();
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      flushAutoSave();
    };
  }, [flushAutoSave]);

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
        drawPenCanvasItem(ctx, s, rect.width, rect.height);
      }
      if (extraLiveStroke) {
        drawPenCanvasItem(ctx, extraLiveStroke, rect.width, rect.height);
      }
    },
    [currentStrokes, inkVisible]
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

  const handleClearAllDrawings = useCallback(() => {
    setStrokesBySlide({});
    setBlankSlides({});
  }, []);

  const stageBgHex =
    boardTheme === 'chalk' ? '#0F241D' : boardTheme === 'navy' ? '#09172E' : '#F8FAFC';

  const handleCaptureSnapshot = useCallback(async () => {
    const stage = boardStageRef.current;
    if (!stage) return;
    try {
      const canvas = await captureSmartboardSlideCanvas({
        stageEl: stage,
        strokes: inkVisible ? currentStrokes : [],
        backgroundColor: stageBgHex,
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `smartboard-slide-${safeIdx + 1}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      setExportFeedback({
        type: 'error',
        message: 'বর্তমান স্লাইডের PNG সংরক্ষণ করা যায়নি।',
      });
    }
  }, [currentStrokes, inkVisible, safeIdx, stageBgHex]);

  const handleExportAllSlides = useCallback(
    async (format: 'pdf' | 'pptx') => {
      if (exportState || items.length === 0) return;
      flushAutoSave();
      setExportFeedback(null);

      const stageRect = boardStageRef.current?.getBoundingClientRect();
      const exportW = Math.max(960, Math.round(stageRect?.width || 1280));
      const exportH = Math.max(540, Math.round(stageRect?.height || 720));

      setExportState({ format, done: 0, total: items.length });

      const prepareSlideElement = async (index: number): Promise<HTMLElement | null> => {
        flushSync(() => {
          setExportStageView({ index, width: exportW, height: exportH });
        });
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        });
        return exportStageRef.current;
      };

      const deckTitle =
        activeSource === 'temp'
          ? 'smartboard-mcq-slides'
          : stripHtmlToText(paper.title) || stripHtmlToText(subjectLabel) || 'smartboard-slides';

      try {
        if (format === 'pdf') {
          await exportSmartboardDeckToPdf({
            items,
            activeSource,
            strokesBySlide,
            stageBgHex,
            baseFilename: deckTitle,
            presentationTitle: deckTitle,
            authorName: stripHtmlToText(paper.schoolName) || 'QuestionBank',
            prepareSlideElement,
            onProgress: (done, total) => setExportState({ format, done, total }),
          });
        } else {
          await exportSmartboardDeckToPptx({
            items,
            activeSource,
            strokesBySlide,
            stageBgHex,
            baseFilename: deckTitle,
            presentationTitle: deckTitle,
            authorName: stripHtmlToText(paper.schoolName) || 'QuestionBank',
            prepareSlideElement,
            onProgress: (done, total) => setExportState({ format, done, total }),
          });
        }
        setExportFeedback({
          type: 'success',
          message: `মোট ${toBanglaDigits(items.length)}টি স্লাইড (আঁকা ও সমাধানসহ) হাই-কোয়ালিটি ${format.toUpperCase()} হিসেবে ডাউনলোড হয়েছে।`,
        });
      } catch (err) {
        setExportFeedback({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : `${format.toUpperCase()} তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।`,
        });
      } finally {
        setExportStageView(null);
        setExportState(null);
      }
    },
    [
      activeSource,
      exportState,
      flushAutoSave,
      items,
      paper.schoolName,
      paper.title,
      stageBgHex,
      strokesBySlide,
      subjectLabel,
    ]
  );

  useEffect(() => {
    if (!exportFeedback) return;
    const t = window.setTimeout(() => setExportFeedback(null), 4500);
    return () => window.clearTimeout(t);
  }, [exportFeedback]);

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

  const renderSlideBox = (
    item: QuestionPaperItem,
    slideIndex: number,
    showAns: boolean,
    showExplanation: boolean
  ) => (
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
      {item.snapshot.stimulus && (
        <div
          className="rounded-xl border border-current/15 bg-current/5 p-3.5 leading-relaxed"
          style={{
            fontSize: `${Math.max(13, Math.round(appearance.questionFontSize * 0.85))}px`,
            width: `${appearance.questionWidthPct}%`,
          }}
          dangerouslySetInnerHTML={{
            __html: renderMathInlineHtml(item.snapshot.stimulus),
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
          {item.customNumber ||
            formatSlideNumber(slideIndex, item.snapshot.language === 'en')}
          .
        </span>
        <div
          className="whitespace-pre-line min-w-0 break-words"
          dangerouslySetInnerHTML={{
            __html: renderMathInlineHtml(item.snapshot.prompt),
          }}
        />
      </div>

      {item.snapshot.imageUrl && (
        <img
          src={item.snapshot.imageUrl}
          alt="প্রশ্নের চিত্র"
          className="max-h-56 rounded-xl border border-current/20 bg-white p-2 object-contain self-start"
        />
      )}

      {/* MCQ Options */}
      {item.snapshot.options && item.snapshot.options.length > 0 && (
        <div
          className={`grid gap-3 ${
            effectiveColumns === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          }`}
          style={{
            fontSize: `${appearance.optionFontSize}px`,
            width: `${appearance.optionWidthPct}%`,
          }}
        >
          {item.snapshot.options.map((opt) => {
            const isRight = showAns && opt.isCorrect;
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
      {showAns &&
        (!item.snapshot.options || item.snapshot.options.length === 0) &&
        item.snapshot.correctAnswerText && (
          <div className="rounded-xl border border-[#00A859]/50 bg-[#00A859]/15 px-4 py-3 text-base">
            <span className="font-bold text-[#00C86B]">উত্তর: </span>
            <span
              className="font-bold text-[#00C86B]"
              dangerouslySetInnerHTML={{
                __html: renderMathInlineHtml(item.snapshot.correctAnswerText),
              }}
            />
          </div>
        )}

      {/* Explanation Box */}
      {showExplanation && item.snapshot.explanation && (
        <div className="rounded-xl border border-[#00A859]/45 bg-[#00A859]/12 px-4 py-3 text-sm sm:text-base leading-relaxed">
          <span className="font-bold text-[#00C86B]">ব্যাখ্যা: </span>
          <span
            className="whitespace-pre-line"
            dangerouslySetInnerHTML={{
              __html: renderMathInlineHtml(item.snapshot.explanation),
            }}
          />
        </div>
      )}
    </div>
  );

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

          {/* 4K Screen + Voice Class Recorder */}
          <SmartboardClassRecorder
            classTitle={stripHtmlToText(paper.title)}
            boardStageRef={boardStageRef}
            penCanvasRef={canvasRef}
            boardBgHex={stageBgHex}
            slideKey={`${slideDrawKey}|${revealAnswer}|${showExp}|${boardTheme}|${blankBoard}|${viewMode}|${appearance.questionFontSize}|${appearance.optionFontSize}|${appearance.boxMarginTopPx}`}
          />

          {/* All-Slides High-Quality PDF & PPTX Export + Auto-save Status */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-current/20 p-0.5 text-xs">
            <button
              type="button"
              disabled={Boolean(exportState) || items.length === 0}
              onClick={() => handleExportAllSlides('pdf')}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 font-bold text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
              title="সব স্লাইড (আঁকা ও সমাধানসহ) হাই-কোয়ালিটি PDF হিসেবে ডাউনলোড করুন"
            >
              {exportState?.format === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {exportState?.format === 'pdf'
                  ? `PDF (${toBanglaDigits(exportState.done)}/${toBanglaDigits(exportState.total)})`
                  : 'সব স্লাইড PDF'}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(exportState) || items.length === 0}
              onClick={() => handleExportAllSlides('pptx')}
              className="inline-flex items-center gap-1 rounded-md bg-[#00A8D8] hover:bg-[#0090BA] px-2.5 py-1 font-bold text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
              title="সব স্লাইড (আঁকা ও সমাধানসহ) হাই-কোয়ালিটি PPTX (PowerPoint) হিসেবে ডাউনলোড করুন"
            >
              {exportState?.format === 'pptx' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {exportState?.format === 'pptx'
                  ? `PPTX (${toBanglaDigits(exportState.done)}/${toBanglaDigits(exportState.total)})`
                  : 'সব স্লাইড PPTX'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExportIncludeAnswers((v) => !v)}
              title="PDF ও PPTX ডাউনলোডে সঠিক উত্তর ও ব্যাখ্যা অন্তর্ভুক্ত করুন"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                exportIncludeAnswers
                  ? 'bg-[#00A859] text-white'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {exportIncludeAnswers && <Check className="h-3 w-3 shrink-0" />}
              <span>উত্তরসহ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSlides}
            className="rounded-lg border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            স্লাইড মেকারে নিন
          </button>

          <button
            type="button"
            onClick={() => {
              flushAutoSave();
              onClose();
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
          >
            <X className="h-4 w-4 shrink-0" />
            <span>বন্ধ করুন</span>
          </button>
        </div>
      </header>

      {/* Export Feedback Banner */}
      {exportFeedback && (
        <div
          className={`px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2 border-b ${
            exportFeedback.type === 'error'
              ? 'bg-rose-600/20 border-rose-500/40 text-rose-200'
              : 'bg-emerald-600/20 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <span>{exportFeedback.message}</span>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
            aria-label="বার্তা বন্ধ করুন"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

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
            if (!slideDrawKey) return;
            setBlankSlides((prev) => ({
              ...prev,
              [slideDrawKey]: !prev[slideDrawKey],
            }));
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

            {/* Full-Board Built-in Epic Pen Ink Layer (skipped during DOM capture & composited cleanly) */}
            <canvas
              ref={canvasRef}
              data-export-skip="true"
              onPointerEnter={(e) => {
                if (activeTool !== 'cursor' && activeTool !== 'text' && e.pointerType !== 'touch') {
                  handCursorRef.current?.move(e.clientX, e.clientY);
                }
              }}
              onPointerDown={(e) => {
                if (activeTool === 'cursor' || !boardStageRef.current || !slideDrawKey) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                if (activeTool !== 'text' && e.pointerType !== 'touch') {
                  handCursorRef.current?.move(e.clientX, e.clientY);
                  handCursorRef.current?.setPressed(true);
                }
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
                if (activeTool !== 'cursor' && activeTool !== 'text' && e.pointerType !== 'touch') {
                  handCursorRef.current?.move(e.clientX, e.clientY);
                }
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
                handCursorRef.current?.setPressed(false);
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
              onPointerLeave={() => {
                handCursorRef.current?.hide();
              }}
              onPointerCancel={() => {
                handCursorRef.current?.setPressed(false);
                handCursorRef.current?.hide();
                liveStrokeRef.current = null;
                redrawSlideCanvas();
              }}
              className={`absolute inset-0 z-20 h-full w-full ${
                activeTool !== 'cursor'
                  ? `pointer-events-auto touch-none ${
                      activeTool === 'text' ? 'cursor-text' : 'cursor-none'
                    }`
                  : 'pointer-events-none'
              }`}
            />

            <SmartboardHandCursor
              ref={handCursorRef}
              activeTool={activeTool}
              color={penColor}
              size={penSize}
            />

            {/* Inline Floating Text Entry for Text Tool */}
            {pendingText && (
              <input
                type="text"
                autoFocus
                data-export-skip="true"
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
              renderSlideBox(current, safeIdx, revealAnswer, showExp)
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

            {/* 4. Export & Saved Art Controls */}
            <section className="space-y-3 border-t border-current/15 pt-3">
              <p className="text-xs font-bold text-[#00A859]">এক্সপোর্ট ও সংরক্ষিত আর্ট</p>
              <div className="flex items-center justify-between text-xs gap-2">
                <span>PDF / PPTX এ উত্তর ও ব্যাখ্যা দেখান</span>
                <button
                  type="button"
                  onClick={() => setExportIncludeAnswers((v) => !v)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    exportIncludeAnswers
                      ? 'border-[#00A859] bg-[#00A859] text-white'
                      : 'border-current/25 opacity-80 hover:opacity-100'
                  }`}
                >
                  {exportIncludeAnswers ? 'হ্যাঁ (উত্তরসহ)' : 'না (প্রশ্ন+আর্ট)'}
                </button>
              </div>
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="opacity-80 tabular-nums">
                  মোট সংরক্ষিত আঁকা: {toBanglaDigits(totalSavedStrokesCount)}টি
                </span>
                {totalSavedStrokesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllDrawings}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 px-2 py-1 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>সব স্লাইডের আঁকা মুছুন</span>
                  </button>
                )}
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
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400/90 tabular-nums"
            title="বোর্ডের ওপর আঁকা ও সমাধান স্বয়ংক্রিয়ভাবে ব্রাউজারে সেভ থাকে"
          >
            <Check className="h-3 w-3 shrink-0" />
            <span>
              {autoSaveTick === 'saving'
                ? 'সেভ হচ্ছে...'
                : totalSavedStrokesCount > 0
                  ? `অটো-সেভড (${toBanglaDigits(totalSavedStrokesCount)})`
                  : 'অটো-সেভ চালু'}
            </span>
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
                      setStrokesBySlide((prev) =>
                        Object.fromEntries(
                          Object.entries(prev).filter(([k]) => !k.startsWith('temp:'))
                        )
                      );
                      setBlankSlides((prev) =>
                        Object.fromEntries(
                          Object.entries(prev).filter(([k]) => !k.startsWith('temp:'))
                        )
                      );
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

      {/* Offscreen High-DPI Slide Stage for All-Slide PDF & PPTX Export */}
      {exportStageView && items[exportStageView.index] && (() => {
        const exportIdx = exportStageView.index;
        const exportItem = items[exportIdx];
        const exportKey = `${activeSource}:${exportItem.id || exportIdx}`;
        const exportIsBlank = Boolean(blankSlides[exportKey]);
        return (
          <div
            aria-hidden="true"
            className="pointer-events-none"
            style={{
              position: 'fixed',
              left: '-100000px',
              top: 0,
              width: `${exportStageView.width}px`,
              zIndex: -1,
            }}
          >
            <div
              ref={exportStageRef}
              style={{
                width: `${exportStageView.width}px`,
                minHeight: `${exportStageView.height}px`,
              }}
              className={`relative flex justify-center px-3 sm:px-5 font-bangla ${themeBg} ${
                appearance.layoutMode === 'classic' ? 'items-center py-6' : 'items-start pt-0 pb-3'
              }`}
            >
              {exportIsBlank && (
                <div className={`absolute inset-0 z-[15] ${themeBg}`} />
              )}
              {renderSlideBox(
                exportItem,
                exportIdx,
                exportIncludeAnswers,
                exportIncludeAnswers
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
