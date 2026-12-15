import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardPaste,
  Database,
  Edit,
  Edit3,
  Eye,
  FileCheck2,
  FileUp,
  Globe,
  Languages,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BulkTextPastePanel,
  PdfGeminiImportPanel,
  type SharedAcademicSelection,
} from '../../components/admin/BulkQuestionImportTools';
import {
  getQuestionTypeIcon,
  QuestionTypeQuickAddBar,
} from '../../components/admin/QuestionTypeButtons';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  Pagination,
  Select,
  StatusTag,
  Textarea,
} from '../../components/ui/Primitives';
import { getSubjectsForClassAndGroup } from '../../data/curriculumData';
import { ALL_EDUCATION_BOARDS, AVAILABLE_EXAM_YEARS } from '../../data/platformSeedData';
import { GEOMETRY_TRIANGLE_SVG, PHYSICS_CIRCUIT_SVG } from '../../data/seedData';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  EDUCATION_BOARD_LABELS_BN,
  formatBnNumber,
  getDifficultyLabelBn,
  getQuestionStatusLabelBn,
  toBanglaDigits,
} from '../../lib/bn';
import {
  appendCqSubPart,
  appendMcqOption,
  calculateCqTotalMarks,
  createDefaultCqSubParts,
  createDefaultMcqOptions,
  insertTextSnippet,
  MATH_SYMBOL_BUTTONS,
  parseQuestionTypeParam,
  QUESTION_TYPE_META,
  relabelMcqOptions,
  removeCqSubPart,
  removeMcqOption,
  validateQuestionDraftByType,
} from '../../lib/questionFormHelpers';
import { getNextQuestionSerial } from '../../lib/mockDb';
import { platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import type {
  CreativeSubPart,
  EducationBoard,
  Question,
  QuestionDifficulty,
  QuestionOption,
  QuestionStatus,
  QuestionType,
  QuestionTypeCode,
} from '../../types/domain';

const PAGE_SIZE = 10;

type UploadMode = 'both' | 'bn' | 'en';

interface VersionDraftState {
  prompt: string;
  stimulus: string;
  equationLatex: string;
  correctAnswerText: string;
  explanation: string;
  options: QuestionOption[];
  subParts: CreativeSubPart[];
}

function createEmptyVersionDraft(lang: 'bn' | 'en', type: QuestionTypeCode): VersionDraftState {
  return {
    prompt: '',
    stimulus: '',
    equationLatex: '',
    correctAnswerText: type === 'true_false' ? (lang === 'en' ? 'True' : 'সত্য') : '',
    explanation: '',
    options: createDefaultMcqOptions(lang),
    subParts: createDefaultCqSubParts(lang),
  };
}

const BILINGUAL_BULK_TEMPLATE = JSON.stringify(
  [
    {
      classId: 'cls-8',
      subjectId: 'sub-c8-math',
      chapterId: 'ch-ext-c8-math-4',
      questionTypeCode: 'mcq',
      difficulty: 'medium',
      marks: 1,
      board: 'dhaka',
      boardYear: 2025,
      status: 'published',
      bn: {
        prompt: 'a + b = 5 এবং ab = 6 হলে, a² + b² এর মান কত?',
        options: [
          { id: 'o1', label: 'ক', text: '১১', isCorrect: false },
          { id: 'o2', label: 'খ', text: '১৩', isCorrect: true },
          { id: 'o3', label: 'গ', text: '১৯', isCorrect: false },
          { id: 'o4', label: 'ঘ', text: '২৫', isCorrect: false },
        ],
        correctAnswerText: 'খ) ১৩',
        explanation: 'a² + b² = (a + b)² - 2ab = 25 - 12 = 13।',
      },
      en: {
        prompt: 'If a + b = 5 and ab = 6, what is the value of a² + b²?',
        options: [
          { id: 'o1', label: 'A', text: '11', isCorrect: false },
          { id: 'o2', label: 'B', text: '13', isCorrect: true },
          { id: 'o3', label: 'C', text: '19', isCorrect: false },
          { id: 'o4', label: 'D', text: '25', isCorrect: false },
        ],
        correctAnswerText: 'B) 13',
        explanation: 'a² + b² = (a + b)² - 2ab = 25 - 12 = 13.',
      },
    },
  ],
  null,
  2
);

const SINGLE_VERSION_BULK_TEMPLATE = JSON.stringify(
  [
    {
      classId: 'cls-6',
      subjectId: 'sub-c6-math',
      chapterId: 'ch-ext-c6-math-1',
      questionTypeCode: 'short',
      language: 'bn',
      difficulty: 'easy',
      marks: 2,
      status: 'published',
      prompt: '২৪ এবং ৩৬-এর গরিষ্ঠ সাধারণ গুণনীয়ক (গ.সা.গু.) কত?',
      correctAnswerText: '১২',
      explanation: '২৪ ও ৩৬-এর সাধারণ গুণনীয়কগুলোর মধ্যে বৃহত্তম ১২।',
    },
    {
      classId: 'cls-6',
      subjectId: 'sub-c6-math',
      chapterId: 'ch-ext-c6-math-1',
      questionTypeCode: 'short',
      language: 'en',
      difficulty: 'easy',
      marks: 2,
      status: 'published',
      prompt: 'What is the Highest Common Factor (HCF) of 24 and 36?',
      correctAnswerText: '12',
      explanation: 'The greatest common divisor of 24 and 36 is 12.',
    },
  ],
  null,
  2
);

const EXTRA_QUESTION_TYPES: QuestionType[] = [
  { id: 'qt-broad', code: 'broad', name: 'Broad Question', nameBn: 'রচনামূলক / বড় প্রশ্ন', defaultMarks: 8, isActive: true },
  { id: 'qt-matching', code: 'matching', name: 'Matching', nameBn: 'মিলকরণ (Matching)', defaultMarks: 5, isActive: true },
];

function getMergedQuestionTypes(baseTypes: QuestionType[]): QuestionType[] {
  const existingCodes = new Set(baseTypes.map((qt) => qt.code));
  const merged = [...baseTypes];
  EXTRA_QUESTION_TYPES.forEach((qt) => {
    if (!existingCodes.has(qt.code)) merged.push(qt);
  });
  return merged;
}

export function AdminQuestionsListPage() {
  const { user, revision, bumpRevision } = useAuth();
  const { pushToast } = useToast();

  const [languageFilter, setLanguageFilter] = useState<'all' | 'bn' | 'en'>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Question | null>(null);
  const [previewTarget, setPreviewTarget] = useState<Question | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState(BILINGUAL_BULK_TEMPLATE);

  const state = useMemo(
    () => (user?.role === 'admin' ? questionBankService.getAdminDashboardSnapshot(user) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, revision]
  );

  if (!user || user.role !== 'admin' || !state) return null;

  const allQuestionTypes = getMergedQuestionTypes(state.questionTypes);

  const bnCount = state.questions.filter((q) => (q.language || 'bn') === 'bn').length;
  const enCount = state.questions.filter((q) => q.language === 'en').length;

  const filtered = state.questions.filter((q) => {
    if (languageFilter !== 'all' && (q.language || 'bn') !== languageFilter) return false;
    if (classFilter !== 'all' && q.classId !== classFilter) return false;
    if (statusFilter !== 'all' && q.status !== statusFilter) return false;
    if (typeFilter !== 'all' && q.questionTypeCode !== typeFilter) return false;
    if (searchText.trim() && !q.prompt.toLowerCase().includes(searchText.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const getClassName = (id: string) => {
    const cls = state.classes.find((c) => c.id === id);
    return cls?.nameBn || cls?.name || id;
  };
  const getSubjectName = (id: string) => {
    const sub = state.subjects.find((s) => s.id === id);
    return sub?.nameBn || sub?.name || id;
  };
  const getTypeName = (code: QuestionTypeCode) => {
    const qt = allQuestionTypes.find((t) => t.code === code);
    return qt?.nameBn || qt?.name || code;
  };

  const hasActiveFilters =
    languageFilter !== 'all' ||
    classFilter !== 'all' ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    searchText.trim().length > 0;

  const handleToggleStatus = async (q: Question) => {
    const nextStatus: QuestionStatus = q.status === 'published' ? 'draft' : 'published';
    try {
      await questionBankService.adminSaveQuestion(user, {
        ...q,
        status: nextStatus,
      });
      bumpRevision();
      pushToast({
        title: nextStatus === 'published' ? 'প্রশ্ন প্রকাশিত হয়েছে' : 'প্রশ্ন খসড়ায় স্থানান্তরিত হয়েছে',
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'প্রশ্নের অবস্থা পরিবর্তন করা যায়নি',
        description: err instanceof Error ? err.message : 'Supabase-এ সংরক্ষণ ব্যর্থ হয়েছে।',
        variant: 'error',
      });
    }
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('প্রশ্নের একটি খালি নয় এমন JSON অ্যারে প্রদান করুন।');
      }

      // Expand any dual-version { bn: {...}, en: {...} } entries into 2 linked questions
      const expanded: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>> = [];
      parsed.forEach((rawItem: Record<string, unknown>, idx: number) => {
        if (rawItem && typeof rawItem === 'object' && ('bn' in rawItem || 'en' in rawItem)) {
          const { bn, en, ...shared } = rawItem as {
            bn?: Record<string, unknown>;
            en?: Record<string, unknown>;
            [key: string]: unknown;
          };
          const pairId = `pair-bulk-${Date.now().toString(36)}-${idx}`;
          if (bn && typeof bn === 'object') {
            expanded.push({
              domain: 'academic',
              approvalStatus: 'approved',
              ...(shared as Omit<Question, 'id' | 'createdAt' | 'updatedAt'>),
              ...(bn as Partial<Question>),
              language: 'bn',
              pairId,
            });
          }
          if (en && typeof en === 'object') {
            expanded.push({
              domain: 'academic',
              approvalStatus: 'approved',
              ...(shared as Omit<Question, 'id' | 'createdAt' | 'updatedAt'>),
              ...(en as Partial<Question>),
              language: 'en',
              pairId,
            });
          }
        } else {
          const item = rawItem as Omit<Question, 'id' | 'createdAt' | 'updatedAt'>;
          expanded.push({
            domain: 'academic',
            approvalStatus: 'approved',
            ...item,
            language: item.language === 'en' ? 'en' : 'bn',
          });
        }
      });

      if (expanded.length === 0) {
        throw new Error('কোনো বৈধ প্রশ্ন পাওয়া যায়নি।');
      }

      const count = await questionBankService.adminBulkImportQuestions(user, expanded);
      setBulkOpen(false);
      bumpRevision();
      pushToast({
        title: `${toBanglaDigits(count)}টি প্রশ্ন ডাটাবেসে ইমপোর্ট হয়েছে`,
        description: 'বাংলা ও English উভয় ভার্সনের প্রশ্ন এখন একাডেমিক বিল্ডারে পাওয়া যাবে।',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'বাল্ক ইমপোর্ট ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'অবৈধ JSON ফরম্যাট।',
        variant: 'error',
      });
    }
  };

  const nextSerialNumber = getNextQuestionSerial(state.questions);

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold gold-text-gradient">
              প্রশ্ন ব্যবস্থাপনা (বাংলা ও English ভার্সন)
            </h1>
            <p className="mt-1 text-sm text-[#B8C0CE] tabular-nums">
              ডাটাবেসে মোট{' '}
              <span className="font-bold text-emerald-300">
                {formatBnNumber(state.questions.length)}টি
              </span>{' '}
              প্রশ্ন · বাংলা ভার্সন:{' '}
              <span className="font-semibold text-[#FDBA74]">{formatBnNumber(bnCount)}টি</span> ·
              English Version:{' '}
              <span className="font-semibold text-sky-300">{formatBnNumber(enCount)}টি</span> ·
              পরবর্তী অটো নম্বর:{' '}
              <span className="font-bold text-[#EAC779]">#{toBanglaDigits(nextSerialNumber)}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/questions/new?tab=pdf"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00A859]/50 bg-[#00A859]/15 hover:bg-[#00A859]/25 px-3 py-2 text-xs sm:text-sm font-bold text-emerald-200 whitespace-nowrap transition-colors"
            >
              <Sparkles className="h-4 w-4 text-[#00A859]" />
              <span>PDF আপলোড (Gemini AI)</span>
            </Link>
            <Link
              to="/admin/questions/new?tab=paste"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A853]/45 bg-[#D4A853]/10 hover:bg-[#D4A853]/20 px-3 py-2 text-xs sm:text-sm font-bold text-[#EAC779] whitespace-nowrap transition-colors"
            >
              <ClipboardPaste className="h-4 w-4" />
              <span>বাল্ক টেক্সট পেস্ট (১০০০+)</span>
            </Link>
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>JSON ইমপোর্ট</span>
            </Button>
            <Link
              to="/admin/questions/new?tab=single&mode=both"
              className="inline-flex items-center gap-1.5 rounded-lg gold-btn px-4 py-2 text-sm font-bold whitespace-nowrap"
            >
              <Languages className="h-4 w-4" />
              <span>একটি করে প্রশ্ন যোগ</span>
            </Link>
          </div>
        </div>

        {/* Version Quick Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#D4A853]/15 pt-4">
          {[
            { id: 'all' as const, label: `সকল ভার্সন (${toBanglaDigits(state.questions.length)})` },
            { id: 'bn' as const, label: `বাংলা ভার্সন (${toBanglaDigits(bnCount)})` },
            { id: 'en' as const, label: `English Version (${toBanglaDigits(enCount)})` },
          ].map((tab) => {
            const active = languageFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setLanguageFilter(tab.id);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                    : 'border-[#D4A853]/25 bg-[#0A0D12] text-[#C2C8D3] hover:border-[#EAC779]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Type-based Quick Add Function Buttons */}
        <div className="border-t border-[#D4A853]/15 pt-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#D4A853]">
            ধরন অনুযায়ী নতুন প্রশ্ন যোগ করুন (বাংলা / English / উভয় ভার্সন)
          </p>
          <QuestionTypeQuickAddBar questionTypes={allQuestionTypes} compact />
        </div>
      </Card>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            aria-label="প্রশ্ন অনুসন্ধান করুন"
            placeholder="প্রশ্নের টেক্সট লিখে খুঁজুন..."
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
          />
          <Select
            aria-label="ভার্সন ফিল্টার"
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value as 'all' | 'bn' | 'en');
              setPage(1);
            }}
          >
            <option value="all">সকল ভার্সন</option>
            <option value="bn">বাংলা ভার্সন</option>
            <option value="en">English Version</option>
          </Select>
          <Select
            aria-label="শ্রেণি ফিল্টার"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">সকল শ্রেণি</option>
            {state.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameBn || c.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="ধরন ফিল্টার"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">সকল ধরন</option>
            {allQuestionTypes.map((qt) => (
              <option key={qt.id} value={qt.code}>
                {qt.nameBn || qt.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="অবস্থা ফিল্টার"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">সকল অবস্থা</option>
            <option value="published">প্রকাশিত</option>
            <option value="draft">খসড়া</option>
            <option value="archived">সংরক্ষিত (আর্কাইভ)</option>
          </Select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setLanguageFilter('all');
                setClassFilter('all');
                setStatusFilter('all');
                setTypeFilter('all');
                setSearchText('');
                setPage(1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ফিল্টার রিসেট করুন</span>
            </Button>
          </div>
        )}
      </Card>

      {paged.length === 0 ? (
        <EmptyState
          title="কোনো মিল পাওয়া যায়নি"
          description="অনুসন্ধান ফিল্টার পরিবর্তন করুন অথবা নতুন বাংলা / English ভার্সনের প্রশ্ন যুক্ত করুন।"
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#D4A853]/20 bg-[#0A0D12] text-sm font-semibold text-[#EAC779]">
              <tr>
                <th className="px-3 py-3 w-16">#</th>
                <th className="px-4 py-3">প্রশ্ন</th>
                <th className="px-4 py-3">ভার্সন</th>
                <th className="px-4 py-3">শ্রেণি ও বিষয়</th>
                <th className="px-4 py-3">ধরন</th>
                <th className="px-4 py-3">মান</th>
                <th className="px-4 py-3">অবস্থা</th>
                <th className="px-4 py-3 text-right">কার্যক্রম</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4A853]/15">
              {paged.map((q, idx) => {
                const displaySerial =
                  q.serialNumber ??
                  Math.max(1, filtered.length - ((currentPage - 1) * PAGE_SIZE + idx));
                return (
                <tr key={q.id} className="hover:bg-white/[0.02]">
                  <td className="px-3 py-3 font-mono text-xs font-bold text-[#EAC779] tabular-nums whitespace-nowrap">
                    #{toBanglaDigits(displaySerial)}
                  </td>
                  <td className="px-4 py-3 max-w-md">
                    <p className="line-clamp-2 text-sm font-medium text-[#F5EFE2]">{q.prompt}</p>
                    <p className="mt-0.5 text-xs text-[#8C95A4] font-mono">
                      {q.id} · {getDifficultyLabelBn(q.difficulty)}
                      {q.board ? ` · ${EDUCATION_BOARD_LABELS_BN[q.board]?.bn || q.board}` : ''}
                      {q.boardYear ? ` ${toBanglaDigits(q.boardYear)}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold whitespace-nowrap ${
                          q.language === 'en'
                            ? 'border-sky-400/35 bg-sky-950/60 text-sky-200'
                            : 'border-[#F57C1F]/40 bg-[#F57C1F]/15 text-[#FDBA74]'
                        }`}
                      >
                        {q.language === 'en' ? 'English Version' : 'বাংলা ভার্সন'}
                      </span>
                      {q.pairId && (
                        <span className="text-[11px] text-emerald-300 font-medium">
                          দ্বিভাষিক জোড়া
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#C2C8D3]">
                    <div className="text-[#F5EFE2]">{getClassName(q.classId)}</div>
                    <div className="text-[#9DA6B5]">{getSubjectName(q.subjectId)}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#C2C8D3]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#EAC779] whitespace-nowrap">
                      {getQuestionTypeIcon(q.questionTypeCode, 'h-3.5 w-3.5 text-[#D4A853]')}
                      <span>{getTypeName(q.questionTypeCode)}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-sm text-[#F5EFE2] tabular-nums">
                    {toBanglaDigits(q.marks)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusTag
                      tone={
                        q.status === 'published'
                          ? 'active'
                          : q.status === 'draft'
                          ? 'pending'
                          : 'expired'
                      }
                      label={getQuestionStatusLabelBn(q.status)}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewTarget(q)}
                        aria-label={`প্রশ্ন প্রিভিউ দেখুন ${q.id}`}
                        title="প্রিভিউ"
                        className="rounded border border-[#D4A853]/25 bg-[#0A0D12] p-1.5 text-[#C2C8D3] hover:border-[#EAC779] hover:text-[#EAC779] cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(q)}
                        aria-label={`অবস্থা পরিবর্তন করুন ${q.id}`}
                        title={q.status === 'published' ? 'খসড়ায় নিন' : 'প্রকাশ করুন'}
                        className="rounded border border-emerald-500/30 bg-emerald-950/40 p-1.5 text-emerald-300 hover:bg-emerald-900/60 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <Link
                        to={`/admin/questions/${q.id}/edit`}
                        aria-label={`প্রশ্ন সম্পাদনা করুন ${q.id}`}
                        title="সম্পাদনা"
                        className="rounded border border-[#D4A853]/25 bg-[#0A0D12] p-1.5 text-[#C2C8D3] hover:border-[#EAC779] hover:text-[#EAC779]"
                      >
                        <Edit className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(q)}
                        aria-label={`প্রশ্ন মুছে ফেলুন ${q.id}`}
                        title="মুছে ফেলুন"
                        className="rounded border border-rose-500/30 bg-rose-950/40 p-1.5 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          <div className="p-4">
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          void questionBankService.adminDeleteQuestion(user, deleteTarget.id)
            .then(() => {
              bumpRevision();
              pushToast({ title: 'প্রশ্ন মুছে ফেলা হয়েছে', variant: 'info' });
            })
            .catch((err) => {
              pushToast({
                title: 'প্রশ্ন মুছে ফেলা যায়নি',
                description: err instanceof Error ? err.message : 'Supabase-এ মুছে ফেলা ব্যর্থ হয়েছে।',
                variant: 'error',
              });
            });
        }}
        title="মাস্টার প্রশ্ন মুছে ফেলবেন?"
        message="মাস্টার প্রশ্ন মুছে ফেললে এটি মূল প্রশ্নব্যাংক থেকে সরে যাবে। তবে পূর্বে তৈরি প্রশ্নপত্রের স্ন্যাপশট অক্ষুণ্ণ থাকবে।"
        confirmLabel="মুছে ফেলুন"
        danger
      />

      {/* Question Preview Modal */}
      <Modal
        open={!!previewTarget}
        onClose={() => setPreviewTarget(null)}
        title="প্রশ্ন প্রিভিউ"
        maxWidth="max-w-2xl"
      >
        {previewTarget && (
          <QuestionPreviewContent
            questionTypeLabel={getTypeName(previewTarget.questionTypeCode)}
            classNameLabel={getClassName(previewTarget.classId)}
            subjectNameLabel={getSubjectName(previewTarget.subjectId)}
            question={previewTarget}
          />
        )}
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="বাল্ক প্রশ্ন ইমপোর্ট (বাংলা ও English JSON)"
        description="একসাথে বাংলা ও English উভয় ভার্সনের প্রশ্ন আপলোড করতে নিচের JSON ফরম্যাট ব্যবহার করুন। প্রতিটি অবজেক্টে bn ও en দিলে স্বয়ংক্রিয়ভাবে ২টি ভার্সনের প্রশ্নই ডাটাবেসে যুক্ত হবে।"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkJson(BILINGUAL_BULK_TEMPLATE)}
            >
              উভয় ভার্সন টেমপ্লেট (বাংলা + English)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkJson(SINGLE_VERSION_BULK_TEMPLATE)}
            >
              আলাদা ভার্সন টেমপ্লেট (language: bn / en)
            </Button>
          </div>
          <Textarea
            rows={14}
            value={bulkJson}
            onChange={(e) => setBulkJson(e.target.value)}
            className="font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              বাতিল
            </Button>
            <Button onClick={handleBulkImport}>ডাটাবেসে ইমপোর্ট করুন</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function QuestionPreviewContent({
  questionTypeLabel,
  classNameLabel,
  subjectNameLabel,
  question,
}: {
  questionTypeLabel: string;
  classNameLabel: string;
  subjectNameLabel: string;
  question: Pick<
    Question,
    | 'questionTypeCode'
    | 'language'
    | 'marks'
    | 'difficulty'
    | 'prompt'
    | 'stimulus'
    | 'equationLatex'
    | 'imageUrl'
    | 'imageCaption'
    | 'options'
    | 'subParts'
    | 'correctAnswerText'
    | 'explanation'
  >;
}) {
  const isEn = question.language === 'en';
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A853]/20 pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`rounded border px-2.5 py-1 font-bold ${
              isEn
                ? 'border-sky-400/40 bg-sky-950/60 text-sky-200'
                : 'border-[#F57C1F]/45 bg-[#F57C1F]/15 text-[#FDBA74]'
            }`}
          >
            {isEn ? 'English Version' : 'বাংলা ভার্সন'}
          </span>
          <span className="rounded bg-[#D4A853] px-2.5 py-1 text-[#090B0E] font-bold">
            {questionTypeLabel}
          </span>
          <span className="rounded border border-[#D4A853]/25 bg-[#12161F] px-2.5 py-1 text-[#C2C8D3]">
            {classNameLabel}
          </span>
          <span className="rounded border border-[#D4A853]/25 bg-[#12161F] px-2.5 py-1 text-[#C2C8D3]">
            {subjectNameLabel}
          </span>
          <span className="rounded border border-[#D4A853]/25 bg-[#12161F] px-2.5 py-1 text-[#C2C8D3]">
            {getDifficultyLabelBn(question.difficulty)}
          </span>
        </div>
        <span className="font-mono text-sm font-bold text-[#EAC779] tabular-nums">
          {isEn ? `Marks: ${question.marks}` : `মান: ${toBanglaDigits(question.marks)}`}
        </span>
      </div>

      {question.stimulus && (
        <div className="rounded-lg border border-[#D4A853]/25 bg-[#090B10] p-3.5 text-[#E5E0D5] leading-relaxed">
          <p className="text-xs font-semibold text-[#D4A853] mb-1">
            {isEn ? 'Stem / Stimulus:' : 'উদ্দীপক:'}
          </p>
          <p>{question.stimulus}</p>
        </div>
      )}

      <p className="text-base font-semibold text-[#F5EFE2] leading-relaxed">{question.prompt}</p>

      {question.equationLatex && (
        <div className="rounded-lg border border-[#D4A853]/30 bg-[#0A0D12] px-4 py-2.5 font-mono text-sm text-[#EAC779]">
          {question.equationLatex}
        </div>
      )}

      {question.imageUrl && (
        <div className="space-y-1.5">
          <img
            src={question.imageUrl}
            alt={question.imageCaption || 'প্রশ্নের চিত্র'}
            className="max-h-56 rounded-lg border border-[#D4A853]/30 bg-[#F5EFE2] p-2"
          />
          {question.imageCaption && (
            <p className="text-xs text-[#9DA6B5]">{question.imageCaption}</p>
          )}
        </div>
      )}

      {question.options && question.options.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {question.options.map((opt) => (
            <div
              key={opt.id}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                opt.isCorrect
                  ? 'border-emerald-500/45 bg-emerald-950/60 font-semibold text-emerald-200'
                  : 'border-[#D4A853]/20 bg-[#0A0D12] text-[#C2C8D3]'
              }`}
            >
              <span className="font-semibold">{opt.label})</span>
              <span>{opt.text || '—'}</span>
            </div>
          ))}
        </div>
      )}

      {question.subParts && question.subParts.length > 0 && (
        <div className="space-y-2 rounded-lg border border-[#D4A853]/20 bg-[#090B10] p-3.5">
          {question.subParts.map((sp) => (
            <div
              key={sp.id}
              className="space-y-1 border-b border-[#D4A853]/15 pb-2 last:border-0 last:pb-0"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium text-[#F5EFE2]">
                  {sp.label}) {sp.prompt || '—'}
                </p>
                <span className="font-mono text-xs font-semibold text-[#D4A853] shrink-0">
                  {isEn ? sp.marks : toBanglaDigits(sp.marks)}
                </span>
              </div>
              {sp.answer && (
                <p className="text-xs text-emerald-300">
                  {isEn ? 'Answer:' : 'উত্তর:'} {sp.answer}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {(question.correctAnswerText || question.explanation) && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/40 p-3.5 space-y-1">
          {question.correctAnswerText && (
            <p className="text-sm font-semibold text-emerald-300">
              {isEn ? 'Correct Answer:' : 'সঠিক উত্তর:'} {question.correctAnswerText}
            </p>
          )}
          {question.explanation && (
            <p className="text-sm text-[#C2C8D3] leading-relaxed">
              {isEn ? 'Explanation:' : 'ব্যাখ্যা:'} {question.explanation}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function VersionContentEditor({
  lang,
  questionTypeCode,
  draft,
  onChange,
  onSyncMarks,
  showSectionBanner,
}: {
  lang: 'bn' | 'en';
  questionTypeCode: QuestionTypeCode;
  draft: VersionDraftState;
  onChange: (updater: (prev: VersionDraftState) => VersionDraftState) => void;
  onSyncMarks: (totalMarks: number) => void;
  showSectionBanner?: boolean;
}) {
  const isEn = lang === 'en';
  const promptRef = useRef<HTMLTextAreaElement | null>(null);
  const equationRef = useRef<HTMLInputElement | null>(null);
  const [mathTarget, setMathTarget] = useState<'equation' | 'prompt'>('equation');

  const handleInsertBlank = () => {
    const el = promptRef.current;
    const next = insertTextSnippet(
      draft.prompt,
      ' ________ ',
      el?.selectionStart ?? draft.prompt.length,
      el?.selectionEnd ?? draft.prompt.length
    );
    onChange((prev) => ({ ...prev, prompt: next }));
    el?.focus();
  };

  const handleInsertMathSymbol = (snippet: string) => {
    if (mathTarget === 'prompt') {
      const el = promptRef.current;
      const next = insertTextSnippet(
        draft.prompt,
        snippet,
        el?.selectionStart ?? draft.prompt.length,
        el?.selectionEnd ?? draft.prompt.length
      );
      onChange((prev) => ({ ...prev, prompt: next }));
      el?.focus();
      return;
    }
    const el = equationRef.current;
    const next = insertTextSnippet(
      draft.equationLatex,
      snippet,
      el?.selectionStart ?? draft.equationLatex.length,
      el?.selectionEnd ?? draft.equationLatex.length
    );
    onChange((prev) => ({ ...prev, equationLatex: next }));
    el?.focus();
  };

  const tfOptions = isEn ? ['True', 'False'] : ['সত্য', 'মিথ্যা'];
  const idPrefix = `qf-${lang}`;

  return (
    <div
      className={`space-y-4 rounded-xl border p-5 ${
        isEn
          ? 'border-sky-400/30 bg-[#09111C]/75'
          : 'border-[#F57C1F]/35 bg-[#120E09]/55'
      }`}
    >
      {showSectionBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold ${
                isEn
                  ? 'border-sky-400/45 bg-sky-950/80 text-sky-200'
                  : 'border-[#F57C1F]/50 bg-[#F57C1F]/20 text-[#FDBA74]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              {isEn ? 'English Version Question' : 'বাংলা ভার্সন প্রশ্ন'}
            </span>
            <span className="text-xs text-[#9DA6B5]">
              {isEn
                ? 'একাডেমিক বিল্ডারে English সিলেক্ট করলে এই প্রশ্ন ডাটাবেস থেকে আসবে'
                : 'একাডেমিক বিল্ডারে বাংলা সিলেক্ট করলে এই প্রশ্ন ডাটাবেস থেকে আসবে'}
            </span>
          </div>
        </div>
      )}

      {/* CQ Stimulus */}
      {questionTypeCode === 'cq' && (
        <FormField
          label={isEn ? 'Creative Question Stem / Stimulus (English)' : 'সৃজনশীল প্রশ্নের উদ্দীপক (বাংলা)'}
          htmlFor={`${idPrefix}-stem`}
          required
        >
          <Textarea
            id={`${idPrefix}-stem`}
            rows={3}
            placeholder={
              isEn
                ? 'Write the creative question stem or passage in English...'
                : 'উদ্দীপকের অনুচ্ছেদ বা ঘটনাটি বাংলায় লিখুন...'
            }
            value={draft.stimulus}
            onChange={(e) => onChange((prev) => ({ ...prev, stimulus: e.target.value }))}
          />
        </FormField>
      )}

      {/* Prompt */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`${idPrefix}-prompt`} className="block text-sm font-medium text-[#E5E0D5]">
            {isEn ? 'Question Prompt (English)' : 'প্রশ্নের মূল লেখা (বাংলা)'}{' '}
            <span className="text-[#E6C16E]">*</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {questionTypeCode === 'fill_blank' && (
              <Button variant="outline" size="sm" onClick={handleInsertBlank}>
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Insert Blank (________)' : 'শূন্যস্থান (________) বসান'}</span>
              </Button>
            )}
            {questionTypeCode === 'cq' && !draft.prompt.trim() && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    prompt: isEn
                      ? 'Answer the following questions based on the stem:'
                      : 'উদ্দীপকের আলোকে নিচের প্রশ্নগুলোর উত্তর দাও:',
                  }))
                }
              >
                <span>{isEn ? 'Insert Standard Instruction' : 'আদর্শ নির্দেশনা বসান'}</span>
              </Button>
            )}
          </div>
        </div>
        <Textarea
          ref={promptRef}
          id={`${idPrefix}-prompt`}
          rows={3}
          placeholder={
            questionTypeCode === 'fill_blank'
              ? isEn
                ? 'e.g. The SI unit of force is ________.'
                : 'যেমন: বলের আন্তর্জাতিক একক হলো ________।'
              : isEn
              ? 'Write the main question in English...'
              : 'বাংলায় মূল প্রশ্নটি লিখুন...'
          }
          value={draft.prompt}
          onChange={(e) => onChange((prev) => ({ ...prev, prompt: e.target.value }))}
        />
      </div>

      {/* Math Equation + Interactive Symbol Palette */}
      {questionTypeCode === 'math' && (
        <div className="space-y-3 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={`${idPrefix}-eq`} className="text-sm font-semibold text-[#EAC779]">
              {isEn ? 'Mathematical Equation & Symbol Palette' : 'গাণিতিক সমীকরণ / রাশি ও প্রতীক প্যালেট'}
            </label>
            <div className="inline-flex rounded-lg border border-[#D4A853]/30 bg-[#07090C] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMathTarget('equation')}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  mathTarget === 'equation'
                    ? 'gold-btn'
                    : 'text-[#B8C0CE] hover:text-[#F5EFE2]'
                }`}
              >
                {isEn ? 'Insert in Equation' : 'সমীকরণে যোগ'}
              </button>
              <button
                type="button"
                onClick={() => setMathTarget('prompt')}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  mathTarget === 'prompt'
                    ? 'gold-btn'
                    : 'text-[#B8C0CE] hover:text-[#F5EFE2]'
                }`}
              >
                {isEn ? 'Insert in Prompt' : 'প্রশ্নে যোগ'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {MATH_SYMBOL_BUTTONS.map((sym) => (
              <button
                key={sym.label}
                type="button"
                title={sym.title}
                onClick={() => handleInsertMathSymbol(sym.snippet)}
                className="rounded-md border border-[#D4A853]/30 bg-[#12161F] px-2.5 py-1.5 font-mono text-sm font-semibold text-[#F5EFE2] hover:border-[#EAC779] hover:bg-[#D4A853] hover:text-[#090B0E] transition-colors cursor-pointer"
              >
                {sym.label}
              </button>
            ))}
          </div>

          <Input
            ref={equationRef}
            id={`${idPrefix}-eq`}
            className="font-mono"
            placeholder="e.g. s = ut + 1/2 at^2  or  2x + 5 = 17"
            value={draft.equationLatex}
            onChange={(e) => onChange((prev) => ({ ...prev, equationLatex: e.target.value }))}
          />
        </div>
      )}

      {/* MCQ Options */}
      {questionTypeCode === 'mcq' && (
        <div className="space-y-3 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#EAC779]">
              {isEn
                ? 'MCQ Options (Select the correct answer)'
                : 'বহুনির্বাচনি বিকল্পসমূহ (সঠিক উত্তরটি চিহ্নিত করুন)'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    options: relabelMcqOptions(prev.options, isEn ? 'en' : 'bn'),
                  }))
                }
              >
                {isEn ? 'A, B, C, D Labels' : 'ক, খ, গ, ঘ লেবেল'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={draft.options.length >= 6}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    options: appendMcqOption(prev.options, lang),
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add Option' : 'বিকল্প যোগ করুন'}</span>
              </Button>
            </div>
          </div>

          {draft.options.map((opt, idx) => (
            <div key={opt.id} className="flex items-center gap-2.5">
              <input
                type="radio"
                name={`mcq-correct-${lang}`}
                checked={opt.isCorrect}
                onChange={() =>
                  onChange((prev) => ({
                    ...prev,
                    options: prev.options.map((o, i) => ({ ...o, isCorrect: i === idx })),
                  }))
                }
                aria-label={`${isEn ? 'Mark option' : 'বিকল্প'} ${opt.label}`}
                className="h-4 w-4 accent-[#D4A853] cursor-pointer"
              />
              <Input
                aria-label={`Label ${idx + 1}`}
                className="w-16 text-center font-semibold"
                value={opt.label}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    options: prev.options.map((o, i) =>
                      i === idx ? { ...o, label: e.target.value } : o
                    ),
                  }))
                }
              />
              <Input
                aria-label={`Option ${opt.label}`}
                placeholder={isEn ? `Option ${opt.label} text` : `বিকল্প ${opt.label}-এর লেখা`}
                value={opt.text}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    options: prev.options.map((o, i) =>
                      i === idx ? { ...o, text: e.target.value } : o
                    ),
                  }))
                }
              />
              <Button
                variant={opt.isCorrect ? 'primary' : 'outline'}
                size="sm"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    options: prev.options.map((o, i) => ({ ...o, isCorrect: i === idx })),
                  }))
                }
              >
                {opt.isCorrect ? (isEn ? 'Correct' : 'সঠিক উত্তর') : isEn ? 'Set Correct' : 'সঠিক ধরুন'}
              </Button>
              {draft.options.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      options: removeMcqOption(prev.options, idx),
                    }))
                  }
                  aria-label={`Remove option ${opt.label}`}
                  className="rounded-lg border border-rose-500/35 bg-rose-950/40 p-2 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* CQ Sub-Parts */}
      {questionTypeCode === 'cq' && (
        <div className="space-y-3 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#EAC779]">
              {isEn
                ? `CQ Sub-Parts (${draft.subParts.length} parts · Total ${calculateCqTotalMarks(draft.subParts)} marks)`
                : `সৃজনশীল প্রশ্নের অংশসমূহ (${toBanglaDigits(draft.subParts.length)}টি অংশ · মোট নম্বর ${toBanglaDigits(calculateCqTotalMarks(draft.subParts))})`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const std = createDefaultCqSubParts(lang);
                  onChange((prev) => ({ ...prev, subParts: std }));
                  onSyncMarks(calculateCqTotalMarks(std));
                }}
              >
                {isEn ? 'Reset a–d (10 marks)' : 'ক–ঘ (১০ নম্বর) রিসেট'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSyncMarks(calculateCqTotalMarks(draft.subParts))}
              >
                {isEn
                  ? `Sync Marks (${calculateCqTotalMarks(draft.subParts)})`
                  : `মোট নম্বর সিঙ্ক (${toBanglaDigits(calculateCqTotalMarks(draft.subParts))})`}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={draft.subParts.length >= 6}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    subParts: appendCqSubPart(prev.subParts, lang),
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add Sub-Part' : 'অংশ যোগ করুন'}</span>
              </Button>
            </div>
          </div>

          {draft.subParts.map((sp, idx) => (
            <div
              key={sp.id}
              className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#D4A853]/20 bg-[#12161F] p-3.5 sm:grid-cols-12"
            >
              <div className="sm:col-span-2">
                <Input
                  value={sp.label}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subParts: prev.subParts.map((p, i) =>
                        i === idx ? { ...p, label: e.target.value } : p
                      ),
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-7">
                <Input
                  placeholder={isEn ? `Sub-part (${sp.label}) question` : `অংশ ${sp.label}-এর প্রশ্ন লিখুন`}
                  value={sp.prompt}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subParts: prev.subParts.map((p, i) =>
                        i === idx ? { ...p, prompt: e.target.value } : p
                      ),
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="number"
                  min={1}
                  value={sp.marks}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subParts: prev.subParts.map((p, i) =>
                        i === idx ? { ...p, marks: Number(e.target.value) } : p
                      ),
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                {draft.subParts.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        subParts: removeCqSubPart(prev.subParts, idx),
                      }))
                    }
                    className="rounded-lg border border-rose-500/35 bg-rose-950/40 p-2 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="sm:col-span-12">
                <Input
                  placeholder={
                    isEn
                      ? `Sample answer for part (${sp.label})`
                      : `অংশ ${sp.label}-এর নমুনা উত্তর লিখুন`
                  }
                  value={sp.answer}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      subParts: prev.subParts.map((p, i) =>
                        i === idx ? { ...p, answer: e.target.value } : p
                      ),
                    }))
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* True / False */}
      {questionTypeCode === 'true_false' && (
        <div className="space-y-2 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4">
          <p className="text-sm font-semibold text-[#EAC779]">
            {isEn ? 'Select Correct Answer' : 'সঠিক উত্তর নির্বাচন করুন'}{' '}
            <span className="text-[#E6C16E]">*</span>
          </p>
          <div className="flex flex-wrap gap-2.5">
            {tfOptions.map((val) => {
              const active = (draft.correctAnswerText || tfOptions[0]) === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, correctAnswerText: val }))}
                  aria-pressed={active}
                  className={`rounded-lg border px-5 py-2 text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'gold-btn'
                      : 'border-[#D4A853]/25 bg-[#12161F] text-[#C2C8D3] hover:border-[#EAC779]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Correct Answer for Short / Broad / Fill Blank / Matching / Math / Image-Based */}
      {questionTypeCode !== 'mcq' &&
        questionTypeCode !== 'cq' &&
        questionTypeCode !== 'true_false' && (
          <FormField
            label={
              questionTypeCode === 'fill_blank'
                ? isEn
                  ? 'Correct Word / Answer for Blank'
                  : 'শূন্যস্থানের সঠিক শব্দ / উত্তর'
                : isEn
                ? 'Correct / Model Answer (English)'
                : 'সঠিক / আদর্শ উত্তর (বাংলা)'
            }
            htmlFor={`${idPrefix}-ans`}
            required={questionTypeCode === 'fill_blank'}
          >
            <Textarea
              id={`${idPrefix}-ans`}
              rows={2}
              placeholder={
                questionTypeCode === 'fill_blank'
                  ? isEn
                    ? 'Write the exact word for the blank...'
                    : 'শূন্যস্থানে যে সঠিক শব্দ বসবে তা লিখুন...'
                  : isEn
                  ? 'Write the model answer in English...'
                  : 'বাংলায় আদর্শ উত্তর লিখুন...'
              }
              value={draft.correctAnswerText}
              onChange={(e) => onChange((prev) => ({ ...prev, correctAnswerText: e.target.value }))}
            />
          </FormField>
        )}

      <FormField
        label={isEn ? 'Explanation / Solution Steps (English)' : 'উত্তরের ব্যাখ্যা ও সমাধান ধাপ (বাংলা)'}
        htmlFor={`${idPrefix}-exp`}
      >
        <Textarea
          id={`${idPrefix}-exp`}
          rows={2}
          placeholder={
            isEn
              ? 'Write a brief explanation or solution steps in English...'
              : 'শিক্ষার্থীর বোঝার সুবিধার্থে সংক্ষিপ্ত ব্যাখ্যা বা সমাধান ধাপ লিখুন...'
          }
          value={draft.explanation}
          onChange={(e) => onChange((prev) => ({ ...prev, explanation: e.target.value }))}
        />
      </FormField>
    </div>
  );
}

export function AdminQuestionFormPage() {
  const { user, revision, bumpRevision } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const { questionId } = useParams<{ questionId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const state = useMemo(
    () => (user?.role === 'admin' ? questionBankService.getAdminDashboardSnapshot(user) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, revision]
  );
  const existing = questionId && state ? state.questions.find((q) => q.id === questionId) : undefined;

  const requestedTab = searchParams.get('tab');
  const requestedTypeParam = searchParams.get('type');
  const [uploadTab, setUploadTab] = useState<'single' | 'pdf' | 'paste'>(() => {
    if (existing) return 'single';
    if (requestedTab === 'pdf' || requestedTab === 'paste' || requestedTab === 'single') {
      return requestedTab;
    }
    if (requestedTypeParam) return 'single';
    return 'paste';
  });

  const allQuestionTypes = useMemo(
    () => (state ? getMergedQuestionTypes(state.questionTypes) : EXTRA_QUESTION_TYPES),
    [state]
  );

  const validTypeCodes = useMemo(
    () => allQuestionTypes.map((qt) => qt.code),
    [allQuestionTypes]
  );

  const requestedType = parseQuestionTypeParam(searchParams.get('type'), validTypeCodes);
  const initialType: QuestionTypeCode = existing?.questionTypeCode || requestedType || 'mcq';
  const initialDefaultMarks =
    existing?.marks ||
    allQuestionTypes.find((qt) => qt.code === initialType)?.defaultMarks ||
    1;

  const requestedMode = searchParams.get('mode');
  const initialUploadMode: UploadMode = existing
    ? existing.language
    : requestedMode === 'bn' || requestedMode === 'en' || requestedMode === 'both'
    ? requestedMode
    : 'both';

  const [uploadMode, setUploadMode] = useState<UploadMode>(initialUploadMode);
  const [classId, setClassId] = useState(existing?.classId || 'cls-8');
  const [groupId, setGroupId] = useState<string>(existing?.groupId || '');
  const [subjectId, setSubjectId] = useState(existing?.subjectId || '');
  const [chapterId, setChapterId] = useState(existing?.chapterId || '');
  const [topicId, setTopicId] = useState(existing?.topicId || '');
  const [board, setBoard] = useState<EducationBoard | ''>(existing?.board || '');
  const [boardYear, setBoardYear] = useState<string>(existing?.boardYear ? String(existing.boardYear) : '');
  const [questionTypeCode, setQuestionTypeCode] = useState<QuestionTypeCode>(initialType);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(existing?.difficulty || 'medium');
  const [marks, setMarks] = useState<number>(initialDefaultMarks);
  const [status, setStatus] = useState<QuestionStatus>(existing?.status || 'published');
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl || GEOMETRY_TRIANGLE_SVG);
  const [imageCaption, setImageCaption] = useState(existing?.imageCaption || '');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [bnDraft, setBnDraft] = useState<VersionDraftState>(() =>
    existing && existing.language === 'bn'
      ? {
          prompt: existing.prompt || '',
          stimulus: existing.stimulus || '',
          equationLatex: existing.equationLatex || '',
          correctAnswerText: existing.correctAnswerText || '',
          explanation: existing.explanation || '',
          options: existing.options?.length ? existing.options : createDefaultMcqOptions('bn'),
          subParts: existing.subParts?.length ? existing.subParts : createDefaultCqSubParts('bn'),
        }
      : createEmptyVersionDraft('bn', initialType)
  );

  const [enDraft, setEnDraft] = useState<VersionDraftState>(() =>
    existing && existing.language === 'en'
      ? {
          prompt: existing.prompt || '',
          stimulus: existing.stimulus || '',
          equationLatex: existing.equationLatex || '',
          correctAnswerText: existing.correctAnswerText || '',
          explanation: existing.explanation || '',
          options: existing.options?.length ? existing.options : createDefaultMcqOptions('en'),
          subParts: existing.subParts?.length ? existing.subParts : createDefaultCqSubParts('en'),
        }
      : createEmptyVersionDraft('en', initialType)
  );

  const selectedClass = state?.classes.find((c) => c.id === classId);
  const classGroups = useMemo(
    () => (state ? state.groups.filter((g) => g.classId === classId) : []),
    [state, classId]
  );
  const classSubjects = useMemo(() => {
    if (!state || !selectedClass) return [];
    const list = getSubjectsForClassAndGroup(
      state.subjects,
      selectedClass,
      selectedClass.hasGroups ? groupId || null : null,
      true
    );
    const unique = new Map<string, (typeof list)[number]>();
    list.forEach((s) => {
      if (!unique.has(s.id)) unique.set(s.id, s);
    });
    return Array.from(unique.values());
  }, [state, selectedClass, groupId]);

  const effectiveSubject = useMemo(
    () => classSubjects.find((s) => s.id === subjectId) || classSubjects[0] || null,
    [classSubjects, subjectId]
  );

  // Use merged NCTB chapters & topics so admin-uploaded questions match Academic Builder 100%
  const subjectChapters = useMemo(() => {
    if (!effectiveSubject) return [];
    return platformService.getMergedChaptersForSubject(effectiveSubject);
  }, [effectiveSubject]);

  const effectiveChapterId = useMemo(() => {
    if (chapterId && subjectChapters.some((c) => c.id === chapterId)) return chapterId;
    return subjectChapters[0]?.id || '';
  }, [chapterId, subjectChapters]);

  const chapterTopics = useMemo(
    () => (effectiveChapterId ? platformService.getMergedTopicsForChapters([effectiveChapterId]) : []),
    [effectiveChapterId]
  );

  // Keep subjectId & chapterId synchronized when class or subject changes
  useEffect(() => {
    if (effectiveSubject && subjectId !== effectiveSubject.id) {
      setSubjectId(effectiveSubject.id);
    }
  }, [effectiveSubject, subjectId]);

  useEffect(() => {
    if (effectiveChapterId && chapterId !== effectiveChapterId) {
      setChapterId(effectiveChapterId);
    }
  }, [effectiveChapterId, chapterId]);

  useEffect(() => {
    if (existing || !state) return;
    const nextType = parseQuestionTypeParam(searchParams.get('type'), validTypeCodes);
    if (nextType && nextType !== questionTypeCode) {
      setQuestionTypeCode(nextType);
      const qt = allQuestionTypes.find((t) => t.code === nextType);
      if (qt) setMarks(qt.defaultMarks);
      if (nextType === 'true_false') {
        setBnDraft((p) => (p.correctAnswerText ? p : { ...p, correctAnswerText: 'সত্য' }));
        setEnDraft((p) => (p.correctAnswerText ? p : { ...p, correctAnswerText: 'True' }));
      }
    }
  }, [searchParams, existing, state, validTypeCodes, questionTypeCode, allQuestionTypes]);

  useEffect(() => {
    if (existing) {
      setUploadTab('single');
      return;
    }
    const tab = searchParams.get('tab');
    if (tab === 'pdf' || tab === 'paste' || tab === 'single') {
      setUploadTab(tab);
    }
  }, [searchParams, existing]);

  if (!user || user.role !== 'admin' || !state) return null;

  const totalDbQuestions = state.questions.length;
  const bnDbCount = state.questions.filter((q) => (q.language || 'bn') === 'bn').length;
  const enDbCount = state.questions.filter((q) => q.language === 'en').length;
  const nextSerialNumber = getNextQuestionSerial(state.questions);

  const sharedHierarchy: SharedAcademicSelection = {
    classId,
    setClassId,
    groupId,
    setGroupId,
    subjectId,
    setSubjectId,
    chapterId,
    setChapterId,
    topicId,
    setTopicId,
    difficulty,
    setDifficulty,
    marks,
    setMarks,
    board,
    setBoard,
    boardYear,
    setBoardYear,
    status,
    setStatus,
    classes: state.classes,
    selectedClass,
    classGroups,
    classSubjects,
    effectiveSubject,
    subjectChapters,
    effectiveChapterId,
    chapterTopics,
    allQuestionTypes,
  };

  const handleBulkCommitFromTools = async (
    items: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<number> => {
    const imported = await questionBankService.adminBulkImportQuestions(user, items);
    bumpRevision();
    return imported;
  };

  const activeTypeObj = allQuestionTypes.find((qt) => qt.code === questionTypeCode);
  const typeMeta = QUESTION_TYPE_META[questionTypeCode];

  const handleSelectQuestionType = (code: QuestionTypeCode) => {
    setQuestionTypeCode(code);
    const qt = allQuestionTypes.find((t) => t.code === code);
    if (!existing && qt) {
      setMarks(qt.defaultMarks);
    }
    if (code === 'true_false') {
      setBnDraft((p) => (p.correctAnswerText ? p : { ...p, correctAnswerText: 'সত্য' }));
      setEnDraft((p) => (p.correctAnswerText ? p : { ...p, correctAnswerText: 'True' }));
    }
    if (code === 'image_based' && !imageUrl) {
      setImageUrl(GEOMETRY_TRIANGLE_SVG);
    }
    if (!existing) {
      setSearchParams({ type: code, mode: uploadMode }, { replace: true });
    }
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const buildPayloadFromDraft = (
    lang: 'bn' | 'en',
    draft: VersionDraftState,
    targetStatus: QuestionStatus,
    pairId?: string,
    id?: string
  ): Omit<Question, 'id' | 'createdAt' | 'updatedAt'> & { id?: string } => {
    const correctOpt = draft.options.find((o) => o.isCorrect);
    const effectiveTfAnswer =
      questionTypeCode === 'true_false'
        ? draft.correctAnswerText.trim() || (lang === 'en' ? 'True' : 'সত্য')
        : draft.correctAnswerText.trim();

    return {
      id,
      domain: 'academic',
      approvalStatus: 'approved',
      classId,
      groupId: selectedClass?.hasGroups && groupId ? groupId : null,
      subjectId: effectiveSubject?.id || subjectId,
      chapterId: effectiveChapterId || chapterId,
      topicId: topicId || null,
      board: board || undefined,
      boardYear: boardYear ? Number(boardYear) : undefined,
      questionTypeCode,
      language: lang,
      pairId,
      difficulty,
      marks: Number(marks) || 1,
      status: targetStatus,
      prompt: draft.prompt.trim(),
      stimulus: questionTypeCode === 'cq' ? draft.stimulus.trim() : undefined,
      equationLatex: questionTypeCode === 'math' ? draft.equationLatex.trim() : undefined,
      imageUrl: questionTypeCode === 'image_based' ? imageUrl.trim() : undefined,
      imageCaption: questionTypeCode === 'image_based' ? imageCaption.trim() : undefined,
      options: questionTypeCode === 'mcq' ? draft.options : undefined,
      subParts: questionTypeCode === 'cq' ? draft.subParts : undefined,
      correctAnswerText:
        questionTypeCode === 'mcq' && correctOpt
          ? `${correctOpt.label}) ${correctOpt.text}`
          : effectiveTfAnswer,
      explanation: draft.explanation.trim(),
    };
  };

  const validateSingleVersion = (lang: 'bn' | 'en', draft: VersionDraftState, targetStatus: QuestionStatus) => {
    const effectiveTfAnswer =
      questionTypeCode === 'true_false'
        ? draft.correctAnswerText.trim() || (lang === 'en' ? 'True' : 'সত্য')
        : draft.correctAnswerText.trim();

    const err = validateQuestionDraftByType({
      classId,
      subjectId: effectiveSubject?.id || subjectId,
      chapterId: effectiveChapterId || chapterId,
      questionTypeCode,
      language: lang,
      difficulty,
      marks: Number(marks) || 1,
      status: targetStatus,
      prompt: draft.prompt,
      stimulus: draft.stimulus,
      equationLatex: draft.equationLatex,
      imageUrl,
      correctAnswerText: effectiveTfAnswer,
      options: draft.options,
      subParts: draft.subParts,
    });
    if (!err) return null;
    const prefix = lang === 'en' ? '[English Version] ' : '[বাংলা ভার্সন] ';
    return `${prefix}${err}`;
  };

  const saveQuestion = async (overrideStatus?: QuestionStatus, addAnother = false) => {
    if (saving) return;
    const targetStatus = overrideStatus || status;

    if (uploadMode === 'both' && !existing) {
      const bnErr = validateSingleVersion('bn', bnDraft, targetStatus);
      if (bnErr) {
        pushToast({ title: bnErr, variant: 'error' });
        return;
      }
      const enErr = validateSingleVersion('en', enDraft, targetStatus);
      if (enErr) {
        pushToast({ title: enErr, variant: 'error' });
        return;
      }
    } else {
      const activeLang: 'bn' | 'en' = uploadMode === 'en' ? 'en' : 'bn';
      const activeDraft = activeLang === 'en' ? enDraft : bnDraft;
      const err = validateSingleVersion(activeLang, activeDraft, targetStatus);
      if (err) {
        pushToast({ title: err, variant: 'error' });
        return;
      }
    }

    setSaving(true);
    try {
      if (uploadMode === 'both' && !existing) {
        const pairId = `pair-${Date.now().toString(36)}`;
        await questionBankService.adminBulkImportQuestions(user, [
          buildPayloadFromDraft('bn', bnDraft, targetStatus, pairId),
          buildPayloadFromDraft('en', enDraft, targetStatus, pairId),
        ]);
      } else {
        const activeLang: 'bn' | 'en' = uploadMode === 'en' ? 'en' : 'bn';
        const activeDraft = activeLang === 'en' ? enDraft : bnDraft;
        await questionBankService.adminSaveQuestion(
          user,
          buildPayloadFromDraft(activeLang, activeDraft, targetStatus, existing?.pairId, existing?.id)
        );
      }

      bumpRevision();

      if (addAnother && !existing) {
        setBnDraft(createEmptyVersionDraft('bn', questionTypeCode));
        setEnDraft(createEmptyVersionDraft('en', questionTypeCode));
        setImageCaption('');
        pushToast({
          title:
            uploadMode === 'both'
              ? 'বাংলা ও English উভয় ভার্সনের প্রশ্ন সংরক্ষিত হয়েছে'
              : `${activeTypeObj?.nameBn || 'প্রশ্ন'} সংরক্ষিত হয়েছে`,
          description: 'একই শ্রেণি, বিষয় ও অধ্যায়ে পরবর্তী প্রশ্ন আপলোডের জন্য ফর্ম প্রস্তুত।',
          variant: 'success',
        });
        return;
      }

      pushToast({
        title: existing
          ? 'প্রশ্ন হালনাগাদ হয়েছে'
          : uploadMode === 'both'
          ? 'বাংলা ও English উভয় ভার্সনের প্রশ্ন ডাটাবেসে আপলোড হয়েছে!'
          : uploadMode === 'en'
          ? 'English Version প্রশ্ন ডাটাবেসে আপলোড হয়েছে!'
          : 'বাংলা ভার্সনের প্রশ্ন ডাটাবেসে আপলোড হয়েছে!',
        variant: 'success',
      });
      navigate('/admin/questions');
    } catch (err) {
      pushToast({
        title: 'প্রশ্ন Supabase-এ সংরক্ষণ করা যায়নি',
        description: err instanceof Error ? err.message : 'ডাটাবেসে লেখার সময় অপ্রত্যাশিত সমস্যা হয়েছে।',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void saveQuestion();
  };

  return (
    <div className="max-w-6xl space-y-6">
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold gold-text-gradient">
              {existing
                ? 'মাস্টার প্রশ্ন সম্পাদনা'
                : 'ডাটাবেসে নতুন প্রশ্ন যুক্ত করুন'}
            </h1>
            <p className="mt-1 text-sm text-[#B8C0CE]">
              বর্তমান ধরন:{' '}
              <span className="font-semibold text-[#EAC779]">{activeTypeObj?.nameBn}</span> —{' '}
              {typeMeta.helperTextBn}
            </p>
          </div>
          <Link
            to="/admin/questions"
            className="inline-flex items-center rounded-lg gold-outline-btn px-3.5 py-2 text-sm font-semibold whitespace-nowrap"
          >
            ← প্রশ্ন তালিকায় ফিরুন
          </Link>
        </div>

        {/* Live Database Question Counter & Auto Sequential Number Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00A859]/35 bg-[#09121F] px-4 py-2.5 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-3 text-[#F5EFE2] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
              <Database className="h-4 w-4 text-[#00A859]" />
              <span>ডাটাবেসে মোট প্রশ্ন: {formatBnNumber(totalDbQuestions)}টি</span>
            </span>
            <span className="text-[#9DA6B5]">
              (বাংলা: <strong className="text-[#FDBA74]">{formatBnNumber(bnDbCount)}</strong> ·
              English: <strong className="text-sky-300">{formatBnNumber(enDbCount)}</strong>)
            </span>
          </div>
          <span className="rounded-lg border border-[#D4A853]/40 bg-[#D4A853]/15 px-3 py-1 font-bold text-[#EAC779] tabular-nums">
            নতুন প্রশ্ন যোগ হলে অটো নম্বর শুরু হবে: #{toBanglaDigits(nextSerialNumber)} থেকে
          </span>
        </div>

        {/* Input Mode Switcher: PDF Gemini AI | Bulk Text Paste (1000+) | Single Form */}
        {!existing && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setUploadTab('paste');
                setSearchParams({ tab: 'paste' }, { replace: true });
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                uploadTab === 'paste'
                  ? 'border-[#EAC779] bg-[#D4A853]/15 ring-1 ring-[#EAC779]/40'
                  : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#EAC779]'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D4A853]/20 text-[#EAC779]">
                <ClipboardPaste className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F5EFE2]">১. বাল্ক টেক্সট পেস্ট (হাজার প্রশ্ন)</p>
                <p className="text-[11px] text-[#9DA6B5] truncate">
                  টেক্সট পেস্ট করে এক ক্লিকে কয়েক হাজার প্রশ্ন
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setUploadTab('pdf');
                setSearchParams({ tab: 'pdf' }, { replace: true });
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                uploadTab === 'pdf'
                  ? 'border-[#00A859] bg-[#00A859]/15 ring-1 ring-[#00A859]/40'
                  : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#00A859]/60'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00A859]/20 text-[#00A859]">
                <FileUp className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F5EFE2]">২. PDF আপলোড (Gemini AI)</p>
                <p className="text-[11px] text-[#9DA6B5] truncate">
                  PDF বিশ্লেষণ করে অটো ডাটাবেসে যুক্ত
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setUploadTab('single');
                setSearchParams({ type: questionTypeCode, mode: uploadMode }, { replace: true });
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                uploadTab === 'single'
                  ? 'border-[#F57C1F] bg-[#F57C1F]/15 ring-1 ring-[#F57C1F]/40'
                  : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#EAC779]'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F57C1F]/20 text-[#FDBA74]">
                <Edit3 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F5EFE2]">৩. একটি করে প্রশ্ন লিখুন</p>
                <p className="text-[11px] text-[#9DA6B5] truncate">
                  সিঙ্গেল প্রশ্ন এডিটর ফর্ম
                </p>
              </div>
            </button>
          </div>
        )}
      </Card>

      {!existing && uploadTab === 'pdf' && (
        <PdfGeminiImportPanel
          shared={sharedHierarchy}
          totalDbQuestions={totalDbQuestions}
          nextSerialNumber={nextSerialNumber}
          onCommitQuestions={handleBulkCommitFromTools}
        />
      )}

      {!existing && uploadTab === 'paste' && (
        <BulkTextPastePanel
          shared={sharedHierarchy}
          totalDbQuestions={totalDbQuestions}
          nextSerialNumber={nextSerialNumber}
          onCommitQuestions={handleBulkCommitFromTools}
        />
      )}

      {(existing || uploadTab === 'single') && (
        <>
          {/* Step 1: Version Upload Mode Selector */}
          <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#F5EFE2] flex items-center gap-2">
            <Languages className="h-4 w-4 text-[#F57C1F]" />
            <span>১. ভার্সন আপলোড মোড নির্বাচন করুন</span>
          </h2>
          <span className="text-xs text-[#9DA6B5]">
            ইউজার বাংলা ভার্সনে বাংলা প্রশ্ন এবং English ভার্সনে ইংরেজি প্রশ্ন পাবে
          </span>
        </div>

        <div className={`grid grid-cols-1 gap-3 ${existing ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          {!existing && (
            <button
              type="button"
              onClick={() => setUploadMode('both')}
              aria-pressed={uploadMode === 'both'}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                uploadMode === 'both'
                  ? 'border-[#F57C1F] bg-[#F57C1F]/15 shadow-sm'
                  : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#EAC779]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#F5EFE2]">
                  উভয় ভার্সন একসাথে (বাংলা + English)
                </span>
                <span className="rounded bg-[#F57C1F] px-2 py-0.5 text-[10px] font-bold text-white">
                  ২টি ভার্সন
                </span>
              </div>
              <p className="mt-1 text-xs text-[#B8C0CE]">
                একবার শ্রেণি-অধ্যায় সিলেক্ট করে বাংলা ও English দুটি প্রশ্ন একসাথে ডাটাবেসে আপলোড করুন।
              </p>
            </button>
          )}

          <button
            type="button"
            onClick={() => setUploadMode('bn')}
            aria-pressed={uploadMode === 'bn'}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              uploadMode === 'bn'
                ? 'border-[#F57C1F] bg-[#F57C1F]/15 shadow-sm'
                : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#EAC779]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#F5EFE2]">শুধু বাংলা ভার্সন</span>
              <span className="rounded border border-[#F57C1F]/40 bg-[#F57C1F]/15 px-2 py-0.5 text-[10px] font-bold text-[#FDBA74]">
                বাংলা
              </span>
            </div>
            <p className="mt-1 text-xs text-[#B8C0CE]">
              শুধুমাত্র বাংলা ভার্সনের প্রশ্ন ডাটাবেসে সংরক্ষণ করুন।
            </p>
          </button>

          <button
            type="button"
            onClick={() => setUploadMode('en')}
            aria-pressed={uploadMode === 'en'}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              uploadMode === 'en'
                ? 'border-sky-400 bg-sky-950/50 shadow-sm'
                : 'border-[#D4A853]/25 bg-[#0A0D12] hover:border-[#EAC779]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#F5EFE2]">শুধু English Version</span>
              <span className="rounded border border-sky-400/40 bg-sky-950/70 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                English
              </span>
            </div>
            <p className="mt-1 text-xs text-[#B8C0CE]">
              শুধুমাত্র English Version-এর প্রশ্ন ডাটাবেসে সংরক্ষণ করুন।
            </p>
          </button>
        </div>
      </Card>

      {/* Step 2: Question Type Selector */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#F5EFE2]">
            ২. প্রশ্নের ধরন নির্বাচন করুন
          </h2>
          <span className="text-xs font-medium text-[#9DA6B5]">
            ধরন পরিবর্তন করলে বাংলা ও English উভয় অংশের ফর্ম স্বয়ংক্রিয়ভাবে আপডেট হবে
          </span>
        </div>
        <div
          role="group"
          aria-label="প্রশ্নের ধরন নির্বাচন বাটনসমূহ"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
        >
          {allQuestionTypes
            .filter((qt) => qt.isActive)
            .map((qt) => {
              const selected = questionTypeCode === qt.code;
              return (
                <button
                  key={qt.id}
                  type="button"
                  onClick={() => handleSelectQuestionType(qt.code)}
                  aria-pressed={selected}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-all cursor-pointer ${
                    selected
                      ? 'gold-btn'
                      : 'border-[#D4A853]/28 bg-[#0A0D12] text-[#E5E0D5] hover:border-[#EAC779] hover:bg-[#141822]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className={selected ? 'text-[#090B0E]' : 'text-[#EAC779]'}>
                      {getQuestionTypeIcon(qt.code, 'h-4 w-4')}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        selected ? 'text-[#090B0E]/80 font-bold' : 'text-[#9DA6B5]'
                      }`}
                    >
                      {toBanglaDigits(qt.defaultMarks)} মান
                    </span>
                  </div>
                  <span className="text-xs font-semibold leading-snug">{qt.nameBn}</span>
                </button>
              );
            })}
        </div>
      </Card>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 3: Shared Academic Hierarchy */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-bold text-[#F5EFE2]">
              ৩. শ্রেণি, বিষয়, অধ্যায় ও টপিক নির্ধারণ (উভয় ভার্সনের জন্য একই)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <FormField label="শ্রেণি" htmlFor="qf-class" required>
                <Select
                  id="qf-class"
                  value={classId}
                  onChange={(e) => {
                    const nextCls = e.target.value;
                    setClassId(nextCls);
                    const nextGrp = state.groups.find((g) => g.classId === nextCls);
                    setGroupId(nextGrp?.id || '');
                    setSubjectId('');
                    setChapterId('');
                    setTopicId('');
                  }}
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              {selectedClass?.hasGroups && (
                <FormField label="বিভাগ" htmlFor="qf-group">
                  <Select
                    id="qf-group"
                    value={groupId}
                    onChange={(e) => {
                      setGroupId(e.target.value);
                      setSubjectId('');
                      setChapterId('');
                      setTopicId('');
                    }}
                  >
                    <option value="">সকল বিভাগ</option>
                    {classGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nameBn || g.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              <FormField label="বিষয়" htmlFor="qf-subject" required>
                <Select
                  id="qf-subject"
                  value={effectiveSubject?.id || ''}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setChapterId('');
                    setTopicId('');
                  }}
                >
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nameBn} ({s.name})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="অধ্যায়" htmlFor="qf-chapter" required>
                <Select
                  id="qf-chapter"
                  value={effectiveChapterId}
                  onChange={(e) => {
                    setChapterId(e.target.value);
                    setTopicId('');
                  }}
                >
                  {subjectChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      অধ্যায় {toBanglaDigits(c.chapterNumber)}: {c.nameBn || c.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="টপিক" htmlFor="qf-topic">
                <Select id="qf-topic" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                  <option value="">নির্বাচিত নয়</option>
                  {chapterTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameBn || t.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
          </div>

          {/* Shared Metadata: Difficulty, Marks, Board, Year, Status */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-[#E5E0D5]">কঠিনতার স্তর</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['easy', 'medium', 'hard'] as QuestionDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficulty(diff)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      difficulty === diff
                        ? 'gold-btn'
                        : 'border-[#D4A853]/25 bg-[#12161F] text-[#C2C8D3] hover:border-[#EAC779]'
                    }`}
                  >
                    {getDifficultyLabelBn(diff)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="qf-marks" className="block text-sm font-medium text-[#E5E0D5]">
                নম্বর (মান)
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="qf-marks"
                  type="number"
                  min={1}
                  max={100}
                  value={marks}
                  onChange={(e) => setMarks(Number(e.target.value))}
                  className="!w-16 shrink-0 font-mono px-2.5 text-center"
                />
                <div className="flex items-center gap-1">
                  {typeMeta.marksPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMarks(preset)}
                      className={`rounded border px-2 py-2 text-xs font-semibold tabular-nums cursor-pointer ${
                        marks === preset
                          ? 'gold-btn'
                          : 'border-[#D4A853]/25 bg-[#12161F] text-[#C2C8D3] hover:border-[#EAC779]'
                      }`}
                    >
                      {toBanglaDigits(preset)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <FormField label="বোর্ড (ঐচ্ছিক)" htmlFor="qf-board">
              <Select
                id="qf-board"
                value={board}
                onChange={(e) => setBoard(e.target.value as EducationBoard | '')}
              >
                <option value="">নির্বাচিত নয়</option>
                {ALL_EDUCATION_BOARDS.map((b) => (
                  <option key={b} value={b}>
                    {EDUCATION_BOARD_LABELS_BN[b]?.bn || b}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="বোর্ড সাল (ঐচ্ছিক)" htmlFor="qf-year">
              <Select
                id="qf-year"
                value={boardYear}
                onChange={(e) => setBoardYear(e.target.value)}
              >
                <option value="">নির্বাচিত নয়</option>
                {AVAILABLE_EXAM_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {toBanglaDigits(y)}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="প্রকাশনা অবস্থা" htmlFor="qf-status">
              <Select
                id="qf-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as QuestionStatus)}
              >
                <option value="published">প্রকাশিত</option>
                <option value="draft">খসড়া</option>
                <option value="archived">সংরক্ষিত</option>
              </Select>
            </FormField>
          </div>

          {/* Shared Image-Based Controls */}
          {questionTypeCode === 'image_based' && (
            <div className="space-y-3 rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#EAC779]">
                  চিত্র ও ডায়াগ্রাম নির্ধারণ (উভয় ভার্সনে ব্যবহৃত হবে)
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={imageUrl === GEOMETRY_TRIANGLE_SVG ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setImageUrl(GEOMETRY_TRIANGLE_SVG)}
                  >
                    জ্যামিতিক ত্রিভুজ চিত্র
                  </Button>
                  <Button
                    variant={imageUrl === PHYSICS_CIRCUIT_SVG ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setImageUrl(PHYSICS_CIRCUIT_SVG)}
                  >
                    পদার্থবিজ্ঞান বর্তনী চিত্র
                  </Button>
                  {imageUrl && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setImageUrl('');
                        setImageCaption('');
                      }}
                    >
                      চিত্র সরান
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="নিজস্ব চিত্র আপলোড করুন" htmlFor="qf-img">
                  <input
                    type="file"
                    id="qf-img"
                    accept="image/*"
                    onChange={handleImageFile}
                    className="block w-full rounded-lg border border-[#D4A853]/28 bg-[#090B10] px-3 py-2 text-sm text-[#C2C8D3]"
                  />
                </FormField>
                <FormField label="অথবা ছবির URL দিন" htmlFor="qf-img-url">
                  <Input
                    id="qf-img-url"
                    placeholder="https://... বা data:image/..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="চিত্রের ক্যাপশন" htmlFor="qf-img-cap">
                <Input
                  id="qf-img-cap"
                  placeholder="যেমন: চিত্রে ABC একটি সমকোণী ত্রিভুজ"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                />
              </FormField>

              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="চিত্রের প্রিভিউ"
                  className="max-h-44 rounded-lg border border-[#D4A853]/30 bg-[#F5EFE2] p-1.5"
                />
              )}
            </div>
          )}

          {/* Step 4: Version-Specific Question Editors */}
          <div className="space-y-4">
            <h2 className="font-display text-base font-bold text-[#F5EFE2]">
              {uploadMode === 'both'
                ? '৪. বাংলা ভার্সন ও English Version প্রশ্ন লিখুন'
                : uploadMode === 'en'
                ? '৪. English Version প্রশ্ন লিখুন'
                : '৪. বাংলা ভার্সন প্রশ্ন লিখুন'}
            </h2>

            {(uploadMode === 'both' || uploadMode === 'bn') && (
              <VersionContentEditor
                lang="bn"
                questionTypeCode={questionTypeCode}
                draft={bnDraft}
                onChange={setBnDraft}
                onSyncMarks={setMarks}
                showSectionBanner
              />
            )}

            {(uploadMode === 'both' || uploadMode === 'en') && (
              <VersionContentEditor
                lang="en"
                questionTypeCode={questionTypeCode}
                draft={enDraft}
                onChange={setEnDraft}
                onSyncMarks={setMarks}
                showSectionBanner
              />
            )}
          </div>

          {/* Form Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A853]/20 pt-4">
            <Button variant="outline" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" />
              <span>লাইভ প্রিভিউ</span>
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="outline" onClick={() => navigate('/admin/questions')}>
                বাতিল
              </Button>
              <Button variant="outline" onClick={() => saveQuestion('draft', false)} disabled={saving}>
                <Save className="h-4 w-4" />
                <span>খসড়া হিসেবে রাখুন</span>
              </Button>
              {!existing && (
                <Button variant="secondary" onClick={() => saveQuestion(status, true)} disabled={saving}>
                  <Plus className="h-4 w-4" />
                  <span>সংরক্ষণ ও আরেকটি যোগ করুন</span>
                </Button>
              )}
              <Button type="submit" disabled={saving}>
                <FileCheck2 className="h-4 w-4" />
                <span>
                  {existing
                    ? 'প্রশ্ন হালনাগাদ করুন'
                    : uploadMode === 'both'
                    ? 'বাংলা + English উভয় প্রশ্ন প্রকাশ করুন'
                    : uploadMode === 'en'
                    ? 'English Version প্রশ্ন প্রকাশ করুন'
                    : 'বাংলা ভার্সন প্রশ্ন প্রকাশ করুন'}
                </span>
              </Button>
            </div>
          </div>
        </form>
      </Card>
        </>
      )}

      {/* Live Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={
          uploadMode === 'both'
            ? 'বাংলা ও English উভয় ভার্সনের লাইভ প্রিভিউ'
            : 'নতুন প্রশ্নের লাইভ প্রিভিউ'
        }
        maxWidth="max-w-3xl"
      >
        <div className="space-y-6">
          {(uploadMode === 'both' || uploadMode === 'bn') && (
            <QuestionPreviewContent
              questionTypeLabel={activeTypeObj?.nameBn || questionTypeCode}
              classNameLabel={selectedClass?.nameBn || classId}
              subjectNameLabel={effectiveSubject?.nameBn || subjectId}
              question={{
                questionTypeCode,
                language: 'bn',
                marks,
                difficulty,
                prompt: bnDraft.prompt || 'এখানে বাংলা প্রশ্নের মূল লেখা দেখাবে...',
                stimulus: questionTypeCode === 'cq' ? bnDraft.stimulus : undefined,
                equationLatex: questionTypeCode === 'math' ? bnDraft.equationLatex : undefined,
                imageUrl: questionTypeCode === 'image_based' ? imageUrl : undefined,
                imageCaption: questionTypeCode === 'image_based' ? imageCaption : undefined,
                options: questionTypeCode === 'mcq' ? bnDraft.options : undefined,
                subParts: questionTypeCode === 'cq' ? bnDraft.subParts : undefined,
                correctAnswerText:
                  questionTypeCode === 'mcq'
                    ? (() => {
                        const c = bnDraft.options.find((o) => o.isCorrect);
                        return c ? `${c.label}) ${c.text}` : '';
                      })()
                    : bnDraft.correctAnswerText,
                explanation: bnDraft.explanation,
              }}
            />
          )}

          {uploadMode === 'both' && <hr className="border-[#D4A853]/20" />}

          {(uploadMode === 'both' || uploadMode === 'en') && (
            <QuestionPreviewContent
              questionTypeLabel={activeTypeObj?.name || questionTypeCode}
              classNameLabel={selectedClass?.name || classId}
              subjectNameLabel={effectiveSubject?.name || subjectId}
              question={{
                questionTypeCode,
                language: 'en',
                marks,
                difficulty,
                prompt: enDraft.prompt || 'English Version question prompt will appear here...',
                stimulus: questionTypeCode === 'cq' ? enDraft.stimulus : undefined,
                equationLatex: questionTypeCode === 'math' ? enDraft.equationLatex : undefined,
                imageUrl: questionTypeCode === 'image_based' ? imageUrl : undefined,
                imageCaption: questionTypeCode === 'image_based' ? imageCaption : undefined,
                options: questionTypeCode === 'mcq' ? enDraft.options : undefined,
                subParts: questionTypeCode === 'cq' ? enDraft.subParts : undefined,
                correctAnswerText:
                  questionTypeCode === 'mcq'
                    ? (() => {
                        const c = enDraft.options.find((o) => o.isCorrect);
                        return c ? `${c.label}) ${c.text}` : '';
                      })()
                    : enDraft.correctAnswerText,
                explanation: enDraft.explanation,
              }}
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
