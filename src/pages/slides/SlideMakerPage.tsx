import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  BadgePlus,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  MousePointer2,
  Palette,
  PanelLeft,
  PanelRight,
  Pencil,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Shapes,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { SmartboardClassRecorder } from '../../components/editor/SmartboardClassRecorder';
import { SmartboardEpicPenDock } from '../../components/editor/SmartboardEpicPenDock';
import { SmartboardHandCursor, type HandCursorHandle } from '../../components/editor/SmartboardHandCursor';
import {
  captureSmartboardSlideCanvas,
  exportGenericDeckToPdf,
  exportGenericDeckToPptx,
} from '../../components/editor/smartboardExport';
import {
  BOX_COLOR_SWATCHES,
  DEFAULT_APPEARANCE,
  OPTION_COLOR_SWATCHES,
  QUESTION_BG_COLOR_SWATCHES,
  QUESTION_TEXT_COLOR_SWATCHES,
  type EpicPenTool,
  type PenCanvasItem,
  type SavedSlideMakerWorkspace,
  type SlideAppearanceSettings,
  type SmartboardLayoutMode,
  type ViewDeviceMode,
} from '../../components/editor/smartboardPenTypes';
import {
  drawPenCanvasItem,
  loadSlideMakerWorkspace,
  saveSlideMakerWorkspace,
} from '../../components/editor/smartboardStorage';
import {
  CANONICAL_SLIDE_DIMENSIONS,
  getSlideAspectClass,
  isLightHexColor,
  ScaledSlideFrame,
  SlideCanvasView,
} from '../../components/slides/SlideCanvasRenderer';
import { Button, Card, FormField, Input, Select, Textarea } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { toBanglaDigits } from '../../lib/bn';
import { parseBulkQuestionsText } from '../../lib/bulkQuestionParser';
import { stripHtmlToText } from '../../lib/richText';
import { platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import {
  autoColorizeSlides,
  createDefaultDeckConfig,
  createPresetLogoSvg,
  exportDeckToPptx,
  generateSlidesFromMcqs,
  generateSlidesFromRandomText,
  getSampleMcqs12,
  getSampleRawMcqText12,
  parseMcqTextToItems,
  SLIDE_COLORFUL_PALETTE,
  SLIDE_FONT_OPTIONS,
  SLIDE_TEMPLATES,
  slideService,
} from '../../services/slideService';
import type {
  AnswerRevealMode,
  SlideAspectRatio,
  SlideBackgroundStyle,
  SlideBlockTransform,
  SlideCanvasElement,
  SlideDeck,
  SlideDeckConfig,
  SlideItem,
  SlideMcqInput,
} from '../../types/domain';

const SMARTBOARD_THEME_PRESETS = [
  { id: 'chalk', label: 'চকবোর্ড', bg: '#0F241D', text: '#F5FAF6', accent: '#00A859' },
  { id: 'navy', label: 'ডার্ক নেভি', bg: '#09172E', text: '#F8FAFC', accent: '#56B4E9' },
  { id: 'white', label: 'হোয়াইটবোর্ড', bg: '#F8FAFC', text: '#0F172A', accent: '#1D4ED8' },
] as const;

const SAMPLE_RANDOM_NOTES = `# বাংলাদেশের প্রাকৃতিক সম্পদ ও শিল্প রসায়ন

টপিক: প্রাকৃতিক গ্যাস ও জ্বালানি
বাংলাদেশের প্রাকৃতিক গ্যাসের প্রধান উপাদান হলো মিথেন (CH₄), যা প্রায় ৯৬%।
প্রধান গ্যাসক্ষেত্র: তিতাস (ব্রাহ্মণবাড়িয়া) বাংলাদেশের বৃহত্তম গ্যাসক্ষেত্র।
বিদ্যুৎ উৎপাদন: প্রাকৃতিক গ্যাসের প্রায় ৫৫% বিদ্যুৎ উৎপাদনে ব্যবহৃত হয়।
CNG ও LPG: CNG তে মিথেন ও LPG সিলিন্ডারে প্রোপেন ও বিউটেনের মিশ্রণ থাকে।

❖ প্রাকৃতিক গ্যাসের প্রধান উপাদান কোনটি? [রা. বো. ২৪; চ. বো. ১৬]
a) N₂
b) O₂
c) H₂
d) CH₄
উত্তর: d
ব্যাখ্যা: প্রাকৃতিক গ্যাসে ৯৫-৯৯% পর্যন্ত মিথেন (CH₄) থাকে।`;

function parseSmartMcqPaste(rawText: string): SlideMcqInput[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    const jsonParsed = parseMcqTextToItems(trimmed);
    if (jsonParsed.length > 0) return jsonParsed;
  }

  const bulk = parseBulkQuestionsText(trimmed, {
    preferredType: 'auto',
    languageMode: 'auto',
    difficulty: 'medium',
    defaultMarks: 1,
  });

  if (bulk.questions.length > 0) {
    const mapped = bulk.questions
      .filter((q) => (q.options && q.options.length > 0) || q.prompt.trim().length > 0)
      .map((q, idx) => ({
        id: `mcq-paste-${Date.now().toString(36)}-${idx}`,
        prompt: q.stimulus ? `${q.stimulus}\n${q.prompt}` : q.prompt,
        options:
          q.options && q.options.length > 0
            ? q.options.map((o) => ({
                label: o.label,
                text: o.text,
                isCorrect: o.isCorrect,
              }))
            : [],
        explanation: q.explanation,
      }));
    if (mapped.length > 0) return mapped;
  }

  return parseMcqTextToItems(trimmed);
}

