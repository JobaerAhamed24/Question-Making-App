import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Database,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { Button, Card, FormField, Input, Select, Textarea } from '../ui/Primitives';
import {
  ALL_EDUCATION_BOARDS,
  AVAILABLE_EXAM_YEARS,
} from '../../data/platformSeedData';
import {
  EDUCATION_BOARD_LABELS_BN,
  formatBnNumber,
  getDifficultyLabelBn,
  toBanglaDigits,
} from '../../lib/bn';
import {
  parseBulkExplanationsText,
  parseBulkQuestionsText,
  type ParsedBulkQuestionDraft,
} from '../../lib/bulkQuestionParser';
import { QUESTION_TYPE_META } from '../../lib/questionFormHelpers';
import type {
  AcademicClass,
  AcademicGroup,
  Chapter,
  EducationBoard,
  Question,
  QuestionDifficulty,
  QuestionStatus,
  QuestionType,
  QuestionTypeCode,
  Subject,
  Topic,
} from '../../types/domain';

export interface SharedAcademicSelection {
  classId: string;
  setClassId: (v: string) => void;
  groupId: string;
  setGroupId: (v: string) => void;
  subjectId: string;
  setSubjectId: (v: string) => void;
  chapterId: string;
  setChapterId: (v: string) => void;
  topicId: string;
  setTopicId: (v: string) => void;
  difficulty: QuestionDifficulty;
  setDifficulty: (v: QuestionDifficulty) => void;
  marks: number;
  setMarks: (v: number) => void;
  board: EducationBoard | '';
  setBoard: (v: EducationBoard | '') => void;
  boardYear: string;
  setBoardYear: (v: string) => void;
  status: QuestionStatus;
  setStatus: (v: QuestionStatus) => void;
  classes: AcademicClass[];
  selectedClass?: AcademicClass;
  classGroups: AcademicGroup[];
  classSubjects: Subject[];
  effectiveSubject: Subject | null;
  subjectChapters: Chapter[];
  effectiveChapterId: string;
  chapterTopics: Topic[];
  allQuestionTypes: QuestionType[];
}

const SAMPLE_MCQ_PASTE = `1. একটি সমকোণী ত্রিভুজের অতিভুজ ৫ সেমি এবং ভূমি ৩ সেমি হলে লম্ব কত সেমি?
ক) ২
খ) ৩
গ) ৪
ঘ) ৬

উত্তর : গ
ব্যাখ্যা : পিথাগোরাসের উপপাদ্য অনুযায়ী লম্ব = √(৫² - ৩²) = ৪ সেমি।

2. বাংলাদেশের জাতীয় কবির নাম কী?
ক) রবীন্দ্রনাথ ঠাকুর
খ) কাজী নজরুল ইসলাম
গ) জসীমউদ্‌দীন
ঘ) জীবনানন্দ দাশ

উত্তর : খ
ব্যাখ্যা : `;

const SAMPLE_ANSWER_KEY_PASTE = `1. একটি সমকোণী ত্রিভুজের অতিভুজ ৫ সেমি এবং ভূমি ৩ সেমি হলে লম্ব কত সেমি?
ক) ২  খ) ৩  গ) ৪  ঘ) ৬

5. কোনটি মৌলিক সংখ্যা নয়?
ক) ২  খ) ১১  গ) ১৭  ঘ) ২১

9. পানির রাসায়নিক সংকেত কোনটি?
ক) CO₂  খ) H₂O  গ) O₂  ঘ) NaCl

উত্তরমালা:
১. গ   ৫. ঘ   ৯. খ`;

const SAMPLE_CQ_PASTE = `১. একটি আয়তাকার বাগানের দৈর্ঘ্য ৬০ মিটার এবং প্রস্থ ৪০ মিটার। বাগানের ভেতরের চারদিকে ২ মিটার চওড়া একটি রাস্তা আছে।
ক) বাগানের পরিসীমা কত মিটার? [২]
খ) রাস্তাটির ক্ষেত্রফল নির্ণয় করো। [৪]
গ) প্রতি বর্গমিটারে ১৫ টাকা হিসাবে রাস্তাটি বাঁধাতে কত খরচ হবে? [৪]`;

const SAMPLE_SHORT_PASTE = `১. বলের আন্তর্জাতিক একক কী?
উত্তর: নিউটন

২. a + 1/a = 4 হলে, a² + 1/a² এর মান নির্ণয় করো।
উত্তর: ১৪

৩. বাংলাদেশের সংবিধান কবে কার্যকর হয়?
উত্তর: ১৬ ডিসেম্বর ১৯৭২`;

