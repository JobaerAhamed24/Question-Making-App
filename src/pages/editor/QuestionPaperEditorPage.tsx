import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Grid,
  Minus,
  MonitorPlay,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SmartboardOverlay } from '../../components/editor/ClassroomSmartboardModal';
import { FloatingWordToolbar, InlineEditableHtml } from '../../components/editor/InlineRichText';
import { Button, FormField, Input, Modal, Select, Textarea } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DEFAULT_PAPER_DESIGN } from '../../data/platformSeedData';
import {
  EDUCATION_BOARD_LABELS_BN,
  QUESTION_TYPE_LABELS_BN,
  getDifficultyLabelBn,
  toBanglaDigits,
} from '../../lib/bn';
import { generatePaperDocxBlob, triggerBlobDownload } from '../../lib/docxExport';
import { exportSheetsToPdf } from '../../lib/pdfExport';
import { sanitizeInlineHtml, stripHtmlToText } from '../../lib/richText';
import { calculatePaperTotalMarks } from '../../lib/rules';
import { createDefaultOmrConfig, platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import type {
  OmrSheetConfig,
  PaperDesignConfig,
  PaperOptionStyle,
  PaperPageSize,
  Question,
  QuestionDifficulty,
  QuestionPaper,
  QuestionPaperItem,
  QuestionTypeCode,
} from '../../types/domain';

const DEFAULT_BOARD_INSTRUCTION =
  'সরবরাহকৃত বহুনির্বাচনি অভীক্ষার উত্তরপত্রে প্রশ্নের ক্রমিক নম্বরের বিপরীতে প্রদত্ত বর্ণসম্বলিত বৃত্তসমূহ হতে সঠিক উত্তরের বৃত্তটি (●) বল পয়েন্ট কলম দ্বারা সম্পূর্ণ ভরাট করো। প্রতিটি প্রশ্নের মান ১।';

const SET_CODES_BN = ['ক', 'খ', 'গ', 'ঘ'];
const SET_CODES_EN = ['A', 'B', 'C', 'D'];

const PAGE_SIZE_META: Record<
  PaperPageSize,
  { label: string; maxWidth: string; minHeight: string; aspectClass: string }
> = {
  A4: { label: 'A4', maxWidth: '210mm', minHeight: '297mm', aspectClass: 'h-12' },
  Letter: { label: 'Letter', maxWidth: '216mm', minHeight: '279mm', aspectClass: 'h-11' },
  Legal: { label: 'Legal', maxWidth: '216mm', minHeight: '355mm', aspectClass: 'h-14' },
  A5: { label: 'A5', maxWidth: '148mm', minHeight: '210mm', aspectClass: 'h-9' },
};

function formatTwoDigitNumber(index: number, isEn: boolean): string {
  const padded = String(index + 1).padStart(2, '0');
  return isEn ? padded : toBanglaDigits(padded);
}

function parseNumericMarks(rawHtmlOrText: string, fallback: number): number {
  const bnToEn = stripHtmlToText(rawHtmlOrText).replace(/[০-৯]/g, (d) =>
    String('০১২৩৪৫৬৭৮৯'.indexOf(d))
  );
  const match = bnToEn.match(/\d+/);
  if (!match) return fallback;
  const parsed = parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function renderOptionMarker(
  label: string,
  style: PaperOptionStyle,
  highlighted = false,
  onLabelChange?: (nextHtml: string) => void
) {
  const hl = highlighted ? 'text-[#008F4B] font-bold' : '';
  const innerLabel = onLabelChange ? (
    <InlineEditableHtml
      as="span"
      html={label}
      onChange={onLabelChange}
      className="inline-block min-w-[0.65em] text-center"
    />
  ) : (
    label
  );

  switch (style) {
    case 'circle':
      return (
        <span
          className={`inline-flex min-h-[1.38em] min-w-[1.38em] px-0.5 shrink-0 items-center justify-center rounded-full border text-[0.78em] font-semibold leading-none mr-1 ${
            highlighted
              ? 'border-[#008F4B] bg-[#00A859] text-white'
              : 'border-slate-800'
          }`}
        >
          {innerLabel}
        </span>
      );
    case 'dot':
      return <span className={`font-semibold mr-1 ${hl}`}>{innerLabel}.</span>;
    case 'rparen':
      return <span className={`font-semibold mr-1 ${hl}`}>{innerLabel})</span>;
    case 'parens':
    default:
      return <span className={`font-semibold mr-1 ${hl}`}>({innerLabel})</span>;
  }
}

function shouldUseSingleColOptions(options: Array<{ text: string }>, columns: 1 | 2 | 3): boolean {
  if (columns === 3) return true;
  const maxLen = options.reduce(
    (acc, o) => Math.max(acc, stripHtmlToText(o.text || '').trim().length),
    0
  );
  return columns === 2 ? maxLen > 24 : maxLen > 45;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function ToggleSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[#00A859]' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function OmrSheetPage({
  paper,
  omr,
  design,
  sheetRef,
  onUpdatePaper,
}: {
  paper: QuestionPaper;
  omr: OmrSheetConfig;
  design: PaperDesignConfig;
  sheetRef?: React.RefObject<HTMLDivElement | null>;
  onUpdatePaper?: (patch: Partial<QuestionPaper>) => void;
}) {
  const letters =
    omr.optionStyle === 'bn'
      ? ['ক', 'খ', 'গ', 'ঘ', 'ঙ'].slice(0, omr.optionsCount)
      : ['A', 'B', 'C', 'D', 'E'].slice(0, omr.optionsCount);
  const totalQ = Math.max(10, Math.min(100, omr.questionCount));
  const perCol = Math.ceil(totalQ / 4);
  const columns = [0, 1, 2, 3].map((colIdx) =>
    Array.from({ length: perCol }, (_, rowIdx) => colIdx * perCol + rowIdx + 1).filter(
      (n) => n <= totalQ
    )
  );

  return (
    <div
      ref={sheetRef}
      className="print-paper-sheet print-page-break mx-auto mt-6 bg-white text-slate-900 shadow-md border border-slate-300"
      style={{
        width: '100%',
        maxWidth: PAGE_SIZE_META[design.pageSize || 'A4'].maxWidth,
        padding: `${design.pageMarginMm}mm`,
        fontFamily: `${design.englishFont}, ${design.bengaliFont}`,
      }}
    >
      <div className="border-2 border-slate-900 p-4 space-y-4">
        <div className="text-center border-b-2 border-slate-900 pb-3">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-600">
            OPTICAL MARK RECOGNITION (OMR) ANSWER SHEET
          </p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            {onUpdatePaper ? (
              <InlineEditableHtml
                as="span"
                html={paper.schoolName}
                onChange={(nextHtml) => onUpdatePaper({ schoolName: nextHtml })}
                className="inline-block min-w-[2ch]"
              />
            ) : (
              stripHtmlToText(paper.schoolName)
            )}
          </h2>
          <p className="text-sm font-semibold text-slate-700">
            {onUpdatePaper ? (
              <>
                <InlineEditableHtml
                  as="span"
                  html={paper.examName}
                  onChange={(nextHtml) => onUpdatePaper({ examName: nextHtml })}
                  className="inline-block min-w-[2ch]"
                />
                <span> — </span>
                <InlineEditableHtml
                  as="span"
                  html={paper.title}
                  onChange={(nextHtml) => onUpdatePaper({ title: nextHtml })}
                  className="inline-block min-w-[2ch]"
                />
              </>
            ) : (
              `${paper.examName} — ${paper.title}`
            )}
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            কালো কালির বলপেন দিয়ে সঠিক বৃত্তটি সম্পূর্ণ ভরাট করো।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {omr.includeRollGrid && (
            <div className="border border-slate-400 p-2 rounded">
              <p className="font-bold text-center border-b border-slate-300 pb-1 mb-2">
                রোল নম্বর (Roll No)
              </p>
              <div className="grid grid-cols-6 gap-1 mb-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-5 border border-slate-500 rounded-xs" />
                ))}
              </div>
              <div className="grid grid-cols-6 gap-1 text-[9px] text-center">
                {Array.from({ length: 6 }).map((_, col) => (
                  <div key={col} className="space-y-0.5">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                      <div
                        key={digit}
                        className="mx-auto flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-600 leading-none"
                      >
                        {toBanglaDigits(digit)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {omr.includeRegGrid && (
            <div className="border border-slate-400 p-2 rounded">
              <p className="font-bold text-center border-b border-slate-300 pb-1 mb-2">
                রেজিস্ট্রেশন নম্বর (Reg. No)
              </p>
              <div className="grid grid-cols-6 gap-1 mb-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-5 border border-slate-500 rounded-xs" />
                ))}
              </div>
              <div className="grid grid-cols-6 gap-1 text-[9px] text-center">
                {Array.from({ length: 6 }).map((_, col) => (
                  <div key={col} className="space-y-0.5">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                      <div
                        key={digit}
                        className="mx-auto flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-600 leading-none"
                      >
                        {toBanglaDigits(digit)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border border-slate-400 p-2 rounded flex flex-col justify-between gap-2">
            <div>
              <p className="font-bold text-center border-b border-slate-300 pb-1 mb-2">
                পরীক্ষার্থীর তথ্য
              </p>
              <div className="space-y-2 text-[11px]">
                <p>নাম: ________________________</p>
                <p>বিষয়: {paper.subjectLabel || paper.subjectId}</p>
                <p>স্বাক্ষর: _____________________</p>
              </div>
            </div>
            {omr.includeSetCode && (
              <div className="border-t border-slate-300 pt-2">
                <p className="font-bold text-center mb-1.5">প্রশ্নপত্রের সেট কোড</p>
                <div className="flex items-center justify-center gap-3">
                  {(omr.optionStyle === 'bn' ? SET_CODES_BN : SET_CODES_EN).map((code) => (
                    <span
                      key={code}
                      className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-700 text-[10px] font-bold"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          {columns.map((nums, cIdx) => (
            <div key={cIdx} className="border border-slate-300 rounded p-2 space-y-1.5">
              {nums.map((num) => (
                <div key={num} className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="w-6 font-bold text-right tabular-nums text-slate-700">
                    {toBanglaDigits(num)}.
                  </span>
                  <div className="flex items-center gap-1.5">
                    {letters.map((lbl) => (
                      <span
                        key={lbl}
                        className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full border border-slate-700 text-[9px] font-semibold"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function QuestionPaperEditorPage() {
  const { paperId } = useParams<{ paperId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pushToast } = useToast();

  const [paper, setPaper] = useState<QuestionPaper | null>(null);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [smartboardOpen, setSmartboardOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [replacingItemId, setReplacingItemId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [textInspectorActive, setTextInspectorActive] = useState(false);
  const [addQuestionModalOpen, setAddQuestionModalOpen] = useState(false);
  const [addModalTab, setAddModalTab] = useState<'bank' | 'custom'>('bank');
  const [bankSearch, setBankSearch] = useState('');
  const [bankScope, setBankScope] = useState<'subject' | 'all'>('subject');
  const [bankDifficulty, setBankDifficulty] = useState<'all' | QuestionDifficulty>('all');
  const [bankType, setBankType] = useState<'all' | QuestionTypeCode>('all');
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Custom question draft state
  const [customPrompt, setCustomPrompt] = useState('');
  const [customStimulus, setCustomStimulus] = useState('');
  const [customMarks, setCustomMarks] = useState(1);
  const [customOptA, setCustomOptA] = useState('');
  const [customOptB, setCustomOptB] = useState('');
  const [customOptC, setCustomOptC] = useState('');
  const [customOptD, setCustomOptD] = useState('');
  const [customCorrectIdx, setCustomCorrectIdx] = useState(0);

  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const editorCanvasRef = useRef<HTMLDivElement>(null);
  const paperSheetRef = useRef<HTMLDivElement>(null);
  const omrSheetRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const openQuickSettingsInSidebar = () => {
    setTextInspectorActive(false);
    setFocusedItemId(null);
    setQuickSettingsOpen(true);
    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        sidebarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else if (sidebarRef.current) {
      sidebarRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const catalogue = questionBankService.getAcademicCatalogue();

  useEffect(() => {
    if (!paperId) return;
    const loaded = platformService.getPaperForEditor(paperId, user);
    if (loaded) {
      setPaper({
        ...loaded,
        designConfig: {
          ...DEFAULT_PAPER_DESIGN,
          ...(loaded.designConfig || {}),
        },
        omrConfig: {
          ...createDefaultOmrConfig(loaded.items.length || 30),
          ...(loaded.omrConfig || {}),
        },
      });
    }
  }, [paperId, user]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const design: PaperDesignConfig = useMemo(
    () => ({ ...DEFAULT_PAPER_DESIGN, ...(paper?.designConfig || {}) }),
    [paper?.designConfig]
  );

  const omr: OmrSheetConfig = useMemo(
    () => ({
      ...createDefaultOmrConfig(paper?.items.length || 30),
      ...(paper?.omrConfig || {}),
    }),
    [paper?.omrConfig, paper?.items.length]
  );

  const totalMarks = useMemo(
    () => (paper ? calculatePaperTotalMarks(paper.items) : 0),
    [paper]
  );

  const editingItem = useMemo(
    () => paper?.items.find((i) => i.id === editingItemId) || null,
    [paper, editingItemId]
  );

  const replacingItem = useMemo(
    () => paper?.items.find((i) => i.id === replacingItemId) || null,
    [paper, replacingItemId]
  );

  const bankQuestions = useMemo<Question[]>(() => {
    if (!addQuestionModalOpen || !paper) return [];
    const pool = platformService.getAllQuestions(user).filter((q) => q.status === 'published');
    const needle = bankSearch.trim().toLowerCase();
    const matchesFilters = (q: Question) => {
      if (bankDifficulty !== 'all' && q.difficulty !== bankDifficulty) return false;
      if (bankType !== 'all' && q.questionTypeCode !== bankType) return false;
      if (!needle) return true;
      const inPrompt = q.prompt.toLowerCase().includes(needle);
      const inStim = (q.stimulus || '').toLowerCase().includes(needle);
      const inOpts = (q.options || []).some((o) => o.text.toLowerCase().includes(needle));
      return inPrompt || inStim || inOpts;
    };

    if (bankScope === 'all') {
      return pool.filter(matchesFilters).slice(0, 250);
    }

    const sameSubject = pool.filter(
      (q) =>
        (!paper.classId || q.classId === paper.classId) &&
        (!paper.subjectId || q.subjectId === paper.subjectId) &&
        matchesFilters(q)
    );
    if (sameSubject.length > 0) return sameSubject.slice(0, 250);
    return pool.filter(matchesFilters).slice(0, 250);
  }, [addQuestionModalOpen, paper, bankSearch, bankScope, bankDifficulty, bankType, user]);

  if (!paper) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4 font-bangla">
        <h1 className="font-display text-2xl font-bold gold-text-gradient">
          প্রশ্নপত্র খুঁজে পাওয়া যায়নি
        </h1>
        <p className="text-sm text-[#B8C0CE]">
          একাডেমিক অথবা ভর্তি পরীক্ষা বিল্ডার থেকে প্রশ্ন নির্বাচন করে "প্রিভিউ ও এডিটর" খুলুন।
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/academic" className="rounded-lg gold-btn px-4 py-2 text-sm font-bold">
            একাডেমিক বিল্ডার
          </Link>
          <Link
            to="/admission"
            className="rounded-lg gold-outline-btn px-4 py-2 text-sm font-semibold"
          >
            ভর্তি পরীক্ষা বিল্ডার
          </Link>
        </div>
      </div>
    );
  }

  const resolvedClassName =
    paper.classLabel ||
    catalogue.classes.find((c) => c.id === paper.classId)?.nameBn ||
    paper.classId;
  const resolvedSubjectName =
    paper.subjectLabel ||
    catalogue.subjects.find((s) => s.id === paper.subjectId)?.nameBn ||
    paper.subjectId;

  const pageSize: PaperPageSize = design.pageSize || 'A4';
  const columns: 1 | 2 | 3 = design.columns || 2;
  const columnDivider = design.columnDivider !== false;
  const optionStyle: PaperOptionStyle = design.optionStyle || 'parens';
  const questionGapPx = typeof design.questionGapPx === 'number' ? design.questionGapPx : 10;
  const columnGapPx = typeof design.columnGapPx === 'number' ? design.columnGapPx : 18;
  const setCode = design.setCode || 'ক';
  const showSetCode = design.showSetCode !== false;
  const showWarningLine = design.showWarningLine !== false;
  const warningLineText =
    design.warningLineText || 'প্রশ্নপত্রে কোনো প্রকার দাগ/চিহ্ন দেয়া যাবেনা।';
  const watermarkEnabled = Boolean(design.watermarkEnabled);
  const watermarkText = stripHtmlToText(design.watermarkText?.trim() || paper.schoolName);
  const watermarkOpacity = typeof design.watermarkOpacity === 'number' ? design.watermarkOpacity : 10;
  const showInlineAnswer = Boolean(design.showInlineAnswer);
  const showExplanation = Boolean(design.showExplanation);
  const showBoardTag = Boolean(design.showBoardTag);

  const isEnglishPaper =
    paper.items.length > 0 && paper.items.every((it) => it.snapshot.language === 'en');

  const updatePaper = (patch: Partial<QuestionPaper>) => {
    setPaper((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const updateDesign = (patch: Partial<PaperDesignConfig>) => {
    setPaper((prev) =>
      prev
        ? {
            ...prev,
            designConfig: { ...DEFAULT_PAPER_DESIGN, ...(prev.designConfig || {}), ...patch },
          }
        : prev
    );
  };

  const updateOmr = (patch: Partial<OmrSheetConfig>) => {
    setPaper((prev) =>
      prev
        ? {
            ...prev,
            omrConfig: {
              ...createDefaultOmrConfig(prev.items.length || 30),
              ...(prev.omrConfig || {}),
              ...patch,
            },
          }
        : prev
    );
  };

  const updateItem = (itemId: string, updater: (it: QuestionPaperItem) => QuestionPaperItem) => {
    setPaper((prev) =>
      prev
        ? { ...prev, items: prev.items.map((it) => (it.id === itemId ? updater(it) : it)) }
        : prev
    );
  };

  /** 1-Click Question Shuffle + Automatic Set Code Rotation (ক -> খ -> গ -> ঘ) */
  const handleShuffleQuestionsAndRotateSet = () => {
    if (paper.items.length < 2) return;
    const shuffled = shuffleArray(paper.items).map((it, idx) => ({
      ...it,
      orderIndex: idx,
      customNumber: undefined,
    }));
    const setPool = isEnglishPaper ? SET_CODES_EN : SET_CODES_BN;
    const currentIdx = setPool.indexOf(stripHtmlToText(setCode));
    const nextSet = setPool[(currentIdx + 1) % setPool.length];
    setPaper((prev) =>
      prev
        ? {
            ...prev,
            items: shuffled,
            designConfig: {
              ...DEFAULT_PAPER_DESIGN,
              ...(prev.designConfig || {}),
              setCode: nextSet,
              showSetCode: true,
            },
          }
        : prev
    );
  };

  /** 1-Click MCQ Options Shuffle (preserves correct answer & re-labels ক, খ, গ, ঘ) */
  const handleShuffleOptions = () => {
    const nextItems = paper.items.map((item) => {
      const opts = item.snapshot.options;
      if (!opts || opts.length < 2) return item;
      const originalLabels = opts.map((o) => o.label);
      const shuffledOpts = shuffleArray(opts).map((o, idx) => ({
        ...o,
        label: originalLabels[idx] || o.label,
      }));
      const rightOpt = shuffledOpts.find((o) => o.isCorrect);
      return {
        ...item,
        snapshot: {
          ...item.snapshot,
          options: shuffledOpts,
          correctAnswerText: rightOpt
            ? `${stripHtmlToText(rightOpt.label)}) ${stripHtmlToText(rightOpt.text)}`
            : item.snapshot.correctAnswerText,
        },
      };
    });
    updatePaper({ items: nextItems });
  };

  /** Open full browsable Question Picker so user can pick a replacement question (বদলান) */
  const openReplaceQuestionPicker = (itemId: string) => {
    setEditingItemId(null);
    setReplacingItemId(itemId);
    setAddModalTab('bank');
    setBankSearch('');
    setBankScope('subject');
    setBankDifficulty('all');
    setBankType('all');
    setAddQuestionModalOpen(true);
  };

  /** Apply user-picked replacement question to the target slot */
  const handleSelectReplacementQuestion = (replacement: Question) => {
    if (!replacingItemId) return;
    updateItem(replacingItemId, (old) => ({
      ...old,
      sourceQuestionId: replacement.id,
      customMarks: replacement.marks || old.customMarks,
      snapshot: {
        classId: replacement.classId,
        subjectId: replacement.subjectId,
        chapterId: replacement.chapterId,
        questionTypeCode: replacement.questionTypeCode,
        difficulty: replacement.difficulty,
        language: replacement.language,
        prompt: replacement.prompt,
        stimulus: replacement.stimulus,
        equationLatex: replacement.equationLatex,
        imageUrl: replacement.imageUrl,
        options: replacement.options?.map((o) => ({ ...o })),
        subParts: replacement.subParts?.map((sp) => ({ ...sp })),
        correctAnswerText: replacement.correctAnswerText,
        explanation: replacement.explanation,
        board: replacement.board,
        boardYear: replacement.boardYear,
      },
    }));
    setReplacingItemId(null);
    setAddQuestionModalOpen(false);
  };

  const handleAddBankQuestion = (q: Question) => {
    if (replacingItemId) {
      handleSelectReplacementQuestion(q);
      return;
    }
    if (paper.items.some((it) => it.sourceQuestionId === q.id)) {
      return;
    }
    const newItem: QuestionPaperItem = {
      id: `pi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      sourceQuestionId: q.id,
      orderIndex: paper.items.length,
      customMarks: q.marks || 1,
      snapshot: {
        classId: q.classId,
        subjectId: q.subjectId,
        chapterId: q.chapterId,
        questionTypeCode: q.questionTypeCode,
        difficulty: q.difficulty,
        language: q.language,
        prompt: q.prompt,
        stimulus: q.stimulus,
        equationLatex: q.equationLatex,
        imageUrl: q.imageUrl,
        options: q.options?.map((o) => ({ ...o })),
        subParts: q.subParts?.map((sp) => ({ ...sp })),
        correctAnswerText: q.correctAnswerText,
        explanation: q.explanation,
        board: q.board,
        boardYear: q.boardYear,
      },
    };
    updatePaper({ items: [...paper.items, newItem] });
  };

  const handleAddCustomQuestion = () => {
    if (!customPrompt.trim()) {
      pushToast({ title: 'প্রশ্নের মূল লেখা দিন', variant: 'error' });
      return;
    }
    const labels = isEnglishPaper ? ['a', 'b', 'c', 'd'] : ['ক', 'খ', 'গ', 'ঘ'];
    const rawOpts = [customOptA, customOptB, customOptC, customOptD];
    const hasOptions = rawOpts.some((t) => t.trim().length > 0);
    const options = hasOptions
      ? rawOpts.map((t, i) => ({
          id: `opt-${Date.now()}-${i}`,
          label: labels[i],
          text: t.trim() || `অপশন ${toBanglaDigits(i + 1)}`,
          isCorrect: i === customCorrectIdx,
        }))
      : undefined;

    const snapshot = {
      classId: paper.classId,
      subjectId: paper.subjectId,
      chapterId: 'custom',
      questionTypeCode: (hasOptions ? 'mcq' : 'short') as QuestionTypeCode,
      difficulty: 'medium' as QuestionDifficulty,
      language: (isEnglishPaper ? 'en' : 'bn') as 'bn' | 'en',
      prompt: customPrompt.trim(),
      stimulus: customStimulus.trim() || undefined,
      options,
      correctAnswerText: options
        ? `${options[customCorrectIdx]?.label}) ${options[customCorrectIdx]?.text}`
        : undefined,
    };

    if (replacingItemId) {
      updateItem(replacingItemId, (old) => ({
        ...old,
        sourceQuestionId: `custom-${Date.now().toString(36)}`,
        customMarks: Math.max(1, customMarks || 1),
        snapshot,
      }));
      setReplacingItemId(null);
    } else {
      const fresh: QuestionPaperItem = {
        id: `pi-custom-${Date.now().toString(36)}`,
        sourceQuestionId: `custom-${Date.now().toString(36)}`,
        orderIndex: paper.items.length,
        customMarks: Math.max(1, customMarks || 1),
        snapshot,
      };
      updatePaper({ items: [...paper.items, fresh] });
    }

    setCustomPrompt('');
    setCustomStimulus('');
    setCustomOptA('');
    setCustomOptB('');
    setCustomOptC('');
    setCustomOptD('');
    setCustomCorrectIdx(0);
    setAddQuestionModalOpen(false);
  };

  const handleDuplicateItem = (item: QuestionPaperItem) => {
    const copy: QuestionPaperItem = {
      ...item,
      id: `pi-copy-${Date.now().toString(36)}`,
      snapshot: {
        ...item.snapshot,
        options: item.snapshot.options?.map((o) => ({ ...o })),
        subParts: item.snapshot.subParts?.map((sp) => ({ ...sp })),
      },
    };
    const idx = paper.items.findIndex((i) => i.id === item.id);
    const next = [...paper.items];
    next.splice(idx + 1, 0, copy);
    updatePaper({ items: next.map((it, i) => ({ ...it, orderIndex: i })) });
  };

  const handleDeleteItem = (itemId: string) => {
    const next = paper.items
      .filter((i) => i.id !== itemId)
      .map((it, i) => ({ ...it, orderIndex: i }));
    updatePaper({ items: next });
    if (editingItemId === itemId) setEditingItemId(null);
    if (focusedItemId === itemId) setFocusedItemId(null);
  };

  const handleMoveItem = (index: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= paper.items.length) return;
    const copy = [...paper.items];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    updatePaper({ items: copy.map((it, i) => ({ ...it, orderIndex: i })) });
  };

  const handleSavePaper = () => {
    const saved = platformService.saveWorkspacePaper(paper);
    setPaper(saved);
  };

  const handleExportDocx = async () => {
    setExportingDocx(true);
    setDownloadMenuOpen(false);
    try {
      const blob = await generatePaperDocxBlob(
        paper,
        resolvedClassName,
        resolvedSubjectName,
        showAnswerKey || showInlineAnswer
      );
      const safeName = `${paper.title.replace(/[^\w\u0980-\u09FF-]+/g, '_')}.docx`;
      triggerBlobDownload(blob, safeName);
    } catch {
      pushToast({ title: '.DOCX এক্সপোর্ট করতে সমস্যা হয়েছে', variant: 'error' });
    } finally {
      setExportingDocx(false);
    }
  };

  const handleDownloadPdf = async (mode: 'paper' | 'with-answers' | 'with-omr' = 'paper') => {
    setDownloadMenuOpen(false);
    setExportingPdf(true);
    setFocusedItemId(null);
    setEditingItemId(null);
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Ignore selection clear error
    }

    if (mode === 'with-answers') {
      setShowAnswerKey(true);
    }
    if (mode === 'with-omr') {
      updateOmr({ enabled: true });
    }

    // Wait for React state updates & layout settle before capturing sheet DOM
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        setTimeout(() => resolve(), 220);
      });
    });

    try {
      const elements: HTMLElement[] = [];
      if (paperSheetRef.current) elements.push(paperSheetRef.current);
      if ((mode === 'with-omr' || omr.enabled) && omrSheetRef.current) {
        elements.push(omrSheetRef.current);
      }

      const baseName =
        paper.title.replace(/[^\w\u0980-\u09FF-]+/g, '_').replace(/^_+|_+$/g, '') ||
        'question_paper';
      const suffix =
        mode === 'with-answers' ? '_with_answers' : mode === 'with-omr' ? '_with_omr' : '';

      await exportSheetsToPdf({
        elements,
        filename: `${baseName}${suffix}.pdf`,
        pageSize,
        backgroundColor: design.backgroundColor || '#FFFFFF',
      });
    } catch (err) {
      console.error('PDF export error:', err);
      pushToast({
        title: 'PDF তৈরি করতে সমস্যা হয়েছে',
        description: 'অনুগ্রহ করে আবার চেষ্টা করুন অথবা প্রিন্ট অপশন ব্যবহার করুন।',
        variant: 'error',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleBrowserPrint = () => {
    setDownloadMenuOpen(false);
    setFocusedItemId(null);
    setTimeout(() => window.print(), 100);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updatePaper({ schoolLogoDataUrl: String(reader.result || '') });
    reader.readAsDataURL(file);
  };

  const handleQuestionImageUpload = (e: React.ChangeEvent<HTMLInputElement>, itemId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateItem(itemId, (it) => ({
        ...it,
        snapshot: { ...it.snapshot, imageUrl: String(reader.result || '') },
      }));
    };
    reader.readAsDataURL(file);
  };

  const applyQuickViewPreset = (preset: 'exam' | 'answers' | 'solution' | 'omr') => {
    if (preset === 'exam') {
      updateDesign({ showInlineAnswer: false, showExplanation: false });
      setShowAnswerKey(false);
      updateOmr({ enabled: false });
    } else if (preset === 'answers') {
      updateDesign({ showInlineAnswer: true, showExplanation: false });
      setShowAnswerKey(true);
    } else if (preset === 'solution') {
      updateDesign({ showInlineAnswer: true, showExplanation: true, showBoardTag: true });
      setShowAnswerKey(true);
    } else if (preset === 'omr') {
      updateOmr({ enabled: true });
    }
  };

  const sheetBorderClass =
    design.borderStyle === 'double'
      ? 'border-4 border-double border-slate-800'
      : design.borderStyle === 'single'
        ? 'border border-slate-400'
        : design.borderStyle === 'accent'
          ? 'border-2 border-emerald-700'
          : 'border border-slate-200';

  const displayInstruction =
    paper.instructions && paper.instructions.trim().length > 10
      ? paper.instructions
      : DEFAULT_BOARD_INSTRUCTION;

  return (
    <div className="font-bangla">
      {/* Main Split: Left/Center Scrollable Paper Section | Right Sticky Settings Sidebar */}
      <div className="flex flex-col lg:flex-row items-start gap-3">
        {/* CENTER-LEFT: Entire Section Scrollable (Buttons + Paper Header + All Questions + OMR scroll smoothly) */}
        <div className="flex-1 min-w-0 w-full max-h-[80vh] lg:max-h-[calc(100vh-5.25rem)] overflow-y-auto overflow-x-auto pr-0.5 space-y-1.5">
          {/* Full-Width Top Action Buttons */}
          <div className="no-print w-full rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#112240] p-1.5 flex flex-wrap items-stretch gap-1.5 shadow-xs">
            <button
              type="button"
              title="আরও প্রশ্ন যুক্ত করুন"
              onClick={() => {
                setReplacingItemId(null);
                setAddModalTab('bank');
                setBankSearch('');
                setBankScope('subject');
                setBankDifficulty('all');
                setBankType('all');
                setAddQuestionModalOpen(true);
              }}
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-bold text-white shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>আরও প্রশ্ন</span>
            </button>

            <button
              type="button"
              title="স্মার্টবোর্ডে নিন"
              onClick={() => setSmartboardOpen(true)}
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-bold text-white shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" />
              <span>স্মার্টবোর্ড</span>
            </button>

            <button
              type="button"
              onClick={handleShuffleQuestionsAndRotateSet}
              title="প্রশ্ন এলোমেলো করে নতুন সেট (ক/খ/গ/ঘ) তৈরি করুন"
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-bold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Shuffle className="h-4 w-4 shrink-0" />
              <span>শাফল ({setCode})</span>
            </button>

            <button
              type="button"
              onClick={() => updateDesign({ showInlineAnswer: !showInlineAnswer })}
              className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showInlineAnswer
                  ? 'border-[#00A859] bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-slate-400'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{showInlineAnswer ? 'উত্তর চালু' : 'উত্তর দেখান'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateOmr({ enabled: !omr.enabled })}
              className={`flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                omr.enabled
                  ? 'border-[#00A859] bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:border-slate-400'
              }`}
            >
              <Grid className="h-4 w-4 shrink-0" />
              <span>OMR</span>
            </button>

            <button
              type="button"
              onClick={handleSavePaper}
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span>সংরক্ষণ</span>
            </button>

            <button
              type="button"
              onClick={openQuickSettingsInSidebar}
              className="lg:hidden flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#00A859]/50 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-bold text-[#008F4B] dark:text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>সেটিংস</span>
            </button>

            <Link
              to={paper.domain === 'admission' ? '/admission' : '/academic'}
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-[13.5px] sm:text-[14.5px] leading-tight font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>বিল্ডার</span>
            </Link>
          </div>

          {/* LIVE QUESTION PAPER DOCUMENT CANVAS */}
          <div
            ref={editorCanvasRef}
            className="rounded-xl bg-slate-100/80 dark:bg-[#081326] p-1.5 sm:p-2 space-y-1.5"
          >
            <div className="no-print w-full">
              <p className="w-full text-[13.5px] sm:text-[15px] leading-snug font-semibold text-slate-700 dark:text-slate-200 bg-white/95 dark:bg-[#112240] border border-slate-200 dark:border-slate-700/70 rounded-lg px-3 py-1.5 text-center">
                প্রশ্নপত্রের যেকোনো লেখায় (শিরোনাম, প্রশ্ন, অপশন, নম্বর, সময় বা নির্দেশনা) সরাসরি ক্লিক করে এডিট ও কাস্টমাইজ করুন।
              </p>
            </div>
            <div
              ref={paperSheetRef}
              className={`print-paper-sheet relative overflow-hidden mx-auto shadow-md transition-all ${sheetBorderClass}`}
              style={{
                width: '100%',
                maxWidth: PAGE_SIZE_META[pageSize].maxWidth,
                minHeight: PAGE_SIZE_META[pageSize].minHeight,
                backgroundColor: design.backgroundColor || '#FFFFFF',
                color: design.textColor || '#111827',
                fontFamily: `${design.englishFont}, ${design.bengaliFont}`,
                fontSize: `${design.fontSizePx}px`,
                lineHeight: design.lineHeight,
                textAlign: design.textAlign,
                padding: `${design.pageMarginMm}mm`,
              }}
            >
              {/* Diagonal Institute Watermark Layer (ওয়াটারমার্ক) */}
              {watermarkEnabled && watermarkText && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
                >
                  <span
                    className="font-bold tracking-wider text-center whitespace-nowrap -rotate-35"
                    style={{
                      fontSize: '46px',
                      color: '#0F172A',
                      opacity: Math.max(0.03, Math.min(0.3, watermarkOpacity / 100)),
                    }}
                  >
                    {watermarkText}
                  </span>
                </div>
              )}

              {/* Content Layer above Watermark */}
              <div className="relative z-10">
                {/* Optional Top Header Text (Directly click-editable) */}
                {paper.headerText && (
                  <div className="text-center text-[0.85em] italic opacity-85 mb-1.5">
                    <InlineEditableHtml
                      as="span"
                      html={paper.headerText}
                      onChange={(nextHtml) => updatePaper({ headerText: nextHtml })}
                      className="inline-block min-w-[2ch]"
                    />
                  </div>
                )}

                {/* Authentic Bangladesh Board Exam Header — EVERY text directly clickable & editable in place */}
                <div
                  className={`pb-2.5 mb-3 ${
                    design.templateId === 'modern-minimal'
                      ? 'border-t-4 border-[#065F46] pt-2'
                      : design.templateId === 'executive-royal'
                        ? 'border-b-2 border-double border-[#082A4E]'
                        : design.templateId === 'university-exam'
                          ? 'border-b-2 border-[#006E3A]'
                          : ''
                  }`}
                >
                  {/* Perfectly Centered Header with Non-Overlapping Right-Anchored Set Code */}
                  <div className="relative">
                    {/* Centered School / Class / Subject */}
                    <div className={`text-center min-w-0 ${showSetCode ? 'sm:px-24' : ''}`}>
                      <div className="inline-flex items-center justify-center gap-2.5">
                        {paper.schoolLogoDataUrl && (
                          <img
                            src={paper.schoolLogoDataUrl}
                            alt="প্রতিষ্ঠানের লোগো"
                            className="h-10 w-10 object-contain shrink-0"
                          />
                        )}
                        <h2
                          className="font-bold tracking-tight leading-tight"
                          style={{
                            fontSize: `${design.headingSizePx}px`,
                            color: design.headerColor || '#0F172A',
                          }}
                        >
                          <InlineEditableHtml
                            as="span"
                            html={paper.schoolName}
                            onChange={(nextHtml) => updatePaper({ schoolName: nextHtml })}
                            className="inline-block min-w-[2ch]"
                          />
                        </h2>
                      </div>
                      <p className="font-semibold text-[1.02em] leading-snug mt-0.5">
                        <InlineEditableHtml
                          as="span"
                          html={paper.classLabel ?? resolvedClassName}
                          onChange={(nextHtml) => updatePaper({ classLabel: nextHtml })}
                          className="inline-block min-w-[2ch]"
                        />
                      </p>
                      <p className="font-medium text-[0.98em] leading-snug">
                        <InlineEditableHtml
                          as="span"
                          html={paper.subjectLabel ?? resolvedSubjectName}
                          onChange={(nextHtml) => updatePaper({ subjectLabel: nextHtml })}
                          className="inline-block min-w-[2ch]"
                        />
                      </p>
                    </div>

                    {/* Top-Right Set Code Box (সেট কোড: [ক]) */}
                    {showSetCode && (
                      <div className="mt-1.5 flex justify-center sm:mt-0 sm:block sm:absolute sm:right-0 sm:top-0">
                        <div className="inline-flex items-center gap-1.5 text-[0.9em] font-semibold whitespace-nowrap">
                          <InlineEditableHtml
                            as="span"
                            html={design.setCodeLabel || (isEnglishPaper ? 'Set Code:' : 'সেট কোড:')}
                            onChange={(nextHtml) => updateDesign({ setCodeLabel: nextHtml })}
                            className="inline-block min-w-[2ch]"
                          />
                          <span className="inline-flex min-h-7 min-w-7 px-1 items-center justify-center border-[1.5px] border-slate-900 font-bold text-[1.05em] leading-none">
                            <InlineEditableHtml
                              as="span"
                              html={setCode}
                              onChange={(nextHtml) => updateDesign({ setCode: nextHtml })}
                              className="inline-block min-w-[1ch] text-center"
                            />
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Time (Left) & Full Marks (Right) Row — Click directly to edit/customize */}
                  <div className="mt-2 flex items-center justify-between gap-2 text-[0.95em] font-semibold tabular-nums">
                    <InlineEditableHtml
                      as="span"
                      html={
                        design.timeLabelHtml ??
                        (isEnglishPaper
                          ? `Time— ${paper.durationMinutes} Minutes`
                          : `সময়— ${toBanglaDigits(paper.durationMinutes)} মিনিট`)
                      }
                      onChange={(nextHtml) => updateDesign({ timeLabelHtml: nextHtml })}
                      className="inline-block min-w-[2ch]"
                    />
                    <InlineEditableHtml
                      as="span"
                      html={
                        design.fullMarksLabelHtml ??
                        (isEnglishPaper
                          ? `Full Marks— ${totalMarks}`
                          : `পূর্ণমান— ${toBanglaDigits(totalMarks)}`)
                      }
                      onChange={(nextHtml) => updateDesign({ fullMarksLabelHtml: nextHtml })}
                      className="inline-block min-w-[2ch]"
                    />
                  </div>

                  {/* Optional Student Name/Roll Line */}
                  {paper.includeStudentFields && (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-400 rounded px-2.5 py-1.5 text-[0.86em]">
                      <InlineEditableHtml
                        as="div"
                        html={
                          design.studentNameLineHtml ??
                          'শিক্ষার্থীর নাম: ___________________________'
                        }
                        onChange={(nextHtml) => updateDesign({ studentNameLineHtml: nextHtml })}
                      />
                      <InlineEditableHtml
                        as="div"
                        html={
                          design.studentRollLineHtml ??
                          'রোল নং: _______________ শ্রেণি: _________'
                        }
                        onChange={(nextHtml) => updateDesign({ studentRollLineHtml: nextHtml })}
                      />
                    </div>
                  )}

                  {/* Board Exam Italic Instruction Line */}
                  <div className="mt-1.5 pt-1.5 border-t border-slate-300 text-center space-y-1">
                    <p className="text-[0.88em] italic leading-snug">
                      <InlineEditableHtml
                        as="span"
                        html={design.noteLabelHtml ?? (isEnglishPaper ? 'Note:' : 'দ্রষ্টব্য:')}
                        onChange={(nextHtml) => updateDesign({ noteLabelHtml: nextHtml })}
                        className="font-semibold inline-block mr-1"
                      />
                      <InlineEditableHtml
                        as="span"
                        html={displayInstruction}
                        onChange={(nextHtml) => updatePaper({ instructions: nextHtml })}
                        className="inline"
                      />
                    </p>
                    {showWarningLine && warningLineText && (
                      <InlineEditableHtml
                        as="div"
                        html={warningLineText}
                        onChange={(nextHtml) => updateDesign({ warningLineText: nextHtml })}
                        className="text-[0.92em] font-bold leading-snug"
                      />
                    )}
                  </div>
                </div>

                {/* Multi-Column Question Flow (Board Exam Style: 01..09 Left, 10..20 Right) */}
                {paper.items.length === 0 ? (
                  <div className="py-16 text-center text-slate-500 space-y-3">
                    <p className="text-sm font-semibold">এই প্রশ্নপত্রে এখনো কোনো প্রশ্ন যুক্ত নেই।</p>
                    <button
                      type="button"
                      onClick={() => setAddQuestionModalOpen(true)}
                      className="no-print inline-flex items-center gap-1.5 rounded-md bg-[#00A859] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>প্রশ্ন যুক্ত করুন</span>
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      columnCount: columns,
                      columnGap: `${columnGapPx}px`,
                      columnRule:
                        columnDivider && columns > 1 ? '1px solid #cbd5e1' : 'none',
                    }}
                  >
                    {paper.items.map((item, idx) => {
                      const q = item.snapshot;
                      const displayNum =
                        item.customNumber || `${formatTwoDigitNumber(idx, q.language === 'en')}.`;
                      const isEditing = editingItemId === item.id;
                      const singleColOpts =
                        q.options && q.options.length > 0
                          ? shouldUseSingleColOptions(q.options, columns)
                          : false;
                      const boardRefText =
                        q.customBoardTag ??
                        (showBoardTag && q.board
                          ? `[${EDUCATION_BOARD_LABELS_BN[q.board]?.bn || q.board}${
                              q.boardYear ? ` ’${toBanglaDigits(String(q.boardYear).slice(-2))}` : ''
                            }]`
                          : '');

                      return (
                        <div
                          key={item.id}
                          data-question-item-id={item.id}
                          style={{
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                            marginBottom: `${questionGapPx}px`,
                          }}
                          className={`relative rounded px-1.5 py-1 -mx-1.5 transition-colors ${
                            isEditing || focusedItemId === item.id
                              ? 'ring-1 ring-[#00A859]/60 bg-emerald-50/40'
                              : ''
                          }`}
                        >
                          {/* Direct On-Paper Clickable & Word-Style Editable Question (Zero Hover Popups!) */}
                          <div className="flex items-start gap-1.5">
                            <InlineEditableHtml
                              as="span"
                              html={displayNum}
                              onChange={(nextHtml) =>
                                updateItem(item.id, (it) => ({ ...it, customNumber: nextHtml }))
                              }
                              className="font-semibold shrink-0 tabular-nums leading-snug min-w-[1.5ch]"
                            />
                            <div className="flex-1 min-w-0">
                              {/* Stimulus (if present) */}
                              {q.stimulus && (
                                <InlineEditableHtml
                                  html={q.stimulus}
                                  onChange={(nextHtml) =>
                                    updateItem(item.id, (it) => ({
                                      ...it,
                                      snapshot: { ...it.snapshot, stimulus: nextHtml },
                                    }))
                                  }
                                  className="whitespace-pre-line leading-snug mb-1"
                                />
                              )}

                              {/* Question Prompt + Optional Board Tag + Optional Inline Marks */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0 leading-snug font-normal">
                                  <InlineEditableHtml
                                    as="span"
                                    html={q.prompt}
                                    onChange={(nextHtml) =>
                                      updateItem(item.id, (it) => ({
                                        ...it,
                                        snapshot: { ...it.snapshot, prompt: nextHtml },
                                      }))
                                    }
                                    className="whitespace-pre-line"
                                  />
                                  {showBoardTag && boardRefText && (
                                    <InlineEditableHtml
                                      as="span"
                                      html={boardRefText}
                                      onChange={(nextHtml) =>
                                        updateItem(item.id, (it) => ({
                                          ...it,
                                          snapshot: { ...it.snapshot, customBoardTag: nextHtml },
                                        }))
                                      }
                                      className="ml-1.5 inline-block text-[0.82em] font-semibold text-slate-600"
                                    />
                                  )}
                                </div>
                                {design.showMarksInline && (
                                  <InlineEditableHtml
                                    as="span"
                                    html={
                                      item.customMarksLabel ||
                                      `[${
                                        q.language === 'en'
                                          ? item.customMarks
                                          : toBanglaDigits(item.customMarks)
                                      }]`
                                    }
                                    onChange={(nextHtml) =>
                                      updateItem(item.id, (it) => ({
                                        ...it,
                                        customMarksLabel: nextHtml,
                                        customMarks: parseNumericMarks(nextHtml, it.customMarks),
                                      }))
                                    }
                                    className="font-semibold text-[0.85em] shrink-0 tabular-nums min-w-[2ch]"
                                  />
                                )}
                              </div>

                              {/* Math Equation (shown only when distinct mathematical formula exists) */}
                              {q.equationLatex &&
                                !(
                                  q.questionTypeCode === 'mcq' &&
                                  (q.equationLatex.includes('=>') || q.equationLatex.includes('= ?'))
                                ) && (
                                  <InlineEditableHtml
                                    as="div"
                                    html={q.equationLatex}
                                    onChange={(nextHtml) =>
                                      updateItem(item.id, (it) => ({
                                        ...it,
                                        snapshot: { ...it.snapshot, equationLatex: nextHtml },
                                      }))
                                    }
                                    className="mt-1 pl-1 text-[0.95em] text-slate-800"
                                  />
                                )}

                              {/* Question Image */}
                              {q.imageUrl && (
                                <img
                                  src={q.imageUrl}
                                  alt="প্রশ্নের চিত্র"
                                  className="mt-1.5 max-h-36 rounded border border-slate-300 object-contain"
                                />
                              )}

                              {/* MCQ Options */}
                              {q.options && q.options.length > 0 && (
                                <div
                                  className={`mt-1 grid gap-x-3 gap-y-0.5 text-[0.95em] leading-snug ${
                                    singleColOpts ? 'grid-cols-1' : 'grid-cols-2'
                                  }`}
                                >
                                  {q.options.map((opt) => {
                                    const highlightCorrect = showInlineAnswer && opt.isCorrect;
                                    return (
                                      <div
                                        key={opt.id}
                                        className={`flex items-baseline min-w-0 rounded px-0.5 ${
                                          highlightCorrect
                                            ? 'bg-emerald-50 text-[#007A40] font-bold'
                                            : ''
                                        }`}
                                      >
                                        <span className="shrink-0">
                                          {renderOptionMarker(
                                            opt.label,
                                            optionStyle,
                                            highlightCorrect,
                                            (nextLabel) =>
                                              updateItem(item.id, (it) => ({
                                                ...it,
                                                snapshot: {
                                                  ...it.snapshot,
                                                  options: (it.snapshot.options || []).map((o) =>
                                                    o.id === opt.id ? { ...o, label: nextLabel } : o
                                                  ),
                                                  correctAnswerText: opt.isCorrect
                                                    ? `${stripHtmlToText(nextLabel)}) ${stripHtmlToText(opt.text)}`
                                                    : it.snapshot.correctAnswerText,
                                                },
                                              }))
                                          )}
                                        </span>
                                        <InlineEditableHtml
                                          as="span"
                                          html={opt.text}
                                          onChange={(nextHtml) =>
                                            updateItem(item.id, (it) => ({
                                              ...it,
                                              snapshot: {
                                                ...it.snapshot,
                                                options: (it.snapshot.options || []).map((o) =>
                                                  o.id === opt.id ? { ...o, text: nextHtml } : o
                                                ),
                                                correctAnswerText: opt.isCorrect
                                                  ? `${stripHtmlToText(opt.label)}) ${stripHtmlToText(nextHtml)}`
                                                  : it.snapshot.correctAnswerText,
                                              },
                                            }))
                                          }
                                          className="break-words flex-1 min-w-0"
                                        />
                                        {highlightCorrect && (
                                          <Check className="h-3 w-3 ml-1 text-[#00A859] shrink-0 inline select-none" />
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Creative / CQ Sub-Parts */}
                              {q.subParts && q.subParts.length > 0 && (
                                <div className="mt-1.5 space-y-0.5 text-[0.94em] leading-snug">
                                  {q.subParts.map((sp) => (
                                    <div key={sp.id} className="flex justify-between gap-2">
                                      <span className="flex-1 min-w-0">
                                        <strong className="mr-1">
                                          (
                                          <InlineEditableHtml
                                            as="span"
                                            html={sp.label}
                                            onChange={(nextLabel) =>
                                              updateItem(item.id, (it) => ({
                                                ...it,
                                                snapshot: {
                                                  ...it.snapshot,
                                                  subParts: (it.snapshot.subParts || []).map((p) =>
                                                    p.id === sp.id ? { ...p, label: nextLabel } : p
                                                  ),
                                                },
                                              }))
                                            }
                                            className="inline-block min-w-[0.65em] text-center"
                                          />
                                          )
                                        </strong>
                                        <InlineEditableHtml
                                          as="span"
                                          html={sp.prompt}
                                          onChange={(nextHtml) =>
                                            updateItem(item.id, (it) => ({
                                              ...it,
                                              snapshot: {
                                                ...it.snapshot,
                                                subParts: (it.snapshot.subParts || []).map((p) =>
                                                  p.id === sp.id ? { ...p, prompt: nextHtml } : p
                                                ),
                                              },
                                            }))
                                          }
                                        />
                                      </span>
                                      <InlineEditableHtml
                                        as="span"
                                        html={sp.marksLabel || `[${toBanglaDigits(sp.marks)}]`}
                                        onChange={(nextHtml) =>
                                          updateItem(item.id, (it) => ({
                                            ...it,
                                            snapshot: {
                                              ...it.snapshot,
                                              subParts: (it.snapshot.subParts || []).map((p) =>
                                                p.id === sp.id
                                                  ? {
                                                      ...p,
                                                      marksLabel: nextHtml,
                                                      marks: parseNumericMarks(nextHtml, p.marks),
                                                    }
                                                  : p
                                              ),
                                            },
                                          }))
                                        }
                                        className="font-semibold text-[0.85em] shrink-0 tabular-nums min-w-[2ch]"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Inline Answer Text for Non-MCQ when showInlineAnswer is ON */}
                              {showInlineAnswer &&
                                (!q.options || q.options.length === 0) &&
                                q.correctAnswerText && (
                                  <div className="mt-1 text-[0.88em] font-semibold text-[#007A40]">
                                    <InlineEditableHtml
                                      as="span"
                                      html={design.inlineAnswerPrefixHtml ?? 'উত্তর:'}
                                      onChange={(nextHtml) =>
                                        updateDesign({ inlineAnswerPrefixHtml: nextHtml })
                                      }
                                      className="inline-block mr-1"
                                    />
                                    <InlineEditableHtml
                                      as="span"
                                      html={q.correctAnswerText}
                                      onChange={(nextHtml) =>
                                        updateItem(item.id, (it) => ({
                                          ...it,
                                          snapshot: { ...it.snapshot, correctAnswerText: nextHtml },
                                        }))
                                      }
                                    />
                                  </div>
                                )}

                              {/* Inline Explanation (ব্যাখ্যা দেখান) */}
                              {showExplanation && q.explanation && (
                                <div className="mt-1 rounded bg-slate-100/90 px-2 py-1 text-[0.84em] leading-snug text-slate-700 border border-slate-200">
                                  <InlineEditableHtml
                                    as="span"
                                    html={design.explanationPrefixHtml ?? 'ব্যাখ্যা:'}
                                    onChange={(nextHtml) =>
                                      updateDesign({ explanationPrefixHtml: nextHtml })
                                    }
                                    className="font-bold text-slate-900 inline-block mr-1"
                                  />
                                  <InlineEditableHtml
                                    as="span"
                                    html={q.explanation}
                                    onChange={(nextHtml) =>
                                      updateItem(item.id, (it) => ({
                                        ...it,
                                        snapshot: { ...it.snapshot, explanation: nextHtml },
                                      }))
                                    }
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Optional Footer Text (Directly click-editable) */}
                {paper.footerText && (
                  <div className="mt-6 pt-2.5 border-t border-slate-300 text-center text-[0.85em] opacity-85">
                    <InlineEditableHtml
                      as="span"
                      html={paper.footerText}
                      onChange={(nextHtml) => updatePaper({ footerText: nextHtml })}
                      className="inline-block min-w-[2ch]"
                    />
                  </div>
                )}

                {/* Optional Page Number Footer (Directly click-editable) */}
                {paper.includePageNumbers && (
                  <div className="mt-6 pt-2 border-t border-slate-200 text-center text-[0.82em] font-semibold text-slate-600 tabular-nums">
                    <InlineEditableHtml
                      as="span"
                      html={
                        design.pageNumberText ?? (isEnglishPaper ? 'Page 01' : 'পৃষ্ঠা ০১')
                      }
                      onChange={(nextHtml) => updateDesign({ pageNumberText: nextHtml })}
                      className="inline-block min-w-[2ch]"
                    />
                  </div>
                )}

                {/* Compact Board-Style Answer Key Grid at Bottom (উত্তরমালা) */}
                {showAnswerKey && paper.items.length > 0 && (
                  <div className="mt-7 pt-3.5 border-t-2 border-slate-800 space-y-2.5">
                    <h3 className="text-[1.05em] font-bold text-center">
                      <InlineEditableHtml
                        as="span"
                        html={
                          design.answerSheetTitle ??
                          (isEnglishPaper ? 'Answer Sheet' : 'উত্তরমালা (Answer Sheet)')
                        }
                        onChange={(nextHtml) => updateDesign({ answerSheetTitle: nextHtml })}
                        className="inline-block min-w-[2ch]"
                      />
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[0.88em]">
                      {paper.items.map((item, idx) => {
                        const rightOpt = item.snapshot.options?.find((o) => o.isCorrect);
                        const shortAns = rightOpt
                          ? `(${stripHtmlToText(rightOpt.label)})`
                          : item.snapshot.correctAnswerText || '—';
                        const isLongAnswer = stripHtmlToText(shortAns).length > 16;
                        const numHtml =
                          item.customNumber ||
                          `${formatTwoDigitNumber(idx, item.snapshot.language === 'en')}.`;
                        return (
                          <div
                            key={item.id}
                            className={`flex gap-2 rounded border border-slate-300 px-2.5 py-1 tabular-nums ${
                              isLongAnswer
                                ? 'col-span-2 sm:col-span-4 items-start justify-start'
                                : 'items-center justify-between'
                            }`}
                          >
                            <InlineEditableHtml
                              as="span"
                              html={numHtml}
                              onChange={(nextHtml) =>
                                updateItem(item.id, (it) => ({ ...it, customNumber: nextHtml }))
                              }
                              className="font-bold shrink-0 whitespace-nowrap"
                            />
                            <InlineEditableHtml
                              as="span"
                              html={shortAns}
                              onChange={(nextHtml) =>
                                updateItem(item.id, (it) => ({
                                  ...it,
                                  snapshot: { ...it.snapshot, correctAnswerText: nextHtml },
                                }))
                              }
                              className={`font-bold text-[#007A40] min-w-[2ch] ${
                                isLongAnswer ? 'flex-1 break-words whitespace-normal' : 'whitespace-nowrap'
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Separate Printable OMR Sheet */}
            {omr.enabled && (
              <OmrSheetPage
                paper={paper}
                omr={omr}
                design={design}
                sheetRef={omrSheetRef}
                onUpdatePaper={updatePaper}
              />
            )}
          </div>
        </div>

        {/* RIGHT STICKY SETTINGS SIDEBAR (Switches cleanly to Text & Question Inspector when editing text) */}
        <aside
          ref={sidebarRef}
          className="no-print w-full lg:w-[276px] xl:w-[292px] shrink-0 lg:sticky lg:top-16 lg:max-h-[calc(100vh-4.5rem)] lg:overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#112240] p-2 shadow-sm"
        >
          <FloatingWordToolbar
            mode="sidebar"
            containerRef={editorCanvasRef}
            onVisibilityChange={(selId) => {
              setTextInspectorActive(Boolean(selId));
              setFocusedItemId(selId && selId !== '__active__' ? selId : null);
            }}
            getQuestionLabel={(id) => {
              const idx = paper.items.findIndex((it) => it.id === id);
              if (idx < 0) return '';
              const it = paper.items[idx];
              return stripHtmlToText(
                it.customNumber || formatTwoDigitNumber(idx, it.snapshot.language === 'en')
              ).replace(/\.$/, '');
            }}
            questionActions={{
              onReplace: (id) => openReplaceQuestionPicker(id),
              onMoveUp: (id) => {
                const i = paper.items.findIndex((it) => it.id === id);
                if (i > 0) handleMoveItem(i, 'up');
              },
              onMoveDown: (id) => {
                const i = paper.items.findIndex((it) => it.id === id);
                if (i >= 0 && i < paper.items.length - 1) handleMoveItem(i, 'down');
              },
              onEdit: (id) => setEditingItemId(id),
              onDelete: (id) => handleDeleteItem(id),
              canMoveUp: (id) => paper.items.findIndex((it) => it.id === id) > 0,
              canMoveDown: (id) => {
                const i = paper.items.findIndex((it) => it.id === id);
                return i >= 0 && i < paper.items.length - 1;
              },
            }}
          />

          {!textInspectorActive && (
            <>
              {/* Compact Header + Download Action Row */}
              <div className="grid grid-cols-[auto_1fr] gap-1.5 items-center">
                <div className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-[#0D1A30] px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Settings className="h-3.5 w-3.5 text-slate-500 dark:text-slate-300" />
                  <span>সেটিংস</span>
                </div>

            <div className="relative" ref={downloadMenuRef}>
              <button
                type="button"
                disabled={exportingPdf || exportingDocx}
                onClick={() => setDownloadMenuOpen((v) => !v)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#082A4E] hover:bg-[#0C3969] disabled:opacity-70 px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {exportingPdf ? 'PDF তৈরি হচ্ছে...' : exportingDocx ? 'Word তৈরি হচ্ছে...' : 'ডাউনলোড'}
                </span>
              </button>

              {downloadMenuOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] shadow-xl p-1 space-y-0.5">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => handleDownloadPdf('paper')}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Download className="h-3.5 w-3.5 text-[#00A859] shrink-0" />
                    <span>প্রশ্নপত্র PDF ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => handleDownloadPdf('with-answers')}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>উত্তরমালাসহ PDF ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => handleDownloadPdf('with-omr')}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Grid className="h-3.5 w-3.5 text-violet-500 shrink-0" />
                    <span>OMR শিটসহ PDF ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportDocx}
                    disabled={exportingDocx}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <FileText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>MS Word (.DOCX) ডাউনলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBrowserPrint}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
                    <span>সরাসরি প্রিন্ট (Print)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      handleSavePaper();
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Save className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>প্রশ্নপত্র সংরক্ষণ করুন</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Accordion: কুইক সেটিংস ও তথ্য (Moved from top to side with compact padding) */}
          <div className="rounded-lg border border-[#00A859]/35 bg-emerald-50/40 dark:bg-[#0D1A30] overflow-hidden">
            <button
              type="button"
              onClick={() => setQuickSettingsOpen((v) => !v)}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-emerald-200 bg-[#E8FAF0] dark:bg-emerald-950/35 hover:bg-[#DCF7E8] dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
            >
              <span>কুইক সেটিংস ও তথ্য</span>
              {quickSettingsOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#00A859]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#00A859]" />
              )}
            </button>

            {quickSettingsOpen && (
              <div className="border-t border-slate-200 dark:border-slate-700/70 p-2 space-y-2 bg-white dark:bg-[#0D1A30]">
                {/* Quick Mode Presets */}
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    কুইক মোড
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => applyQuickViewPreset('exam')}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        !showInlineAnswer && !showExplanation && !showAnswerKey
                          ? 'border-[#00A859] bg-[#00A859] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#112240] text-slate-700 dark:text-slate-200 hover:border-[#00A859]'
                      }`}
                    >
                      পরীক্ষার প্রশ্নপত্র
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickViewPreset('answers')}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        showInlineAnswer && !showExplanation
                          ? 'border-[#00A859] bg-[#00A859] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#112240] text-slate-700 dark:text-slate-200 hover:border-[#00A859]'
                      }`}
                    >
                      উত্তরসহ প্রশ্নপত্র
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickViewPreset('solution')}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        showInlineAnswer && showExplanation
                          ? 'border-[#00A859] bg-[#00A859] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#112240] text-slate-700 dark:text-slate-200 hover:border-[#00A859]'
                      }`}
                    >
                      সলিউশন শিট
                    </button>
                    <button
                      type="button"
                      onClick={handleShuffleOptions}
                      className="rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00A859] transition-colors cursor-pointer"
                    >
                      অপশন এলোমেলো
                    </button>
                  </div>
                </div>

                {/* Compact Institution & Exam Info */}
                <div className="space-y-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-700/70">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    প্রতিষ্ঠান ও পরীক্ষার তথ্য
                  </p>
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={stripHtmlToText(paper.schoolName)}
                      onChange={(e) => updatePaper({ schoolName: e.target.value })}
                      placeholder="প্রতিষ্ঠানের নাম"
                      aria-label="প্রতিষ্ঠানের নাম"
                      className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={stripHtmlToText(resolvedClassName)}
                      onChange={(e) => updatePaper({ classLabel: e.target.value })}
                      placeholder={paper.domain === 'admission' ? 'ভর্তি বিভাগ' : 'শ্রেণি'}
                      aria-label={paper.domain === 'admission' ? 'ভর্তি বিভাগ' : 'শ্রেণি'}
                      className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={stripHtmlToText(resolvedSubjectName)}
                      onChange={(e) => updatePaper({ subjectLabel: e.target.value })}
                      placeholder="বিষয়"
                      aria-label="বিষয়"
                      className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={paper.durationMinutes}
                      onChange={(e) => {
                        const mins = Math.max(5, Number(e.target.value) || 30);
                        updatePaper({
                          durationMinutes: mins,
                          designConfig: {
                            ...DEFAULT_PAPER_DESIGN,
                            ...(paper.designConfig || {}),
                            timeLabelHtml: undefined,
                          },
                        });
                      }}
                      title="সময় (মিনিট)"
                      aria-label="সময় (মিনিট)"
                      className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none tabular-nums"
                    />
                    <select
                      value={stripHtmlToText(setCode)}
                      onChange={(e) => updateDesign({ setCode: e.target.value })}
                      aria-label="সেট কোড"
                      className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none cursor-pointer"
                    >
                      {SET_CODES_BN.map((c) => (
                        <option key={c} value={c}>
                          সেট {c}
                        </option>
                      ))}
                      {SET_CODES_EN.map((c) => (
                        <option key={c} value={c}>
                          Set {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Logo Upload Compact */}
                  <div className="flex items-center gap-1">
                    <label className="flex-1 h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-dashed border-[#00A859]/70 bg-emerald-50/50 dark:bg-emerald-950/25 px-2 text-[11px] font-bold text-[#008F4B] dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/45 transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5 shrink-0" />
                      <span>{paper.schoolLogoDataUrl ? 'লোগো বদলান' : 'লোগো আপলোড'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {paper.schoolLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => updatePaper({ schoolLogoDataUrl: '' })}
                        title="লোগো মুছুন"
                        className="h-8 px-2 rounded-md border border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Compact Instructions & Warning */}
                  <textarea
                    rows={2}
                    value={stripHtmlToText(paper.instructions || DEFAULT_BOARD_INSTRUCTION)}
                    onChange={(e) => updatePaper({ instructions: e.target.value })}
                    placeholder="দ্রষ্টব্য নির্দেশনা"
                    aria-label="দ্রষ্টব্য নির্দেশনা"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none leading-snug"
                  />
                  <input
                    type="text"
                    value={stripHtmlToText(warningLineText)}
                    onChange={(e) => updateDesign({ warningLineText: e.target.value })}
                    placeholder="সতর্কতা বার্তা (মাঝে বোল্ড)"
                    aria-label="সতর্কতা বার্তা"
                    className="w-full h-8 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#091326] px-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#00A859] focus:outline-none"
                  />
                </div>

                {/* Compact Display Checkboxes */}
                <div className="space-y-1 pt-1.5 border-t border-slate-200 dark:border-slate-700/70">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    প্রদর্শন অপশন
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showSetCode}
                        onChange={(e) => updateDesign({ showSetCode: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">সেট কোড</span>
                    </label>
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showWarningLine}
                        onChange={(e) => updateDesign({ showWarningLine: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">সতর্কতা লাইন</span>
                    </label>
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showBoardTag}
                        onChange={(e) => updateDesign({ showBoardTag: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">বোর্ড/সাল ট্যাগ</span>
                    </label>
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showExplanation}
                        onChange={(e) => updateDesign({ showExplanation: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">ব্যাখ্যা দেখান</span>
                    </label>
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAnswerKey}
                        onChange={(e) => setShowAnswerKey(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">নিচে উত্তরমালা</span>
                    </label>
                    <label className="flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(design.showMarksInline)}
                        onChange={(e) => updateDesign({ showMarksInline: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">পাশে নম্বর [১]</span>
                    </label>
                    <label className="col-span-2 flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#112240] px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paper.includeStudentFields}
                        onChange={(e) => updatePaper({ includeStudentFields: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#00A859] shrink-0"
                      />
                      <span className="truncate">নাম ও রোল ঘর</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Paper Size Visual Selector: A4 | Letter | Legal | A5 */}
          <div className="grid grid-cols-4 gap-1.5">
            {(['A4', 'Letter', 'Legal', 'A5'] as PaperPageSize[]).map((sz) => {
              const active = pageSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updateDesign({ pageSize: sz })}
                  className={`flex flex-col items-center justify-end rounded-lg border px-1 pt-1.5 pb-1.5 transition-all cursor-pointer ${
                    active
                      ? 'border-[#00A859] bg-emerald-50/40 dark:bg-emerald-950/30 ring-1 ring-[#00A859]/40 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0D1A30] text-slate-600 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-full rounded-xs border mb-1 ${PAGE_SIZE_META[sz].aspectClass} ${
                      active
                        ? 'border-[#00A859]/50 bg-white dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70'
                    }`}
                  />
                  <span className="text-[11px] font-semibold leading-none">{sz}</span>
                </button>
              );
            })}
          </div>

          {/* Page Setup Accordion Row */}
          <div className="rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setPageSetupOpen((v) => !v)}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span>Page Setup</span>
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
            </button>
            {pageSetupOpen && (
              <div className="border-t border-slate-200 dark:border-slate-700/70 p-2 space-y-2 bg-white dark:bg-[#112240]">
                <div className="grid grid-cols-2 gap-1.5">
                  <FormField label="মার্জিন (mm)">
                    <Input
                      type="number"
                      min={6}
                      max={25}
                      value={design.pageMarginMm}
                      onChange={(e) =>
                        updateDesign({
                          pageMarginMm: Math.max(6, Math.min(25, Number(e.target.value) || 14)),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="লাইন স্পেস">
                    <Input
                      type="number"
                      step={0.05}
                      min={1.2}
                      max={2.2}
                      value={design.lineHeight}
                      onChange={(e) =>
                        updateDesign({
                          lineHeight: Math.max(1.2, Math.min(2.2, Number(e.target.value) || 1.55)),
                        })
                      }
                    />
                  </FormField>
                </div>
                <FormField label="বর্ডার শৈলী">
                  <Select
                    value={design.borderStyle}
                    onChange={(e) =>
                      updateDesign({
                        borderStyle: e.target.value as PaperDesignConfig['borderStyle'],
                      })
                    }
                  >
                    <option value="none">বর্ডার ছাড়া (বোর্ড স্টাইল)</option>
                    <option value="single">একক সূক্ষ্ম বর্ডার</option>
                    <option value="double">ডাবল বর্ডার</option>
                    <option value="accent">সবুজ অ্যাকসেন্ট বর্ডার</option>
                  </Select>
                </FormField>
                <div className="grid grid-cols-2 gap-1.5">
                  <FormField label="হেডিং (px)">
                    <Input
                      type="number"
                      min={15}
                      max={30}
                      value={design.headingSizePx}
                      onChange={(e) =>
                        updateDesign({
                          headingSizePx: Math.max(15, Math.min(30, Number(e.target.value) || 20)),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="অ্যালাইনমেন্ট">
                    <Select
                      value={design.textAlign}
                      onChange={(e) =>
                        updateDesign({
                          textAlign: e.target.value as PaperDesignConfig['textAlign'],
                        })
                      }
                    >
                      <option value="left">বাম</option>
                      <option value="justify">সমান</option>
                    </Select>
                  </FormField>
                </div>
              </div>
            )}
          </div>

          {/* পৃষ্ঠা নম্বর Row */}
          <div className="flex items-center justify-between rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              পৃষ্ঠা নম্বর
            </span>
            <div className="flex items-center gap-1.5">
              <ToggleSwitch
                checked={paper.includePageNumbers}
                onChange={(next) => updatePaper({ includePageNumbers: next })}
                ariaLabel="পৃষ্ঠা নম্বর চালু বা বন্ধ করুন"
              />
              <button
                type="button"
                onClick={openQuickSettingsInSidebar}
                title="হেডার ও ফুটার সেটিংস"
                className="text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* অপশন স্টাইল Selector: ○ | () | . | ) */}
          <div className="rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 p-2 space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              অপশন স্টাইল
            </p>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  {
                    id: 'circle',
                    content: (
                      <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current" />
                    ),
                  },
                  { id: 'parens', content: '( )' },
                  { id: 'dot', content: '.' },
                  { id: 'rparen', content: ')' },
                ] as Array<{ id: PaperOptionStyle; content: React.ReactNode }>
              ).map((opt) => {
                const active = optionStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDesign({ optionStyle: opt.id })}
                    className={`flex h-7 items-center justify-center rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00A859] text-white shadow-xs'
                        : 'bg-white dark:bg-[#112240] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {opt.content}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ফন্ট পরিবর্তন Row */}
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              ফন্ট পরিবর্তন
            </span>
            <select
              value={design.bengaliFont}
              onChange={(e) => updateDesign({ bengaliFont: e.target.value })}
              className="w-34 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#112240] px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#00A859] cursor-pointer"
            >
              <option value='"Inter", "Noto Sans Bengali", sans-serif'>Inter (English)</option>
              <option value='"Plus Jakarta Sans", "Noto Sans Bengali", sans-serif'>Jakarta Sans (English)</option>
              <option value='"Poppins", "Noto Sans Bengali", sans-serif'>Poppins (English)</option>
              <option value='"Roboto", "Noto Sans Bengali", sans-serif'>Roboto (English)</option>
              <option value='"Noto Sans Bengali", sans-serif'>বাংলা (Noto)</option>
              <option value='"Noto Serif Bengali", serif'>সেরিফ বাংলা</option>
              <option value='"Tiro Bangla", serif'>তিরো বাংলা</option>
              <option value='"Hind Siliguri", sans-serif'>হিন্দ শিলিগুড়ি</option>
            </select>
          </div>

          {/* ফন্ট সাইজ Stepper (- 14 +) */}
          <div className="flex items-center justify-between rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              ফন্ট সাইজ
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="ফন্ট সাইজ কমান"
                onClick={() =>
                  updateDesign({ fontSizePx: Math.max(10, (design.fontSizePx || 14) - 1) })
                }
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="inline-flex h-7 w-9 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#112240] text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                {design.fontSizePx}
              </span>
              <button
                type="button"
                aria-label="ফন্ট সাইজ বাড়ান"
                onClick={() =>
                  updateDesign({ fontSizePx: Math.min(22, (design.fontSizePx || 14) + 1) })
                }
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* কলাম Selector: 1 | 2 | 3 */}
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">কলাম</span>
            <div className="flex items-center gap-1">
              {([1, 2, 3] as Array<1 | 2 | 3>).map((col) => {
                const active = columns === col;
                return (
                  <button
                    key={col}
                    type="button"
                    aria-label={`${toBanglaDigits(col)} কলাম`}
                    onClick={() => updateDesign({ columns: col })}
                    className={`flex h-7 items-center justify-center gap-0.5 rounded-md border px-1.5 py-1 transition-all cursor-pointer ${
                      active
                        ? 'border-slate-800 dark:border-[#00A859] bg-white dark:bg-emerald-950/40 ring-1 ring-slate-800/30 dark:ring-[#00A859]/50'
                        : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#112240] hover:border-slate-400'
                    }`}
                  >
                    {Array.from({ length: col }).map((_, i) => (
                      <span
                        key={i}
                        className={`block h-4 w-2 rounded-[1px] ${
                          active
                            ? 'bg-slate-400 dark:bg-emerald-400/80'
                            : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                    ))}
                  </button>
                );
              })}
            </div>
          </div>

          {/* কলাম ডিভাইডার Toggle */}
          <div className="flex items-center justify-between rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 px-2.5 py-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              কলাম ডিভাইডার
            </span>
            <ToggleSwitch
              checked={columnDivider}
              onChange={(next) => updateDesign({ columnDivider: next })}
              ariaLabel="কলাম ডিভাইডার চালু বা বন্ধ করুন"
            />
          </div>

          {/* Spacing Sliders Card: প্রশ্নের নিচের গ্যাপ & কলামের গ্যাপ */}
          <div className="rounded-lg bg-slate-50 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 p-2 space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                <span>প্রশ্নের নিচের গ্যাপ</span>
                <span className="font-semibold">{questionGapPx}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                step={1}
                value={questionGapPx}
                onChange={(e) => updateDesign({ questionGapPx: Number(e.target.value) })}
                className="w-full h-1.5 rounded-lg accent-[#00A859] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                <span>কলামের গ্যাপ</span>
                <span className="font-semibold">{columnGapPx}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={42}
                step={1}
                value={columnGapPx}
                onChange={(e) => updateDesign({ columnGapPx: Number(e.target.value) })}
                className="w-full h-1.5 rounded-lg accent-[#00A859] cursor-pointer"
              />
            </div>
          </div>

          {/* ওয়াটারমার্ক (Institute Watermark Setup) */}
          <div className="rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                ওয়াটারমার্ক
              </span>
              <ToggleSwitch
                checked={watermarkEnabled}
                onChange={(next) => updateDesign({ watermarkEnabled: next })}
                ariaLabel="ওয়াটারমার্ক চালু বা বন্ধ করুন"
              />
            </div>
            {watermarkEnabled && (
              <div className="space-y-1.5 pt-0.5">
                <input
                  type="text"
                  value={stripHtmlToText(design.watermarkText ?? paper.schoolName)}
                  onChange={(e) => updateDesign({ watermarkText: e.target.value })}
                  placeholder="প্রতিষ্ঠানের নাম..."
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#112240] px-2 py-1 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#00A859]"
                />
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>স্বচ্ছতা</span>
                    <span>{watermarkOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={25}
                    step={1}
                    value={watermarkOpacity}
                    onChange={(e) => updateDesign({ watermarkOpacity: Number(e.target.value) })}
                    className="w-full h-1.5 rounded-lg accent-[#00A859] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* সেট কোড ও শাফল (Multi-Set ক/খ/গ/ঘ + Shuffle) */}
          <div className="rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                সেট কোড
              </span>
              <ToggleSwitch
                checked={showSetCode}
                onChange={(next) => updateDesign({ showSetCode: next })}
                ariaLabel="সেট কোড দেখান"
              />
            </div>
            {showSetCode && (
              <div className="grid grid-cols-4 gap-1">
                {(isEnglishPaper ? SET_CODES_EN : SET_CODES_BN).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => updateDesign({ setCode: code })}
                    className={`h-7 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      setCode === code
                        ? 'bg-[#00A859] text-white'
                        : 'bg-white dark:bg-[#112240] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={handleShuffleQuestionsAndRotateSet}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#00A859] cursor-pointer"
              >
                <Shuffle className="h-3 w-3 text-[#00A859]" />
                <span>প্রশ্ন শাফল</span>
              </button>
              <button
                type="button"
                onClick={handleShuffleOptions}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#112240] py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#00A859] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3 text-[#00A859]" />
                <span>অপশন শাফল</span>
              </button>
            </div>
          </div>

          {/* উত্তরমালা, ব্যাখ্যা ও OMR টগল */}
          <div className="rounded-lg bg-slate-100/90 dark:bg-[#0D1A30] border border-slate-200/80 dark:border-slate-700/70 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                উত্তর হাইলাইট
              </span>
              <ToggleSwitch
                checked={showInlineAnswer}
                onChange={(next) => updateDesign({ showInlineAnswer: next })}
                ariaLabel="সঠিক উত্তর হাইলাইট করুন"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                নিচে উত্তরমালা
              </span>
              <ToggleSwitch
                checked={showAnswerKey}
                onChange={setShowAnswerKey}
                ariaLabel="নিচে উত্তরমালা টেবিল দেখান"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                ব্যাখ্যা দেখান
              </span>
              <ToggleSwitch
                checked={showExplanation}
                onChange={(next) => updateDesign({ showExplanation: next })}
                ariaLabel="ব্যাখ্যা দেখান"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                বোর্ড / সাল ট্যাগ
              </span>
              <ToggleSwitch
                checked={showBoardTag}
                onChange={(next) => updateDesign({ showBoardTag: next })}
                ariaLabel="বোর্ড ও সাল ট্যাগ দেখান"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                OMR উত্তরপত্র
              </span>
              <ToggleSwitch
                checked={omr.enabled}
                onChange={(next) => updateOmr({ enabled: next })}
                ariaLabel="OMR উত্তরপত্র যুক্ত করুন"
              />
            </div>
          </div>
            </>
          )}
        </aside>
      </div>

      {/* FULL-SCREEN INTERACTIVE SMARTBOARD OVERLAY */}
      {smartboardOpen && (
        <SmartboardOverlay
          paper={paper}
          classNameLabel={resolvedClassName}
          subjectLabel={resolvedSubjectName}
          onClose={() => setSmartboardOpen(false)}
          onOpenSlides={() => {
            platformService.saveWorkspacePaper(paper);
            setSmartboardOpen(false);
            navigate('/slides');
          }}
        />
      )}

      {/* MODAL 1: Add More Questions OR Replace Question Picker (বদলান / + আরও প্রশ্ন যুক্ত করুন) */}
      <Modal
        open={addQuestionModalOpen}
        onClose={() => {
          setAddQuestionModalOpen(false);
          setReplacingItemId(null);
        }}
        title={
          replacingItemId
            ? 'প্রশ্ন বদলান — প্রশ্নব্যাংক থেকে বাছাই করুন'
            : 'প্রশ্নপত্রে আরও প্রশ্ন যুক্ত করুন'
        }
        maxWidth="max-w-2xl"
        compact
      >
        <div className="space-y-2">
          {replacingItem && (
            <div className="rounded-md border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-300">
                  ক্রমিক #
                  {replacingItem.customNumber ||
                    toBanglaDigits(paper.items.findIndex((i) => i.id === replacingItem.id) + 1)}{' '}
                  এর প্রশ্ন বদলানো হচ্ছে
                </span>
                <span className="text-[10px] text-amber-200/80">
                  নিচে থেকে বাছাই করলে সরাসরি বদলে যাবে
                </span>
              </div>
              <p className="text-[11px] text-[#F5EFE2] line-clamp-1">
                বর্তমান: {stripHtmlToText(replacingItem.snapshot.prompt)}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#D4A853]/25 bg-[#0A0D12] p-0.5">
            <button
              type="button"
              onClick={() => setAddModalTab('bank')}
              className={`rounded py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                addModalTab === 'bank'
                  ? 'bg-[#00A859] text-white'
                  : 'text-[#B8C0CE] hover:text-white'
              }`}
            >
              {replacingItemId ? 'প্রশ্নব্যাংক থেকে বাছাই করুন' : 'প্রশ্নব্যাংক থেকে যুক্ত করুন'}
            </button>
            <button
              type="button"
              onClick={() => setAddModalTab('custom')}
              className={`rounded py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                addModalTab === 'custom'
                  ? 'bg-[#00A859] text-white'
                  : 'text-[#B8C0CE] hover:text-white'
              }`}
            >
              {replacingItemId ? 'নতুন কাস্টম প্রশ্ন দিয়ে বদলান' : 'নতুন কাস্টম প্রশ্ন লিখুন'}
            </button>
          </div>

          {addModalTab === 'bank' ? (
            <div className="space-y-1.5">
              {/* Filter Bar: Search + Scope + Difficulty + Type */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                <div className="relative sm:col-span-5">
                  <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="প্রশ্ন, উদ্দীপক বা অপশন খুঁজুন..."
                    className="!h-8 !py-1 !pl-8 !pr-2 !text-[11px]"
                  />
                </div>

                <div className="sm:col-span-3 flex rounded-md border border-[#D4A853]/25 bg-[#090B10] p-0.5 h-8">
                  <button
                    type="button"
                    onClick={() => setBankScope('subject')}
                    className={`flex-1 rounded px-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      bankScope === 'subject'
                        ? 'bg-[#00A859] text-white'
                        : 'text-[#B8C0CE] hover:text-white'
                    }`}
                  >
                    এই বিষয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setBankScope('all')}
                    className={`flex-1 rounded px-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      bankScope === 'all'
                        ? 'bg-[#00A859] text-white'
                        : 'text-[#B8C0CE] hover:text-white'
                    }`}
                  >
                    সকল প্রশ্ন
                  </button>
                </div>

                <div className="sm:col-span-2">
                  <Select
                    value={bankDifficulty}
                    onChange={(e) => setBankDifficulty(e.target.value as 'all' | QuestionDifficulty)}
                    className="!h-8 !py-1 !px-2 !text-[11px]"
                  >
                    <option value="all">সব কঠিনতা</option>
                    <option value="easy">{getDifficultyLabelBn('easy')}</option>
                    <option value="medium">{getDifficultyLabelBn('medium')}</option>
                    <option value="hard">{getDifficultyLabelBn('hard')}</option>
                  </Select>
                </div>

                <div className="sm:col-span-2">
                  <Select
                    value={bankType}
                    onChange={(e) => setBankType(e.target.value as 'all' | QuestionTypeCode)}
                    className="!h-8 !py-1 !px-2 !text-[11px]"
                  >
                    <option value="all">সব ধরন</option>
                    {Object.entries(QUESTION_TYPE_LABELS_BN).map(([code, lbl]) => (
                      <option key={code} value={code}>
                        {lbl}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#9DA6B5] px-0.5">
                <span>
                  মোট <strong className="text-[#EAC779]">{toBanglaDigits(bankQuestions.length)}</strong>টি প্রশ্ন
                </span>
                <span>পাশের বাটনে ক্লিক করে যুক্ত করুন</span>
              </div>

              <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
                {bankQuestions.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#9DA6B5]">
                    এই ফিল্টারে কোনো প্রশ্ন পাওয়া যায়নি। উপরের "সকল প্রশ্ন" বাটনে ক্লিক করে দেখুন।
                  </p>
                ) : (
                  bankQuestions.map((q) => {
                    const isCurrentReplacing =
                      Boolean(replacingItem) && replacingItem?.sourceQuestionId === q.id;
                    const alreadyAdded = paper.items.some((it) => it.sourceQuestionId === q.id);
                    const disabled = replacingItemId ? isCurrentReplacing : alreadyAdded;

                    return (
                      <div
                        key={q.id}
                        className={`rounded-lg border px-2.5 py-1.5 transition-colors space-y-1 ${
                          isCurrentReplacing
                            ? 'border-amber-500/40 bg-amber-950/20'
                            : 'border-[#D4A853]/20 bg-[#0A0D12] hover:border-[#00A859]/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1 text-[10px] leading-tight">
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-semibold text-emerald-300">
                                {QUESTION_TYPE_LABELS_BN[q.questionTypeCode]}
                              </span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[#C2C8D3]">
                                {getDifficultyLabelBn(q.difficulty)}
                              </span>
                              <span className="text-[#EAC779] font-semibold">
                                {toBanglaDigits(q.marks)} নম্বর
                              </span>
                              {q.board && (
                                <span className="text-[#9DA6B5]">
                                  · {EDUCATION_BOARD_LABELS_BN[q.board]?.bn || q.board}
                                  {q.boardYear ? ` ’${toBanglaDigits(String(q.boardYear).slice(-2))}` : ''}
                                </span>
                              )}
                              {alreadyAdded && !isCurrentReplacing && (
                                <span className="rounded bg-emerald-950/70 border border-emerald-500/35 px-1.5 py-0.5 text-emerald-300 font-semibold">
                                  যুক্ত আছে
                                </span>
                              )}
                            </div>

                            {q.stimulus && (
                              <p className="text-[13.5px] text-[#D1D7E2] bg-white/5 rounded px-2 py-1 leading-snug line-clamp-2">
                                {q.stimulus}
                              </p>
                            )}

                            <p className="text-[16px] sm:text-[17px] font-semibold text-[#F5EFE2] leading-snug pt-0.5">
                              {q.prompt}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => handleAddBankQuestion(q)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold shrink-0 whitespace-nowrap cursor-pointer ${
                              disabled
                                ? 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-default'
                                : 'bg-[#00A859] hover:bg-[#008F4B] text-white shadow-xs'
                            }`}
                          >
                            {replacingItemId ? (
                              isCurrentReplacing ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>বর্তমান</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="h-3 w-3" />
                                  <span>নিন</span>
                                </>
                              )
                            ) : alreadyAdded ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>যুক্ত</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>যুক্ত করুন</span>
                              </>
                            )}
                          </button>
                        </div>

                        {q.options && q.options.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 pt-0.5 text-[13px] leading-tight">
                            {q.options.map((opt) => (
                              <div
                                key={opt.id}
                                className={`rounded border px-1.5 py-0.5 flex items-center gap-1 min-w-0 ${
                                  opt.isCorrect
                                    ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200 font-semibold'
                                    : 'border-white/10 bg-white/[0.03] text-[#C8D0DC]'
                                }`}
                              >
                                <span className="text-[#EAC779] font-bold shrink-0">({opt.label})</span>
                                <span className="truncate">{opt.text}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <FormField label="উদ্দীপক (ঐচ্ছিক)">
                <Textarea
                  rows={1}
                  value={customStimulus}
                  onChange={(e) => setCustomStimulus(e.target.value)}
                  placeholder="প্রশ্নের আগে কোনো উদ্দীপক থাকলে এখানে লিখুন..."
                  className="!py-1.5 !text-xs"
                />
              </FormField>
              <FormField label="প্রশ্নের মূল লেখা" required>
                <Textarea
                  rows={2}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="যেমন: ঈশ্বরচন্দ্র বিদ্যাসাগর কত সালে জন্মগ্রহণ করেন?"
                  className="!py-1.5 !text-xs"
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {[
                  { lbl: 'ক', val: customOptA, set: setCustomOptA, idx: 0 },
                  { lbl: 'খ', val: customOptB, set: setCustomOptB, idx: 1 },
                  { lbl: 'গ', val: customOptC, set: setCustomOptC, idx: 2 },
                  { lbl: 'ঘ', val: customOptD, set: setCustomOptD, idx: 3 },
                ].map((o) => (
                  <div key={o.lbl} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="custom-correct-opt"
                      checked={customCorrectIdx === o.idx}
                      onChange={() => setCustomCorrectIdx(o.idx)}
                      title="সঠিক উত্তর"
                      className="accent-[#00A859]"
                    />
                    <span className="text-xs font-bold text-[#EAC779] w-4">({o.lbl})</span>
                    <Input
                      value={o.val}
                      onChange={(e) => o.set(e.target.value)}
                      placeholder={`অপশন ${o.lbl}`}
                      className="!h-8 !py-1 !text-xs"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-end justify-between pt-1">
                <div className="w-24">
                  <FormField label="নম্বর">
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={customMarks}
                      onChange={(e) => setCustomMarks(Number(e.target.value) || 1)}
                      className="!h-8 !py-1 !text-xs"
                    />
                  </FormField>
                </div>
                <Button size="sm" onClick={handleAddCustomQuestion}>
                  {replacingItemId ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>এই প্রশ্ন দিয়ে বদলান</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>প্রশ্নপত্রে যুক্ত করুন</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* MODAL 2: Optional Advanced Question Settings (Only opens from hover Edit icon, never on text selection) */}
      <Modal
        open={Boolean(editingItem)}
        onClose={() => setEditingItemId(null)}
        title="প্রশ্ন সম্পাদনা করুন"
        maxWidth="max-w-2xl"
      >
        {editingItem && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A853]/15 pb-2.5">
              <span className="text-xs font-semibold text-[#EAC779]">
                ক্রমিক #
                {editingItem.customNumber ||
                  toBanglaDigits(paper.items.findIndex((i) => i.id === editingItem.id) + 1)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openReplaceQuestionPicker(editingItem.id)}
                  title="প্রশ্নব্যাংক থেকে বাছাই করে বদলান"
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/35 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-950/60 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>বদলান</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleMoveItem(
                      paper.items.findIndex((i) => i.id === editingItem.id),
                      'up'
                    )
                  }
                  title="উপরে নিন"
                  className="rounded border border-[#D4A853]/25 p-1.5 text-[#C2C8D3] hover:text-[#EAC779] cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleMoveItem(
                      paper.items.findIndex((i) => i.id === editingItem.id),
                      'down'
                    )
                  }
                  title="নিচে নিন"
                  className="rounded border border-[#D4A853]/25 p-1.5 text-[#C2C8D3] hover:text-[#EAC779] cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicateItem(editingItem)}
                  title="ডুপ্লিকেট করুন"
                  className="rounded border border-[#D4A853]/25 p-1.5 text-[#C2C8D3] hover:text-[#EAC779] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(editingItem.id)}
                  title="মুছে ফেলুন"
                  className="rounded border border-rose-500/35 p-1.5 text-rose-400 hover:bg-rose-950/60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <FormField label="ক্রমিক নং">
                <Input
                  value={stripHtmlToText(editingItem.customNumber || '')}
                  onChange={(e) =>
                    updateItem(editingItem.id, (it) => ({ ...it, customNumber: e.target.value }))
                  }
                  placeholder="স্বয়ংক্রিয়"
                />
              </FormField>
              <FormField label="নম্বর">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={editingItem.customMarks}
                  onChange={(e) =>
                    updateItem(editingItem.id, (it) => ({
                      ...it,
                      customMarks: Math.max(1, Number(e.target.value) || 1),
                      customMarksLabel: undefined,
                    }))
                  }
                />
              </FormField>
              <FormField label="ধরন">
                <Select
                  value={editingItem.snapshot.questionTypeCode}
                  onChange={(e) =>
                    updateItem(editingItem.id, (it) => ({
                      ...it,
                      snapshot: {
                        ...it.snapshot,
                        questionTypeCode: e.target.value as QuestionTypeCode,
                      },
                    }))
                  }
                >
                  {Object.entries(QUESTION_TYPE_LABELS_BN).map(([code, lbl]) => (
                    <option key={code} value={code}>
                      {lbl}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="কঠিনতা">
                <Select
                  value={editingItem.snapshot.difficulty || 'medium'}
                  onChange={(e) =>
                    updateItem(editingItem.id, (it) => ({
                      ...it,
                      snapshot: {
                        ...it.snapshot,
                        difficulty: e.target.value as QuestionDifficulty,
                      },
                    }))
                  }
                >
                  <option value="easy">{getDifficultyLabelBn('easy')}</option>
                  <option value="medium">{getDifficultyLabelBn('medium')}</option>
                  <option value="hard">{getDifficultyLabelBn('hard')}</option>
                </Select>
              </FormField>
            </div>

            <FormField label="উদ্দীপক (ঐচ্ছিক)">
              <Textarea
                rows={2}
                value={stripHtmlToText(editingItem.snapshot.stimulus || '')}
                onChange={(e) =>
                  updateItem(editingItem.id, (it) => ({
                    ...it,
                    snapshot: { ...it.snapshot, stimulus: e.target.value },
                  }))
                }
              />
            </FormField>

            <FormField label="প্রশ্নের মূল লেখা">
              <Textarea
                rows={3}
                value={stripHtmlToText(editingItem.snapshot.prompt)}
                onChange={(e) =>
                  updateItem(editingItem.id, (it) => ({
                    ...it,
                    snapshot: { ...it.snapshot, prompt: e.target.value },
                  }))
                }
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FormField label="গাণিতিক সমীকরণ (ঐচ্ছিক)">
                <Input
                  value={stripHtmlToText(editingItem.snapshot.equationLatex || '')}
                  onChange={(e) =>
                    updateItem(editingItem.id, (it) => ({
                      ...it,
                      snapshot: { ...it.snapshot, equationLatex: e.target.value },
                    }))
                  }
                  placeholder="যেমন: F = ma"
                />
              </FormField>
              <FormField label="প্রশ্নের চিত্র (URL বা আপলোড)">
                <div className="flex gap-1.5">
                  <Input
                    value={editingItem.snapshot.imageUrl || ''}
                    onChange={(e) =>
                      updateItem(editingItem.id, (it) => ({
                        ...it,
                        snapshot: { ...it.snapshot, imageUrl: e.target.value },
                      }))
                    }
                    placeholder="https://..."
                  />
                  <label className="inline-flex items-center gap-1 rounded-lg border border-[#D4A853]/35 px-2.5 text-xs font-semibold text-[#EAC779] cursor-pointer whitespace-nowrap">
                    <Upload className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleQuestionImageUpload(e, editingItem.id)}
                      className="hidden"
                    />
                  </label>
                </div>
              </FormField>
            </div>

            {/* MCQ Options */}
            <div className="space-y-2 border-t border-[#D4A853]/15 pt-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#EAC779]">অপশন সম্পাদনা (MCQ)</span>
                <button
                  type="button"
                  onClick={() =>
                    updateItem(editingItem.id, (it) => {
                      const existing = it.snapshot.options || [];
                      const nextLabel =
                        ['ক', 'খ', 'গ', 'ঘ', 'ঙ'][existing.length] || String(existing.length + 1);
                      return {
                        ...it,
                        snapshot: {
                          ...it.snapshot,
                          options: [
                            ...existing,
                            { id: `opt-${Date.now()}`, label: nextLabel, text: '', isCorrect: false },
                          ],
                        },
                      };
                    })
                  }
                  className="text-xs font-semibold text-[#EAC779] hover:underline cursor-pointer"
                >
                  + অপশন যোগ
                </button>
              </div>
              {(editingItem.snapshot.options || []).map((opt, oIdx) => (
                <div key={opt.id} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`correct-${editingItem.id}`}
                    checked={opt.isCorrect}
                    onChange={() =>
                      updateItem(editingItem.id, (it) => ({
                        ...it,
                        snapshot: {
                          ...it.snapshot,
                          options: (it.snapshot.options || []).map((o) => ({
                            ...o,
                            isCorrect: o.id === opt.id,
                          })),
                          correctAnswerText: `${stripHtmlToText(opt.label)}) ${stripHtmlToText(opt.text)}`,
                        },
                      }))
                    }
                    title="সঠিক উত্তর"
                    className="accent-[#00A859]"
                  />
                  <Input
                    value={stripHtmlToText(opt.label)}
                    onChange={(e) =>
                      updateItem(editingItem.id, (it) => ({
                        ...it,
                        snapshot: {
                          ...it.snapshot,
                          options: (it.snapshot.options || []).map((o) =>
                            o.id === opt.id ? { ...o, label: e.target.value } : o
                          ),
                        },
                      }))
                    }
                    className="w-12 text-center px-1 py-1 text-xs"
                  />
                  <Input
                    value={stripHtmlToText(opt.text)}
                    onChange={(e) =>
                      updateItem(editingItem.id, (it) => ({
                        ...it,
                        snapshot: {
                          ...it.snapshot,
                          options: (it.snapshot.options || []).map((o) =>
                            o.id === opt.id ? { ...o, text: e.target.value } : o
                          ),
                        },
                      }))
                    }
                    className="flex-1 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateItem(editingItem.id, (it) => ({
                        ...it,
                        snapshot: {
                          ...it.snapshot,
                          options: (it.snapshot.options || []).filter((_, i) => i !== oIdx),
                        },
                      }))
                    }
                    className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                    aria-label="অপশন মুছুন"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <FormField label="ব্যাখ্যা (সলিউশন শিটের জন্য)">
              <Textarea
                rows={2}
                value={stripHtmlToText(editingItem.snapshot.explanation || '')}
                onChange={(e) =>
                  updateItem(editingItem.id, (it) => ({
                    ...it,
                    snapshot: { ...it.snapshot, explanation: e.target.value },
                  }))
                }
                placeholder="প্রশ্নের সংক্ষিপ্ত ব্যাখ্যা..."
              />
            </FormField>

            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => setEditingItemId(null)}>
                সম্পন্ন
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