export function SlideMakerPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const { classes, subjects } = questionBankService.getAcademicCatalogue();

  const [initialSaved] = useState<SavedSlideMakerWorkspace | null>(() => loadSlideMakerWorkspace());

  const [config, setConfig] = useState<SlideDeckConfig>(
    () => initialSaved?.config ?? createDefaultDeckConfig()
  );
  const [sourceMcqs, setSourceMcqs] = useState<SlideMcqInput[]>(
    () => initialSaved?.sourceMcqs ?? getSampleMcqs12()
  );
  const [slides, setSlides] = useState<SlideItem[]>(() =>
    initialSaved?.slides && initialSaved.slides.length > 0
      ? initialSaved.slides
      : generateSlidesFromMcqs(
          initialSaved?.sourceMcqs ?? getSampleMcqs12(),
          initialSaved?.config ?? createDefaultDeckConfig()
        )
  );
  const [tempMcqs, setTempMcqs] = useState<SlideMcqInput[]>(() => initialSaved?.tempMcqs ?? []);
  const [sourceMode, setSourceMode] = useState<'main' | 'temp'>(() =>
    initialSaved?.sourceMode === 'temp' && (initialSaved.tempMcqs?.length ?? 0) > 0
      ? 'temp'
      : 'main'
  );
  const [activeIndex, setActiveIndex] = useState(() => initialSaved?.activeIndex ?? 0);
  const [rightTab, setRightTab] = useState<'design' | 'board' | 'edit'>('design');
  const [deckId] = useState(() => `deck-${Date.now()}`);

  // Smartboard appearance (applied inside Fullscreen Slide/Smartboard mode + Export)
  const [smartAppearance, setSmartAppearance] = useState<SlideAppearanceSettings>(
    () =>
      initialSaved?.smartAppearance ?? {
        ...DEFAULT_APPEARANCE,
        layoutMode: 'compact',
        showHeaderInfo: true,
        boxMinHeightPx: 0,
        boxMarginTopPx: 0,
        boxPaddingTopPx: 14,
        boxPaddingBottomPx: 20,
        boxPaddingXPx: 24,
        questionFontSize: 22,
        optionFontSize: 18,
      }
  );
  const [viewMode, setViewMode] = useState<ViewDeviceMode>(() => initialSaved?.viewMode ?? 'desktop');
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [showExp, setShowExp] = useState(false);

  // Illustrator Freeform Studio Mode & Single Sidebar Side
  const [sidebarSide, setSidebarSide] = useState<'left' | 'right'>('right');
  const [illustratorMode, setIllustratorMode] = useState(true);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const logoUploadRef = useRef<{ target: 'left' | 'right' | 'watermark' | 'element' }>({
    target: 'element',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Smartboard Fullscreen Presentation, Settings Drawer & Epic Pen State
  const [isPresenting, setIsPresenting] = useState(false);
  const [smartSettingsOpen, setSmartSettingsOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState<boolean>(() => initialSaved?.dockOpen ?? true);
  const [activeTool, setActiveTool] = useState<EpicPenTool>('pen');
  const [inkVisible, setInkVisible] = useState(true);
  const [penColor, setPenColor] = useState('#FDE047');
  const [penSize, setPenSize] = useState(4);
  const [strokesBySlide, setStrokesBySlide] = useState<Record<string, PenCanvasItem[]>>(
    () => initialSaved?.strokesBySlide ?? {}
  );
  const [blankSlides, setBlankSlides] = useState<Record<string, boolean>>(
    () => initialSaved?.blankSlides ?? {}
  );
  const [pendingText, setPendingText] = useState<{ x: number; y: number; value: string } | null>(
    null
  );

  // Export & Auto-Save State
  const [exportIncludeAnswers, setExportIncludeAnswers] = useState<boolean>(
    () => initialSaved?.exportIncludeAnswers ?? false
  );
  const [pptxRenderMode, setPptxRenderMode] = useState<'hq-visual' | 'editable'>(
    () => initialSaved?.pptxRenderMode ?? 'hq-visual'
  );
  const [exportState, setExportState] = useState<{
    format: 'pdf' | 'pptx';
    done: number;
    total: number;
  } | null>(null);
  const [exportStageIndex, setExportStageIndex] = useState<number | null>(null);

  // Import / Random Text Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMode, setImportMode] = useState<'random' | 'paste' | 'bank' | 'papers'>('random');
  const [randomInputText, setRandomInputText] = useState(() => SAMPLE_RANDOM_NOTES);
  const [rawMcqText, setRawMcqText] = useState(() => getSampleRawMcqText12());
  const [bankClassId, setBankClassId] = useState('');
  const [bankSubjectId, setBankSubjectId] = useState('');
  const [bankLimit, setBankLimit] = useState(12);

  // Stage & Canvas Refs (separated cleanly between Studio preview & Presenter Smartboard)
  const studioRootRef = useRef<HTMLDivElement>(null);
  const studioStageRef = useRef<HTMLDivElement>(null);
  const studioCanvasRef = useRef<HTMLCanvasElement>(null);
  const presenterStageRef = useRef<HTMLDivElement>(null);
  const presenterCanvasRef = useRef<HTMLCanvasElement>(null);
  const exportStageRef = useRef<HTMLDivElement>(null);
  const liveStrokeRef = useRef<PenCanvasItem | null>(null);
  const handCursorRef = useRef<HandCursorHandle>(null);

  const activeSource: 'main' | 'temp' =
    sourceMode === 'temp' && tempMcqs.length > 0 ? 'temp' : 'main';
  const tempSlides = useMemo(
    () => (tempMcqs.length > 0 ? generateSlidesFromMcqs(tempMcqs, config) : []),
    [config, tempMcqs]
  );
  const displayedSlides = activeSource === 'temp' ? tempSlides : slides;
  const safeIndex =
    displayedSlides.length === 0 ? 0 : Math.max(0, Math.min(activeIndex, displayedSlides.length - 1));
  const activeSlide = displayedSlides[safeIndex] ?? displayedSlides[0];
  const slideDrawKey = activeSlide ? `${activeSource}:${activeSlide.id}` : '';
  const blankBoard = Boolean(slideDrawKey && blankSlides[slideDrawKey]);
  const currentStrokes = useMemo(
    () => (slideDrawKey ? strokesBySlide[slideDrawKey] || [] : []),
    [slideDrawKey, strokesBySlide]
  );

  const selectedElement = useMemo(
    () => activeSlide?.elements?.find((el) => el.id === selectedElId) || null,
    [activeSlide, selectedElId]
  );

  const totalSavedStrokesCount = useMemo(
    () => Object.values(strokesBySlide).reduce((sum, list) => sum + list.length, 0),
    [strokesBySlide]
  );

  const parsedPreview = useMemo(() => parseSmartMcqPaste(rawMcqText), [rawMcqText]);
  const randomPreviewSlides = useMemo(
    () => generateSlidesFromRandomText(randomInputText, config),
    [config, randomInputText]
  );

  const savedPapersList = useMemo(
    () => platformService.listStudioPapers(user?.id),
    [showImportModal, user?.id]
  );

  // Auto-Save Workspace to localStorage
  const latestWorkspaceRef = useRef<SavedSlideMakerWorkspace>({
    version: 1,
    updatedAt: new Date().toISOString(),
    config,
    sourceMcqs,
    slides,
    activeIndex: safeIndex,
    smartAppearance,
    viewMode,
    strokesBySlide,
    blankSlides,
    exportIncludeAnswers,
    pptxRenderMode,
    tempMcqs,
    sourceMode: activeSource,
    dockOpen,
  });

  latestWorkspaceRef.current = {
    version: 1,
    updatedAt: new Date().toISOString(),
    config,
    sourceMcqs,
    slides,
    activeIndex: safeIndex,
    smartAppearance,
    viewMode,
    strokesBySlide,
    blankSlides,
    exportIncludeAnswers,
    pptxRenderMode,
    tempMcqs,
    sourceMode: activeSource,
    dockOpen,
  };

  const flushAutoSave = useCallback(() => {
    saveSlideMakerWorkspace(latestWorkspaceRef.current);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      flushAutoSave();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    config,
    sourceMcqs,
    slides,
    safeIndex,
    smartAppearance,
    viewMode,
    strokesBySlide,
    blankSlides,
    exportIncludeAnswers,
    pptxRenderMode,
    tempMcqs,
    activeSource,
    dockOpen,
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

  const paintTargetCanvas = useCallback(
    (
      canvas: HTMLCanvasElement | null,
      stage: HTMLDivElement | null,
      extraLiveStroke?: PenCanvasItem | null
    ) => {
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

  const redrawActiveCanvas = useCallback(
    (extraLiveStroke?: PenCanvasItem | null) => {
      if (isPresenting) {
        paintTargetCanvas(presenterCanvasRef.current, presenterStageRef.current, extraLiveStroke);
      } else {
        paintTargetCanvas(studioCanvasRef.current, studioStageRef.current, null);
      }
    },
    [isPresenting, paintTargetCanvas]
  );

  useEffect(() => {
    redrawActiveCanvas();
  }, [redrawActiveCanvas, smartAppearance, viewMode, safeIndex, isPresenting, config.aspectRatio]);

  useEffect(() => {
    const stage = isPresenting ? presenterStageRef.current : studioStageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => redrawActiveCanvas(liveStrokeRef.current));
    ro.observe(stage);
    return () => ro.disconnect();
  }, [redrawActiveCanvas, isPresenting]);

  const reclaimBoardFocus = useCallback(() => {
    if (showImportModal || pendingText) return;
    const activeEl = document.activeElement as HTMLElement | null;
    const tag = activeEl?.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
    try {
      window.focus();
    } catch {
      // ignore cross-origin restriction
    }
    studioRootRef.current?.focus({ preventScroll: true });
  }, [pendingText, showImportModal]);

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
    pushToast({ title: 'সব স্লাইডের আঁকা ও খালি বোর্ড মুছে ফেলা হয়েছে', variant: 'info' });
  }, [pushToast]);

  const goToSlide = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, displayedSlides.length - 1), nextIdx));
      setActiveIndex(clamped);
      setRevealAnswer(false);
      setShowExp(false);
      setSelectedElId(null);
    },
    [displayedSlides.length]
  );

  // Capture-phase keyboard hotkeys (works across Slide Maker + Fullscreen Smartboard)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      const inputType =
        tag === 'INPUT' ? ((targetEl as HTMLInputElement).type || 'text').toLowerCase() : '';
      const isTextInput =
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(targetEl?.isContentEditable) ||
        (tag === 'INPUT' &&
          !['range', 'color', 'checkbox', 'radio', 'button', 'submit'].includes(inputType));

      if (e.key === 'Escape') {
        if (pendingText) {
          e.preventDefault();
          setPendingText(null);
          return;
        }
        if (showImportModal) {
          e.preventDefault();
          setShowImportModal(false);
          return;
        }
        if (selectedElId) {
          e.preventDefault();
          setSelectedElId(null);
          return;
        }
        if (smartSettingsOpen) {
          e.preventDefault();
          setSmartSettingsOpen(false);
          return;
        }
        if (isPresenting) {
          e.preventDefault();
          if (activeTool !== 'cursor') {
            setActiveTool('cursor');
          } else {
            setIsPresenting(false);
          }
          return;
        }
      }

      if (showImportModal || isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && isPresenting) {
        e.preventDefault();
        e.stopPropagation();
        handleUndoStroke();
        return;
      }

      if (!isPresenting && selectedElId && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        e.stopPropagation();
        if (selectedElId.startsWith('block:')) {
          duplicateBlockTarget(selectedElId);
        } else {
          duplicateCanvasElement(selectedElId);
        }
        return;
      }

      if (!isPresenting && selectedElId && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        e.stopPropagation();
        if (selectedElId.startsWith('block:')) {
          deleteBlockTarget(selectedElId);
        } else {
          deleteCanvasElement(selectedElId);
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        e.stopPropagation();
        goToSlide(safeIndex + 1);
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        e.stopPropagation();
        goToSlide(safeIndex - 1);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (activeSlide && (activeSlide.kind === 'question' || activeSlide.kind === 'custom')) {
          setRevealAnswer((v) => !v);
        } else {
          goToSlide(safeIndex + 1);
        }
        return;
      }

      if (isPresenting) {
        const lower = e.key.toLowerCase();
        if (lower === 'h') setInkVisible((v) => !v);
        else if (lower === '1') setActiveTool('cursor');
        else if (lower === '2') setActiveTool('pen');
        else if (lower === '3') setActiveTool('highlighter');
        else if (lower === 'e') setActiveTool('eraser');
        else if (lower === 't') setActiveTool('text');
      }
    };

    window.addEventListener('keydown', onKey, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [
    activeSlide,
    activeTool,
    goToSlide,
    handleUndoStroke,
    isPresenting,
    pendingText,
    safeIndex,
    selectedElId,
    showImportModal,
    smartSettingsOpen,
  ]);

  const regenerateFromMcqs = (nextMcqs: SlideMcqInput[], nextConfig: SlideDeckConfig) => {
    const built = generateSlidesFromMcqs(nextMcqs, nextConfig);
    setSourceMcqs(nextMcqs);
    setSlides(built);
    setSourceMode('main');
    setActiveIndex(0);
    setRevealAnswer(false);
    setShowExp(false);
  };

  const applyConfigUpdate = (patch: Partial<SlideDeckConfig>, rebuildSlides = false) => {
    const next = { ...config, ...patch };
    setConfig(next);
    if (rebuildSlides) {
      const rebuilt = generateSlidesFromMcqs(sourceMcqs, next);
      setSlides(rebuilt);
      setActiveIndex((idx) => Math.min(idx, Math.max(0, rebuilt.length - 1)));
    }
  };

  const handleApplyTemplate = (templateId: SlideDeckConfig['templateId']) => {
    const tpl = SLIDE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    applyConfigUpdate({
      templateId: tpl.id,
      customBgColor: tpl.bgColor,
      customTextColor: tpl.textColor,
      customAccentColor: tpl.accentColor,
      fontFamily: tpl.fontFamily,
      backgroundStyle: tpl.backgroundStyle,
      showTopHeaderRibbon: tpl.showTopHeaderRibbon,
      showQuestionFrame: tpl.showQuestionFrame,
      optionsRightColumn: tpl.optionsRightColumn,
    });
    setSmartAppearance((prev) => ({
      ...prev,
      boxBgColor: '',
      questionTextColor: '',
      questionBgColor: '',
      optionBgColor: '',
    }));
  };

  const handleApplySmartPreset = (presetId: (typeof SMARTBOARD_THEME_PRESETS)[number]['id']) => {
    const preset = SMARTBOARD_THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    applyConfigUpdate({
      customBgColor: preset.bg,
      customTextColor: preset.text,
      customAccentColor: preset.accent,
    });
    setSmartAppearance((prev) => ({
      ...prev,
      boxBgColor: '',
      questionTextColor: '',
      questionBgColor: '',
      optionBgColor: '',
    }));
  };

  const updateAppearance = <K extends keyof SlideAppearanceSettings>(
    key: K,
    val: SlideAppearanceSettings[K]
  ) => {
    setSmartAppearance((prev) => ({ ...prev, [key]: val }));
  };

  const applyLayoutPreset = (mode: SmartboardLayoutMode) => {
    if (mode === 'classic') {
      setSmartAppearance((prev) => ({
        ...prev,
        layoutMode: 'classic',
        showHeaderInfo: true,
        boxMarginTopPx: 0,
        boxPaddingTopPx: 24,
        boxPaddingBottomPx: 24,
        boxPaddingXPx: 28,
        boxMinHeightPx: 0,
      }));
    } else {
      setSmartAppearance((prev) => ({
        ...prev,
        layoutMode: 'compact',
        showHeaderInfo: false,
        boxMarginTopPx: 4,
        boxPaddingTopPx: 14,
        boxPaddingBottomPx: 40,
        boxPaddingXPx: 22,
        boxMinHeightPx: 0,
      }));
    }
  };

  const stepFontSizes = (delta: number) => {
    setSmartAppearance((prev) => ({
      ...prev,
      questionFontSize: Math.max(14, Math.min(46, prev.questionFontSize + delta)),
      optionFontSize: Math.max(12, Math.min(36, prev.optionFontSize + delta)),
    }));
  };

  const handleGenerateFromRandomText = (mode: 'replace' | 'append') => {
    const generated = generateSlidesFromRandomText(randomInputText, config);
    if (generated.length === 0) {
      pushToast({
        title: 'কোনো টেক্সট পাওয়া যায়নি',
        description: 'যেকোনো নোটস, পয়েন্ট বা MCQ পেস্ট করে আবার চেষ্টা করুন।',
        variant: 'error',
      });
      return;
    }
    if (mode === 'append') {
      const noTitleAppend = generated.filter((s) => s.kind !== 'title');
      const next = [...slides, ...noTitleAppend];
      setSlides(next);
      setSourceMode('main');
      setActiveIndex(slides.length);
    } else {
      setSlides(generated);
      setSourceMode('main');
      setActiveIndex(0);
    }
    setRevealAnswer(false);
    setShowExp(false);
    setShowImportModal(false);
    pushToast({
      title: 'অটো কালারফুল স্লাইড তৈরি হয়েছে',
      description: `${toBanglaDigits(generated.length)}টি স্লাইড সুন্দরভাবে সাজিয়ে দেওয়া হয়েছে।`,
      variant: 'success',
    });
  };

  const handleGenerateFromPaste = (mode: 'replace' | 'append' | 'temp') => {
    if (parsedPreview.length === 0) {
      pushToast({
        title: 'কোনো MCQ শনাক্ত করা যায়নি',
        description: 'প্রশ্ন এবং ক/খ/গ/ঘ বা A/B/C/D অপশনসহ সঠিক ফরম্যাটে লিখুন বা নমুনা লোড করুন।',
        variant: 'error',
      });
      return;
    }

    const capped = parsedPreview.slice(0, 100);
    if (mode === 'temp') {
      setTempMcqs(capped);
      setSourceMode('temp');
      setActiveIndex(0);
      setRevealAnswer(false);
      setShowExp(false);
      setShowImportModal(false);
      pushToast({
        title: 'অস্থায়ী স্লাইড প্রস্তুত',
        description: `${toBanglaDigits(capped.length)}টি MCQ অস্থায়ী স্লাইডে যুক্ত হয়েছে।`,
        variant: 'success',
      });
      return;
    }

    const nextList = mode === 'append' ? [...sourceMcqs, ...capped].slice(0, 100) : capped;
    regenerateFromMcqs(nextList, config);
    setShowImportModal(false);
    pushToast({
      title: mode === 'append' ? 'MCQ যোগ করা হয়েছে' : 'স্লাইড ডেক তৈরি হয়েছে',
      description: `মোট ${toBanglaDigits(nextList.length)}টি MCQ থেকে স্লাইড প্রস্তুত।`,
      variant: 'success',
    });
  };

  const handleImportFromBank = async () => {
    const imported = await slideService.importMcqsFromQuestionBank({
      classId: bankClassId || undefined,
      subjectId: bankSubjectId || undefined,
      limit: bankLimit,
    });
    if (imported.length === 0) {
      pushToast({
        title: 'ফিল্টার অনুযায়ী MCQ পাওয়া যায়নি',
        description: 'শ্রেণি বা বিষয় পরিবর্তন করে পুনরায় চেষ্টা করুন।',
        variant: 'warning',
      });
      return;
    }
    regenerateFromMcqs(imported, config);
    setShowImportModal(false);
    pushToast({
      title: 'প্রশ্নব্যাংক থেকে MCQ আমদানি হয়েছে',
      description: `${toBanglaDigits(imported.length)}টি প্রশ্ন স্লাইডে রূপান্তরিত হয়েছে।`,
      variant: 'success',
    });
  };

  const handleImportFromPaper = (paperId: string) => {
    const paper = savedPapersList.find((p) => p.id === paperId);
    if (!paper) return;
    const mcqs: SlideMcqInput[] = paper.items.map((item, idx) => ({
      id: `paper-${paper.id}-${item.id || idx}`,
      prompt: item.snapshot.stimulus
        ? `${item.snapshot.stimulus}\n${item.snapshot.prompt}`
        : item.snapshot.prompt,
      options: (item.snapshot.options ?? []).map((o) => ({
        label: o.label,
        text: o.text,
        isCorrect: o.isCorrect,
      })),
      explanation: item.snapshot.explanation,
    }));
    if (mcqs.length === 0) {
      pushToast({ title: 'এই প্রশ্নপত্রে কোনো প্রশ্ন নেই', variant: 'warning' });
      return;
    }
    const nextCfg: SlideDeckConfig = {
      ...config,
      title: stripHtmlToText(paper.title) || config.title,
      presenterName: stripHtmlToText(paper.schoolName) || config.presenterName,
    };
    setConfig(nextCfg);
    regenerateFromMcqs(mcqs, nextCfg);
    setShowImportModal(false);
    pushToast({
      title: 'প্রশ্নপত্র থেকে স্লাইড তৈরি হয়েছে',
      description: `${toBanglaDigits(mcqs.length)}টি প্রশ্ন স্লাইডে যুক্ত হয়েছে।`,
      variant: 'success',
    });
  };

  const updateActiveSlide = (patch: Partial<SlideItem>) => {
    if (activeSource !== 'main') return;
    setSlides((prev) => prev.map((s, idx) => (idx === safeIndex ? { ...s, ...patch } : s)));
  };

  // Illustrator Canvas Element CRUD Helpers
  const addCanvasElement = (
    kind: 'text' | 'badge' | 'boardRef' | 'shape' | 'circle' | 'divider' | 'image',
    imageUrl?: string
  ) => {
    if (activeSource !== 'main') {
      setSourceMode('main');
    }
    const id = `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const accent = activeSlide?.highlightColor || config.customAccentColor || '#38BDF8';
    let el: SlideCanvasElement;

    if (kind === 'text') {
      el = {
        id,
        type: 'text',
        xPct: 12,
        yPct: 48,
        wPct: 42,
        text: 'ডাবল-ক্লিক করে লিখুন...',
        fontSize: 30,
        fontWeight: 'bold',
        align: 'left',
        color: '#FDE047',
      };
    } else if (kind === 'badge') {
      el = {
        id,
        type: 'badge',
        xPct: 10,
        yPct: 54,
        wPct: 36,
        text: 'গুরুত্বপূর্ণ সূত্র / নোট',
        fontSize: 22,
        fontWeight: 'bold',
        align: 'center',
        color: '#FFFFFF',
        bgColor: '#0F3D46',
        borderColor: accent,
        borderWidth: 2,
        borderRadius: 12,
      };
    } else if (kind === 'boardRef') {
      el = {
        id,
        type: 'badge',
        xPct: 68,
        yPct: 24,
        wPct: 26,
        text: '[ঢা. বো. ২৪; চ. বো. ১৯]',
        fontSize: 20,
        fontWeight: 'bold',
        align: 'right',
        color: '#FACC15',
        bgColor: 'transparent',
      };
    } else if (kind === 'divider') {
      el = {
        id,
        type: 'shape',
        shapeKind: 'divider',
        xPct: 10,
        yPct: 50,
        wPct: 80,
        hPct: 2,
        bgColor: accent,
      };
    } else if (kind === 'circle') {
      el = {
        id,
        type: 'shape',
        shapeKind: 'circle',
        xPct: 18,
        yPct: 44,
        wPct: 20,
        hPct: 34,
        bgColor: 'rgba(250, 204, 21, 0.14)',
        borderColor: '#FACC15',
        borderWidth: 2,
      };
    } else if (kind === 'image') {
      el = {
        id,
        type: 'image',
        xPct: 8,
        yPct: 52,
        wPct: 18,
        hPct: 18,
        imageUrl: imageUrl || createPresetLogoSvg('flask', accent),
      };
    } else {
      el = {
        id,
        type: 'shape',
        shapeKind: 'rect',
        xPct: 12,
        yPct: 42,
        wPct: 38,
        hPct: 30,
        bgColor: 'rgba(56, 189, 248, 0.12)',
        borderColor: accent,
        borderWidth: 2,
        borderRadius: 16,
      };
    }

    const nextEls = [...(activeSlide?.elements ?? []), el];
    updateActiveSlide({ elements: nextEls });
    setIllustratorMode(true);
    setSelectedElId(id);
    setRightTab('edit');
  };

  const updateCanvasElement = (id: string, patch: Partial<SlideCanvasElement>) => {
    if (!activeSlide) return;
    const nextEls = (activeSlide.elements ?? []).map((el) =>
      el.id === id ? { ...el, ...patch } : el
    );
    updateActiveSlide({ elements: nextEls });
  };

  const reorderCanvasElement = (id: string, dir: 'up' | 'down') => {
    if (!activeSlide?.elements) return;
    const arr = [...activeSlide.elements];
    const idx = arr.findIndex((el) => el.id === id);
    if (idx === -1) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= arr.length) return;
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item);
    updateActiveSlide({ elements: arr });
  };

  const duplicateCanvasElement = (id: string) => {
    if (!activeSlide) return;
    const found = activeSlide.elements?.find((el) => el.id === id);
    if (!found) return;
    const clone: SlideCanvasElement = {
      ...structuredClone(found),
      id: `el-${Date.now().toString(36)}`,
      xPct: Math.min(88, found.xPct + 4),
      yPct: Math.min(88, found.yPct + 4),
    };
    updateActiveSlide({ elements: [...(activeSlide.elements ?? []), clone] });
    setSelectedElId(clone.id);
  };

  const deleteCanvasElement = (id: string) => {
    if (!activeSlide) return;
    updateActiveSlide({
      elements: (activeSlide.elements ?? []).filter((el) => el.id !== id),
    });
    if (selectedElId === id) setSelectedElId(null);
  };

  // Direct Built-In Box/Text Transform, Duplicate & Delete Helpers
  const updateBlockTransform = (blockId: string, patch: Partial<SlideBlockTransform> | null) => {
    if (!activeSlide || activeSource !== 'main') return;
    const prevMap = { ...(activeSlide.boxTransforms ?? {}) };
    if (patch === null) {
      delete prevMap[blockId];
      updateActiveSlide({
        boxTransforms: Object.keys(prevMap).length > 0 ? prevMap : undefined,
      });
      return;
    }
    const nextItem: SlideBlockTransform = { ...(prevMap[blockId] ?? {}), ...patch };
    prevMap[blockId] = nextItem;
    updateActiveSlide({ boxTransforms: prevMap });
  };

  const duplicateBlockTarget = (blockId: string) => {
    if (!activeSlide || activeSource !== 'main') return;
    const accent = activeSlide.highlightColor || config.customAccentColor || '#38BDF8';
    const newId = `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    if (blockId.startsWith('block:option:')) {
      const idx = Number(blockId.replace('block:option:', ''));
      const cur = activeSlide.options ?? [];
      const src = cur[idx];
      if (!src) return;
      const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const cloneOpt = {
        label: letters[cur.length] || `${cur.length + 1}`,
        text: src.text,
        isCorrect: false,
      };
      const nextOpts = [...cur, cloneOpt];
      updateActiveSlide({ options: nextOpts });
      setSelectedElId(`block:option:${nextOpts.length - 1}`);
      setRightTab('edit');
      pushToast({ title: 'অপশনটি কপি করে নতুন অপশন যুক্ত হয়েছে', variant: 'success' });
      return;
    }

    if (blockId.startsWith('block:card:')) {
      const cardId = blockId.replace('block:card:', '');
      const cur = activeSlide.contentCards ?? [];
      const idx = cur.findIndex((c) => c.id === cardId);
      if (idx === -1) return;
      const src = cur[idx];
      const nextCardId = `card-${Date.now().toString(36)}`;
      const cloned = {
        ...structuredClone(src),
        id: nextCardId,
        title: src.title ? `${src.title} (কপি)` : undefined,
        accent: SLIDE_COLORFUL_PALETTE[(idx + 1) % SLIDE_COLORFUL_PALETTE.length],
      };
      const nextCards = [...cur];
      nextCards.splice(idx + 1, 0, cloned);
      updateActiveSlide({ contentCards: nextCards });
      setSelectedElId(`block:card:${nextCardId}`);
      setRightTab('edit');
      pushToast({ title: 'কার্ড কপি করে নতুন কার্ড তৈরি হয়েছে', variant: 'success' });
      return;
    }

    if (
      blockId === 'block:left-logo' ||
      blockId === 'block:right-logo' ||
      blockId === 'block:watermark-logo'
    ) {
      const imgUrl =
        blockId === 'block:left-logo'
          ? config.leftLogoUrl
          : blockId === 'block:right-logo'
            ? config.rightLogoUrl
            : config.watermarkLogoUrl;
      if (!imgUrl) return;
      const cloneEl: SlideCanvasElement = {
        id: newId,
        type: 'image',
        xPct: blockId === 'block:right-logo' ? 76 : 12,
        yPct: 16,
        wPct: 15,
        hPct: 15,
        imageUrl: imgUrl,
      };
      updateActiveSlide({ elements: [...(activeSlide.elements ?? []), cloneEl] });
      setSelectedElId(newId);
      setRightTab('edit');
      pushToast({ title: 'লোগো কপি হয়েছে — টেনে যেখানে ইচ্ছা বসান', variant: 'success' });
      return;
    }

    if (blockId === 'block:board-ref') {
      const cloneEl: SlideCanvasElement = {
        id: newId,
        type: 'badge',
        xPct: 64,
        yPct: 28,
        wPct: 26,
        text: activeSlide.boardRef || '[বোর্ড ট্যাগ]',
        fontSize: 22,
        fontWeight: 'bold',
        align: 'right',
        color: '#FACC15',
        bgColor: 'transparent',
      };
      updateActiveSlide({ elements: [...(activeSlide.elements ?? []), cloneEl] });
      setSelectedElId(newId);
      setRightTab('edit');
      return;
    }

    let copyText = activeSlide.prompt || activeSlide.title;
    let copyBg = 'transparent';
    let copyBorder = 'transparent';
    let copyBorderW = 0;
    let copyColor = config.customTextColor || '#F8FAFC';
    let copySize = 26;
    let copyAlign: 'left' | 'center' | 'right' = 'left';
    let copyType: 'text' | 'badge' = 'text';
    let startX = 14;
    let startY = 48;
    let startW = 54;

    if (blockId === 'block:question-box') {
      copyType = 'badge';
      copyText =
        activeSlide.kind === 'custom' && activeSlide.title
          ? `${activeSlide.title}\n${activeSlide.prompt || ''}`.trim()
          : activeSlide.prompt || activeSlide.title;
      copyBg = '#091020';
      copyBorder = accent;
      copyBorderW = 2;
      copySize = smartAppearance.questionFontSize || 24;
      startX = 8;
      startY = 26;
      startW = 76;
    } else if (blockId === 'block:explanation-box') {
      copyType = 'badge';
      copyText = `ব্যাখ্যা: ${activeSlide.explanation || ''}`;
      copyBg = '#091020';
      copyBorder = accent;
      copyBorderW = 1;
      copySize = 18;
      startX = 10;
      startY = 70;
      startW = 78;
    } else if (blockId === 'block:ribbon-text') {
      copyType = 'badge';
      copyText = config.headerRibbonText || activeSlide.title || config.title;
      copyBg = '#0B1D51';
      copyBorder = accent;
      copyBorderW = 2;
      copyColor = '#FFFFFF';
      copySize = 20;
      copyAlign = 'center';
      startX = 32;
      startY = 14;
      startW = 36;
    } else if (blockId === 'block:title') {
      copyText = activeSlide.title;
      copyColor = accent;
      copySize = 38;
      copyAlign = 'center';
      startX = 14;
      startY = 38;
      startW = 72;
    } else if (blockId === 'block:subtitle') {
      copyText = activeSlide.subtitle || '';
      copyColor = '#FACC15';
      copySize = 24;
      copyAlign = 'center';
      startX = 18;
      startY = 52;
      startW = 64;
    } else if (blockId === 'block:cover-prompt') {
      copyText = activeSlide.prompt || '';
      copySize = 20;
      copyAlign = 'center';
      startX = 20;
      startY = 64;
      startW = 60;
    } else if (blockId === 'block:footer-title') {
      copyText = config.title || config.presenterName;
      copySize = 16;
      startX = 8;
      startY = 82;
      startW = 40;
    } else if (blockId === 'block:footer-wm') {
      copyText = config.footerWatermark || '';
      copySize = 18;
      copyAlign = 'center';
      startX = 32;
      startY = 82;
      startW = 36;
    } else if (blockId === 'block:options-group') {
      copyType = 'badge';
      copyText = (activeSlide.options ?? [])
        .map((o) => `${o.label}) ${o.text}`)
        .join('\n');
      copyBg = '#091020';
      copyBorder = accent;
      copyBorderW = 2;
      copySize = smartAppearance.optionFontSize || 20;
      startX = 24;
      startY = 48;
      startW = 50;
    }

    const cloneEl: SlideCanvasElement = {
      id: newId,
      type: copyType,
      xPct: startX,
      yPct: startY,
      wPct: startW,
      text: copyText,
      fontSize: copySize,
      fontWeight: 'bold',
      align: copyAlign,
      color: copyColor,
      bgColor: copyBg,
      borderColor: copyBorder,
      borderWidth: copyBorderW,
      borderRadius: 12,
    };

    updateActiveSlide({ elements: [...(activeSlide.elements ?? []), cloneEl] });
    setSelectedElId(newId);
    setRightTab('edit');
    pushToast({ title: 'বক্স / টেক্সট কপি হয়েছে — টেনে পছন্দমতো বসান', variant: 'success' });
  };

  const deleteBlockTarget = (blockId: string) => {
    if (!activeSlide || activeSource !== 'main') return;
    if (blockId.startsWith('block:card:')) {
      const cardId = blockId.replace('block:card:', '');
      updateActiveSlide({
        contentCards: (activeSlide.contentCards ?? []).filter((c) => c.id !== cardId),
      });
    } else if (blockId.startsWith('block:option:')) {
      const idx = Number(blockId.replace('block:option:', ''));
      const cur = activeSlide.options ?? [];
      if (cur.length > 1) {
        updateActiveSlide({ options: cur.filter((_, i) => i !== idx) });
      } else {
        updateBlockTransform('block:options-group', { hidden: true });
      }
    } else if (blockId === 'block:left-logo') {
      applyConfigUpdate({ leftLogoUrl: '' });
    } else if (blockId === 'block:right-logo') {
      applyConfigUpdate({ rightLogoUrl: '' });
    } else if (blockId === 'block:watermark-logo') {
      applyConfigUpdate({ watermarkLogoUrl: '' });
    } else if (blockId === 'block:board-ref') {
      updateActiveSlide({ boardRef: '' });
    } else if (blockId === 'block:subtitle') {
      updateActiveSlide({ subtitle: '' });
    } else if (blockId === 'block:explanation-box') {
      updateActiveSlide({ explanation: '' });
    } else if (blockId === 'block:footer-wm') {
      applyConfigUpdate({ footerWatermark: '' });
    } else {
      updateBlockTransform(blockId, { hidden: true });
    }
    if (selectedElId === blockId) setSelectedElId(null);
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const target = logoUploadRef.current.target;
      if (target === 'left') {
        applyConfigUpdate({ leftLogoUrl: dataUrl });
        pushToast({ title: 'বাম লোগো যুক্ত হয়েছে', variant: 'success' });
      } else if (target === 'right') {
        applyConfigUpdate({ rightLogoUrl: dataUrl });
        pushToast({ title: 'ডান লোগো যুক্ত হয়েছে', variant: 'success' });
      } else if (target === 'watermark') {
        applyConfigUpdate({ watermarkLogoUrl: dataUrl });
        pushToast({ title: 'ওয়াটারমার্ক লোগো যুক্ত হয়েছে', variant: 'success' });
      } else {
        addCanvasElement('image', dataUrl);
        pushToast({ title: 'ছবি / লোগো স্লাইডে যুক্ত হয়েছে', variant: 'success' });
      }
    };
    reader.readAsDataURL(file);
  };

  const triggerFilePicker = (target: 'left' | 'right' | 'watermark' | 'element') => {
    logoUploadRef.current.target = target;
    fileInputRef.current?.click();
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    if (activeSource !== 'main') return;
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setSlides(copy);
    setActiveIndex(target);
  };

  const duplicateSlide = (idx: number) => {
    if (activeSource !== 'main') return;
    const copy = [...slides];
    const clone: SlideItem = {
      ...structuredClone(copy[idx]),
      id: `slide-copy-${Date.now().toString(36)}`,
      title: `${copy[idx].title} (কপি)`,
    };
    copy.splice(idx + 1, 0, clone);
    setSlides(copy);
    setActiveIndex(idx + 1);
    pushToast({ title: 'স্লাইড কপি করে নতুন স্লাইড তৈরি হয়েছে', variant: 'success' });
  };

  const addNewSlideVariant = (kind: 'question' | 'custom' | 'divider' | 'title') => {
    if (activeSource !== 'main') setSourceMode('main');
    const id = `slide-${kind}-${Date.now().toString(36)}`;
    const color = SLIDE_COLORFUL_PALETTE[slides.length % SLIDE_COLORFUL_PALETTE.length];
    let fresh: SlideItem;

    if (kind === 'divider') {
      fresh = {
        id,
        kind: 'divider',
        title: 'নতুন অধ্যায় বা টপিকের শিরোনাম',
        subtitle: config.title,
        highlightColor: color,
      };
    } else if (kind === 'title') {
      fresh = {
        id,
        kind: 'title',
        title: config.title || 'ক্লাস প্রেজেন্টেশন',
        subtitle: config.subtitle,
        prompt: config.presenterName,
        highlightColor: color,
      };
    } else if (kind === 'custom') {
      fresh = {
        id,
        kind: 'custom',
        title: 'মূল ধারণা ও সূত্র',
        highlightColor: color,
        contentCards: [
          {
            id: `card-${Date.now()}-1`,
            title: 'গুরুত্বপূর্ণ তথ্য',
            body: 'এখানে আপনার ব্যাখ্যা, সূত্র বা মূল পয়েন্ট লিখুন...',
            accent: '#38BDF8',
          },
          {
            id: `card-${Date.now()}-2`,
            title: 'উদাহরণ / সমীকরণ',
            body: 'CaCO₃ → CaO + CO₂',
            accent: '#FACC15',
          },
        ],
      };
    } else {
      fresh = {
        id,
        kind: 'question',
        title: `প্রশ্ন ${slides.length + 1}`,
        prompt: 'এখানে আপনার প্রশ্নটি লিখুন...',
        boardRef: '[ঢা. বো. ২৪]',
        highlightColor: color,
        options: [
          { label: 'a', text: 'বিকল্প ১', isCorrect: true },
          { label: 'b', text: 'বিকল্প ২', isCorrect: false },
          { label: 'c', text: 'বিকল্প ৩', isCorrect: false },
          { label: 'd', text: 'বিকল্প ৪', isCorrect: false },
        ],
        explanation: '',
      };
    }

    const copy = [...slides];
    copy.splice(safeIndex + 1, 0, fresh);
    setSlides(copy);
    setActiveIndex(safeIndex + 1);
    setRightTab('edit');
  };

  const deleteSlide = (idx: number) => {
    if (activeSource !== 'main') return;
    if (slides.length <= 1) {
      pushToast({ title: 'কমপক্ষে ১টি স্লাইড থাকতে হবে', variant: 'warning' });
      return;
    }
    const next = slides.filter((_, i) => i !== idx);
    setSlides(next);
    setActiveIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)));
  };

  const handleCaptureSnapshot = useCallback(async () => {
    const stage = presenterStageRef.current || studioStageRef.current;
    if (!stage) return;
    try {
      const canvas = await captureSmartboardSlideCanvas({
        stageEl: stage,
        strokes: inkVisible ? currentStrokes : [],
        backgroundColor: config.customBgColor,
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `slide-${safeIndex + 1}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      pushToast({
        title: 'স্লাইড ছবি সংরক্ষণ ব্যর্থ',
        description: 'পুনরায় চেষ্টা করুন।',
        variant: 'error',
      });
    }
  }, [config.customBgColor, currentStrokes, inkVisible, pushToast, safeIndex]);

  const handleExportAllDeck = useCallback(
    async (format: 'pdf' | 'pptx') => {
      if (exportState || displayedSlides.length === 0) return;

      if (format === 'pptx' && pptxRenderMode === 'editable') {
        setExportState({ format: 'pptx', done: 1, total: displayedSlides.length });
        try {
          const deck: SlideDeck = {
            id: deckId,
            userId: user?.id,
            config,
            slides: displayedSlides,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await exportDeckToPptx(deck);
          pushToast({
            title: 'PowerPoint (.pptx) ডাউনলোড হয়েছে',
            description: `${toBanglaDigits(displayedSlides.length)}টি সম্পাদনাযোগ্য স্লাইডসহ ফাইল সংরক্ষিত।`,
            variant: 'success',
          });
        } catch (err) {
          pushToast({
            title: '.PPTX এক্সপোর্ট ব্যর্থ হয়েছে',
            description: err instanceof Error ? err.message : 'পুনরায় চেষ্টা করুন।',
            variant: 'error',
          });
        } finally {
          setExportState(null);
        }
        return;
      }

      flushAutoSave();
      setExportState({ format, done: 0, total: displayedSlides.length });

      const prepareSlideElement = async (index: number): Promise<HTMLElement | null> => {
        flushSync(() => {
          setExportStageIndex(index);
        });
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
          });
        });
        return exportStageRef.current;
      };

      const entries = displayedSlides.map((s) => {
        const noteParts: string[] = [];
        if (s.title) noteParts.push(s.title);
        if (s.prompt) noteParts.push(stripHtmlToText(s.prompt));
        if (s.options?.length) {
          const right = s.options.find((o) => o.isCorrect);
          if (right) noteParts.push(`সঠিক উত্তর: ${right.label}) ${stripHtmlToText(right.text)}`);
        }
        if (s.explanation) noteParts.push(`ব্যাখ্যা: ${stripHtmlToText(s.explanation)}`);
        if (s.notes) noteParts.push(s.notes);
        return {
          key: `${activeSource}:${s.id}`,
          notes: noteParts.join('\n'),
        };
      });

      const baseTitle = stripHtmlToText(config.title) || 'presentation-slides';

      try {
        if (format === 'pdf') {
          await exportGenericDeckToPdf({
            entries,
            strokesBySlide,
            stageBgHex: config.customBgColor,
            baseFilename: baseTitle,
            presentationTitle: baseTitle,
            authorName: stripHtmlToText(config.presenterName) || 'QuestionBank',
            prepareSlideElement,
            onProgress: (done, total) => setExportState({ format, done, total }),
          });
        } else {
          await exportGenericDeckToPptx({
            entries,
            strokesBySlide,
            stageBgHex: config.customBgColor,
            baseFilename: baseTitle,
            presentationTitle: baseTitle,
            authorName: stripHtmlToText(config.presenterName) || 'QuestionBank',
            prepareSlideElement,
            onProgress: (done, total) => setExportState({ format, done, total }),
          });
        }

        pushToast({
          title: `সকল স্লাইড ${format.toUpperCase()} ডাউনলোড হয়েছে`,
          description: `${toBanglaDigits(displayedSlides.length)}টি স্লাইড (আঁকা ও ডিজাইনসহ) হাই-কোয়ালিটি ${format.toUpperCase()} হিসেবে সংরক্ষিত।`,
          variant: 'success',
        });
      } catch (err) {
        pushToast({
          title: `${format.toUpperCase()} এক্সপোর্ট ব্যর্থ হয়েছে`,
          description: err instanceof Error ? err.message : 'পুনরায় চেষ্টা করুন।',
          variant: 'error',
        });
      } finally {
        setExportStageIndex(null);
        setExportState(null);
      }
    },
    [
      activeSource,
      config,
      deckId,
      displayedSlides,
      exportState,
      flushAutoSave,
      pptxRenderMode,
      pushToast,
      strokesBySlide,
      user?.id,
    ]
  );

  const handleSaveDeck = async () => {
    const deck: SlideDeck = {
      id: deckId,
      userId: user?.id,
      config,
      slides: displayedSlides,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    flushAutoSave();
    await slideService.saveDeck(deck);
    pushToast({
      title: 'প্রেজেন্টেশন ডেক সংরক্ষিত হয়েছে',
      description: 'ব্রাউজার সেশনে স্লাইড ডেক ও বোর্ডের সব আঁকা সংরক্ষণ করা হয়েছে।',
      variant: 'success',
    });
  };

  const filteredBankSubjects = bankClassId
    ? subjects.filter((s) => s.classId === bankClassId)
    : subjects;

  const isLightActiveTheme = isLightHexColor(config.customBgColor);

  // Computes viewport-safe desktop width in presenter mode so 16:9 / 16:10 / 4:3 fits 100vh without vertical overflow
  const presenterStageMaxWidth =
    viewMode === 'mobile'
      ? '390px'
      : viewMode === 'tab'
        ? '660px'
        : config.aspectRatio === '4:3'
          ? 'min(92vw, calc((100vh - 156px) * 4 / 3))'
          : config.aspectRatio === '16:10'
            ? 'min(92vw, calc((100vh - 156px) * 16 / 10))'
            : 'min(92vw, calc((100vh - 156px) * 16 / 9))';

  return (
    <div
      ref={studioRootRef}
      tabIndex={-1}
      onPointerDownCapture={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          reclaimBoardFocus();
        }
      }}
      className="min-h-[calc(100vh-72px)] bg-[#07090C] text-[#F3EEE3] font-bangla outline-none"
    >
      {/* Hidden File Input for Logos / Canvas Images */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleImageFileSelected}
      />

      {/* Screen Workspace: Edge-to-Edge Big Slide Board + Single Sidebar */}
      <div className="no-print w-full p-0.5 sm:p-1 space-y-2">
        {/* Compact Action Header Bar */}
        <Card className="px-3 py-2">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4A853]/35 bg-[#141822] text-[#EAC779]">
                <Layers className="h-4 w-4" />
              </div>
              <h1 className="font-display text-base font-bold gold-text-gradient whitespace-nowrap">
                স্লাইড মেকার
              </h1>
              <span className="text-xs font-mono text-[#D4A853] tabular-nums whitespace-nowrap">
                ({toBanglaDigits(displayedSlides.length)}টি)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => setShowImportModal(true)}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>র‍্যান্ডম টেক্সট / MCQ</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="whitespace-nowrap"
                onClick={handleSaveDeck}
              >
                <Save className="h-3.5 w-3.5 shrink-0" />
                <span>সংরক্ষণ</span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  setIllustratorMode(false);
                  setSelectedElId(null);
                  setIsPresenting(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-3 py-1.5 text-xs font-bold text-white shadow cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                <span>প্রেজেন্ট / স্মার্টবোর্ড</span>
              </button>

              <button
                type="button"
                onClick={() => setExportIncludeAnswers((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  exportIncludeAnswers
                    ? 'border-[#00A859] bg-[#00A859] text-white'
                    : 'border-[#D4A853]/30 bg-[#121620] text-[#D7DEE9] hover:border-[#EAC779]'
                }`}
              >
                {exportIncludeAnswers && <Check className="h-3.5 w-3.5 shrink-0" />}
                <span>উত্তরসহ</span>
              </button>

              <Button
                variant="secondary"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => handleExportAllDeck('pdf')}
                disabled={Boolean(exportState) || displayedSlides.length === 0}
              >
                {exportState?.format === 'pdf' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {exportState?.format === 'pdf'
                    ? `PDF (${toBanglaDigits(exportState.done)}/${toBanglaDigits(exportState.total)})`
                    : 'সব PDF'}
                </span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => handleExportAllDeck('pptx')}
                disabled={Boolean(exportState) || displayedSlides.length === 0}
              >
                {exportState?.format === 'pptx' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {exportState?.format === 'pptx'
                    ? `PPTX (${toBanglaDigits(exportState.done)}/${toBanglaDigits(exportState.total)})`
                    : 'সব .PPTX'}
                </span>
              </Button>
            </div>
          </div>
        </Card>

        {/* 2-Pane Workspace: Huge Slide Board + Single Unified Sidebar (on Left or Right) */}
        <div
          className={`flex flex-col gap-2.5 items-start ${
            sidebarSide === 'left' ? 'lg:flex-row-reverse' : 'lg:flex-row'
          }`}
        >
          {/* Main Wide Slide Board + Horizontal Slide Filmstrip */}
          <div className="flex-1 min-w-0 w-full space-y-2">
            <Card className="p-2 sm:p-2.5 flex flex-col bg-[#090B10] space-y-2">
              {/* Crisp Single-Flow Toolbar (Zero Broken Fonts) */}
              <div className="w-full pb-2 border-b border-[#D4A853]/15 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {tempMcqs.length > 0 && (
                      <div className="inline-flex rounded-lg border border-white/15 bg-[#0A0D14] p-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSourceMode('main');
                            setActiveIndex(0);
                            setRevealAnswer(false);
                            setShowExp(false);
                          }}
                          className={`rounded-md px-2 py-1 font-semibold cursor-pointer whitespace-nowrap ${
                            activeSource === 'main'
                              ? 'bg-[#00A859] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          মূল ({toBanglaDigits(slides.length)})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSourceMode('temp');
                            setActiveIndex(0);
                            setRevealAnswer(false);
                            setShowExp(false);
                          }}
                          className={`rounded-md px-2 py-1 font-semibold cursor-pointer whitespace-nowrap ${
                            activeSource === 'temp'
                              ? 'bg-[#00A859] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          অস্থায়ী ({toBanglaDigits(tempSlides.length)})
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setImportMode('random');
                        setShowImportModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/60 bg-sky-500/15 px-2.5 py-1 font-bold text-sky-300 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                    >
                      <Wand2 className="h-3.5 w-3.5 shrink-0" />
                      <span>র‍্যান্ডম টেক্সট → স্লাইড</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSlides((prev) => autoColorizeSlides(prev));
                        pushToast({
                          title: 'সব স্লাইড অটো কালারফুল করা হয়েছে',
                          variant: 'success',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>অটো কালার</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIllustratorMode((v) => !v);
                        setSelectedElId(null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold cursor-pointer whitespace-nowrap ${
                        illustratorMode
                          ? 'border-[#00D2FF] bg-[#00D2FF] text-[#04121F]'
                          : 'border-white/20 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <MousePointer2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{illustratorMode ? 'ইলাস্ট্রেটর চালু ✓' : 'ইলাস্ট্রেটর এডিট'}</span>
                    </button>
                  </div>

                  {currentStrokes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setInkVisible((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300 cursor-pointer whitespace-nowrap"
                    >
                      {inkVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      <span>{toBanglaDigits(currentStrokes.length)} আঁকা</span>
                    </button>
                  )}
                </div>

                {/* Expanded Illustrator Quick-Add Strip */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[#00D2FF] font-bold whitespace-nowrap mr-0.5">যোগ করুন:</span>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('text')}
                    className="inline-flex items-center gap-1 rounded border border-[#00D2FF]/40 bg-[#00D2FF]/10 px-2 py-1 font-semibold text-[#7DD3FC] hover:bg-[#00D2FF]/20 cursor-pointer whitespace-nowrap"
                  >
                    <Type className="h-3 w-3 shrink-0" />
                    <span>+ টেক্সট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('badge')}
                    className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <BadgePlus className="h-3 w-3 shrink-0" />
                    <span>+ কালার কার্ড</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('boardRef')}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/10 px-2 py-1 font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <span>+ বোর্ড ট্যাগ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('shape')}
                    className="inline-flex items-center gap-1 rounded border border-purple-400/40 bg-purple-500/10 px-2 py-1 font-semibold text-purple-300 hover:bg-purple-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <Shapes className="h-3 w-3 shrink-0" />
                    <span>+ শেপ বক্স</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('circle')}
                    className="inline-flex items-center gap-1 rounded border border-yellow-400/40 bg-yellow-500/10 px-2 py-1 font-semibold text-yellow-300 hover:bg-yellow-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <Circle className="h-3 w-3 shrink-0" />
                    <span>+ বৃত্ত</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addCanvasElement('divider')}
                    className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/10 px-2 py-1 font-semibold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <Minus className="h-3 w-3 shrink-0" />
                    <span>+ লাইন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerFilePicker('element')}
                    className="inline-flex items-center gap-1 rounded border border-pink-400/40 bg-pink-500/10 px-2 py-1 font-semibold text-pink-300 hover:bg-pink-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon className="h-3 w-3 shrink-0" />
                    <span>+ লোগো / ছবি</span>
                  </button>
                </div>
              </div>

              {/* BIG Scaled Interactive Slide Stage (Takes Full Available Width!) */}
              {!isPresenting && activeSlide && (
                <div
                  ref={studioStageRef}
                  className="relative w-full mx-auto rounded-lg border border-[#D4A853]/35 shadow-2xl overflow-hidden"
                >
                  <ScaledSlideFrame aspectRatio={config.aspectRatio}>
                    <SlideCanvasView
                      slide={activeSlide}
                      config={config}
                      slideNumber={safeIndex + 1}
                      totalSlides={displayedSlides.length}
                      smartAppearance={smartAppearance}
                      revealAnswer={revealAnswer}
                      showExplanation={showExp}
                      illustratorEditMode={illustratorMode}
                      selectedElementId={selectedElId}
                      onSelectElement={(id) => {
                        setSelectedElId(id);
                        if (id) setRightTab('edit');
                      }}
                      onUpdateElement={updateCanvasElement}
                      onDuplicateElement={duplicateCanvasElement}
                      onDeleteElement={deleteCanvasElement}
                      onUpdateBlockTransform={updateBlockTransform}
                      onDuplicateBlock={duplicateBlockTarget}
                      onDeleteBlock={deleteBlockTarget}
                      onUpdateSlideInline={updateActiveSlide}
                      onUpdateConfigInline={(patch) => applyConfigUpdate(patch)}
                    />
                  </ScaledSlideFrame>

                  {/* Non-blocking Smartboard saved-ink preview overlay */}
                  <canvas
                    ref={studioCanvasRef}
                    data-export-skip="true"
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                  />
                </div>
              )}

              {/* Bottom Slide Controls + Quick Slide Creators */}
              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D4A853]/15">
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="whitespace-nowrap"
                    onClick={() => goToSlide(safeIndex - 1)}
                    disabled={safeIndex === 0}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>পূর্ববর্তী</span>
                  </Button>
                  <span className="text-xs font-mono text-[#EAC779] tabular-nums px-1.5 whitespace-nowrap">
                    {toBanglaDigits(safeIndex + 1)} / {toBanglaDigits(displayedSlides.length)}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="whitespace-nowrap"
                    onClick={() => goToSlide(safeIndex + 1)}
                    disabled={safeIndex >= displayedSlides.length - 1}
                  >
                    <span>পরবর্তী</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {activeSlide &&
                    (activeSlide.kind === 'question' || activeSlide.kind === 'custom') && (
                      <button
                        type="button"
                        onClick={() => setRevealAnswer((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
                      >
                        {revealAnswer ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>{revealAnswer ? 'উত্তর লুকান' : 'উত্তর দেখান'}</span>
                      </button>
                    )}

                  {activeSlide?.explanation &&
                    (activeSlide.kind === 'question' || activeSlide.kind === 'custom') && (
                      <button
                        type="button"
                        onClick={() => setShowExp((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 font-semibold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{showExp ? 'ব্যাখ্যা লুকান' : 'ব্যাখ্যা'}</span>
                      </button>
                    )}

                  {activeSource === 'main' && (
                    <button
                      type="button"
                      onClick={() => duplicateSlide(safeIndex)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#00A859]/50 bg-[#00A859]/15 px-2.5 py-1.5 font-bold text-[#34D399] hover:bg-[#00A859]/25 cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>কপি + নতুন</span>
                    </button>
                  )}
                </div>
              </div>
            </Card>

            {/* Sleek Horizontal Slide Filmstrip */}
            <Card className="p-2 bg-[#090B10] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#EAC779] tabular-nums whitespace-nowrap">
                  স্লাইড তালিকা ({toBanglaDigits(displayedSlides.length)})
                </span>
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => addNewSlideVariant('question')}
                    className="rounded border border-white/15 bg-[#121620] px-2 py-1 font-semibold text-slate-200 hover:border-[#EAC779] cursor-pointer whitespace-nowrap"
                  >
                    + MCQ
                  </button>
                  <button
                    type="button"
                    onClick={() => addNewSlideVariant('custom')}
                    className="rounded border border-white/15 bg-[#121620] px-2 py-1 font-semibold text-slate-200 hover:border-[#EAC779] cursor-pointer whitespace-nowrap"
                  >
                    + নোটস
                  </button>
                  <button
                    type="button"
                    onClick={() => addNewSlideVariant('divider')}
                    className="rounded border border-white/15 bg-[#121620] px-2 py-1 font-semibold text-slate-200 hover:border-[#EAC779] cursor-pointer whitespace-nowrap"
                  >
                    + অধ্যায়
                  </button>
                  <button
                    type="button"
                    onClick={() => addNewSlideVariant('title')}
                    className="rounded border border-white/15 bg-[#121620] px-2 py-1 font-semibold text-slate-200 hover:border-[#EAC779] cursor-pointer whitespace-nowrap"
                  >
                    + কভার
                  </button>
                </div>
              </div>

              <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                {displayedSlides.map((s, idx) => {
                  const isSelected = idx === safeIndex;
                  const drawKey = `${activeSource}:${s.id}`;
                  const strokeCnt = strokesBySlide[drawKey]?.length ?? 0;
                  const kindLabel =
                    s.kind === 'title'
                      ? 'কভার'
                      : s.kind === 'divider'
                        ? 'টপিক'
                        : s.kind === 'answer'
                          ? 'উত্তর'
                          : s.kind === 'summary'
                            ? 'সারসংক্ষেপ'
                            : s.kind === 'custom'
                              ? 'কার্ড'
                              : 'প্রশ্ন';
                  return (
                    <div
                      key={s.id}
                      onClick={() => goToSlide(idx)}
                      className={`w-[144px] sm:w-[156px] shrink-0 rounded-lg border p-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#EAC779] bg-[#D4A853]/15'
                          : 'border-[#D4A853]/20 bg-[#0A0D12] hover:border-[#D4A853]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[11px] font-mono font-bold text-[#EAC779] tabular-nums whitespace-nowrap">
                          #{toBanglaDigits(idx + 1)} {kindLabel}
                          {strokeCnt > 0 ? ` (${toBanglaDigits(strokeCnt)})` : ''}
                        </span>
                        {activeSource === 'main' && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, -1);
                              }}
                              disabled={idx === 0}
                              title="বামে সরান"
                              className="p-0.5 text-[#9DA6B5] hover:text-[#F5EFE2] disabled:opacity-25"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, 1);
                              }}
                              disabled={idx === slides.length - 1}
                              title="ডানে সরান"
                              className="p-0.5 text-[#9DA6B5] hover:text-[#F5EFE2] disabled:opacity-25"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateSlide(idx);
                              }}
                              title="কপি"
                              className="p-0.5 text-[#9DA6B5] hover:text-[#34D399]"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteSlide(idx);
                              }}
                              title="মুছুন"
                              className="p-0.5 text-[#9DA6B5] hover:text-rose-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      <ScaledSlideFrame
                        aspectRatio={config.aspectRatio}
                        className="rounded border border-white/10 pointer-events-none"
                      >
                        <SlideCanvasView
                          slide={s}
                          config={config}
                          slideNumber={idx + 1}
                          totalSlides={displayedSlides.length}
                          smartAppearance={smartAppearance}
                        />
                      </ScaledSlideFrame>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Single Unified Sidebar (355px wide — cleanly placed on ONE side with 1-click Left/Right swap!) */}
          <Card className="w-full lg:w-[345px] xl:w-[365px] shrink-0 p-2.5 lg:max-h-[calc(100vh-125px)] overflow-y-auto space-y-3">
            <div className="flex items-center gap-1.5">
              <div className="flex-1 grid grid-cols-3 gap-1 rounded-lg border border-[#D4A853]/25 bg-[#090B10] p-1">
                <button
                  type="button"
                  onClick={() => setRightTab('design')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1.5 px-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    rightTab === 'design'
                      ? 'bg-[#D4A853] text-[#090B0E]'
                      : 'text-[#B8C0CE] hover:text-[#F5EFE2]'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5 shrink-0" />
                  <span>টেমপ্লেট</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('board')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1.5 px-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    rightTab === 'board'
                      ? 'bg-[#D4A853] text-[#090B0E]'
                      : 'text-[#B8C0CE] hover:text-[#F5EFE2]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>লোগো ও স্টাইল</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('edit')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1.5 px-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    rightTab === 'edit'
                      ? 'bg-[#D4A853] text-[#090B0E]'
                      : 'text-[#B8C0CE] hover:text-[#F5EFE2]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>স্লাইড এডিট</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSidebarSide((s) => (s === 'right' ? 'left' : 'right'))}
                title={sidebarSide === 'right' ? 'সাইডবার বাম পাশে নিন' : 'সাইডবার ডান পাশে নিন'}
                className="hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4A853]/25 bg-[#090B10] text-[#EAC779] hover:border-[#EAC779] cursor-pointer"
              >
                {sidebarSide === 'right' ? (
                  <PanelLeft className="h-4 w-4" />
                ) : (
                  <PanelRight className="h-4 w-4" />
                )}
              </button>
            </div>

            {rightTab === 'design' && (
              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold text-[#EAC779]">
                      ১০টি ইউনিক স্টুডিও টেমপ্লেট
                    </p>
                    <span className="text-[11px] text-[#9DA6B5]">ক্লিক করে বদলান</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {SLIDE_TEMPLATES.map((tpl, tIdx) => {
                      const active = config.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl.id)}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#EAC779] bg-[#D4A853]/15'
                              : 'border-[#D4A853]/20 bg-[#0A0D12] hover:border-[#D4A853]/45'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="h-8 w-12 rounded border border-white/20 shrink-0 overflow-hidden flex flex-col"
                              style={{ backgroundColor: tpl.bgColor }}
                            >
                              <div
                                className="h-2 w-full"
                                style={{ backgroundColor: tpl.headerRibbonBg }}
                              />
                              <div className="flex-1 flex items-center justify-center px-1">
                                <div
                                  className="w-full h-3 rounded-sm border"
                                  style={{ borderColor: tpl.accentColor }}
                                />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#F5EFE2] truncate">
                                {toBanglaDigits(tIdx + 1)}. {tpl.nameBn}
                              </p>
                              <p className="text-[10px] text-[#9DA6B5] truncate">
                                {tpl.categoryBn}
                              </p>
                            </div>
                          </div>
                          {active && <Check className="h-4 w-4 text-[#EAC779] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                  <div>
                    <label htmlFor="color-bg" className="block text-[11px] text-[#B8C0CE] mb-1">
                      পটভূমি
                    </label>
                    <input
                      id="color-bg"
                      type="color"
                      value={config.customBgColor}
                      onChange={(e) => applyConfigUpdate({ customBgColor: e.target.value })}
                      className="h-8 w-full rounded border border-[#D4A853]/30 bg-transparent cursor-pointer"
                    />
                  </div>
                  <div>
                    <label htmlFor="color-text" className="block text-[11px] text-[#B8C0CE] mb-1">
                      টেক্সট
                    </label>
                    <input
                      id="color-text"
                      type="color"
                      value={config.customTextColor}
                      onChange={(e) => applyConfigUpdate({ customTextColor: e.target.value })}
                      className="h-8 w-full rounded border border-[#D4A853]/30 bg-transparent cursor-pointer"
                    />
                  </div>
                  <div>
                    <label htmlFor="color-accent" className="block text-[11px] text-[#B8C0CE] mb-1">
                      ফ্রেম/অ্যাকসেন্ট
                    </label>
                    <input
                      id="color-accent"
                      type="color"
                      value={config.customAccentColor}
                      onChange={(e) => applyConfigUpdate({ customAccentColor: e.target.value })}
                      className="h-8 w-full rounded border border-[#D4A853]/30 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <FormField label="অ্যাসপেক্ট রেশিও" htmlFor="slide-ratio">
                  <Select
                    id="slide-ratio"
                    value={config.aspectRatio}
                    onChange={(e) =>
                      applyConfigUpdate({ aspectRatio: e.target.value as SlideAspectRatio })
                    }
                  >
                    <option value="16:9">16:9 ওয়াইডস্ক্রিন (স্ট্যান্ডার্ড)</option>
                    <option value="16:10">16:10 ল্যাপটপ ডিসপ্লে</option>
                    <option value="4:3">4:3 ক্লাসরুম প্রজেক্টর</option>
                  </Select>
                </FormField>

                <FormField label="ব্যাকগ্রাউন্ড প্যাটার্ন" htmlFor="slide-bg-style">
                  <Select
                    id="slide-bg-style"
                    value={config.backgroundStyle}
                    onChange={(e) =>
                      applyConfigUpdate({
                        backgroundStyle: e.target.value as SlideBackgroundStyle,
                      })
                    }
                  >
                    <option value="cyber-grid">সাইবার গ্রিড ও মলিকিউল (ACS স্টাইল)</option>
                    <option value="molecule">রসায়ন হেক্সা মলিকিউল গ্লো</option>
                    <option value="blueprint">প্রকৌশল ব্লুপ্রিন্ট গ্রিড</option>
                    <option value="diagonal">ডায়াগোনাল লাইন্স</option>
                    <option value="gradient">সফট গ্রেডিয়েন্ট গ্লো</option>
                    <option value="grid">একাডেমিক গ্রিড</option>
                    <option value="solid">সলিড মিনিমাল</option>
                  </Select>
                </FormField>

                <FormField label="টাইপোগ্রাফি ফন্ট" htmlFor="slide-font">
                  <Select
                    id="slide-font"
                    value={config.fontFamily}
                    onChange={(e) => applyConfigUpdate({ fontFamily: e.target.value })}
                  >
                    {SLIDE_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="উত্তর স্লাইড বিন্যাস" htmlFor="slide-reveal-mode">
                  <Select
                    id="slide-reveal-mode"
                    value={config.answerRevealMode}
                    onChange={(e) =>
                      applyConfigUpdate(
                        { answerRevealMode: e.target.value as AnswerRevealMode },
                        true
                      )
                    }
                  >
                    <option value="question-only">শুধুমাত্র প্রশ্ন স্লাইড (স্মার্টবোর্ড সলভ)</option>
                    <option value="after-each">প্রতি প্রশ্নের পর উত্তর স্লাইড</option>
                    <option value="at-end">সব প্রশ্নের শেষে একসাথে উত্তর স্লাইড</option>
                  </Select>
                </FormField>

                <FormField label=".PPTX এক্সপোর্ট মোড" htmlFor="pptx-render-mode">
                  <Select
                    id="pptx-render-mode"
                    value={pptxRenderMode}
                    onChange={(e) =>
                      setPptxRenderMode(e.target.value as 'hq-visual' | 'editable')
                    }
                  >
                    <option value="hq-visual">হাই-কোয়ালিটি (আঁকা, লোগো ও বাংলাসহ)</option>
                    <option value="editable">সম্পাদনাযোগ্য টেক্সট (.pptx Native)</option>
                  </Select>
                </FormField>
              </div>
            )}

            {rightTab === 'board' && (
              <div className="space-y-3.5 text-xs">
                <p className="font-bold text-[#EAC779]">লোগো, হেডার রিবন ও ওয়াটারমার্ক</p>

                <FormField label="স্লাইড শিরোনাম (ফুটার বাম)" htmlFor="deck-title">
                  <Input
                    id="deck-title"
                    value={config.title}
                    onChange={(e) => applyConfigUpdate({ title: e.target.value })}
                  />
                </FormField>

                <FormField label="উপরের রিবন / কোর্সের নাম" htmlFor="ribbon-text">
                  <Input
                    id="ribbon-text"
                    value={config.headerRibbonText ?? ''}
                    onChange={(e) => applyConfigUpdate({ headerRibbonText: e.target.value })}
                    placeholder="যেমন: Chemistry 2nd Paper"
                  />
                </FormField>

                <FormField label="নিচের চ্যানেল / ওয়াটারমার্ক" htmlFor="footer-wm">
                  <Input
                    id="footer-wm"
                    value={config.footerWatermark ?? ''}
                    onChange={(e) => applyConfigUpdate({ footerWatermark: e.target.value })}
                    placeholder="যেমন: t.me/YourChannel"
                  />
                </FormField>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => triggerFilePicker('left')}
                    className="rounded-lg border border-white/20 bg-[#0A0D14] py-2 px-1.5 text-center font-semibold hover:border-[#00A859] cursor-pointer whitespace-nowrap"
                  >
                    বাম লোগো
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerFilePicker('right')}
                    className="rounded-lg border border-white/20 bg-[#0A0D14] py-2 px-1.5 text-center font-semibold hover:border-[#00A859] cursor-pointer whitespace-nowrap"
                  >
                    ডান লোগো
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerFilePicker('watermark')}
                    className="rounded-lg border border-white/20 bg-[#0A0D14] py-2 px-1.5 text-center font-semibold hover:border-[#00A859] cursor-pointer whitespace-nowrap"
                  >
                    কভার ব্যাজ
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] text-slate-400">দ্রুত লোগো প্রিসেট:</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['flask', 'atom', 'cap', 'math'] as const).map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        onClick={() =>
                          applyConfigUpdate({
                            rightLogoUrl: createPresetLogoSvg(icon, config.customAccentColor),
                          })
                        }
                        className="rounded border border-white/15 px-2 py-0.5 text-[10px] hover:border-[#EAC779] cursor-pointer whitespace-nowrap"
                      >
                        {icon === 'flask'
                          ? 'রসায়ন'
                          : icon === 'atom'
                            ? 'অ্যাটম'
                            : icon === 'cap'
                              ? 'ক্যাপ'
                              : 'গণিত π'}
                      </button>
                    ))}
                    {(config.leftLogoUrl || config.rightLogoUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          applyConfigUpdate({
                            leftLogoUrl: '',
                            rightLogoUrl: '',
                            watermarkLogoUrl: '',
                          })
                        }
                        className="rounded border border-rose-500/35 px-2 py-0.5 text-[10px] text-rose-300 cursor-pointer whitespace-nowrap"
                      >
                        লোগো মুছুন
                      </button>
                    )}
                  </div>
                </div>

                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span>লোগো উচ্চতা</span>
                    <span className="tabular-nums opacity-80">
                      {toBanglaDigits(config.logoSizePx || 42)} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={52}
                    step={2}
                    value={Math.min(52, config.logoSizePx || 42)}
                    onChange={(e) => applyConfigUpdate({ logoSizePx: Number(e.target.value) })}
                    className="w-full accent-[#00A859] cursor-pointer"
                  />
                </label>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showTopHeaderRibbon ?? true}
                      onChange={(e) =>
                        applyConfigUpdate({ showTopHeaderRibbon: e.target.checked })
                      }
                      className="accent-[#00A859]"
                    />
                    <span>টপ স্টুডিও রিবন দেখান (লোগোসহ)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showQuestionFrame ?? true}
                      onChange={(e) =>
                        applyConfigUpdate({ showQuestionFrame: e.target.checked })
                      }
                      className="accent-[#00A859]"
                    />
                    <span>প্রশ্নের চারপাশে গ্লোয়িং বর্ডার ফ্রেম</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config.optionsRightColumn)}
                      onChange={(e) =>
                        applyConfigUpdate({ optionsRightColumn: e.target.checked })
                      }
                      className="accent-[#00A859]"
                    />
                    <span>অপশন ডান কলামে রাখুন (বামে সলভ স্পেস)</span>
                  </label>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <p className="font-bold text-[#00A859]">স্লাইড টেক্সট সাইজ ও প্যাডিং</p>
                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>প্রশ্ন ফন্ট সাইজ</span>
                      <span className="tabular-nums opacity-80">
                        {toBanglaDigits(smartAppearance.questionFontSize)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={14}
                      max={40}
                      step={1}
                      value={smartAppearance.questionFontSize}
                      onChange={(e) =>
                        updateAppearance('questionFontSize', Number(e.target.value))
                      }
                      className="w-full accent-[#00A859] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>অপশন ও কার্ড ফন্ট সাইজ</span>
                      <span className="tabular-nums opacity-80">
                        {toBanglaDigits(smartAppearance.optionFontSize)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={32}
                      step={1}
                      value={smartAppearance.optionFontSize}
                      onChange={(e) => updateAppearance('optionFontSize', Number(e.target.value))}
                      className="w-full accent-[#00A859] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>স্লাইড উপর/নিচ প্যাডিং</span>
                      <span className="tabular-nums opacity-80">
                        {toBanglaDigits(smartAppearance.boxPaddingTopPx)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={64}
                      step={2}
                      value={smartAppearance.boxPaddingTopPx}
                      onChange={(e) => updateAppearance('boxPaddingTopPx', Number(e.target.value))}
                      className="w-full accent-[#00A859] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}

            {rightTab === 'edit' && activeSlide && (() => {
              const isSelectedBuiltIn = Boolean(selectedElId?.startsWith('block:'));
              const selectedBlockId = isSelectedBuiltIn ? selectedElId! : null;
              const selectedBlockTr = selectedBlockId
                ? activeSlide.boxTransforms?.[selectedBlockId]
                : undefined;

              const builtInItems: Array<{ id: string; label: string; hidden: boolean }> = [];
              const pushBuiltIn = (id: string, label: string, present: boolean) => {
                const hid = Boolean(activeSlide.boxTransforms?.[id]?.hidden);
                if (present || hid) builtInItems.push({ id, label, hidden: hid });
              };

              if (config.leftLogoUrl) pushBuiltIn('block:left-logo', 'বাম লোগো', true);
              if (config.rightLogoUrl) pushBuiltIn('block:right-logo', 'ডান লোগো', true);
              if (config.headerRibbonText || (activeSlide.kind !== 'title' && activeSlide.kind !== 'divider' && activeSlide.kind !== 'summary')) {
                pushBuiltIn('block:ribbon-text', 'হেডার রিবন', true);
              }
              if (activeSlide.kind === 'title' || activeSlide.kind === 'divider' || activeSlide.kind === 'summary') {
                pushBuiltIn('block:title', 'মূল শিরোনাম', true);
                pushBuiltIn('block:subtitle', 'উপ-শিরোনাম', Boolean(activeSlide.subtitle));
                pushBuiltIn('block:cover-prompt', 'বিবরণ টেক্সট', Boolean(activeSlide.prompt));
                if (activeSlide.kind === 'title' && config.watermarkLogoUrl) {
                  pushBuiltIn('block:watermark-logo', 'কভার ব্যাজ', true);
                }
              } else {
                pushBuiltIn(
                  'block:question-box',
                  activeSlide.kind === 'custom' ? 'শিরোনাম বক্স' : 'প্রশ্ন বক্স',
                  Boolean(activeSlide.prompt || (activeSlide.kind === 'custom' && activeSlide.title))
                );
                pushBuiltIn('block:board-ref', 'বোর্ড ট্যাগ', Boolean(activeSlide.boardRef));
                (activeSlide.contentCards ?? []).forEach((c, ci) => {
                  pushBuiltIn(`block:card:${c.id}`, `কার্ড ${toBanglaDigits(ci + 1)}`, true);
                });
                if ((activeSlide.options?.length ?? 0) > 0) {
                  pushBuiltIn('block:options-group', 'পুরো অপশন গ্রুপ', true);
                  activeSlide.options!.forEach((o, oi) => {
                    pushBuiltIn(`block:option:${oi}`, `অপশন ${o.label})`, true);
                  });
                }
                pushBuiltIn('block:explanation-box', 'ব্যাখ্যা বক্স', Boolean(activeSlide.explanation));
              }
              pushBuiltIn('block:footer-title', 'ফুটার শিরোনাম', true);
              if (config.footerWatermark) pushBuiltIn('block:footer-wm', 'চ্যানেল ওয়াটারমার্ক', true);

              const selectedBuiltInLabel =
                builtInItems.find((b) => b.id === selectedBlockId)?.label || 'নির্বাচিত বক্স';

              return (
                <div className="space-y-3.5 text-xs">
                  {/* Direct Clickable Slide Boxes & Text Layers */}
                  <div className="rounded-lg border border-[#D4A853]/30 bg-[#0A101B] p-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-[#EAC779]">
                        স্লাইডের বক্স ও টেক্সট (ক্লিক করুন)
                      </p>
                      {selectedElId && (
                        <button
                          type="button"
                          onClick={() => setSelectedElId(null)}
                          className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                        >
                          ডিসিলেক্ট
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {builtInItems.map((item) => {
                        const isSel = selectedElId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setIllustratorMode(true);
                              if (item.hidden) {
                                updateBlockTransform(item.id, { hidden: false });
                              }
                              setSelectedElId(item.id);
                            }}
                            className={`rounded border px-2 py-0.5 text-[11px] cursor-pointer whitespace-nowrap ${
                              isSel
                                ? 'border-[#00D2FF] bg-[#00D2FF] text-[#04121F] font-bold'
                                : item.hidden
                                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 line-through'
                                  : 'border-white/15 bg-black/30 text-slate-200 hover:border-[#00D2FF]/60'
                            }`}
                          >
                            {item.label}
                            {item.hidden ? ' (লুকানো)' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Illustrator Freeform Layers Switcher */}
                  {(activeSlide.elements?.length ?? 0) > 0 && (
                    <div className="rounded-lg border border-[#00D2FF]/30 bg-[#0A1320] p-2 space-y-1.5">
                      <p className="text-[11px] font-bold text-[#00D2FF]">
                        অতিরিক্ত / কপি করা লেয়ার ({toBanglaDigits(activeSlide.elements!.length)})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {activeSlide.elements!.map((el, ei) => {
                          const isSel = selectedElId === el.id;
                          const label =
                            el.type === 'image'
                              ? 'লোগো'
                              : el.type === 'shape'
                                ? el.shapeKind === 'circle'
                                  ? 'বৃত্ত'
                                  : el.shapeKind === 'divider'
                                    ? 'লাইন'
                                    : 'শেপ'
                                : (el.text || 'টেক্সট').slice(0, 12);
                          return (
                            <button
                              key={el.id}
                              type="button"
                              onClick={() => {
                                setIllustratorMode(true);
                                setSelectedElId(el.id);
                              }}
                              className={`rounded border px-2 py-0.5 text-[11px] cursor-pointer whitespace-nowrap ${
                                isSel
                                  ? 'border-[#00D2FF] bg-[#00D2FF] text-[#04121F] font-bold'
                                  : 'border-white/15 bg-black/30 text-slate-200 hover:border-[#00D2FF]/60'
                              }`}
                            >
                              {toBanglaDigits(ei + 1)}. {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Built-In Selected Block Properties Inspector */}
                  {selectedBlockId && (
                    <div className="rounded-xl border border-[#00D2FF]/55 bg-[#0A1929] p-3 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2 gap-1">
                        <span className="inline-flex items-center gap-1 font-bold text-[#00D2FF] truncate">
                          <Pencil className="h-3.5 w-3.5 shrink-0" />
                          <span>{selectedBuiltInLabel}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => duplicateBlockTarget(selectedBlockId)}
                            className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            কপি
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlockTransform(selectedBlockId, null)}
                            className="rounded border border-amber-400/40 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                          >
                            রিসেট
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBlockTarget(selectedBlockId)}
                            className="rounded border border-rose-500/40 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            মুছুন
                          </button>
                        </div>
                      </div>

                      {/* Context-sensitive Direct Content Editor */}
                      {selectedBlockId === 'block:title' && (
                        <FormField label="মূল শিরোনাম" htmlFor="blk-title">
                          <Textarea
                            id="blk-title"
                            rows={2}
                            value={activeSlide.title}
                            onChange={(e) => updateActiveSlide({ title: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:subtitle' && (
                        <FormField label="উপ-শিরোনাম" htmlFor="blk-sub">
                          <Textarea
                            id="blk-sub"
                            rows={2}
                            value={activeSlide.subtitle ?? ''}
                            onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:cover-prompt' && (
                        <FormField label="বিবরণ / উপস্থাপক" htmlFor="blk-cp">
                          <Textarea
                            id="blk-cp"
                            rows={2}
                            value={activeSlide.prompt ?? ''}
                            onChange={(e) => updateActiveSlide({ prompt: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:question-box' && (
                        <div className="space-y-2">
                          {activeSlide.kind === 'custom' && (
                            <FormField label="শিরোনাম" htmlFor="blk-qt">
                              <Input
                                id="blk-qt"
                                value={activeSlide.title}
                                onChange={(e) => updateActiveSlide({ title: e.target.value })}
                              />
                            </FormField>
                          )}
                          <FormField label="প্রশ্ন / মূল টেক্সট" htmlFor="blk-qp">
                            <Textarea
                              id="blk-qp"
                              rows={3}
                              value={activeSlide.prompt ?? ''}
                              onChange={(e) => updateActiveSlide({ prompt: e.target.value })}
                            />
                          </FormField>
                        </div>
                      )}
                      {selectedBlockId === 'block:board-ref' && (
                        <FormField label="বোর্ড ট্যাগ" htmlFor="blk-bref">
                          <Input
                            id="blk-bref"
                            value={activeSlide.boardRef ?? ''}
                            onChange={(e) => updateActiveSlide({ boardRef: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:explanation-box' && (
                        <FormField label="উত্তরের ব্যাখ্যা" htmlFor="blk-exp">
                          <Textarea
                            id="blk-exp"
                            rows={2}
                            value={activeSlide.explanation ?? ''}
                            onChange={(e) => updateActiveSlide({ explanation: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:ribbon-text' && (
                        <FormField label="রিবন / ব্যানার টেক্সট" htmlFor="blk-rib">
                          <Input
                            id="blk-rib"
                            value={config.headerRibbonText ?? ''}
                            onChange={(e) =>
                              applyConfigUpdate({ headerRibbonText: e.target.value })
                            }
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:footer-title' && (
                        <FormField label="ফুটার বাম শিরোনাম" htmlFor="blk-ft">
                          <Input
                            id="blk-ft"
                            value={config.title}
                            onChange={(e) => applyConfigUpdate({ title: e.target.value })}
                          />
                        </FormField>
                      )}
                      {selectedBlockId === 'block:footer-wm' && (
                        <FormField label="চ্যানেল / ওয়াটারমার্ক" htmlFor="blk-fwm">
                          <Input
                            id="blk-fwm"
                            value={config.footerWatermark ?? ''}
                            onChange={(e) =>
                              applyConfigUpdate({ footerWatermark: e.target.value })
                            }
                          />
                        </FormField>
                      )}
                      {selectedBlockId.startsWith('block:card:') && (() => {
                        const cid = selectedBlockId.replace('block:card:', '');
                        const card = activeSlide.contentCards?.find((c) => c.id === cid);
                        if (!card) return null;
                        return (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={card.accent || '#38BDF8'}
                                onChange={(e) => {
                                  const next = activeSlide.contentCards!.map((c) =>
                                    c.id === cid ? { ...c, accent: e.target.value } : c
                                  );
                                  updateActiveSlide({ contentCards: next });
                                }}
                                className="h-7 w-8 rounded bg-transparent cursor-pointer shrink-0"
                              />
                              <Input
                                value={card.title ?? ''}
                                placeholder="কার্ড শিরোনাম"
                                onChange={(e) => {
                                  const next = activeSlide.contentCards!.map((c) =>
                                    c.id === cid ? { ...c, title: e.target.value } : c
                                  );
                                  updateActiveSlide({ contentCards: next });
                                }}
                              />
                            </div>
                            <Textarea
                              rows={2}
                              value={card.body}
                              onChange={(e) => {
                                const next = activeSlide.contentCards!.map((c) =>
                                  c.id === cid ? { ...c, body: e.target.value } : c
                                );
                                updateActiveSlide({ contentCards: next });
                              }}
                            />
                          </div>
                        );
                      })()}
                      {selectedBlockId.startsWith('block:option:') && (() => {
                        const oi = Number(selectedBlockId.replace('block:option:', ''));
                        const opt = activeSlide.options?.[oi];
                        if (!opt) return null;
                        return (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5">
                              <Input
                                className="w-14 text-center font-bold"
                                value={opt.label}
                                onChange={(e) => {
                                  const next = activeSlide.options!.map((o, i) =>
                                    i === oi ? { ...o, label: e.target.value } : o
                                  );
                                  updateActiveSlide({ options: next });
                                }}
                              />
                              <Input
                                value={opt.text}
                                onChange={(e) => {
                                  const next = activeSlide.options!.map((o, i) =>
                                    i === oi ? { ...o, text: e.target.value } : o
                                  );
                                  updateActiveSlide({ options: next });
                                }}
                              />
                            </div>
                            <label className="flex items-center gap-2 text-emerald-300 font-semibold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={opt.isCorrect}
                                onChange={() => {
                                  const next = activeSlide.options!.map((o, i) => ({
                                    ...o,
                                    isCorrect: i === oi,
                                  }));
                                  updateActiveSlide({ options: next });
                                }}
                                className="accent-emerald-400"
                              />
                              <span>সঠিক উত্তর হিসেবে চিহ্নিত করুন</span>
                            </label>
                          </div>
                        );
                      })()}
                      {(selectedBlockId === 'block:left-logo' ||
                        selectedBlockId === 'block:right-logo' ||
                        selectedBlockId === 'block:watermark-logo') && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              triggerFilePicker(
                                selectedBlockId === 'block:left-logo'
                                  ? 'left'
                                  : selectedBlockId === 'block:right-logo'
                                    ? 'right'
                                    : 'watermark'
                              )
                            }
                            className="rounded border border-white/25 bg-black/30 px-2.5 py-1 font-semibold hover:border-[#00D2FF] cursor-pointer"
                          >
                            নতুন ছবি আপলোড
                          </button>
                          <label className="flex items-center gap-2 w-full">
                            <span className="text-[10px]">লোগো সাইজ:</span>
                            <input
                              type="range"
                              min={20}
                              max={52}
                              value={Math.min(52, config.logoSizePx || 42)}
                              onChange={(e) =>
                                applyConfigUpdate({ logoSizePx: Number(e.target.value) })
                              }
                              className="flex-1 accent-[#00D2FF]"
                            />
                          </label>
                        </div>
                      )}

                      {/* Position (X / Y) & Width Sliders */}
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>বাম ↔ ডান (X)</span>
                            <span className="tabular-nums">
                              {toBanglaDigits(Math.round(selectedBlockTr?.dxPct || 0))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-60}
                            max={60}
                            step={1}
                            value={selectedBlockTr?.dxPct || 0}
                            onChange={(e) =>
                              updateBlockTransform(selectedBlockId, {
                                dxPct: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>উপর ↕ নিচ (Y)</span>
                            <span className="tabular-nums">
                              {toBanglaDigits(Math.round(selectedBlockTr?.dyPct || 0))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-60}
                            max={60}
                            step={1}
                            value={selectedBlockTr?.dyPct || 0}
                            onChange={(e) =>
                              updateBlockTransform(selectedBlockId, {
                                dyPct: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>প্রস্থ (Width)</span>
                            <span className="tabular-nums">
                              {toBanglaDigits(Math.round(selectedBlockTr?.wPct ?? 100))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={15}
                            max={100}
                            step={1}
                            value={selectedBlockTr?.wPct ?? 100}
                            onChange={(e) =>
                              updateBlockTransform(selectedBlockId, {
                                wPct: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>অপাসিটি</span>
                            <span className="tabular-nums">
                              {toBanglaDigits(Math.round((selectedBlockTr?.opacity ?? 1) * 100))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={5}
                            value={Math.round((selectedBlockTr?.opacity ?? 1) * 100)}
                            onChange={(e) =>
                              updateBlockTransform(selectedBlockId, {
                                opacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                      </div>

                      {/* Font Size, Weight, Align & Custom Colors */}
                      {selectedBlockId !== 'block:left-logo' &&
                        selectedBlockId !== 'block:right-logo' &&
                        selectedBlockId !== 'block:watermark-logo' && (
                          <>
                            <label className="block space-y-0.5">
                              <div className="flex justify-between text-[10px]">
                                <span>ফন্ট সাইজ</span>
                                <span className="tabular-nums">
                                  {selectedBlockTr?.fontSizePx
                                    ? `${toBanglaDigits(selectedBlockTr.fontSizePx)} px`
                                    : 'অটো'}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={12}
                                max={68}
                                value={selectedBlockTr?.fontSizePx ?? 24}
                                onChange={(e) =>
                                  updateBlockTransform(selectedBlockId, {
                                    fontSizePx: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-[#00D2FF]"
                              />
                            </label>

                            <div className="flex items-center gap-1">
                              {(['left', 'center', 'right'] as const).map((al) => (
                                <button
                                  key={al}
                                  type="button"
                                  onClick={() =>
                                    updateBlockTransform(selectedBlockId, { align: al })
                                  }
                                  className={`flex-1 flex items-center justify-center rounded border py-1 cursor-pointer ${
                                    selectedBlockTr?.align === al
                                      ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#7DD3FC]'
                                      : 'border-white/15'
                                  }`}
                                >
                                  {al === 'left' ? (
                                    <AlignLeft className="h-3.5 w-3.5" />
                                  ) : al === 'center' ? (
                                    <AlignCenter className="h-3.5 w-3.5" />
                                  ) : (
                                    <AlignRight className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              ))}
                              {(
                                [
                                  { w: 'normal', label: 'সাধারণ' },
                                  { w: 'bold', label: 'বোল্ড' },
                                ] as const
                              ).map((fw) => (
                                <button
                                  key={fw.w}
                                  type="button"
                                  onClick={() =>
                                    updateBlockTransform(selectedBlockId, { fontWeight: fw.w })
                                  }
                                  className={`rounded border px-2 py-1 text-[10px] cursor-pointer ${
                                    selectedBlockTr?.fontWeight === fw.w
                                      ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#7DD3FC]'
                                      : 'border-white/15'
                                  }`}
                                >
                                  {fw.label}
                                </button>
                              ))}
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] mb-1">টেক্সট রঙ</label>
                                <input
                                  type="color"
                                  value={selectedBlockTr?.color || config.customTextColor}
                                  onChange={(e) =>
                                    updateBlockTransform(selectedBlockId, { color: e.target.value })
                                  }
                                  className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                                />
                              </div>
                              <div>
                                <div className="flex items-center justify-between text-[10px] mb-1">
                                  <span>ব্যাকগ্রাউন্ড</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBlockTransform(selectedBlockId, {
                                        bgColor: 'transparent',
                                      })
                                    }
                                    className="text-sky-300 hover:underline cursor-pointer"
                                  >
                                    স্বচ্ছ
                                  </button>
                                </div>
                                <input
                                  type="color"
                                  value={
                                    selectedBlockTr?.bgColor &&
                                    selectedBlockTr.bgColor.startsWith('#')
                                      ? selectedBlockTr.bgColor
                                      : '#091020'
                                  }
                                  onChange={(e) =>
                                    updateBlockTransform(selectedBlockId, {
                                      bgColor: e.target.value,
                                    })
                                  }
                                  className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] mb-1">বর্ডার</label>
                                <input
                                  type="color"
                                  value={
                                    selectedBlockTr?.borderColor || config.customAccentColor
                                  }
                                  onChange={(e) =>
                                    updateBlockTransform(selectedBlockId, {
                                      borderColor: e.target.value,
                                    })
                                  }
                                  className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                                />
                              </div>
                            </div>
                          </>
                        )}
                    </div>
                  )}

                  {selectedElement ? (
                    <div className="rounded-xl border border-[#00D2FF]/50 bg-[#0A1929] p-3 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <span className="font-bold text-[#00D2FF]">লেয়ার প্রোপার্টিজ</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => reorderCanvasElement(selectedElement.id, 'up')}
                            title="সামনে আনুন"
                            className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] hover:bg-white/10 cursor-pointer"
                          >
                            সামনে
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderCanvasElement(selectedElement.id, 'down')}
                            title="পেছনে নিন"
                            className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] hover:bg-white/10 cursor-pointer"
                          >
                            পেছনে
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateCanvasElement(selectedElement.id)}
                            className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] hover:bg-white/10 cursor-pointer"
                          >
                            কপি
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCanvasElement(selectedElement.id)}
                            className="rounded border border-rose-500/40 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            মুছুন
                          </button>
                        </div>
                      </div>

                      {(selectedElement.type === 'text' || selectedElement.type === 'badge') && (
                        <>
                          <FormField label="টেক্সট" htmlFor="el-text-edit">
                            <Textarea
                              id="el-text-edit"
                              rows={2}
                              value={selectedElement.text ?? ''}
                              onChange={(e) =>
                                updateCanvasElement(selectedElement.id, { text: e.target.value })
                              }
                            />
                          </FormField>

                          <label className="block space-y-1">
                            <div className="flex justify-between">
                              <span>ফন্ট সাইজ</span>
                              <span className="tabular-nums">
                                {toBanglaDigits(selectedElement.fontSize || 24)} px
                              </span>
                            </div>
                            <input
                              type="range"
                              min={12}
                              max={72}
                              value={selectedElement.fontSize || 24}
                              onChange={(e) =>
                                updateCanvasElement(selectedElement.id, {
                                  fontSize: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#00D2FF]"
                            />
                          </label>

                          <div className="grid grid-cols-3 gap-1 text-[11px]">
                            {(
                              [
                                { w: 'normal', label: 'সাধারণ' },
                                { w: 'bold', label: 'বোল্ড' },
                                { w: 'extrabold', label: 'গাঢ় বোল্ড' },
                              ] as const
                            ).map((item) => (
                              <button
                                key={item.w}
                                type="button"
                                onClick={() =>
                                  updateCanvasElement(selectedElement.id, { fontWeight: item.w })
                                }
                                className={`rounded border py-1 cursor-pointer ${
                                  (selectedElement.fontWeight || 'bold') === item.w
                                    ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#7DD3FC] font-bold'
                                    : 'border-white/15'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1">
                            {(['left', 'center', 'right'] as const).map((al) => (
                              <button
                                key={al}
                                type="button"
                                onClick={() =>
                                  updateCanvasElement(selectedElement.id, { align: al })
                                }
                                className={`flex-1 flex items-center justify-center rounded border py-1 cursor-pointer ${
                                  (selectedElement.align || 'left') === al
                                    ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#7DD3FC]'
                                    : 'border-white/15'
                                }`}
                              >
                                {al === 'left' ? (
                                  <AlignLeft className="h-3.5 w-3.5" />
                                ) : al === 'center' ? (
                                  <AlignCenter className="h-3.5 w-3.5" />
                                ) : (
                                  <AlignRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateCanvasElement(selectedElement.id, {
                                  xPct: Number((50 - selectedElement.wPct / 2).toFixed(1)),
                                })
                              }
                              className="rounded border border-white/15 px-2 py-1 text-[10px] hover:border-[#00D2FF] cursor-pointer whitespace-nowrap"
                            >
                              মাঝে আনুন
                            </button>
                          </div>
                        </>
                      )}

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] mb-1">টেক্সট রঙ</label>
                          <input
                            type="color"
                            value={selectedElement.color || '#FFFFFF'}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, { color: e.target.value })
                            }
                            className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[10px] mb-1">
                            <span>ব্যাকগ্রাউন্ড</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCanvasElement(selectedElement.id, { bgColor: 'transparent' })
                              }
                              className="text-sky-300 hover:underline cursor-pointer"
                            >
                              স্বচ্ছ
                            </button>
                          </div>
                          <input
                            type="color"
                            value={
                              selectedElement.bgColor && selectedElement.bgColor.startsWith('#')
                                ? selectedElement.bgColor
                                : '#0F172A'
                            }
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, { bgColor: e.target.value })
                            }
                            className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] mb-1">বর্ডার</label>
                          <input
                            type="color"
                            value={selectedElement.borderColor || '#38BDF8'}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, {
                                borderColor: e.target.value,
                                borderWidth: selectedElement.borderWidth || 2,
                              })
                            }
                            className="h-7 w-full rounded border border-white/25 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>বর্ডার পুরুত্ব</span>
                            <span>{toBanglaDigits(selectedElement.borderWidth || 0)} px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={8}
                            value={selectedElement.borderWidth || 0}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, {
                                borderWidth: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>কোনা গোলাকার</span>
                            <span>{toBanglaDigits(selectedElement.borderRadius || 0)} px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={32}
                            value={selectedElement.borderRadius || 0}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, {
                                borderRadius: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>স্বচ্ছতা (Opacity)</span>
                            <span>
                              {toBanglaDigits(Math.round((selectedElement.opacity ?? 1) * 100))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round((selectedElement.opacity ?? 1) * 100)}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, {
                                opacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                        <label className="block space-y-0.5">
                          <div className="flex justify-between text-[10px]">
                            <span>ঘূর্ণন (Rotation)</span>
                            <span>{toBanglaDigits(selectedElement.rotation || 0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={1}
                            value={selectedElement.rotation || 0}
                            onChange={(e) =>
                              updateCanvasElement(selectedElement.id, {
                                rotation: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#00D2FF]"
                          />
                        </label>
                      </div>
                    </div>
                  ) : !selectedBlockId ? (
                    <div className="rounded-lg border border-white/10 bg-[#0A0D14] p-2.5 text-[11px] text-slate-300">
                      <p className="font-semibold text-[#00D2FF] mb-0.5">
                        ডিরেক্ট ইলাস্ট্রেটর এডিট:
                      </p>
                      <p>
                        স্লাইডের যেকোনো বক্স, প্রশ্ন, অপশন, কার্ড, লোগো বা টেক্সটে ক্লিক করে টেনে সরান, ডাবল-ক্লিকে এডিট করুন এবং কপি/ডুপ্লিকেট করুন।
                      </p>
                    </div>
                  ) : null}

                {/* Slide Kind & Highlight Color Quick Switcher */}
                <div className="rounded-lg border border-white/15 bg-[#0A0D14] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#EAC779]">স্লাইড ধরন ও অ্যাকসেন্ট রঙ</span>
                    <input
                      type="color"
                      value={activeSlide.highlightColor || config.customAccentColor}
                      disabled={activeSource !== 'main'}
                      onChange={(e) => updateActiveSlide({ highlightColor: e.target.value })}
                      className="h-6 w-8 rounded border border-white/25 bg-transparent cursor-pointer"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {SLIDE_COLORFUL_PALETTE.map((col) => (
                      <button
                        key={col}
                        type="button"
                        disabled={activeSource !== 'main'}
                        onClick={() => updateActiveSlide({ highlightColor: col })}
                        style={{ backgroundColor: col }}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          activeSlide.highlightColor === col
                            ? 'ring-2 ring-white scale-110'
                            : 'border-white/25'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-[10px]">
                    {(
                      [
                        { k: 'title', label: 'কভার' },
                        { k: 'divider', label: 'অধ্যায়' },
                        { k: 'question', label: 'প্রশ্ন' },
                        { k: 'custom', label: 'কার্ড' },
                        { k: 'summary', label: 'শেষ' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.k}
                        type="button"
                        disabled={activeSource !== 'main'}
                        onClick={() => updateActiveSlide({ kind: item.k })}
                        className={`rounded border py-1 font-semibold cursor-pointer ${
                          activeSlide.kind === item.k
                            ? 'border-[#EAC779] bg-[#D4A853] text-[#090B0E]'
                            : 'border-white/15 text-slate-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Question Frame & Options Position */}
                <div className="rounded-lg border border-white/15 bg-[#0A0D14] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#EAC779]">প্রশ্ন ফ্রেম ও অপশন পজিশন</span>
                    {activeSlide.frameLayout && (
                      <button
                        type="button"
                        onClick={() => updateActiveSlide({ frameLayout: undefined })}
                        className="text-[10px] text-rose-300 hover:underline cursor-pointer"
                      >
                        রিসেট
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[11px]">
                    {(
                      [
                        { id: 'full', label: 'স্বাভাবিক' },
                        { id: 'right', label: 'ডানে (বামে সলভ)' },
                        { id: 'left', label: 'বাম পাশে' },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() =>
                          updateActiveSlide({
                            frameLayout: { ...activeSlide.frameLayout, optAlign: pos.id },
                          })
                        }
                        className={`rounded border py-1 font-semibold cursor-pointer whitespace-nowrap ${
                          (activeSlide.frameLayout?.optAlign ||
                            (config.optionsRightColumn ? 'right' : 'full')) === pos.id
                            ? 'border-[#00A859] bg-[#00A859] text-white'
                            : 'border-white/15 text-slate-300'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-0.5">
                      <span className="text-[10px] opacity-80">প্রশ্ন বক্স উপর/নিচ</span>
                      <input
                        type="range"
                        min={-15}
                        max={40}
                        value={activeSlide.frameLayout?.qY || 0}
                        onChange={(e) =>
                          updateActiveSlide({
                            frameLayout: { ...activeSlide.frameLayout, qY: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-[#EAC779]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] opacity-80">অপশন উপর/নিচ</span>
                      <input
                        type="range"
                        min={-15}
                        max={40}
                        value={activeSlide.frameLayout?.optY || 0}
                        onChange={(e) =>
                          updateActiveSlide({
                            frameLayout: {
                              ...activeSlide.frameLayout,
                              optY: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#EAC779]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] opacity-80">প্রশ্ন বক্স প্রস্থ (%)</span>
                      <input
                        type="range"
                        min={45}
                        max={100}
                        value={activeSlide.frameLayout?.qW || 100}
                        onChange={(e) =>
                          updateActiveSlide({
                            frameLayout: { ...activeSlide.frameLayout, qW: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-[#EAC779]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] opacity-80">অপশন প্রস্থ (%)</span>
                      <input
                        type="range"
                        min={35}
                        max={100}
                        value={activeSlide.frameLayout?.optW || 100}
                        onChange={(e) =>
                          updateActiveSlide({
                            frameLayout: {
                              ...activeSlide.frameLayout,
                              optW: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#EAC779]"
                      />
                    </label>
                  </div>
                </div>

                <FormField label="স্লাইড শিরোনাম" htmlFor="ed-title">
                  <Input
                    id="ed-title"
                    value={activeSlide.title}
                    disabled={activeSource !== 'main'}
                    onChange={(e) => updateActiveSlide({ title: e.target.value })}
                  />
                </FormField>

                {(activeSlide.kind === 'title' ||
                  activeSlide.kind === 'divider' ||
                  activeSlide.kind === 'summary') && (
                  <FormField label="উপ-শিরোনাম (Subtitle)" htmlFor="ed-subtitle">
                    <Input
                      id="ed-subtitle"
                      value={activeSlide.subtitle ?? ''}
                      disabled={activeSource !== 'main'}
                      onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                    />
                  </FormField>
                )}

                {(activeSlide.kind === 'question' || activeSlide.kind === 'answer') && (
                  <FormField label="বোর্ড / পরীক্ষার ট্যাগ (যেমন [রা. বো. ২৪])" htmlFor="ed-board">
                    <Input
                      id="ed-board"
                      value={activeSlide.boardRef ?? ''}
                      disabled={activeSource !== 'main'}
                      onChange={(e) => updateActiveSlide({ boardRef: e.target.value })}
                    />
                  </FormField>
                )}

                <FormField label="মূল প্রশ্ন / টেক্সট" htmlFor="ed-prompt">
                  <Textarea
                    id="ed-prompt"
                    rows={3}
                    value={activeSlide.prompt ?? ''}
                    disabled={activeSource !== 'main'}
                    onChange={(e) => updateActiveSlide({ prompt: e.target.value })}
                  />
                </FormField>

                {(activeSlide.kind === 'question' ||
                  activeSlide.kind === 'answer' ||
                  (activeSlide.options && activeSlide.options.length > 0)) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[#EAC779]">বিকল্পসমূহ ও সঠিক উত্তর</p>
                      {activeSource === 'main' && (
                        <button
                          type="button"
                          onClick={() => {
                            const cur = activeSlide.options ?? [];
                            const nextLabel = ['a', 'b', 'c', 'd', 'e', 'f'][cur.length] || `${cur.length + 1}`;
                            updateActiveSlide({
                              options: [
                                ...cur,
                                { label: nextLabel, text: 'নতুন অপশন', isCorrect: cur.length === 0 },
                              ],
                            });
                          }}
                          className="inline-flex items-center gap-0.5 text-[11px] text-[#34D399] hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>অপশন</span>
                        </button>
                      )}
                    </div>
                    {(activeSlide.options ?? []).map((opt, oi) => (
                      <div key={`${opt.label}-${oi}`} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name="correct-option-edit"
                          checked={opt.isCorrect}
                          disabled={activeSource !== 'main'}
                          onChange={() => {
                            const updatedOpts = activeSlide.options!.map((o, idx) => ({
                              ...o,
                              isCorrect: idx === oi,
                            }));
                            updateActiveSlide({ options: updatedOpts });
                          }}
                          className="accent-emerald-400 shrink-0"
                        />
                        <span className="font-bold text-[#D4A853] w-4 shrink-0">{opt.label})</span>
                        <Input
                          value={opt.text}
                          disabled={activeSource !== 'main'}
                          onChange={(e) => {
                            const updatedOpts = activeSlide.options!.map((o, idx) =>
                              idx === oi ? { ...o, text: e.target.value } : o
                            );
                            updateActiveSlide({ options: updatedOpts });
                          }}
                        />
                        {activeSource === 'main' && (activeSlide.options?.length ?? 0) > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = activeSlide.options!.filter((_, idx) => idx !== oi);
                              updateActiveSlide({ options: next });
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {(activeSlide.kind === 'custom' ||
                  (activeSlide.contentCards && activeSlide.contentCards.length > 0)) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[#EAC779]">কালার কার্ডসমূহ</p>
                      {activeSource === 'main' && (
                        <button
                          type="button"
                          onClick={() => {
                            const cur = activeSlide.contentCards ?? [];
                            updateActiveSlide({
                              contentCards: [
                                ...cur,
                                {
                                  id: `card-${Date.now().toString(36)}`,
                                  title: `পয়েন্ট ${toBanglaDigits(cur.length + 1)}`,
                                  body: 'নতুন তথ্য লিখুন...',
                                  accent:
                                    SLIDE_COLORFUL_PALETTE[
                                      cur.length % SLIDE_COLORFUL_PALETTE.length
                                    ],
                                },
                              ],
                            });
                          }}
                          className="inline-flex items-center gap-0.5 text-[11px] text-[#34D399] hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>নতুন কার্ড</span>
                        </button>
                      )}
                    </div>
                    {(activeSlide.contentCards ?? []).map((card, ci) => (
                      <div
                        key={card.id}
                        className="rounded-lg border border-white/15 bg-[#0A0D12] p-2 space-y-1.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={card.accent || '#38BDF8'}
                            onChange={(e) => {
                              const nextCards = activeSlide.contentCards!.map((c, idx) =>
                                idx === ci ? { ...c, accent: e.target.value } : c
                              );
                              updateActiveSlide({ contentCards: nextCards });
                            }}
                            className="h-6 w-7 rounded bg-transparent cursor-pointer shrink-0"
                          />
                          <Input
                            value={card.title ?? ''}
                            placeholder="কার্ড শিরোনাম"
                            onChange={(e) => {
                              const nextCards = activeSlide.contentCards!.map((c, idx) =>
                                idx === ci ? { ...c, title: e.target.value } : c
                              );
                              updateActiveSlide({ contentCards: nextCards });
                            }}
                          />
                          {activeSource === 'main' && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextCards = activeSlide.contentCards!.filter(
                                  (_, idx) => idx !== ci
                                );
                                updateActiveSlide({ contentCards: nextCards });
                              }}
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <Textarea
                          rows={2}
                          value={card.body}
                          onChange={(e) => {
                            const nextCards = activeSlide.contentCards!.map((c, idx) =>
                              idx === ci ? { ...c, body: e.target.value } : c
                            );
                            updateActiveSlide({ contentCards: nextCards });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {(activeSlide.kind === 'question' ||
                  activeSlide.kind === 'answer' ||
                  activeSlide.kind === 'custom') && (
                  <FormField label="উত্তরের ব্যাখ্যা" htmlFor="ed-exp">
                    <Textarea
                      id="ed-exp"
                      rows={2}
                      value={activeSlide.explanation ?? ''}
                      disabled={activeSource !== 'main'}
                      onChange={(e) => updateActiveSlide({ explanation: e.target.value })}
                    />
                  </FormField>
                )}
              </div>
              );
            })()}
          </Card>
        </div>
      </div>

      {/* Random Text Magic / MCQ Paste / Bank / Saved Papers Import Modal */}
      {showImportModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <Card className="w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#D4A853]/25 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Wand2 className="h-5 w-5 text-[#38BDF8]" />
                <h2 className="text-lg font-bold text-[#F5EFE2]">
                  র‍্যান্ডম টেক্সট, MCQ পেস্ট, প্রশ্নব্যাংক বা প্রশ্নপত্র থেকে অটো স্লাইড
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1.5 text-[#9DA6B5] hover:bg-white/5 hover:text-[#F5EFE2] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-5 pt-3 flex flex-wrap gap-2 border-b border-[#D4A853]/15">
              <button
                type="button"
                onClick={() => setImportMode('random')}
                className={`px-3.5 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  importMode === 'random'
                    ? 'border-[#38BDF8] text-[#38BDF8]'
                    : 'border-transparent text-[#9DA6B5] hover:text-[#F5EFE2]'
                }`}
              >
                <Wand2 className="inline h-4 w-4 mr-1.5" />
                র‍্যান্ডম টেক্সট → অটো কালার স্লাইড
              </button>
              <button
                type="button"
                onClick={() => setImportMode('paste')}
                className={`px-3.5 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  importMode === 'paste'
                    ? 'border-[#EAC779] text-[#EAC779]'
                    : 'border-transparent text-[#9DA6B5] hover:text-[#F5EFE2]'
                }`}
              >
                MCQ ব্যাচ পেস্ট
              </button>
              <button
                type="button"
                onClick={() => setImportMode('bank')}
                className={`px-3.5 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  importMode === 'bank'
                    ? 'border-[#EAC779] text-[#EAC779]'
                    : 'border-transparent text-[#9DA6B5] hover:text-[#F5EFE2]'
                }`}
              >
                প্রশ্নব্যাংক
              </button>
              <button
                type="button"
                onClick={() => setImportMode('papers')}
                className={`px-3.5 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  importMode === 'papers'
                    ? 'border-[#EAC779] text-[#EAC779]'
                    : 'border-transparent text-[#9DA6B5] hover:text-[#F5EFE2]'
                }`}
              >
                প্রশ্নপত্র ({toBanglaDigits(savedPapersList.length)})
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {importMode === 'random' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8C0CE]">
                    <span>
                      যেকোনো এলোমেলো নোটস, পয়েন্ট, `# অধ্যায়`, `কী-ওয়ার্ড: বর্ণনা` অথবা MCQ পেস্ট করুন — সিস্টেম নিজেই সুন্দর কালারফুল কার্ড ও স্লাইডে সাজিয়ে দেবে।
                    </span>
                    <button
                      type="button"
                      onClick={() => setRandomInputText(SAMPLE_RANDOM_NOTES)}
                      className="font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      নমুনা নোটস ও MCQ লোড করুন
                    </button>
                  </div>
                  <Textarea
                    rows={11}
                    value={randomInputText}
                    onChange={(e) => setRandomInputText(e.target.value)}
                    placeholder={SAMPLE_RANDOM_NOTES}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#38BDF8]/30 bg-[#090B10] px-4 py-2.5 text-sm">
                    <span className="text-[#E5E0D5] tabular-nums">
                      অটো-সাজানো স্লাইড:{' '}
                      <strong className="text-[#38BDF8]">
                        {toBanglaDigits(randomPreviewSlides.length)}টি রঙিন স্লাইড
                      </strong>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleGenerateFromRandomText('append')}
                        disabled={randomPreviewSlides.length === 0}
                      >
                        <span>বিদ্যমান স্লাইডে যোগ করুন</span>
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleGenerateFromRandomText('replace')}
                        disabled={randomPreviewSlides.length === 0}
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>অটো সাজিয়ে স্লাইড বানান</span>
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {importMode === 'paste' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8C0CE]">
                    <span>
                      নম্বরসহ প্রশ্ন, `[রা. বো. ২৪]` বোর্ড ট্যাগ, ক/খ/গ/ঘ বা a/b/c/d অপশন এবং উত্তর/ব্যাখ্যা লিখুন।
                    </span>
                    <button
                      type="button"
                      onClick={() => setRawMcqText(getSampleRawMcqText12())}
                      className="font-semibold text-[#EAC779] hover:underline cursor-pointer"
                    >
                      ১২টি নমুনা MCQ লোড করুন
                    </button>
                  </div>
                  <Textarea
                    rows={11}
                    value={rawMcqText}
                    onChange={(e) => setRawMcqText(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4A853]/25 bg-[#090B10] px-4 py-2.5 text-sm">
                    <span className="text-[#E5E0D5] tabular-nums">
                      শনাক্তকৃত MCQ:{' '}
                      <strong className="text-[#EAC779]">
                        {toBanglaDigits(parsedPreview.length)}টি
                      </strong>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleGenerateFromPaste('temp')}
                        disabled={parsedPreview.length === 0}
                      >
                        <span>অস্থায়ী স্লাইডে দেখান</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleGenerateFromPaste('append')}
                        disabled={parsedPreview.length === 0}
                      >
                        <span>মূলের সাথে যোগ করুন</span>
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleGenerateFromPaste('replace')}
                        disabled={parsedPreview.length === 0}
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>নতুন স্লাইড তৈরি</span>
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {importMode === 'bank' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <FormField label="শ্রেণি" htmlFor="imp-class">
                      <Select
                        id="imp-class"
                        value={bankClassId}
                        onChange={(e) => {
                          setBankClassId(e.target.value);
                          setBankSubjectId('');
                        }}
                      >
                        <option value="">সকল শ্রেণি</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameBn}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="বিষয়" htmlFor="imp-sub">
                      <Select
                        id="imp-sub"
                        value={bankSubjectId}
                        onChange={(e) => setBankSubjectId(e.target.value)}
                      >
                        <option value="">সকল বিষয়</option>
                        {filteredBankSubjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nameBn}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="সর্বোচ্চ MCQ সংখ্যা" htmlFor="imp-limit">
                      <Input
                        id="imp-limit"
                        type="number"
                        min={1}
                        max={100}
                        value={bankLimit}
                        onChange={(e) => setBankLimit(Number(e.target.value) || 12)}
                      />
                    </FormField>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleImportFromBank}>
                      <BookOpen className="h-4 w-4" />
                      <span>প্রশ্নব্যাংক থেকে স্লাইড তৈরি করুন</span>
                    </Button>
                  </div>
                </div>
              )}

              {importMode === 'papers' && (
                <div className="space-y-3">
                  {savedPapersList.length === 0 ? (
                    <p className="text-sm text-[#9DA6B5] py-6 text-center">
                      এখনো কোনো প্রশ্নপত্র সংরক্ষিত নেই।
                    </p>
                  ) : (
                    savedPapersList.map((paper) => (
                      <div
                        key={paper.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#F5EFE2] truncate">
                            {stripHtmlToText(paper.title)}
                          </p>
                          <p className="text-xs text-[#9DA6B5] tabular-nums">
                            {stripHtmlToText(paper.schoolName)} · {toBanglaDigits(paper.items.length)}টি প্রশ্ন
                          </p>
                        </div>
                        <Button size="sm" onClick={() => handleImportFromPaper(paper.id)}>
                          স্লাইডে আনুন
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Fullscreen Slide / Smartboard Classroom Mode (ALL Smartboard options & Art Tools live cleanly here!) */}
      {isPresenting && activeSlide && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#05080D] flex flex-col font-bangla"
          onPointerDownCapture={(e) => {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
              reclaimBoardFocus();
            }
          }}
        >
          {/* Smartboard Classroom Header Toolbar */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-3 sm:px-4 py-2 bg-[#090E17]">
            <div className="min-w-0 max-w-[200px]">
              <p className="font-bold text-xs sm:text-sm text-[#F5EFE2] truncate">
                {stripHtmlToText(config.title)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                স্লাইড {toBanglaDigits(safeIndex + 1)} / {toBanglaDigits(displayedSlides.length)}
              </p>
            </div>

            {/* Smartboard Live Controls (Device View, Theme, A-/A+, Spacing, Sliders, Art Tools) */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
              <div className="inline-flex rounded-lg border border-white/15 bg-[#0A0D14] p-0.5">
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
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold cursor-pointer ${
                      viewMode === id ? 'bg-[#00A859] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg border border-white/15 bg-[#0A0D14] p-0.5">
                {SMARTBOARD_THEME_PRESETS.map((preset) => {
                  const active =
                    config.customBgColor.toUpperCase() === preset.bg.toUpperCase() &&
                    !smartAppearance.boxBgColor;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplySmartPreset(preset.id)}
                      className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                        active ? 'bg-[#00A859] text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepFontSizes(-2)}
                  className="rounded-lg border border-white/15 bg-[#0A0D14] px-2 py-1 font-bold text-slate-200 hover:border-white/35 cursor-pointer"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => stepFontSizes(2)}
                  className="rounded-lg border border-white/15 bg-[#0A0D14] px-2 py-1 font-bold text-slate-200 hover:border-white/35 cursor-pointer"
                >
                  A+
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-white/15 bg-[#0A0D14] p-0.5">
                <button
                  type="button"
                  onClick={() => applyLayoutPreset('compact')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    smartAppearance.layoutMode === 'compact'
                      ? 'bg-[#00A859] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  স্পেস ছাড়া
                </button>
                <button
                  type="button"
                  onClick={() => applyLayoutPreset('classic')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    smartAppearance.layoutMode === 'classic'
                      ? 'bg-[#00A859] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  আগের মতো
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSmartSettingsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold cursor-pointer ${
                  smartSettingsOpen
                    ? 'border-[#00A859] bg-[#00A859] text-white'
                    : 'border-white/20 text-slate-200 hover:bg-white/10'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>স্লাইডার ও কালার</span>
              </button>

              <button
                type="button"
                onClick={() => setDockOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold cursor-pointer ${
                  dockOpen
                    ? 'border-[#00A8D8] bg-[#00A8D8] text-white'
                    : 'border-white/20 text-slate-200 hover:bg-white/10'
                }`}
              >
                <PenTool className="h-3.5 w-3.5 shrink-0" />
                <span>আর্ট টুলস</span>
              </button>

              <SmartboardClassRecorder
                classTitle={stripHtmlToText(config.title)}
                boardStageRef={presenterStageRef}
                penCanvasRef={presenterCanvasRef}
                boardBgHex={config.customBgColor}
                slideKey={`${slideDrawKey}|${revealAnswer}|${showExp}|${blankBoard}|${viewMode}|${config.customBgColor}|${smartAppearance.questionFontSize}|${smartAppearance.optionFontSize}`}
              />
            </div>

            {/* Export & Close Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExportIncludeAnswers((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold cursor-pointer ${
                  exportIncludeAnswers
                    ? 'border-[#00A859] bg-[#00A859] text-white'
                    : 'border-white/20 text-slate-300'
                }`}
              >
                {exportIncludeAnswers && <Check className="h-3 w-3" />}
                <span>উত্তরসহ</span>
              </button>
              <button
                type="button"
                disabled={Boolean(exportState)}
                onClick={() => handleExportAllDeck('pdf')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>সব PDF</span>
              </button>
              <button
                type="button"
                disabled={Boolean(exportState)}
                onClick={() => handleExportAllDeck('pptx')}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00A8D8] hover:bg-[#0090BA] px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>সব PPTX</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSmartSettingsOpen(false);
                  setIsPresenting(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1 text-xs font-bold text-white cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>বন্ধ করুন (Esc)</span>
              </button>
            </div>
          </header>

          {/* Smartboard Right Drawer: Sliders & Colors */}
          {smartSettingsOpen && (
            <aside className="fixed right-3 top-[60px] bottom-[68px] z-40 w-80 overflow-y-auto rounded-2xl border border-white/20 bg-[#0F172A]/95 text-slate-100 backdrop-blur-xl p-4 shadow-2xl space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
                <span className="font-bold text-sm text-[#00A859]">বোর্ড স্লাইডার ও কালার</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSmartAppearance({
                        ...DEFAULT_APPEARANCE,
                        layoutMode: 'compact',
                        showHeaderInfo: true,
                        boxMinHeightPx: 0,
                        boxMarginTopPx: 0,
                        boxPaddingTopPx: 14,
                        boxPaddingBottomPx: 20,
                        boxPaddingXPx: 24,
                        questionFontSize: 22,
                        optionFontSize: 18,
                      })
                    }
                    className="inline-flex items-center gap-1 opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    রিসেট
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmartSettingsOpen(false)}
                    className="p-0.5 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>প্রশ্ন ফন্ট সাইজ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.questionFontSize)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={46}
                  step={1}
                  value={smartAppearance.questionFontSize}
                  onChange={(e) => updateAppearance('questionFontSize', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>অপশন ফন্ট সাইজ</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.optionFontSize)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={36}
                  step={1}
                  value={smartAppearance.optionFontSize}
                  onChange={(e) => updateAppearance('optionFontSize', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>উপর থেকে মার্জিন</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.boxMarginTopPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={2}
                  value={smartAppearance.boxMarginTopPx}
                  onChange={(e) => updateAppearance('boxMarginTopPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>ভেতরের উপরের প্যাডিং</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.boxPaddingTopPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={120}
                  step={2}
                  value={smartAppearance.boxPaddingTopPx}
                  onChange={(e) => updateAppearance('boxPaddingTopPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>ভেতরের নিচের পেন স্পেস</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.boxPaddingBottomPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={180}
                  step={4}
                  value={smartAppearance.boxPaddingBottomPx}
                  onChange={(e) => updateAppearance('boxPaddingBottomPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>বক্সের দুই পাশের প্যাডিং</span>
                  <span className="tabular-nums opacity-80">
                    {toBanglaDigits(smartAppearance.boxPaddingXPx)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={80}
                  step={2}
                  value={smartAppearance.boxPaddingXPx}
                  onChange={(e) => updateAppearance('boxPaddingXPx', Number(e.target.value))}
                  className="w-full accent-[#00A859] cursor-pointer"
                />
              </label>

              <div className="space-y-1.5 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span>বক্সের রঙ</span>
                  {smartAppearance.boxBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('boxBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={smartAppearance.boxBgColor || '#132A21'}
                    onChange={(e) => updateAppearance('boxBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-white/25 bg-transparent cursor-pointer"
                  />
                  {BOX_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('boxBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        smartAppearance.boxBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>প্রশ্নের টেক্সট কালার</span>
                  {smartAppearance.questionTextColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('questionTextColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={smartAppearance.questionTextColor || '#FFFFFF'}
                    onChange={(e) => updateAppearance('questionTextColor', e.target.value)}
                    className="h-7 w-9 rounded border border-white/25 bg-transparent cursor-pointer"
                  />
                  {QUESTION_TEXT_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('questionTextColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        smartAppearance.questionTextColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>প্রশ্নের ব্যাকগ্রাউন্ড</span>
                  {smartAppearance.questionBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('questionBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={smartAppearance.questionBgColor || '#132A21'}
                    onChange={(e) => updateAppearance('questionBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-white/25 bg-transparent cursor-pointer"
                  />
                  {QUESTION_BG_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('questionBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        smartAppearance.questionBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>অপশনের ব্যাকগ্রাউন্ড</span>
                  {smartAppearance.optionBgColor && (
                    <button
                      type="button"
                      onClick={() => updateAppearance('optionBgColor', '')}
                      className="text-[11px] text-[#00A859] hover:underline cursor-pointer"
                    >
                      ডিফল্ট
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="color"
                    value={smartAppearance.optionBgColor || '#1E293B'}
                    onChange={(e) => updateAppearance('optionBgColor', e.target.value)}
                    className="h-7 w-9 rounded border border-white/25 bg-transparent cursor-pointer"
                  />
                  {OPTION_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.label}
                      onClick={() => updateAppearance('optionBgColor', sw.value)}
                      style={{ backgroundColor: sw.value }}
                      className={`h-6 w-6 rounded-full border cursor-pointer ${
                        smartAppearance.optionBgColor === sw.value
                          ? 'ring-2 ring-[#00A859] border-white'
                          : 'border-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-2 border-t border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smartAppearance.showHeaderInfo}
                  onChange={(e) => updateAppearance('showHeaderInfo', e.target.checked)}
                  className="accent-[#00A859]"
                />
                <span>নিচের ফুটার ও স্লাইড নম্বর দেখান</span>
              </label>

              {(totalSavedStrokesCount > 0 || Object.keys(blankSlides).length > 0) && (
                <button
                  type="button"
                  onClick={handleClearAllDrawings}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>সব স্লাইডের আঁকা মুছুন ({toBanglaDigits(totalSavedStrokesCount)})</span>
                </button>
              )}
            </aside>
          )}

          {/* Epic Pen Floating Dock (ONLY in Fullscreen Smartboard Mode) */}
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
              settingsOpen={smartSettingsOpen}
              isLightTheme={isLightActiveTheme}
              onCloseDock={() => {
                setDockOpen(false);
                setActiveTool('cursor');
              }}
            />
          )}

          {/* Responsive Presenter Stage Area */}
          <div className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-5 relative overflow-y-auto">
            {displayedSlides.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() => goToSlide(safeIndex - 1)}
                  aria-label="পূর্ববর্তী স্লাইড"
                  className="hidden md:flex fixed left-3 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-[#00A859] hover:border-[#00A859] disabled:opacity-25 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= displayedSlides.length - 1}
                  onClick={() => goToSlide(safeIndex + 1)}
                  aria-label="পরবর্তী স্লাইড"
                  className={`hidden md:flex fixed top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white hover:bg-[#00A859] hover:border-[#00A859] disabled:opacity-25 cursor-pointer ${
                    smartSettingsOpen
                      ? dockOpen
                        ? 'right-[24.25rem]'
                        : 'right-[21rem]'
                      : dockOpen
                        ? 'right-16'
                        : 'right-3'
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div
              ref={presenterStageRef}
              style={{ maxWidth: presenterStageMaxWidth }}
              className={`relative w-full mx-auto rounded-xl border border-[#D4A853]/35 shadow-2xl overflow-hidden ${
                viewMode !== 'desktop' ? 'max-h-[calc(100vh-156px)] overflow-y-auto' : ''
              }`}
            >
              {viewMode === 'desktop' ? (
                <ScaledSlideFrame aspectRatio={config.aspectRatio}>
                  <SlideCanvasView
                    slide={activeSlide}
                    config={config}
                    slideNumber={safeIndex + 1}
                    totalSlides={displayedSlides.length}
                    smartAppearance={smartAppearance}
                    revealAnswer={revealAnswer}
                    showExplanation={showExp}
                  />
                </ScaledSlideFrame>
              ) : (
                <div className="min-h-[480px] flex flex-col">
                  <SlideCanvasView
                    slide={activeSlide}
                    config={config}
                    slideNumber={safeIndex + 1}
                    totalSlides={displayedSlides.length}
                    adaptiveDeviceMode={viewMode}
                    smartAppearance={smartAppearance}
                    revealAnswer={revealAnswer}
                    showExplanation={showExp}
                  />
                </div>
              )}

              {blankBoard && (
                <div
                  className="absolute inset-0 z-[15]"
                  style={{ backgroundColor: config.customBgColor }}
                />
              )}

              {/* Interactive Epic Pen Canvas */}
              <canvas
                ref={presenterCanvasRef}
                data-export-skip="true"
                onPointerEnter={(e) => {
                  if (activeTool !== 'cursor' && activeTool !== 'text' && e.pointerType !== 'touch') {
                    handCursorRef.current?.move(e.clientX, e.clientY);
                  }
                }}
                onPointerDown={(e) => {
                  if (activeTool === 'cursor' || !presenterStageRef.current || !slideDrawKey) {
                    return;
                  }
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  if (activeTool !== 'text' && e.pointerType !== 'touch') {
                    handCursorRef.current?.move(e.clientX, e.clientY);
                    handCursorRef.current?.setPressed(true);
                  }
                  const rect = presenterStageRef.current.getBoundingClientRect();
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
                  redrawActiveCanvas(liveStrokeRef.current);
                }}
                onPointerMove={(e) => {
                  if (activeTool !== 'cursor' && activeTool !== 'text' && e.pointerType !== 'touch') {
                    handCursorRef.current?.move(e.clientX, e.clientY);
                  }
                  if (
                    activeTool === 'cursor' ||
                    !liveStrokeRef.current ||
                    !presenterStageRef.current
                  ) {
                    return;
                  }
                  const rect = presenterStageRef.current.getBoundingClientRect();
                  const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                  const tool = liveStrokeRef.current.tool;
                  if (tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'circle') {
                    liveStrokeRef.current.points = [liveStrokeRef.current.points[0], { x, y }];
                  } else {
                    liveStrokeRef.current.points.push({ x, y });
                  }
                  redrawActiveCanvas(liveStrokeRef.current);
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
                  redrawActiveCanvas();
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

              {/* Floating Text Input for Epic Pen Text Tool */}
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
                    left: `${Math.min(78, pendingText.x * 100)}%`,
                    top: `${Math.min(84, pendingText.y * 100)}%`,
                    color: penColor,
                    fontSize: `${Math.max(16, penSize * 4 + 8)}px`,
                  }}
                  className="absolute z-30 min-w-[140px] rounded-lg border border-[#00A8D8] bg-black/60 px-2.5 py-1 font-bold outline-none backdrop-blur-sm"
                />
              )}
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15 px-5 py-2.5 bg-[#090E17]">
            <button
              type="button"
              disabled={safeIndex <= 0}
              onClick={() => goToSlide(safeIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2 text-sm font-bold text-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>পূর্ববর্তী (←)</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {(activeSlide.kind === 'question' || activeSlide.kind === 'custom') && (
                <button
                  type="button"
                  onClick={() => setRevealAnswer((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-5 py-2 text-sm font-bold text-white cursor-pointer"
                >
                  {revealAnswer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  <span>{revealAnswer ? 'উত্তর লুকান' : 'উত্তর দেখান (Space)'}</span>
                </button>
              )}

              {activeSlide.explanation &&
                (activeSlide.kind === 'question' || activeSlide.kind === 'custom') && (
                  <button
                    type="button"
                    onClick={() => setShowExp((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>{showExp ? 'ব্যাখ্যা লুকান' : 'ব্যাখ্যা দেখান'}</span>
                  </button>
                )}
            </div>

            <button
              type="button"
              disabled={safeIndex >= displayedSlides.length - 1}
              onClick={() => goToSlide(safeIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2 text-sm font-bold text-white disabled:opacity-35 cursor-pointer"
            >
              <span>পরবর্তী (→)</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </footer>
        </div>
      )}

      {/* Offscreen Canonical High-DPI Slide Stage for All-Slides PDF & PPTX Export */}
      {exportStageIndex !== null &&
        displayedSlides[exportStageIndex] &&
        (() => {
          const expSlide = displayedSlides[exportStageIndex];
          const expKey = `${activeSource}:${expSlide.id}`;
          const expIsBlank = Boolean(blankSlides[expKey]);
          const dim = CANONICAL_SLIDE_DIMENSIONS[config.aspectRatio];
          return (
            <div
              aria-hidden="true"
              className="no-print pointer-events-none"
              style={{
                position: 'fixed',
                left: '-100000px',
                top: 0,
                width: `${dim.width}px`,
                zIndex: -1,
              }}
            >
              <div
                ref={exportStageRef}
                style={{
                  width: `${dim.width}px`,
                  height: `${dim.height}px`,
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <SlideCanvasView
                  slide={expSlide}
                  config={config}
                  slideNumber={exportStageIndex + 1}
                  totalSlides={displayedSlides.length}
                  exportMode
                  smartAppearance={smartAppearance}
                  revealAnswer={exportIncludeAnswers}
                  showExplanation={exportIncludeAnswers}
                />
                {expIsBlank && (
                  <div
                    className="absolute inset-0 z-[15]"
                    style={{ backgroundColor: config.customBgColor }}
                  />
                )}
              </div>
            </div>
          );
        })()}

      {/* Print-Only Landscape Slide Deck */}
      <div className="hidden print:block print-slide-deck">
        {displayedSlides.map((s, idx) => (
          <div
            key={`print-${s.id}`}
            className={`print-slide-page w-full overflow-hidden ${getSlideAspectClass(
              config.aspectRatio
            )}`}
          >
            <ScaledSlideFrame aspectRatio={config.aspectRatio}>
              <SlideCanvasView
                slide={s}
                config={config}
                slideNumber={idx + 1}
                totalSlides={displayedSlides.length}
                smartAppearance={smartAppearance}
                revealAnswer={exportIncludeAnswers}
                showExplanation={exportIncludeAnswers}
              />
            </ScaledSlideFrame>
          </div>
        ))}
      </div>
    </div>
  );
}