const SAMPLE_TSV_PASTE = `একটি সংখ্যার দ্বিগুণের সাথে ৫ যোগ করলে ১৫ হয়। সংখ্যাটি কত?\t৩\t৪\t৫\t৬\tগ\t2x + 5 = 15 => x = 5
কোন গ্যাস অগ্নিনির্বাপণে ব্যবহৃত হয়?\tঅক্সিজেন\tনাইট্রোজেন\tকার্বন ডাই-অক্সাইড\tহাইড্রোজেন\tগ\tকার্বন ডাই-অক্সাইড আগুন নেভাতে সাহায্য করে`;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('ফাইল পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

function SharedHierarchyBar({ shared }: { shared: SharedAcademicSelection }) {
  return (
    <div className="rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-[#EAC779]">
          প্রশ্নগুলো যে শ্রেণি, বিষয় ও অধ্যায়ে যুক্ত হবে:
        </p>
        <span className="text-xs text-[#9DA6B5]">
          ডাটাবেসে সেভের আগে যেকোনো সময় পরিবর্তন করতে পারবেন
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <FormField label="শ্রেণি" htmlFor="bulk-cls" required>
          <Select
            id="bulk-cls"
            value={shared.classId}
            onChange={(e) => {
              const nextCls = e.target.value;
              shared.setClassId(nextCls);
              shared.setGroupId('');
              shared.setSubjectId('');
              shared.setChapterId('');
              shared.setTopicId('');
            }}
          >
            {shared.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameBn || c.name}
              </option>
            ))}
          </Select>
        </FormField>

        {shared.selectedClass?.hasGroups && (
          <FormField label="বিভাগ" htmlFor="bulk-grp">
            <Select
              id="bulk-grp"
              value={shared.groupId}
              onChange={(e) => {
                shared.setGroupId(e.target.value);
                shared.setSubjectId('');
                shared.setChapterId('');
                shared.setTopicId('');
              }}
            >
              <option value="">সকল বিভাগ</option>
              {shared.classGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nameBn || g.name}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        <FormField label="বিষয়" htmlFor="bulk-sub" required>
          <Select
            id="bulk-sub"
            value={shared.effectiveSubject?.id || ''}
            onChange={(e) => {
              shared.setSubjectId(e.target.value);
              shared.setChapterId('');
              shared.setTopicId('');
            }}
          >
            {shared.classSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nameBn} ({s.name})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="অধ্যায়" htmlFor="bulk-ch" required>
          <Select
            id="bulk-ch"
            value={shared.effectiveChapterId}
            onChange={(e) => {
              shared.setChapterId(e.target.value);
              shared.setTopicId('');
            }}
          >
            {shared.subjectChapters.map((c) => (
              <option key={c.id} value={c.id}>
                অধ্যায় {toBanglaDigits(c.chapterNumber)}: {c.nameBn || c.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="টপিক (ঐচ্ছিক)" htmlFor="bulk-top">
          <Select
            id="bulk-top"
            value={shared.topicId}
            onChange={(e) => shared.setTopicId(e.target.value)}
          >
            <option value="">নির্বাচিত নয়</option>
            {shared.chapterTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nameBn || t.name}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-1">
        <FormField label="কঠিনতা" htmlFor="bulk-diff">
          <Select
            id="bulk-diff"
            value={shared.difficulty}
            onChange={(e) => shared.setDifficulty(e.target.value as QuestionDifficulty)}
          >
            <option value="easy">সহজ</option>
            <option value="medium">মধ্যম</option>
            <option value="hard">কঠিন</option>
          </Select>
        </FormField>
        <FormField label="বোর্ড (ঐচ্ছিক)" htmlFor="bulk-board">
          <Select
            id="bulk-board"
            value={shared.board}
            onChange={(e) => shared.setBoard(e.target.value as EducationBoard | '')}
          >
            <option value="">নির্বাচিত নয়</option>
            {ALL_EDUCATION_BOARDS.map((b) => (
              <option key={b} value={b}>
                {EDUCATION_BOARD_LABELS_BN[b]?.bn || b}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="বোর্ড সাল" htmlFor="bulk-year">
          <Select
            id="bulk-year"
            value={shared.boardYear}
            onChange={(e) => shared.setBoardYear(e.target.value)}
          >
            <option value="">নির্বাচিত নয়</option>
            {AVAILABLE_EXAM_YEARS.map((y) => (
              <option key={y} value={y}>
                {toBanglaDigits(y)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="প্রকাশনা অবস্থা" htmlFor="bulk-status">
          <Select
            id="bulk-status"
            value={shared.status}
            onChange={(e) => shared.setStatus(e.target.value as QuestionStatus)}
          >
            <option value="published">প্রকাশিত</option>
            <option value="draft">খসড়া</option>
            <option value="archived">সংরক্ষিত</option>
          </Select>
        </FormField>
      </div>
    </div>
  );
}

function buildPayloadsFromDrafts(
  drafts: ParsedBulkQuestionDraft[],
  shared: SharedAcademicSelection,
  isAiGenerated = false
): Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>> {
  const subjectId = shared.effectiveSubject?.id || shared.subjectId;
  const chapterId = shared.effectiveChapterId || shared.chapterId;

  return drafts.map((d) => ({
    domain: 'academic',
    approvalStatus: 'approved',
    isAiGenerated,
    classId: shared.classId,
    groupId: shared.selectedClass?.hasGroups && shared.groupId ? shared.groupId : null,
    subjectId,
    chapterId,
    topicId: shared.topicId || null,
    board: shared.board || undefined,
    boardYear: shared.boardYear ? Number(shared.boardYear) : undefined,
    questionTypeCode: d.questionTypeCode,
    language: d.language,
    difficulty: d.difficulty || shared.difficulty,
    marks: d.marks || 1,
    status: shared.status,
    prompt: d.prompt,
    stimulus: d.questionTypeCode === 'cq' ? d.stimulus : undefined,
    equationLatex: d.questionTypeCode === 'math' ? d.equationLatex : undefined,
    options: d.questionTypeCode === 'mcq' ? d.options : undefined,
    subParts: d.questionTypeCode === 'cq' ? d.subParts : undefined,
    correctAnswerText: d.correctAnswerText,
    explanation: d.explanation,
  }));
}

export function PdfGeminiImportPanel({
  shared,
  totalDbQuestions,
  nextSerialNumber,
  onCommitQuestions,
}: {
  shared: SharedAcademicSelection;
  totalDbQuestions: number;
  nextSerialNumber: number;
  onCommitQuestions: (
    items: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>>
  ) => number | Promise<number>;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [languageMode, setLanguageMode] = useState<'auto' | 'bn' | 'en'>('auto');
  const [preferredType, setPreferredType] = useState<'auto' | QuestionTypeCode>('auto');
  const [autoSaveDirect, setAutoSaveDirect] = useState(true);

  const [analyzing, setAnalyzing] = useState(false);
  const [progressInfo, setProgressInfo] = useState<{
    totalPages: number;
    batchIndex: number;
    totalBatches: number;
    startPage: number;
    endPage: number;
    extractedCount: number;
  } | null>(null);
  const [extractedDrafts, setExtractedDrafts] = useState<ParsedBulkQuestionDraft[]>([]);
  const [savedSummary, setSavedSummary] = useState<{
    count: number;
    startSerial: number;
    endSerial: number;
  } | null>(null);
  const [savingPreview, setSavingPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelectFile = (file?: File | null) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('শুধুমাত্র PDF (.pdf) ফাইল আপলোড করুন।');
      return;
    }
    setSelectedFile(file);
    setErrorMsg(null);
    setSavedSummary(null);
  };

  const handleAnalyzePdf = async () => {
    if (!selectedFile || analyzing) return;
    if (!shared.classId || !shared.effectiveSubject?.id || !shared.effectiveChapterId) {
      setErrorMsg('প্রথমে শ্রেণি, বিষয় এবং অধ্যায় নির্বাচন করুন।');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);
    setSavedSummary(null);
    setExtractedDrafts([]);
    setProgressInfo(null);

    const controller = new AbortController();
    abortRef.current = controller;

    const activeChapter = shared.subjectChapters.find((c) => c.id === shared.effectiveChapterId);
    let collected: ParsedBulkQuestionDraft[] = [];
    let autoSavedTotal = 0;
    const initialStartSerial = nextSerialNumber;

    try {
      const pdfBase64 = await fileToBase64(selectedFile);

      const response = await fetch('/api/gemini/extract-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          pdfBase64,
          fileName: selectedFile.name,
          mode: languageMode,
          preferredType,
          defaults: {
            className: shared.selectedClass?.nameBn || shared.selectedClass?.name || '',
            subjectName: shared.effectiveSubject?.nameBn || shared.effectiveSubject?.name || '',
            chapterName: activeChapter?.nameBn || activeChapter?.name || '',
            marks: shared.marks,
            difficulty: shared.difficulty,
          },
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/event-stream')) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(
          errPayload.error || `PDF বিশ্লেষণ ব্যর্থ হয়েছে (Status ${response.status})।`
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('সার্ভার স্ট্রিম পড়া যায়নি।');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      const handleEventBlock = async (rawBlock: string) => {
        const lines = rawBlock.split('\n');
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
        }
        if (dataLines.length === 0) return;
        const payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;

        if (eventName === 'start') {
          setProgressInfo({
            totalPages: Number(payload.totalPages) || 1,
            batchIndex: 0,
            totalBatches: Number(payload.totalBatches) || 1,
            startPage: 1,
            endPage: 1,
            extractedCount: 0,
          });
        } else if (eventName === 'batch') {
          const batchQuestions = Array.isArray(payload.questions)
            ? (payload.questions as ParsedBulkQuestionDraft[])
            : [];
          collected = [...collected, ...batchQuestions];
          setExtractedDrafts(collected);
          setProgressInfo((prev) => ({
            totalPages: prev?.totalPages || Number(payload.totalBatches) * 4,
            batchIndex: Number(payload.batchIndex) || 1,
            totalBatches: Number(payload.totalBatches) || 1,
            startPage: Number(payload.startPage) || 1,
            endPage: Number(payload.endPage) || 1,
            extractedCount: collected.length,
          }));

          if (autoSaveDirect && batchQuestions.length > 0) {
            const payloads = buildPayloadsFromDrafts(batchQuestions, shared, true);
            const savedCount = await onCommitQuestions(payloads);
            autoSavedTotal += savedCount;
          }
        } else if (eventName === 'error') {
          throw new Error(String(payload.message || 'Gemini API বিশ্লেষণ ব্যর্থ হয়েছে।'));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundaryIdx = buffer.indexOf('\n\n');
        while (boundaryIdx !== -1) {
          const block = buffer.slice(0, boundaryIdx).trim();
          buffer = buffer.slice(boundaryIdx + 2);
          if (block) await handleEventBlock(block);
          boundaryIdx = buffer.indexOf('\n\n');
        }
      }
      if (buffer.trim()) {
        await handleEventBlock(buffer.trim());
      }

      if (collected.length === 0) {
        setErrorMsg('PDF থেকে কোনো প্রশ্ন শনাক্ত করা যায়নি। ফাইলটি স্পষ্ট আছে কি না দেখুন।');
      } else if (autoSaveDirect && autoSavedTotal > 0) {
        setSavedSummary({
          count: autoSavedTotal,
          startSerial: initialStartSerial,
          endSerial: initialStartSerial + autoSavedTotal - 1,
        });
        setExtractedDrafts([]);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorMsg('PDF বিশ্লেষণ বাতিল করা হয়েছে।');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'PDF বিশ্লেষণের সময় সমস্যা হয়েছে।'
        );
      }
    } finally {
      setAnalyzing(false);
      abortRef.current = null;
    }
  };

  const handleSavePreviewToDb = async () => {
    if (extractedDrafts.length === 0 || savingPreview) return;
    const startSerial = nextSerialNumber;
    const payloads = buildPayloadsFromDrafts(extractedDrafts, shared, true);
    setSavingPreview(true);
    setErrorMsg(null);
    try {
      const saved = await onCommitQuestions(payloads);
      setSavedSummary({
        count: saved,
        startSerial,
        endSerial: startSerial + saved - 1,
      });
      setExtractedDrafts([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Supabase-এ প্রশ্ন সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingPreview(false);
    }
  };

  return (
    <Card className="p-5 space-y-5 border-[#00A859]/35">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F5EFE2] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#00A859]" />
            <span>PDF আপলোড করে Gemini AI দিয়ে স্বয়ংক্রিয় প্রশ্ন যোগ</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#B8C0CE]">
            যেকোনো বাংলা বা ইংরেজি প্রশ্নের PDF আপলোড করুন — Gemini AI প্রতিটি পৃষ্ঠা বিশ্লেষণ করে আগের
            নম্বরের ধারাবাহিকতায় (<strong className="text-[#EAC779]">#{toBanglaDigits(nextSerialNumber)}</strong> থেকে)
            ডাটাবেসে যুক্ত করবে।
          </p>
        </div>
        <div className="rounded-lg border border-[#D4A853]/30 bg-[#0A0D12] px-3 py-1.5 text-xs font-semibold text-[#EAC779] tabular-nums">
          বর্তমান ডাটাবেস: {formatBnNumber(totalDbQuestions)}টি · পরবর্তী নম্বর: #
          {toBanglaDigits(nextSerialNumber)}
        </div>
      </div>

      <SharedHierarchyBar shared={shared} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-xl border border-[#D4A853]/20 bg-[#0A0D12] p-4">
        <FormField label="প্রশ্নের ধরন (PDF-এ থাকা প্রশ্ন)" htmlFor="pdf-type">
          <Select
            id="pdf-type"
            value={preferredType}
            onChange={(e) => setPreferredType(e.target.value as 'auto' | QuestionTypeCode)}
          >
            <option value="auto">স্বয়ংক্রিয় শনাক্ত (MCQ / CQ / সংক্ষিপ্ত সব)</option>
            {shared.allQuestionTypes
              .filter((qt) => qt.isActive)
              .map((qt) => (
                <option key={qt.id} value={qt.code}>
                  শুধু {qt.nameBn}
                </option>
              ))}
          </Select>
        </FormField>

        <FormField label="PDF ভাষা" htmlFor="pdf-lang">
          <Select
            id="pdf-lang"
            value={languageMode}
            onChange={(e) => setLanguageMode(e.target.value as 'auto' | 'bn' | 'en')}
          >
            <option value="auto">স্বয়ংক্রিয় (বাংলা ও English)</option>
            <option value="bn">বাংলা ভার্সন</option>
            <option value="en">English Version</option>
          </Select>
        </FormField>

        <div className="flex items-end">
          <label className="w-full flex items-center gap-2 rounded-lg border border-[#00A859]/35 bg-[#0D1A2B] px-3 py-2 text-xs font-semibold text-emerald-200 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSaveDirect}
              onChange={(e) => setAutoSaveDirect(e.target.checked)}
              className="h-4 w-4 accent-[#00A859]"
            />
            <span>বিশ্লেষণের পর সরাসরি ডাটাবেসে সেভ করুন</span>
          </label>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onClick={() => {
          if (!analyzing) fileInputRef.current?.click();
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleSelectFile(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-xl border-2 border-dashed border-[#00A859]/45 bg-[#09121F] p-6 text-center space-y-3 transition-colors ${
          analyzing ? 'cursor-wait' : 'cursor-pointer hover:border-[#00A859]/80 hover:bg-[#0D1A2B]/80'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            handleSelectFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#00A859]/15 text-[#00A859]">
          <FileUp className="h-6 w-6" />
        </div>
        {selectedFile ? (
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#F5EFE2]">{selectedFile.name}</p>
            <p className="text-xs text-[#9DA6B5] tabular-nums">
              আকার: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#F5EFE2]">
              প্রশ্নপত্র বা বইয়ের PDF ফাইল এখানে ড্র্যাগ করে ছাড়ুন অথবা ক্লিক করে বাছুন
            </p>
            <p className="text-xs text-[#9DA6B5]">
              সর্বোচ্চ ৩৫ MB · বড় PDF স্বয়ংক্রিয়ভাবে ৪ পৃষ্ঠা করে ভাগ করে বিশ্লেষণ করা হবে
            </p>
          </div>
        )}
        <div
          className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={analyzing}
          >
            <Upload className="h-4 w-4" />
            <span>{selectedFile ? 'অন্য PDF বাছুন' : 'PDF ফাইল নির্বাচন করুন'}</span>
          </Button>
          {selectedFile && !analyzing && (
            <Button type="button" onClick={handleAnalyzePdf}>
              <Sparkles className="h-4 w-4" />
              <span>
                {autoSaveDirect
                  ? 'Gemini AI দিয়ে বিশ্লেষণ ও ডাটাবেসে যুক্ত করুন'
                  : 'Gemini AI দিয়ে PDF বিশ্লেষণ করুন'}
              </span>
            </Button>
          )}
          {analyzing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => abortRef.current?.abort()}
            >
              <XCircle className="h-4 w-4 text-rose-400" />
              <span>বাতিল করুন</span>
            </Button>
          )}
        </div>
      </div>

      {/* Live Streaming Progress */}
      {analyzing && progressInfo && (
        <div className="rounded-xl border border-sky-400/35 bg-sky-950/30 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-sky-200">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              <span>
                ব্যাচ {toBanglaDigits(Math.max(1, progressInfo.batchIndex))}/
                {toBanglaDigits(progressInfo.totalBatches)} (পৃষ্ঠা{' '}
                {toBanglaDigits(progressInfo.startPage)}–{toBanglaDigits(progressInfo.endPage)})
                বিশ্লেষণ চলছে...
              </span>
            </span>
            <span className="tabular-nums text-[#EAC779]">
              শনাক্ত: {formatBnNumber(progressInfo.extractedCount)}টি প্রশ্ন
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#00A859] transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(
                    8,
                    Math.round((progressInfo.batchIndex / progressInfo.totalBatches) * 100)
                  )
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/40 p-4 text-sm text-emerald-200">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <span>
              সফল! {formatBnNumber(savedSummary.count)}টি প্রশ্ন ডাটাবেসে যুক্ত হয়েছে (অটো নম্বর{' '}
              <strong>#{toBanglaDigits(savedSummary.startSerial)}</strong> থেকে{' '}
              <strong>#{toBanglaDigits(savedSummary.endSerial)}</strong>)। বর্তমান মোট প্রশ্ন:{' '}
              <strong>{formatBnNumber(totalDbQuestions)}টি</strong>।
            </span>
          </div>
        </div>
      )}

      {/* Review Preview Table when autoSaveDirect is unchecked */}
      {extractedDrafts.length > 0 && !autoSaveDirect && (
        <div className="space-y-3 rounded-xl border border-[#D4A853]/30 bg-[#0A0D12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#EAC779]">
              শনাক্তকৃত {formatBnNumber(extractedDrafts.length)}টি প্রশ্ন (নম্বর বসবে #
              {toBanglaDigits(nextSerialNumber)} থেকে #
              {toBanglaDigits(nextSerialNumber + extractedDrafts.length - 1)})
            </p>
            <Button type="button" onClick={handleSavePreviewToDb} disabled={analyzing || savingPreview}>
              <Database className="h-4 w-4" />
              <span>
                {savingPreview ? 'Supabase-এ সংরক্ষণ হচ্ছে…' : `সবগুলো (${formatBnNumber(extractedDrafts.length)}টি) ডাটাবেসে সেভ করুন`}
              </span>
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-[#D4A853]/15">
            {extractedDrafts.slice(0, 80).map((q, idx) => (
              <div key={idx} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#D4A853] px-1.5 py-0.5 font-bold text-[#090B0E] tabular-nums">
                      অটো #{toBanglaDigits(nextSerialNumber + idx)}
                    </span>
                    <span className="rounded border border-[#D4A853]/30 px-1.5 py-0.5 text-[#EAC779]">
                      {QUESTION_TYPE_META[q.questionTypeCode]?.shortLabelBn || q.questionTypeCode}
                    </span>
                    <span className="rounded border border-sky-500/30 px-1.5 py-0.5 text-sky-300">
                      {q.language === 'en' ? 'English' : 'বাংলা'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#F5EFE2]">{q.prompt}</p>
                  {q.options && q.options.length > 0 && (
                    <p className="text-[#9DA6B5]">
                      {q.options
                        .map((o) => `${o.isCorrect ? '✓ ' : ''}${o.label}) ${o.text}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExtractedDrafts((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-950/50 cursor-pointer shrink-0"
                  title="তালিকা থেকে বাদ দিন"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export function BulkTextPastePanel({
  shared,
  totalDbQuestions,
  nextSerialNumber,
  onCommitQuestions,
}: {
  shared: SharedAcademicSelection;
  totalDbQuestions: number;
  nextSerialNumber: number;
  onCommitQuestions: (
    items: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'>>
  ) => number | Promise<number>;
}) {
  const [rawText, setRawText] = useState('');
  const [bulkExplanationText, setBulkExplanationText] = useState('');
  const [showExplanationBox, setShowExplanationBox] = useState(false);
  const [explanationOverrides, setExplanationOverrides] = useState<Record<number, string>>({});
  const [preferredType, setPreferredType] = useState<'auto' | QuestionTypeCode>('auto');
  const [languageMode, setLanguageMode] = useState<'auto' | 'bn' | 'en'>('auto');
  const [defaultMarks, setDefaultMarks] = useState<number>(1);
  const [excludedIndices, setExcludedIndices] = useState<Set<number>>(new Set());
  const [savedBanner, setSavedBanner] = useState<{
    count: number;
    startSerial: number;
    endSerial: number;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const deferredText = useDeferredValue(rawText);
  const deferredExpText = useDeferredValue(bulkExplanationText);

  const parsed = useMemo(
    () =>
      parseBulkQuestionsText(deferredText, {
        preferredType,
        languageMode,
        difficulty: shared.difficulty,
        defaultMarks,
      }),
    [deferredText, preferredType, languageMode, shared.difficulty, defaultMarks]
  );

  const parsedExplanations = useMemo(
    () => parseBulkExplanationsText(deferredExpText),
    [deferredExpText]
  );

  const mergedQuestions = useMemo(() => {
    const hasSeparateExp =
      parsedExplanations.numbered.size > 0 || parsedExplanations.sequential.length > 0;
    const hasOverrides = Object.keys(explanationOverrides).length > 0;
    if (!hasSeparateExp && !hasOverrides) return parsed.questions;

    return parsed.questions.map((q, idx) => {
      const overrideVal = explanationOverrides[idx];
      if (overrideVal !== undefined) {
        const cleaned = overrideVal.trim();
        return { ...q, explanation: cleaned || undefined };
      }
      if (q.explanation?.trim()) return q;
      const normSrc = q.sourceNumber ? q.sourceNumber.replace(/^0+/, '') || '0' : '';
      const mappedExp =
        (normSrc ? parsedExplanations.numbered.get(normSrc) : undefined) ||
        parsedExplanations.sequential[idx] ||
        '';
      const trimmedExp = mappedExp.trim();
      return trimmedExp ? { ...q, explanation: trimmedExp } : q;
    });
  }, [parsed.questions, parsedExplanations, explanationOverrides]);

  const activeQuestions = useMemo(() => {
    if (excludedIndices.size === 0) return mergedQuestions;
    return mergedQuestions.filter((_, idx) => !excludedIndices.has(idx));
  }, [mergedQuestions, excludedIndices]);

  const totalWithExplanations = useMemo(
    () => activeQuestions.filter((q) => Boolean(q.explanation && q.explanation.trim())).length,
    [activeQuestions]
  );

  const handleTextChange = (val: string) => {
    setRawText(val);
    setExcludedIndices(new Set());
    setExplanationOverrides({});
    setSaveError(null);
    if (savedBanner) setSavedBanner(null);
  };

  const handleBulkSave = async () => {
    if (activeQuestions.length === 0 || importing) return;
    if (!shared.classId || !shared.effectiveSubject?.id || !shared.effectiveChapterId) return;

    setImporting(true);
    setSaveError(null);
    try {
      const startSerial = nextSerialNumber;
      const payloads = buildPayloadsFromDrafts(activeQuestions, shared, false);
      const count = await onCommitQuestions(payloads);
      setSavedBanner({
        count,
        startSerial,
        endSerial: startSerial + count - 1,
      });
      setRawText('');
      setBulkExplanationText('');
      setExplanationOverrides({});
      setExcludedIndices(new Set());
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Supabase-এ প্রশ্ন সংরক্ষণ করা যায়নি।');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card className="p-5 space-y-5 border-[#D4A853]/35">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F5EFE2] flex items-center gap-2">
            <ClipboardPaste className="h-5 w-5 text-[#EAC779]" />
            <span>বাল্ক টেক্সট পেস্ট বক্স (একসাথে হাজার হাজার প্রশ্ন যোগ)</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#B8C0CE]">
            যেকোনো নম্বরের বা নম্বর ছাড়া কয়েক শত/হাজার প্রশ্ন একবারে পেস্ট করুন — সিস্টেম স্বয়ংক্রিয়ভাবে
            আগের নম্বর সরিয়ে ডাটাবেসের ধারাবাহিকতায় (<strong className="text-[#EAC779]">#{toBanglaDigits(nextSerialNumber)}</strong> থেকে)
            জায়গামতো সাজিয়ে যুক্ত করবে।
          </p>
        </div>
        <div className="rounded-lg border border-[#00A859]/35 bg-[#0A0D12] px-3 py-1.5 text-xs font-semibold text-emerald-300 tabular-nums">
          ডাটাবেসে মোট: {formatBnNumber(totalDbQuestions)}টি · নতুন নম্বর শুরু: #
          {toBanglaDigits(nextSerialNumber)}
        </div>
      </div>

      <SharedHierarchyBar shared={shared} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-xl border border-[#D4A853]/20 bg-[#0A0D12] p-4">
        <FormField label="প্রশ্নের ধরন" htmlFor="paste-type">
          <Select
            id="paste-type"
            value={preferredType}
            onChange={(e) => {
              const next = e.target.value as 'auto' | QuestionTypeCode;
              setPreferredType(next);
              const qt = shared.allQuestionTypes.find((t) => t.code === next);
              if (qt) setDefaultMarks(qt.defaultMarks);
            }}
          >
            <option value="auto">স্বয়ংক্রিয় শনাক্ত (সব ধরন)</option>
            {shared.allQuestionTypes
              .filter((qt) => qt.isActive)
              .map((qt) => (
                <option key={qt.id} value={qt.code}>
                  {qt.nameBn}
                </option>
              ))}
          </Select>
        </FormField>

        <FormField label="ভার্সন / ভাষা" htmlFor="paste-lang">
          <Select
            id="paste-lang"
            value={languageMode}
            onChange={(e) => setLanguageMode(e.target.value as 'auto' | 'bn' | 'en')}
          >
            <option value="auto">স্বয়ংক্রিয় শনাক্ত (বাংলা / English)</option>
            <option value="bn">বাংলা ভার্সন</option>
            <option value="en">English Version</option>
          </Select>
        </FormField>

        <FormField label="ডিফল্ট নম্বর (প্রতি প্রশ্ন)" htmlFor="paste-marks">
          <Select
            id="paste-marks"
            value={String(defaultMarks)}
            onChange={(e) => setDefaultMarks(Number(e.target.value) || 1)}
          >
            {[1, 2, 3, 4, 5, 8, 10].map((m) => (
              <option key={m} value={m}>
                {toBanglaDigits(m)} নম্বর
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      {/* Quick Format Samples */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#EAC779]">
            উদাহরণ ফরম্যাট লোড করে দেখুন অথবা সরাসরি নিজের প্রশ্ন পেস্ট করুন:
          </span>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTextChange(SAMPLE_MCQ_PASTE)}
            >
              MCQ উদাহরণ
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTextChange(SAMPLE_ANSWER_KEY_PASTE)}
            >
              শেষের উত্তরমালাসহ MCQ
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTextChange(SAMPLE_CQ_PASTE)}
            >
              সৃজনশীল (CQ)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTextChange(SAMPLE_SHORT_PASTE)}
            >
              সংক্ষিপ্ত / গণিত
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleTextChange(SAMPLE_TSV_PASTE)}
            >
              Excel / ট্যাব ফরম্যাট
            </Button>
            {(rawText || bulkExplanationText) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  handleTextChange('');
                  setBulkExplanationText('');
                }}
              >
                পরিষ্কার করুন
              </Button>
            )}
          </div>
        </div>

        <Textarea
          rows={12}
          value={rawText}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={`এখানে আপনার প্রশ্নগুলো পেস্ট করুন (একসাথে শত শত বা কয়েক হাজার প্রশ্ন সাপোর্টেড)...

যেমন:
১. বাংলাদেশের জাতীয় কবির নাম কী?
ক) রবীন্দ্রনাথ  খ) কাজী নজরুল ইসলাম  গ) জসীমউদ্‌দীন  ঘ) জীবনানন্দ দাশ
উত্তর: খ
ব্যাখ্যা: কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি। (ব্যাখ্যা ঐচ্ছিক — থাকলে যুক্ত হবে, না থাকলে নয়)

2. What is 12 × 12?
(A) 124  (B) 144  (C) 132  (D) 156
Ans: B
Explanation: 12 × 12 = 144`}
          className="font-sans text-sm leading-relaxed"
        />

        {/* Optional Separate Explanation (ব্যাখ্যা) Section */}
        <div className="rounded-xl border border-[#D4A853]/25 bg-[#0A0D12] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#C2C8D3]">
              <FileText className="h-4 w-4 text-[#EAC779] shrink-0" />
              <span>
                <strong className="text-[#EAC779]">ব্যাখ্যা (ঐচ্ছিক):</strong> প্রশ্নের ভেতরে{' '}
                <code className="rounded bg-[#141923] px-1 py-0.5 text-[#EAC779]">ব্যাখ্যা:</code>{' '}
                লিখলে বা আলাদাভাবে নিচে দিলে যুক্ত হবে; না দিলে কিছু যুক্ত হবে না।
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowExplanationBox((prev) => !prev)}
            >
              {showExplanationBox
                ? 'ব্যাখ্যা বক্স লুকান'
                : bulkExplanationText.trim()
                ? 'আলাদা ব্যাখ্যা সম্পাদনা করুন'
                : '+ আলাদা ব্যাখ্যা বক্স খুলুন (ঐচ্ছিক)'}
            </Button>
          </div>

          {showExplanationBox && (
            <div className="space-y-1.5 pt-1">
              <Textarea
                rows={4}
                value={bulkExplanationText}
                onChange={(e) => setBulkExplanationText(e.target.value)}
                placeholder={`ঐচ্ছিক: প্রতিটি প্রশ্নের ব্যাখ্যা আলাদাভাবে এখানে পেস্ট করতে পারেন (খালি রাখলে কিছু হবে না)...

যেমন:
১. কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি ও বিদ্রোহী কবি।
২. 12 × 12 = 144`}
                className="font-sans text-sm leading-relaxed"
              />
            </div>
          )}
        </div>
      </div>

      {saveError && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 text-sm text-rose-200">
          {saveError}
        </div>
      )}

      {savedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/40 p-4 text-sm text-emerald-200">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <span>
              অভিনন্দন! এক ক্লিকে {formatBnNumber(savedBanner.count)}টি প্রশ্ন ডাটাবেসে যুক্ত হয়েছে (নম্বর{' '}
              <strong>#{toBanglaDigits(savedBanner.startSerial)}</strong> থেকে{' '}
              <strong>#{toBanglaDigits(savedBanner.endSerial)}</strong>)। ডাটাবেসে এখন মোট প্রশ্ন:{' '}
              <strong>{formatBnNumber(totalDbQuestions)}টি</strong>।
            </span>
          </div>
        </div>
      )}

      {/* Live Parsed Stats & Action */}
      {mergedQuestions.length > 0 && (
        <div className="space-y-3 rounded-xl border border-[#00A859]/35 bg-[#09121F] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#F5EFE2] flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#00A859]" />
                <span>
                  মোট শনাক্ত:{' '}
                  <span className="text-[#EAC779]">{formatBnNumber(activeQuestions.length)}টি প্রশ্ন</span>{' '}
                  · ডাটাবেস নম্বর:{' '}
                  <span className="text-emerald-300">
                    #{toBanglaDigits(nextSerialNumber)} – #
                    {toBanglaDigits(nextSerialNumber + activeQuestions.length - 1)}
                  </span>
                </span>
              </p>
              <p className="text-xs text-[#9DA6B5] tabular-nums">
                MCQ: {formatBnNumber(parsed.stats.mcq)} · CQ: {formatBnNumber(parsed.stats.cq)} ·
                সংক্ষিপ্ত: {formatBnNumber(parsed.stats.short)} · অন্যান্য:{' '}
                {formatBnNumber(parsed.stats.other)} · উত্তর:{' '}
                {formatBnNumber(parsed.stats.withAnswers)}টি · ব্যাখ্যাসহ:{' '}
                {formatBnNumber(totalWithExplanations)}টি
              </p>
            </div>

            <Button
              type="button"
              onClick={handleBulkSave}
              disabled={activeQuestions.length === 0 || importing}
            >
              <Database className="h-4 w-4" />
              <span>
                {importing
                  ? 'যুক্ত হচ্ছে...'
                  : `সবগুলো (${formatBnNumber(activeQuestions.length)}টি) ডাটাবেসে যুক্ত করুন`}
              </span>
            </Button>
          </div>

          {activeQuestions.length > 60 && (
            <p className="text-xs text-sky-300 bg-sky-950/35 border border-sky-500/25 rounded-lg px-3 py-1.5">
              দ্রুত পারফরম্যান্সের জন্য নিচে প্রথম ৬০টি প্রশ্নের প্রিভিউ দেখানো হচ্ছে — সেভ বাটনে ক্লিক করলে
              সকল {formatBnNumber(activeQuestions.length)}টি প্রশ্নই একসাথে সেভ হবে।
            </p>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-[#D4A853]/15">
            {mergedQuestions.slice(0, 60).map((q, rawIdx) => {
              if (excludedIndices.has(rawIdx)) return null;
              const effectiveOffset =
                mergedQuestions
                  .slice(0, rawIdx)
                  .filter((_, i) => !excludedIndices.has(i)).length;
              const assignedSerial = nextSerialNumber + effectiveOffset;

              return (
                <div key={rawIdx} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#00A859] px-1.5 py-0.5 font-bold text-white tabular-nums">
                        ডাটাবেস #{toBanglaDigits(assignedSerial)}
                      </span>
                      {q.sourceNumber && (
                        <span className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-400">
                          আগের নম্বর: {toBanglaDigits(q.sourceNumber)} → অটো আপডেটেড
                        </span>
                      )}
                      <span className="rounded border border-[#D4A853]/30 px-1.5 py-0.5 text-[#EAC779]">
                        {QUESTION_TYPE_META[q.questionTypeCode]?.shortLabelBn || q.questionTypeCode}
                      </span>
                      <span className="rounded border border-sky-500/30 px-1.5 py-0.5 text-sky-300">
                        {q.language === 'en' ? 'English' : 'বাংলা'} ·{' '}
                        {getDifficultyLabelBn(q.difficulty)}
                      </span>
                    </div>

                    {q.stimulus && (
                      <p className="text-[#B8C0CE] italic line-clamp-2">
                        উদ্দীপক: {q.stimulus}
                      </p>
                    )}
                    <p className="text-sm font-medium text-[#F5EFE2]">{q.prompt}</p>

                    {q.options && q.options.length > 0 && (
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[#C2C8D3]">
                        {q.options.map((opt) => (
                          <span
                            key={opt.id}
                            className={opt.isCorrect ? 'font-bold text-emerald-300' : ''}
                          >
                            {opt.isCorrect ? '✓ ' : ''}
                            {opt.label}) {opt.text}
                          </span>
                        ))}
                      </div>
                    )}

                    {q.subParts && q.subParts.length > 0 && (
                      <div className="space-y-0.5 text-[#C2C8D3] pl-2 border-l border-[#D4A853]/30">
                        {q.subParts.map((sp) => (
                          <p key={sp.id}>
                            {sp.label}) {sp.prompt} [{toBanglaDigits(sp.marks)}]
                          </p>
                        ))}
                      </div>
                    )}

                    {q.correctAnswerText && !q.options?.length && (
                      <p className="text-emerald-300 font-semibold">
                        উত্তর: {q.correctAnswerText}
                      </p>
                    )}

                    <div className="pt-0.5">
                      <Input
                        value={
                          explanationOverrides[rawIdx] !== undefined
                            ? explanationOverrides[rawIdx]
                            : q.explanation || ''
                        }
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setExplanationOverrides((prev) => ({
                            ...prev,
                            [rawIdx]: nextVal,
                          }));
                        }}
                        placeholder="ব্যাখ্যা (ঐচ্ছিক — না থাকলে খালি রাখুন)"
                        className="h-8 text-xs bg-[#0A0D12] border-[#D4A853]/25"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExcludedIndices((prev) => {
                        const next = new Set(prev);
                        next.add(rawIdx);
                        return next;
                      })
                    }
                    className="rounded border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-950/50 cursor-pointer shrink-0"
                    title="বাদ দিন"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
