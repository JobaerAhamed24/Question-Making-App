import React, { useEffect, useMemo, useState } from 'react';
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
  optionFontSize: 19,
  optionWidthPct: 100,
  optionHeightPx: 58,
  optionColumns: 'auto',
  optionBgColor: '',
  boxWidthPx: 880,
  boxMinHeightPx: 480,
  boxBgColor: '',
};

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(targetEl?.isContentEditable);

      if (e.key === 'Escape') {
        if (pasteModalOpen) {
          setPasteModalOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        onClose();
        return;
      }

      if (pasteModalOpen || isTyping) return;

      if (e.key === 'ArrowRight') {
        setIdx((i) => Math.min(items.length - 1, i + 1));
        setRevealAnswer(false);
        setShowExp(false);
      }
      if (e.key === 'ArrowLeft') {
        setIdx((i) => Math.max(0, i - 1));
        setRevealAnswer(false);
        setShowExp(false);
      }
      if (e.key === ' ') {
        e.preventDefault();
        setRevealAnswer((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, onClose, pasteModalOpen, settingsOpen]);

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
    <div className={`fixed inset-0 z-50 flex flex-col font-bangla ${themeBg} no-print`}>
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

      {/* Main Content Area: Stage + Optional Live Customization Panel */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Slide Canvas */}
        <div
          className={`flex-1 overflow-y-auto flex justify-center px-3 sm:px-5 ${
            appearance.layoutMode === 'classic' ? 'items-center py-6' : 'items-start pt-0 pb-3'
          }`}
        >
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
              className={`w-full rounded-2xl border flex flex-col gap-3.5 transition-[max-width] duration-150 ${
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
                className="flex items-start gap-2.5 font-bold leading-snug"
                style={{
                  fontSize: `${appearance.questionFontSize}px`,
                  width: `${appearance.questionWidthPct}%`,
                  minHeight:
                    appearance.questionMinHeightPx > 0
                      ? `${appearance.questionMinHeightPx}px`
                      : undefined,
                }}
              >
                <span className="text-[#00A859] tabular-nums shrink-0">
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
        >
          <ChevronLeft className="h-4 w-4" />
          <span>পূর্ববর্তী প্রশ্ন</span>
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
        >
          <span>পরবর্তী প্রশ্ন</span>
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
