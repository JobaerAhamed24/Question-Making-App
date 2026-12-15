import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  Layers,
  ListChecks,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { BuiltInPapersModal } from '../../components/academic/BuiltInPapersModal';
import { Button, Card, FormField, Input, Select, Textarea } from '../../components/ui/Primitives';
import {
  QuestionSelectionWorkspace,
  type WorkspaceExamMeta,
} from '../../components/workspace/QuestionSelectionWorkspace';
import { useToast } from '../../contexts/ToastContext';
import { getSubjectsForClassAndGroup } from '../../data/curriculumData';
import { toBanglaDigits } from '../../lib/bn';
import { platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import type { QuestionTypeCode, WorkspaceFilterState } from '../../types/domain';

type FormVersion = 'bn' | 'en';

interface CombinedClassOption {
  id: string;
  labelBn: string;
  labelEn: string;
  hasGroups: boolean;
}

const DEFAULT_TEXTS: Record<
  FormVersion,
  {
    title: string;
    schoolName: string;
    instructions: string;
  }
> = {
  bn: {
    title: 'অর্ধবার্ষিক মডেল টেস্ট প্রশ্নপত্র',
    schoolName: 'আদর্শ একাডেমিক স্কুল অ্যান্ড কলেজ',
    instructions: 'সকল প্রশ্নের উত্তর দাও। প্রতিটি প্রশ্নের মান ডানপাশে উল্লেখ করা হয়েছে।',
  },
  en: {
    title: 'Half-Yearly Model Test Question Paper',
    schoolName: 'Adarsha Academic School & College',
    instructions: 'Answer all the questions. Marks for each question are indicated in the right margin.',
  },
};

const QUESTION_TYPE_OPTIONS: Array<{
  code: QuestionTypeCode;
  labelBn: string;
  labelEn: string;
}> = [
  { code: 'mcq', labelBn: 'বহুনির্বাচনী', labelEn: 'Multiple Choice' },
  { code: 'short', labelBn: 'সংক্ষিপ্ত প্রশ্ন', labelEn: 'Short Answer' },
  { code: 'cq', labelBn: 'সৃজনশীল', labelEn: 'Creative Question' },
  { code: 'broad', labelBn: 'রচনামূলক / বড় প্রশ্ন', labelEn: 'Broad Question' },
  { code: 'fill_blank', labelBn: 'শূন্যস্থান পূরণ', labelEn: 'Fill in the Blanks' },
  { code: 'true_false', labelBn: 'সত্য / মিথ্যা', labelEn: 'True / False' },
  { code: 'matching', labelBn: 'মিলকরণ', labelEn: 'Matching' },
  { code: 'math', labelBn: 'গাণিতিক সমস্যা', labelEn: 'Mathematical Problem' },
];

export function AcademicBuilderPage() {
  const { pushToast } = useToast();
  const catalogue = questionBankService.getAcademicCatalogue();

  // Headline Version Switcher: Bangla Version vs English Version
  const [version, setVersion] = useState<FormVersion>('bn');
  const isBn = version === 'bn';

  // Step 1: Examination Information + Multi-Chapter Picker (NO Exam Name & NO Examination Date)
  const [title, setTitle] = useState(DEFAULT_TEXTS.bn.title);
  const [classId, setClassId] = useState('cls-8');
  const [groupId, setGroupId] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [schoolName, setSchoolName] = useState(DEFAULT_TEXTS.bn.schoolName);
  const [questionCountInput, setQuestionCountInput] = useState('20');
  const [durationInput, setDurationInput] = useState('60');
  const [schoolLogoDataUrl, setSchoolLogoDataUrl] = useState<string | undefined>(undefined);
  const [instructions, setInstructions] = useState(DEFAULT_TEXTS.bn.instructions);

  // Chapter multi-select dropdown inside the left form
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [chapterDropdownOpen, setChapterDropdownOpen] = useState(false);
  const [chapterSearch, setChapterSearch] = useState('');
  const chapterDropdownRef = useRef<HTMLDivElement | null>(null);

  // Question Type multi-select dropdown inside the left form
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<QuestionTypeCode[]>([]);
  const [questionTypeDropdownOpen, setQuestionTypeDropdownOpen] = useState(false);
  const questionTypeDropdownRef = useRef<HTMLDivElement | null>(null);

  // Step 2: Organized Topic Selection based on selected chapters
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [topicSearch, setTopicSearch] = useState('');

  // Workflow Stage: 'setup' -> 'workspace'
  const [stage, setStage] = useState<'setup' | 'workspace'>('setup');
  const [builtInModalOpen, setBuiltInModalOpen] = useState(false);

  // Close chapter & question type dropdowns when clicking outside
  useEffect(() => {
    if (!chapterDropdownOpen && !questionTypeDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        chapterDropdownOpen &&
        chapterDropdownRef.current &&
        !chapterDropdownRef.current.contains(target)
      ) {
        setChapterDropdownOpen(false);
      }
      if (
        questionTypeDropdownOpen &&
        questionTypeDropdownRef.current &&
        !questionTypeDropdownRef.current.contains(target)
      ) {
        setQuestionTypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [chapterDropdownOpen, questionTypeDropdownOpen]);

  const handleVersionChange = (nextVersion: FormVersion) => {
    if (nextVersion === version) return;
    const prevDefaults = DEFAULT_TEXTS[version];
    const nextDefaults = DEFAULT_TEXTS[nextVersion];

    if (title.trim() === prevDefaults.title) {
      setTitle(nextDefaults.title);
    }
    if (schoolName.trim() === prevDefaults.schoolName) {
      setSchoolName(nextDefaults.schoolName);
    }
    if (instructions.trim() === prevDefaults.instructions) {
      setInstructions(nextDefaults.instructions);
    }
    setVersion(nextVersion);
  };

  const classOptions: CombinedClassOption[] = useMemo(
    () =>
      catalogue.classes
        .filter((c) => c.isActive)
        .slice()
        .sort((a, b) => a.levelOrder - b.levelOrder)
        .map((c) => ({
          id: c.id,
          labelBn: c.nameBn || c.name,
          labelEn: c.name || c.nameBn,
          hasGroups: c.hasGroups,
        })),
    [catalogue.classes]
  );

  const selectedClassOption = useMemo(
    () =>
      classOptions.find((c) => c.id === classId) ||
      classOptions.find((c) => c.id === 'cls-8') ||
      classOptions[0],
    [classOptions, classId]
  );

  const selectedClass = useMemo(
    () =>
      catalogue.classes.find((c) => c.id === selectedClassOption?.id) ||
      catalogue.classes[0],
    [catalogue.classes, selectedClassOption]
  );

  const classGroups = useMemo(
    () =>
      selectedClass?.hasGroups
        ? catalogue.groups.filter((g) => g.classId === selectedClass.id)
        : [],
    [catalogue.groups, selectedClass]
  );

  const effectiveGroupId = selectedClass?.hasGroups
    ? groupId && classGroups.some((g) => g.id === groupId)
      ? groupId
      : classGroups[0]?.id || ''
    : '';

  // Combined compulsory + group subjects without duplicates for Class 9-10 / 11-12; NCTB subjects for Class 1-8
  const availableSubjects = useMemo(() => {
    if (!selectedClass) return [];
    const list = getSubjectsForClassAndGroup(
      catalogue.subjects,
      selectedClass,
      selectedClass.hasGroups ? effectiveGroupId : null
    );
    const unique = new Map<string, (typeof list)[number]>();
    list.forEach((s) => {
      if (!unique.has(s.id)) unique.set(s.id, s);
    });
    return Array.from(unique.values());
  }, [catalogue.subjects, selectedClass, effectiveGroupId]);

  const effectiveSubject = useMemo(() => {
    const found = availableSubjects.find((s) => s.id === subjectId);
    return found || availableSubjects[0] || null;
  }, [availableSubjects, subjectId]);

  const subjectChapters = useMemo(() => {
    if (!effectiveSubject) return [];
    return platformService.getMergedChaptersForSubject(effectiveSubject);
  }, [effectiveSubject]);

  const allTopicsForSubject = useMemo(
    () => platformService.getMergedTopicsForChapters(subjectChapters.map((c) => c.id)),
    [subjectChapters]
  );

  const filteredDropdownChapters = useMemo(() => {
    const q = chapterSearch.trim().toLowerCase();
    if (!q) return subjectChapters;
    return subjectChapters.filter(
      (ch) =>
        ch.nameBn.toLowerCase().includes(q) ||
        ch.name.toLowerCase().includes(q) ||
        String(ch.chapterNumber).includes(q)
    );
  }, [subjectChapters, chapterSearch]);

  // Selected chapters ordered cleanly by chapter number for the organized Topic Panel
  const selectedChaptersOrdered = useMemo(
    () =>
      subjectChapters.filter((ch) => selectedChapterIds.includes(ch.id)),
    [subjectChapters, selectedChapterIds]
  );

  const topicsForSelectedChapters = useMemo(
    () =>
      allTopicsForSubject.filter((t) => selectedChapterIds.includes(t.chapterId)),
    [allTopicsForSubject, selectedChapterIds]
  );

  const formatNum = (n: number) => (isBn ? toBanglaDigits(n) : String(n));

  const getClassLabel = (opt?: CombinedClassOption | null) =>
    opt ? (isBn ? opt.labelBn : opt.labelEn) : isBn ? 'শ্রেণি নির্বাচন করুন' : 'Select a class';
  const getSubjectLabel = (sub: (typeof availableSubjects)[number] | null) =>
    !sub ? '' : isBn ? sub.nameBn : sub.name;
  const getGroupLabel = (grp: (typeof classGroups)[number]) =>
    isBn ? grp.nameBn : grp.name;
  const getChapterLabel = (ch: (typeof subjectChapters)[number]) =>
    isBn ? ch.nameBn : ch.name;
  const getTopicLabel = (tp: (typeof allTopicsForSubject)[number]) =>
    isBn ? tp.nameBn : tp.name;

  const resetChapterAndTopicSelections = () => {
    setSelectedChapterIds([]);
    setSelectedTopicIds([]);
    setChapterSearch('');
    setTopicSearch('');
    setChapterDropdownOpen(false);
  };

  const handleClassChange = (newClassId: string) => {
    setClassId(newClassId);
    setGroupId('');
    setSubjectId('');
    resetChapterAndTopicSelections();
  };

  const handleGroupChange = (newGroupId: string) => {
    setGroupId(newGroupId);
    setSubjectId('');
    resetChapterAndTopicSelections();
  };

  const handleSubjectChange = (newSubId: string) => {
    setSubjectId(newSubId);
    resetChapterAndTopicSelections();
  };

  const toggleChapter = (chId: string) => {
    const exists = selectedChapterIds.includes(chId);
    if (exists) {
      setSelectedChapterIds((prev) => prev.filter((id) => id !== chId));
      const chTopics = allTopicsForSubject.filter((t) => t.chapterId === chId).map((t) => t.id);
      setSelectedTopicIds((prev) => prev.filter((id) => !chTopics.includes(id)));
    } else {
      setSelectedChapterIds((prev) => [...prev, chId]);
    }
  };

  const selectAllChapters = () => {
    setSelectedChapterIds(subjectChapters.map((c) => c.id));
  };

  const clearAllChapters = () => {
    setSelectedChapterIds([]);
    setSelectedTopicIds([]);
  };

  const toggleQuestionType = (code: QuestionTypeCode) => {
    setSelectedQuestionTypes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const selectAllQuestionTypes = () => {
    setSelectedQuestionTypes(QUESTION_TYPE_OPTIONS.map((opt) => opt.code));
  };

  const clearAllQuestionTypes = () => {
    setSelectedQuestionTypes([]);
  };

  const getQuestionTypeLabel = (opt: (typeof QUESTION_TYPE_OPTIONS)[number]) =>
    isBn ? opt.labelBn : opt.labelEn;

  const toggleTopic = (chId: string, topicId: string) => {
    if (!selectedChapterIds.includes(chId)) {
      setSelectedChapterIds((prev) => [...prev, chId]);
    }
    setSelectedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const toggleAllTopicsInChapter = (chId: string) => {
    const chTopicIds = allTopicsForSubject.filter((t) => t.chapterId === chId).map((t) => t.id);
    const allSelected =
      chTopicIds.length > 0 && chTopicIds.every((id) => selectedTopicIds.includes(id));

    if (allSelected) {
      setSelectedTopicIds((prev) => prev.filter((id) => !chTopicIds.includes(id)));
    } else {
      setSelectedTopicIds((prev) => Array.from(new Set([...prev, ...chTopicIds])));
    }
  };

  const selectAllTopicsAcrossSelectedChapters = () => {
    setSelectedTopicIds(topicsForSelectedChapters.map((t) => t.id));
  };

  const clearAllTopics = () => {
    setSelectedTopicIds([]);
  };

  const openChapterPickerFromRightPanel = () => {
    setChapterDropdownOpen(true);
    chapterDropdownRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024 * 2) {
      pushToast({
        title: isBn ? 'লোগো ফাইল ২ এমবি এর কম হতে হবে' : 'Logo file must be under 2 MB',
        variant: 'error',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSchoolLogoDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmitAndLoadQuestions = () => {
    if (!title.trim() || !selectedClass || !effectiveSubject) {
      pushToast({
        title: isBn ? 'প্রয়োজনীয় তথ্য পূরণ করুন' : 'Please complete required fields',
        description: isBn
          ? 'শিরোনাম, শ্রেণি এবং বিষয় নির্বাচন করুন।'
          : 'Please enter a title and select a class and subject.',
        variant: 'error',
      });
      return;
    }
    if (selectedChapterIds.length === 0) {
      pushToast({
        title: isBn ? 'কমপক্ষে একটি অধ্যায় নির্বাচন করুন' : 'Please select at least one chapter',
        description: isBn
          ? 'প্রশ্ন লোড করতে অধ্যায় নির্বাচন থেকে এক বা একাধিক অধ্যায় বাছাই করুন।'
          : 'Choose one or more chapters from Select Chapters to load matching questions.',
        variant: 'error',
      });
      openChapterPickerFromRightPanel();
      return;
    }
    if (selectedQuestionTypes.length === 0) {
      pushToast({
        title: isBn ? 'কমপক্ষে একটি প্রশ্নের ধরন নির্বাচন করুন' : 'Please select at least one question type',
        description: isBn
          ? 'প্রশ্ন লোড করতে প্রশ্নের ধরন থেকে এক বা একাধিক ধরন বাছাই করুন।'
          : 'Choose one or more question types to load matching questions.',
        variant: 'error',
      });
      setQuestionTypeDropdownOpen(true);
      questionTypeDropdownRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const parsedQuestionCount = Number(questionCountInput);
    if (!Number.isFinite(parsedQuestionCount) || parsedQuestionCount < 1) {
      pushToast({
        title: isBn ? 'সঠিক প্রশ্নের সংখ্যা লিখুন' : 'Please enter a valid number of questions',
        description: isBn
          ? 'প্রশ্নের সংখ্যা কমপক্ষে ১ হতে হবে।'
          : 'Number of questions must be at least 1.',
        variant: 'error',
      });
      return;
    }
    const parsedDuration = Number(durationInput);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1) {
      pushToast({
        title: isBn ? 'সঠিক সময় (মিনিট) লিখুন' : 'Please enter a valid duration',
        description: isBn
          ? 'পরীক্ষার সময় কমপক্ষে ১ মিনিট হতে হবে।'
          : 'Exam duration must be at least 1 minute.',
        variant: 'error',
      });
      return;
    }
    setStage('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const parsedQuestionCount = Math.max(1, Number(questionCountInput) || 20);
  const parsedDurationMinutes = Math.max(1, Number(durationInput) || 60);

  const workspaceMeta: WorkspaceExamMeta = {
    domain: 'academic',
    language: version,
    title: title.trim(),
    examName: title.trim(),
    schoolName: schoolName.trim(),
    schoolLogoDataUrl,
    durationMinutes: parsedDurationMinutes,
    targetQuestionCount: parsedQuestionCount,
    instructions: instructions.trim(),
    classId: selectedClass?.id || classId,
    classLabel: getClassLabel(selectedClassOption),
    subjectId: effectiveSubject?.id || '',
    subjectLabel: getSubjectLabel(effectiveSubject),
  };

  const workspaceInitialFilters: WorkspaceFilterState = useMemo(
    () => ({
      domain: 'academic',
      language: version,
      sources: [],
      classId: selectedClass?.id,
      groupId: effectiveGroupId || undefined,
      subjectId: effectiveSubject?.id,
      chapterIds: selectedChapterIds,
      topicIds: selectedTopicIds,
      institutionIds: [],
      admissionTopicIds: [],
      difficulties: [],
      questionTypes: selectedQuestionTypes,
      boards: [],
      years: [],
      answerFilter: 'all',
      usageFilter: 'all',
      sortBy: 'default',
      search: '',
    }),
    [
      version,
      selectedClass?.id,
      effectiveGroupId,
      effectiveSubject?.id,
      selectedChapterIds,
      selectedTopicIds,
      selectedQuestionTypes,
    ]
  );

  const topicSearchNeedle = topicSearch.trim().toLowerCase();

  const matchingBuiltInCount = useMemo(
    () =>
      platformService.queryBuiltInPapers({
        classId: selectedClass?.id,
        subjectId: effectiveSubject?.id,
        language: version,
      }).length,
    [selectedClass?.id, effectiveSubject?.id, version]
  );

  return (
    <div className="font-bangla">
      {stage === 'workspace' ? (
        <QuestionSelectionWorkspace
          meta={workspaceMeta}
          initialFilters={workspaceInitialFilters}
          onBackToSetup={() => setStage('setup')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
          {/* LEFT CARD (STEP 1): Minimal Compact Examination Information Form */}
          <Card className="lg:col-span-8 p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A853]/20 pb-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D4A853]/40 bg-[#141822] text-[#EAC779] text-xs font-bold">
                  {isBn ? '০১' : '01'}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#F5EFE2] leading-tight">
                    {isBn ? 'পরীক্ষার তথ্য' : 'Examination Information'}
                  </h2>
                  <p className="text-[11px] text-[#9DA6B5] leading-tight">
                    {isBn
                      ? 'প্রতিষ্ঠান, শ্রেণি, বিষয়, অধ্যায় ও পরীক্ষার সাধারণ তথ্য'
                      : 'Institution, class, subject, chapters, and exam details'}
                  </p>
                </div>
              </div>

              {/* Built-in Papers Button + Compact Version Switcher inside the Form Header */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setBuiltInModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-950/50 hover:bg-emerald-900/70 px-3 py-1.5 text-xs font-bold text-emerald-200 transition-colors whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#EAC779] shrink-0" />
                  <span>{isBn ? 'বিল্ট-ইন প্রশ্ন' : 'Built-in Questions'}</span>
                  {matchingBuiltInCount > 0 && (
                    <span className="rounded bg-emerald-500/25 px-1.5 py-0.2 text-[11px] font-extrabold text-emerald-100 tabular-nums">
                      {formatNum(matchingBuiltInCount)}
                    </span>
                  )}
                </button>

                <div className="inline-flex shrink-0 items-center rounded-lg border border-[#D4A853]/30 bg-[#0A0D12] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleVersionChange('bn')}
                    className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isBn
                        ? 'bg-[#F57C1F] text-white'
                        : 'text-[#9DA6B5] hover:text-[#F5EFE2]'
                    }`}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVersionChange('en')}
                    className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      !isBn
                        ? 'bg-[#F57C1F] text-white'
                        : 'text-[#9DA6B5] hover:text-[#F5EFE2]'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>
            </div>

            <FormField compact label={isBn ? 'প্রশ্নপত্রের শিরোনাম' : 'Exam Title'} required>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                placeholder={
                  isBn
                    ? 'যেমন: অর্ধবার্ষিক মডেল টেস্ট প্রশ্নপত্র'
                    : 'e.g. Half-Yearly Model Test Question Paper'
                }
              />
            </FormField>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <FormField compact label={isBn ? 'শ্রেণি নির্বাচন' : 'Select Class'} required>
                <Select
                  value={classId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                >
                  {classOptions.map((clsOpt) => (
                    <option key={clsOpt.id} value={clsOpt.id}>
                      {getClassLabel(clsOpt)}
                    </option>
                  ))}
                </Select>
              </FormField>

              {selectedClass?.hasGroups ? (
                <FormField compact label={isBn ? 'বিভাগ নির্বাচন' : 'Select Group'} required>
                  <Select
                    value={effectiveGroupId}
                    onChange={(e) => handleGroupChange(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                  >
                    {classGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {getGroupLabel(g)}
                      </option>
                    ))}
                  </Select>
                </FormField>
              ) : (
                <FormField compact label={isBn ? 'বিষয় নির্বাচন' : 'Select Subject'} required>
                  <Select
                    value={effectiveSubject?.id || ''}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                  >
                    {availableSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {getSubjectLabel(sub)}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {selectedClass?.hasGroups && (
                <FormField compact label={isBn ? 'বিষয় নির্বাচন' : 'Select Subject'} required>
                  <Select
                    value={effectiveSubject?.id || ''}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                  >
                    {availableSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {getSubjectLabel(sub)}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              {/* MULTI-SELECT CHAPTER DROPDOWN */}
              <FormField compact label={isBn ? 'অধ্যায় নির্বাচন' : 'Select Chapters'} required>
                <div ref={chapterDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setChapterDropdownOpen((prev) => !prev)}
                    aria-expanded={chapterDropdownOpen}
                    className={`w-full rounded-lg border bg-[#090B10] px-2.5 py-1 text-[13px] text-[#F3EEE3] focus:border-[#E6C16E] focus:outline-none min-h-[34px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      chapterDropdownOpen
                        ? 'border-[#E6C16E]'
                        : 'border-[#D4A853]/28 hover:border-[#D4A853]/50'
                    }`}
                  >
                    <span className="truncate">
                      {selectedChaptersOrdered.length === 0 ? (
                        <span className="text-[#9DA6B5]">
                          {isBn ? 'অধ্যায় নির্বাচন করুন' : 'Select chapters'}
                        </span>
                      ) : selectedChaptersOrdered.length === 1 ? (
                        isBn
                          ? `অধ্যায় ${formatNum(selectedChaptersOrdered[0].chapterNumber)}: ${getChapterLabel(
                              selectedChaptersOrdered[0]
                            )}`
                          : `Chapter ${formatNum(selectedChaptersOrdered[0].chapterNumber)}: ${getChapterLabel(
                              selectedChaptersOrdered[0]
                            )}`
                      ) : isBn ? (
                        `${formatNum(selectedChaptersOrdered.length)}টি অধ্যায় নির্বাচিত`
                      ) : (
                        `${formatNum(selectedChaptersOrdered.length)} chapters selected`
                      )}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#9DA6B5] transition-transform ${
                        chapterDropdownOpen ? 'rotate-180 text-[#E6C16E]' : ''
                      }`}
                    />
                  </button>

                  {/* Floating Multi-Select Dropdown Menu with RIGHT-SIDE Check Buttons */}
                  {chapterDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-lg border border-[#D4A853]/35 bg-[#090B10] shadow-2xl overflow-hidden">
                      {subjectChapters.length > 5 && (
                        <div className="p-2 border-b border-[#D4A853]/18 bg-[#0E131D]">
                          <div className="relative">
                            <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <Input
                              value={chapterSearch}
                              onChange={(e) => setChapterSearch(e.target.value)}
                              placeholder={isBn ? 'অধ্যায় খুঁজুন...' : 'Search chapters...'}
                              className="pl-8 py-1 text-xs min-h-[32px]"
                            />
                          </div>
                        </div>
                      )}

                      <div className="max-h-60 overflow-y-auto divide-y divide-[#D4A853]/10">
                        {subjectChapters.length > 0 && !chapterSearch.trim() && (() => {
                          const allSelected =
                            subjectChapters.length > 0 &&
                            selectedChapterIds.length === subjectChapters.length;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                allSelected ? clearAllChapters() : selectAllChapters()
                              }
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                                allSelected
                                  ? 'bg-[#D4A853]/18 text-[#F5EFE2]'
                                  : 'bg-[#0E131D] text-[#EAC779] hover:bg-white/[0.06]'
                              }`}
                            >
                              <span className="truncate">
                                {isBn ? 'সব অধ্যায় নির্বাচন' : 'Select All Chapters'}
                              </span>
                              <span
                                aria-checked={allSelected}
                                role="checkbox"
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                  allSelected
                                    ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                    : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                }`}
                              >
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                            </button>
                          );
                        })()}
                        {filteredDropdownChapters.length === 0 ? (
                          <div className="px-3 py-4 text-center text-xs text-[#8C95A4]">
                            {isBn ? 'কোনো অধ্যায় পাওয়া যায়নি' : 'No chapters found'}
                          </div>
                        ) : (
                          filteredDropdownChapters.map((ch) => {
                            const isChecked = selectedChapterIds.includes(ch.id);
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => toggleChapter(ch.id)}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-[#D4A853]/15 text-[#F5EFE2]'
                                    : 'text-[#D6DCE6] hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="truncate">
                                  {isBn
                                    ? `অধ্যায় ${formatNum(ch.chapterNumber)}: ${getChapterLabel(ch)}`
                                    : `Chapter ${formatNum(ch.chapterNumber)}: ${getChapterLabel(ch)}`}
                                </span>
                                <span
                                  aria-checked={isChecked}
                                  role="checkbox"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                    isChecked
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </FormField>

              {!selectedClass?.hasGroups && (
                /* MULTI-SELECT QUESTION TYPE DROPDOWN */
                <FormField compact label={isBn ? 'প্রশ্নের ধরন' : 'Question Type'} required>
                  <div ref={questionTypeDropdownRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setQuestionTypeDropdownOpen((prev) => !prev)}
                      aria-expanded={questionTypeDropdownOpen}
                      className={`w-full rounded-lg border bg-[#090B10] px-2.5 py-1 text-[13px] text-[#F3EEE3] focus:border-[#E6C16E] focus:outline-none min-h-[34px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        questionTypeDropdownOpen
                          ? 'border-[#E6C16E]'
                          : 'border-[#D4A853]/28 hover:border-[#D4A853]/50'
                      }`}
                    >
                      <span className="truncate">
                        {selectedQuestionTypes.length === 0 ? (
                          <span className="text-[#9DA6B5]">
                            {isBn ? 'প্রশ্নের ধরন নির্বাচন করুন' : 'Select question types'}
                          </span>
                        ) : selectedQuestionTypes.length === 1 ? (
                          (() => {
                            const found = QUESTION_TYPE_OPTIONS.find(
                              (opt) => opt.code === selectedQuestionTypes[0]
                            );
                            return found ? getQuestionTypeLabel(found) : selectedQuestionTypes[0];
                          })()
                        ) : isBn ? (
                          `${formatNum(selectedQuestionTypes.length)}টি ধরন নির্বাচিত`
                        ) : (
                          `${formatNum(selectedQuestionTypes.length)} types selected`
                        )}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#9DA6B5] transition-transform ${
                          questionTypeDropdownOpen ? 'rotate-180 text-[#E6C16E]' : ''
                        }`}
                      />
                    </button>

                    {questionTypeDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-lg border border-[#D4A853]/35 bg-[#090B10] shadow-2xl overflow-hidden">
                        <div className="max-h-60 overflow-y-auto divide-y divide-[#D4A853]/10">
                          {(() => {
                            const allTypesSelected =
                              selectedQuestionTypes.length === QUESTION_TYPE_OPTIONS.length;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  allTypesSelected
                                    ? clearAllQuestionTypes()
                                    : selectAllQuestionTypes()
                                }
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                                  allTypesSelected
                                    ? 'bg-[#D4A853]/18 text-[#F5EFE2]'
                                    : 'bg-[#0E131D] text-[#EAC779] hover:bg-white/[0.06]'
                                }`}
                              >
                                <span className="truncate">
                                  {isBn ? 'সব ধরন নির্বাচন' : 'Select All Types'}
                                </span>
                                <span
                                  aria-checked={allTypesSelected}
                                  role="checkbox"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                    allTypesSelected
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })()}
                          {QUESTION_TYPE_OPTIONS.map((opt) => {
                            const isChecked = selectedQuestionTypes.includes(opt.code);
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => toggleQuestionType(opt.code)}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-[#D4A853]/15 text-[#F5EFE2]'
                                    : 'text-[#D6DCE6] hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="truncate">{getQuestionTypeLabel(opt)}</span>
                                <span
                                  aria-checked={isChecked}
                                  role="checkbox"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                    isChecked
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </FormField>
              )}
            </div>

            {selectedClass?.hasGroups && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* MULTI-SELECT QUESTION TYPE DROPDOWN for Class 9-10 / 11-12 */}
                <FormField compact label={isBn ? 'প্রশ্নের ধরন' : 'Question Type'} required>
                  <div ref={questionTypeDropdownRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setQuestionTypeDropdownOpen((prev) => !prev)}
                      aria-expanded={questionTypeDropdownOpen}
                      className={`w-full rounded-lg border bg-[#090B10] px-2.5 py-1 text-[13px] text-[#F3EEE3] focus:border-[#E6C16E] focus:outline-none min-h-[34px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        questionTypeDropdownOpen
                          ? 'border-[#E6C16E]'
                          : 'border-[#D4A853]/28 hover:border-[#D4A853]/50'
                      }`}
                    >
                      <span className="truncate">
                        {selectedQuestionTypes.length === 0 ? (
                          <span className="text-[#9DA6B5]">
                            {isBn ? 'প্রশ্নের ধরন নির্বাচন করুন' : 'Select question types'}
                          </span>
                        ) : selectedQuestionTypes.length === 1 ? (
                          (() => {
                            const found = QUESTION_TYPE_OPTIONS.find(
                              (opt) => opt.code === selectedQuestionTypes[0]
                            );
                            return found ? getQuestionTypeLabel(found) : selectedQuestionTypes[0];
                          })()
                        ) : isBn ? (
                          `${formatNum(selectedQuestionTypes.length)}টি ধরন নির্বাচিত`
                        ) : (
                          `${formatNum(selectedQuestionTypes.length)} types selected`
                        )}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#9DA6B5] transition-transform ${
                          questionTypeDropdownOpen ? 'rotate-180 text-[#E6C16E]' : ''
                        }`}
                      />
                    </button>

                    {questionTypeDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-lg border border-[#D4A853]/35 bg-[#090B10] shadow-2xl overflow-hidden">
                        <div className="max-h-60 overflow-y-auto divide-y divide-[#D4A853]/10">
                          {(() => {
                            const allTypesSelected =
                              selectedQuestionTypes.length === QUESTION_TYPE_OPTIONS.length;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  allTypesSelected
                                    ? clearAllQuestionTypes()
                                    : selectAllQuestionTypes()
                                }
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                                  allTypesSelected
                                    ? 'bg-[#D4A853]/18 text-[#F5EFE2]'
                                    : 'bg-[#0E131D] text-[#EAC779] hover:bg-white/[0.06]'
                                }`}
                              >
                                <span className="truncate">
                                  {isBn ? 'সব ধরন নির্বাচন' : 'Select All Types'}
                                </span>
                                <span
                                  aria-checked={allTypesSelected}
                                  role="checkbox"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                    allTypesSelected
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })()}
                          {QUESTION_TYPE_OPTIONS.map((opt) => {
                            const isChecked = selectedQuestionTypes.includes(opt.code);
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => toggleQuestionType(opt.code)}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-[#D4A853]/15 text-[#F5EFE2]'
                                    : 'text-[#D6DCE6] hover:bg-white/[0.05]'
                                }`}
                              >
                                <span className="truncate">{getQuestionTypeLabel(opt)}</span>
                                <span
                                  aria-checked={isChecked}
                                  role="checkbox"
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all ${
                                    isChecked
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/45 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </FormField>

                <FormField compact label={isBn ? 'প্রশ্নের সংখ্যা' : 'Number of Questions'} required>
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={questionCountInput}
                    onChange={(e) => setQuestionCountInput(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                    placeholder={isBn ? 'যেমন: ২০' : 'e.g. 20'}
                  />
                </FormField>
              </div>
            )}

            {(selectedChaptersOrdered.length > 0 || selectedQuestionTypes.length > 0) && (
              <div className="flex flex-wrap gap-1 -mt-1">
                {selectedChaptersOrdered.map((ch) => (
                  <span
                    key={ch.id}
                    className="inline-flex items-center gap-1 rounded-md bg-[#D4A853]/15 border border-[#D4A853]/35 px-2 py-0.5 text-xs font-medium text-[#EAC779]"
                  >
                    <span>
                      {isBn
                        ? `অধ্যায় ${formatNum(ch.chapterNumber)}: ${getChapterLabel(ch)}`
                        : `Ch ${formatNum(ch.chapterNumber)}: ${getChapterLabel(ch)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleChapter(ch.id)}
                      aria-label={isBn ? 'অধ্যায় সরান' : 'Remove chapter'}
                      className="rounded hover:text-rose-300 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {selectedQuestionTypes.map((code) => {
                  const opt = QUESTION_TYPE_OPTIONS.find((item) => item.code === code);
                  if (!opt) return null;
                  return (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1 rounded-md bg-[#F57C1F]/15 border border-[#F57C1F]/40 px-2 py-0.5 text-xs font-medium text-[#F57C1F]"
                    >
                      <span>{getQuestionTypeLabel(opt)}</span>
                      <button
                        type="button"
                        onClick={() => toggleQuestionType(code)}
                        aria-label={isBn ? 'ধরন সরান' : 'Remove question type'}
                        className="rounded hover:text-rose-300 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {!selectedClass?.hasGroups ? (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <FormField compact label={isBn ? 'প্রশ্নের সংখ্যা' : 'Number of Questions'} required>
                    <Input
                      type="number"
                      min={1}
                      max={500}
                      value={questionCountInput}
                      onChange={(e) => setQuestionCountInput(e.target.value)}
                      className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                      placeholder={isBn ? 'যেমন: ২০' : 'e.g. 20'}
                    />
                  </FormField>
                  <FormField compact label={isBn ? 'সময় (মিনিট)' : 'Duration (Minutes)'} required>
                    <Input
                      type="number"
                      min={1}
                      max={600}
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                      placeholder={isBn ? 'যেমন: ৬০' : 'e.g. 60'}
                    />
                  </FormField>
                </div>
                <FormField compact label={isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution Name'} required>
                  <Input
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                    placeholder={
                      isBn
                        ? 'আপনার বিদ্যালয়, কলেজ বা কোচিংয়ের নাম'
                        : 'Your school, college, or coaching name'
                    }
                  />
                </FormField>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <FormField compact label={isBn ? 'সময় (মিনিট)' : 'Duration (Minutes)'} required>
                  <Input
                    type="number"
                    min={1}
                    max={600}
                    value={durationInput}
                    onChange={(e) => setDurationInput(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                    placeholder={isBn ? 'যেমন: ৬০' : 'e.g. 60'}
                  />
                </FormField>
                <FormField compact label={isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution Name'} required>
                  <Input
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    className="!min-h-[34px] !py-1 !px-2.5 !text-[13px]"
                    placeholder={
                      isBn
                        ? 'আপনার বিদ্যালয়, কলেজ বা কোচিংয়ের নাম'
                        : 'Your school, college, or coaching name'
                    }
                  />
                </FormField>
              </div>
            )}

            <FormField compact label={isBn ? 'প্রতিষ্ঠানের লোগো' : 'Institution Logo'}>
              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#0A0D12] px-2.5 py-1.5 text-xs font-semibold text-[#EAC779] hover:border-[#EAC779] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isBn ? 'লোগো আপলোড করুন' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {schoolLogoDataUrl && (
                  <div className="flex items-center gap-2">
                    <img
                      src={schoolLogoDataUrl}
                      alt={isBn ? 'প্রতিষ্ঠানের লোগো' : 'Institution Logo'}
                      className="h-8 w-8 rounded object-contain border border-[#D4A853]/30 bg-white p-0.5"
                    />
                    <button
                      type="button"
                      onClick={() => setSchoolLogoDataUrl(undefined)}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      {isBn ? 'সরান' : 'Remove'}
                    </button>
                  </div>
                )}
              </div>
            </FormField>

            <FormField compact label={isBn ? 'পরীক্ষার নির্দেশনা' : 'Examination Instructions'}>
              <Textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="!py-1.5 !px-2.5 !text-[13px]"
                placeholder={
                  isBn
                    ? 'পরীক্ষার্থীদের জন্য সাধারণ নির্দেশনাবলি...'
                    : 'General instructions for examinees...'
                }
              />
            </FormField>
          </Card>

          {/* RIGHT CARD (STEP 2): Minimal Compact Chapter-Wise Topic Selection */}
          <Card className="lg:col-span-4 p-3 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#D4A853]/20 pb-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D4A853]/40 bg-[#141822] text-[#EAC779] text-xs font-bold">
                  {isBn ? '০২' : '02'}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#F5EFE2] whitespace-nowrap leading-tight">
                    {isBn ? 'টপিক নির্বাচন' : 'Topic Selection'}
                  </h2>
                  <p className="text-[11px] text-[#9DA6B5] truncate leading-tight">
                    {getClassLabel(selectedClassOption)} →{' '}
                    {getSubjectLabel(effectiveSubject) ||
                      (isBn ? 'বিষয় নির্বাচন করুন' : 'Select Subject')}
                  </p>
                </div>
              </div>
              <div className="text-right text-[11px] tabular-nums shrink-0 whitespace-nowrap leading-tight">
                <p className="font-bold text-[#EAC779]">
                  {isBn
                    ? `${formatNum(selectedChapterIds.length)}টি অধ্যায়`
                    : `${formatNum(selectedChapterIds.length)} ${
                        selectedChapterIds.length === 1 ? 'Chapter' : 'Chapters'
                      }`}
                </p>
                <p className="text-[#9DA6B5]">
                  {isBn
                    ? `${formatNum(selectedTopicIds.length)}টি টপিক`
                    : `${formatNum(selectedTopicIds.length)} ${
                        selectedTopicIds.length === 1 ? 'Topic' : 'Topics'
                      }`}
                </p>
              </div>
            </div>

            {selectedChaptersOrdered.length === 0 ? (
              /* Compact Guided Empty State */
              <div className="rounded-xl border border-dashed border-[#D4A853]/30 bg-[#0A0D12]/80 px-3 py-4 text-center space-y-2">
                <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4A853]/35 bg-[#141822] text-[#EAC779]">
                  <ListChecks className="h-4 w-4" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="text-sm font-bold text-[#F5EFE2]">
                    {isBn ? 'অধ্যায় নির্বাচন করুন' : 'Select Chapters First'}
                  </h3>
                  <p className="text-xs text-[#9DA6B5] leading-snug">
                    {isBn
                      ? 'বাম পাশের ফর্মের "অধ্যায় নির্বাচন" অপশন থেকে এক বা একাধিক অধ্যায় বাছাই করলে সেই অধ্যায়গুলোর সব টপিক এখানে চলে আসবে।'
                      : 'Choose one or more chapters from "Select Chapters" in the form on the left to view organized topics here.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  <Button size="sm" variant="primary" onClick={openChapterPickerFromRightPanel}>
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{isBn ? 'অধ্যায় তালিকা খুলুন' : 'Open Chapter List'}</span>
                  </Button>
                  {subjectChapters.length > 0 && (
                    <Button size="sm" variant="secondary" onClick={selectAllChapters}>
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>
                        {isBn
                          ? `সব অধ্যায় যোগ করুন (${formatNum(subjectChapters.length)})`
                          : `Add All Chapters (${formatNum(subjectChapters.length)})`}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Search Topics + Global Quick Controls */}
                <div className="space-y-1.5">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      value={topicSearch}
                      onChange={(e) => setTopicSearch(e.target.value)}
                      placeholder={isBn ? 'টপিক খুঁজুন...' : 'Search topics...'}
                      className="pl-8 !min-h-[34px] !py-1 !text-[13px]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                    <span className="text-[#9DA6B5]">
                      {isBn
                        ? `নির্বাচিত অধ্যায়ের মোট ${formatNum(topicsForSelectedChapters.length)}টি টপিক`
                        : `${formatNum(topicsForSelectedChapters.length)} topics across selected chapters`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={selectAllTopicsAcrossSelectedChapters}
                        className="font-semibold text-[#EAC779] hover:underline cursor-pointer"
                      >
                        {isBn ? 'সব টপিক নির্বাচন' : 'Select All Topics'}
                      </button>
                      {selectedTopicIds.length > 0 && (
                        <>
                          <span className="text-[#8C95A4]">·</span>
                          <button
                            type="button"
                            onClick={clearAllTopics}
                            className="font-semibold text-rose-400 hover:underline cursor-pointer"
                          >
                            {isBn ? 'সব মুছুন' : 'Clear Topics'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Selected Topic Removable Chips */}
                {selectedTopicIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 rounded-lg border border-[#D4A853]/20 bg-[#0A0D12] p-2">
                    {selectedTopicIds.map((tId) => {
                      const tp = allTopicsForSubject.find((t) => t.id === tId);
                      if (!tp) return null;
                      return (
                        <button
                          key={tId}
                          type="button"
                          onClick={() => toggleTopic(tp.chapterId, tId)}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-950/50 border border-emerald-500/35 px-2 py-0.5 text-xs text-emerald-300 cursor-pointer"
                        >
                          <span>{getTopicLabel(tp)}</span>
                          <X className="h-3 w-3" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Organized Chapter-Grouped Topic Sections */}
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {selectedChaptersOrdered.map((ch) => {
                    const chAllTopics = allTopicsForSubject.filter(
                      (t) => t.chapterId === ch.id
                    );
                    const visibleTopics = topicSearchNeedle
                      ? chAllTopics.filter(
                          (t) =>
                            t.nameBn.toLowerCase().includes(topicSearchNeedle) ||
                            t.name.toLowerCase().includes(topicSearchNeedle) ||
                            ch.nameBn.toLowerCase().includes(topicSearchNeedle) ||
                            ch.name.toLowerCase().includes(topicSearchNeedle)
                        )
                      : chAllTopics;

                    if (topicSearchNeedle && visibleTopics.length === 0) {
                      return null;
                    }

                    const selectedInChapterCount = chAllTopics.filter((t) =>
                      selectedTopicIds.includes(t.id)
                    ).length;
                    const allInChapterSelected =
                      chAllTopics.length > 0 && selectedInChapterCount === chAllTopics.length;

                    return (
                      <div
                        key={ch.id}
                        className="rounded-lg border border-[#D4A853]/25 bg-[#0A0D12] overflow-hidden"
                      >
                        {/* Chapter Group Header */}
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#D4A853]/15 bg-[#121826]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="rounded bg-[#D4A853]/15 border border-[#D4A853]/35 px-1.5 py-0.5 text-[11px] font-bold text-[#EAC779] shrink-0">
                              {isBn
                                ? `অধ্যায় ${formatNum(ch.chapterNumber)}`
                                : `Ch ${formatNum(ch.chapterNumber)}`}
                            </span>
                            <h3 className="text-xs sm:text-sm font-bold text-[#F5EFE2] truncate">
                              {getChapterLabel(ch)}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-semibold text-[#9DA6B5] tabular-nums">
                              {formatNum(selectedInChapterCount)}/{formatNum(chAllTopics.length)}
                            </span>
                            {chAllTopics.length > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleAllTopicsInChapter(ch.id)}
                                className="inline-flex items-center gap-1 rounded border border-[#D4A853]/30 px-1.5 py-0.5 text-[11px] font-semibold text-[#EAC779] hover:bg-[#D4A853]/15 cursor-pointer"
                              >
                                <CheckSquare className="h-3 w-3" />
                                <span>
                                  {allInChapterSelected
                                    ? isBn
                                      ? 'বাতিল'
                                      : 'Unselect'
                                    : isBn
                                    ? 'সব টপিক'
                                    : 'All'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleChapter(ch.id)}
                              aria-label={isBn ? 'অধ্যায় সরান' : 'Remove chapter'}
                              className="rounded p-0.5 text-[#9DA6B5] hover:text-rose-400 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Organized Selectable Topics List */}
                        <div className="p-2 grid grid-cols-1 gap-1.5">
                          {visibleTopics.map((topic) => {
                            const isTopicChecked = selectedTopicIds.includes(topic.id);
                            return (
                              <button
                                key={topic.id}
                                type="button"
                                onClick={() => toggleTopic(ch.id, topic.id)}
                                className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                                  isTopicChecked
                                    ? 'border-[#F57C1F]/65 bg-[#F57C1F]/10 text-[#F5EFE2]'
                                    : 'border-[#D4A853]/15 bg-[#0E131D]/70 text-[#C2C8D3] hover:border-[#D4A853]/40 hover:text-[#F5EFE2]'
                                }`}
                              >
                                <span className="text-xs font-medium leading-snug">
                                  {getTopicLabel(topic)}
                                </span>
                                <span
                                  aria-checked={isTopicChecked}
                                  role="checkbox"
                                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-all ${
                                    isTopicChecked
                                      ? 'border-[#F57C1F] bg-[#F57C1F] text-white'
                                      : 'border-[#D4A853]/40 bg-[#141822] text-transparent'
                                  }`}
                                >
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Compact Submit Action Button */}
            <div className="border-t border-[#D4A853]/20 pt-2.5 space-y-1.5">
              <Button
                size="md"
                onClick={handleSubmitAndLoadQuestions}
                className="w-full justify-center text-sm py-2 min-h-[38px]"
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>
                  {isBn
                    ? 'সাবমিট করুন ও ওয়ার্কস্পেস খুলুন'
                    : 'Submit & Open Workspace'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Button>
              <p className="text-[11px] text-[#8C95A4] text-center leading-snug">
                {isBn
                  ? 'সাবমিট করলে নির্বাচিত অধ্যায় ও টপিক অনুযায়ী প্রশ্নব্যাংক থেকে প্রশ্ন লোড হবে।'
                  : 'Submitting will load matching questions from the question bank.'}
              </p>
            </div>
          </Card>
        </div>
      )}
      <BuiltInPapersModal
        open={builtInModalOpen}
        onClose={() => setBuiltInModalOpen(false)}
        initialClassId={selectedClass?.id}
        initialSubjectId={effectiveSubject?.id}
        initialLanguage={version}
        schoolName={schoolName}
        schoolLogoDataUrl={schoolLogoDataUrl}
      />
    </div>
  );
}
