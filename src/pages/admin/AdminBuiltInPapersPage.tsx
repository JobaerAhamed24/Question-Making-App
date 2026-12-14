import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getSubjectsForClassAndGroup } from '../../data/curriculumData';
import { toBanglaDigits } from '../../lib/bn';
import { stripHtmlToText } from '../../lib/richText';
import { platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import type {
  BuiltInQuestionPaper,
  Question,
  QuestionPaperItem,
  QuestionTypeCode,
} from '../../types/domain';

export function AdminBuiltInPapersPage() {
  const { user, revision, bumpRevision } = useAuth();
  const { pushToast } = useToast();

  const catalogue = useMemo(
    () => questionBankService.getAcademicCatalogue(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision]
  );

  // List filters
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [filterChapterId, setFilterChapterId] = useState<string>('all');
  const [filterLang, setFilterLang] = useState<'all' | 'bn' | 'en'>('all');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<BuiltInQuestionPaper | null>(null);

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [examName, setExamName] = useState('অধ্যায়ভিত্তিক মডেল টেস্ট');
  const [description, setDescription] = useState('');
  const [formClassId, setFormClassId] = useState('cls-8');
  const [formGroupId, setFormGroupId] = useState<string>('');
  const [formSubjectId, setFormSubjectId] = useState<string>('sub-8-math');
  const [formChapterIds, setFormChapterIds] = useState<string[]>([]);
  const [formLang, setFormLang] = useState<'bn' | 'en'>('bn');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [instructions, setInstructions] = useState(
    'সকল প্রশ্নের উত্তর দাও। প্রতিটি প্রশ্নের মান ডানপাশে উল্লেখ করা হয়েছে।'
  );
  const [tagsInput, setTagsInput] = useState('বোর্ড স্ট্যান্ডার্ড, অধ্যায়ভিত্তিক');
  const [isPublished, setIsPublished] = useState(true);
  const [items, setItems] = useState<QuestionPaperItem[]>([]);

  // Question picker / quick custom question inside editor
  const [questionAddTab, setQuestionAddTab] = useState<'bank' | 'custom'>('bank');
  const [bankSearch, setBankSearch] = useState('');
  const [bankIncludeAllChapters, setBankIncludeAllChapters] = useState(false);

  // Quick custom question fields
  const [customType, setCustomType] = useState<QuestionTypeCode>('mcq');
  const [customPrompt, setCustomPrompt] = useState('');
  const [customStimulus, setCustomStimulus] = useState('');
  const [customMarks, setCustomMarks] = useState('1');
  const [customOptA, setCustomOptA] = useState('');
  const [customOptB, setCustomOptB] = useState('');
  const [customOptC, setCustomOptC] = useState('');
  const [customOptD, setCustomOptD] = useState('');
  const [customCorrectIdx, setCustomCorrectIdx] = useState(0);
  const [customAnswerText, setCustomAnswerText] = useState('');

  const sortedClasses = useMemo(
    () =>
      catalogue.classes
        .filter((c) => c.isActive)
        .slice()
        .sort((a, b) => a.levelOrder - b.levelOrder),
    [catalogue.classes]
  );

  // Filter dropdown helpers
  const filterClassObj = useMemo(
    () => (filterClassId !== 'all' ? sortedClasses.find((c) => c.id === filterClassId) : undefined),
    [sortedClasses, filterClassId]
  );
  const filterSubjects = useMemo(() => {
    if (!filterClassObj) return catalogue.subjects.filter((s) => s.isActive);
    return getSubjectsForClassAndGroup(catalogue.subjects, filterClassObj, null, false);
  }, [catalogue.subjects, filterClassObj]);
  const filterSubjectObj = useMemo(
    () => (filterSubjectId !== 'all' ? catalogue.subjects.find((s) => s.id === filterSubjectId) : undefined),
    [catalogue.subjects, filterSubjectId]
  );
  const filterChapters = useMemo(
    () => (filterSubjectObj ? platformService.getMergedChaptersForSubject(filterSubjectObj) : []),
    [filterSubjectObj]
  );

  // Form dropdown helpers
  const formClassObj = useMemo(
    () => sortedClasses.find((c) => c.id === formClassId) || sortedClasses[0],
    [sortedClasses, formClassId]
  );
  const formGroups = useMemo(
    () => (formClassObj?.hasGroups ? catalogue.groups.filter((g) => g.classId === formClassObj.id) : []),
    [catalogue.groups, formClassObj]
  );
  const effectiveFormGroupId = formGroups.some((g) => g.id === formGroupId)
    ? formGroupId
    : formGroups[0]?.id || '';
  const formSubjects = useMemo(
    () =>
      formClassObj
        ? getSubjectsForClassAndGroup(
            catalogue.subjects,
            formClassObj,
            formClassObj.hasGroups ? effectiveFormGroupId : null,
            false
          )
        : [],
    [catalogue.subjects, formClassObj, effectiveFormGroupId]
  );
  const effectiveFormSubject = useMemo(
    () => formSubjects.find((s) => s.id === formSubjectId) || formSubjects[0],
    [formSubjects, formSubjectId]
  );
  const formSubjectChapters = useMemo(
    () => (effectiveFormSubject ? platformService.getMergedChaptersForSubject(effectiveFormSubject) : []),
    [effectiveFormSubject]
  );

  const builtInList = useMemo(() => {
    return platformService.queryBuiltInPapers({
      classId: filterClassId !== 'all' ? filterClassId : undefined,
      subjectId: filterSubjectId !== 'all' ? filterSubjectId : undefined,
      chapterIds: filterChapterId !== 'all' ? [filterChapterId] : undefined,
      language: filterLang,
      search,
      includeUnpublished: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterClassId, filterSubjectId, filterChapterId, filterLang, search, revision]);

  // Bank questions matching form Class + Subject + (optional Chapters)
  const bankQuestions = useMemo(() => {
    if (!formClassObj || !effectiveFormSubject) return [];
    return platformService.queryWorkspaceQuestions(user, {
      domain: 'academic',
      language: formLang,
      sources: ['platform'],
      classId: formClassObj.id,
      groupId: effectiveFormGroupId || undefined,
      subjectId: effectiveFormSubject.id,
      chapterIds: bankIncludeAllChapters ? [] : formChapterIds,
      topicIds: [],
      institutionIds: [],
      admissionTopicIds: [],
      difficulties: [],
      questionTypes: [],
      boards: [],
      years: [],
      answerFilter: 'all',
      usageFilter: 'all',
      sortBy: 'default',
      search: bankSearch,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    formClassObj,
    effectiveFormGroupId,
    effectiveFormSubject,
    formChapterIds,
    formLang,
    bankIncludeAllChapters,
    bankSearch,
    revision,
  ]);

  const getClassName = (cId: string) =>
    catalogue.classes.find((c) => c.id === cId)?.nameBn || cId;

  const getSubjectName = (sId: string) => {
    const clean = sId.replace('sub-c', 'sub-');
    return catalogue.subjects.find((s) => s.id === sId || s.id === clean)?.nameBn || sId;
  };

  const getChapterTitles = (bp: BuiltInQuestionPaper) => {
    const clean = bp.subjectId.replace('sub-c', 'sub-');
    const sub = catalogue.subjects.find((s) => s.id === bp.subjectId || s.id === clean);
    const merged = sub ? platformService.getMergedChaptersForSubject(sub) : catalogue.chapters;
    return bp.chapterIds.map((chId) => {
      const ch = merged.find((c) => c.id === chId) || catalogue.chapters.find((c) => c.id === chId);
      return ch ? `অধ্যায় ${toBanglaDigits(ch.chapterNumber)}: ${ch.nameBn}` : chId;
    });
  };

  const openNewModal = () => {
    setEditingId(null);
    setTitle('');
    setExamName('অধ্যায়ভিত্তিক মডেল টেস্ট');
    setDescription('');
    setFormClassId(filterClassId !== 'all' ? filterClassId : 'cls-8');
    setFormGroupId('');
    setFormSubjectId(filterSubjectId !== 'all' ? filterSubjectId : 'sub-8-math');
    setFormChapterIds(filterChapterId !== 'all' ? [filterChapterId] : []);
    setFormLang('bn');
    setDurationMinutes('45');
    setInstructions('সকল প্রশ্নের উত্তর দাও। প্রতিটি প্রশ্নের মান ডানপাশে উল্লেখ করা হয়েছে।');
    setTagsInput('বোর্ড স্ট্যান্ডার্ড, অধ্যায়ভিত্তিক');
    setIsPublished(true);
    setItems([]);
    setQuestionAddTab('bank');
    setBankSearch('');
    setBankIncludeAllChapters(false);
    setEditorOpen(true);
  };

  const openEditModal = (bp: BuiltInQuestionPaper) => {
    setEditingId(bp.id);
    setTitle(bp.title);
    setExamName(bp.examName);
    setDescription(bp.description || '');
    setFormClassId(bp.classId);
    setFormGroupId(bp.groupId || '');
    setFormSubjectId(bp.subjectId.replace('sub-c', 'sub-'));
    setFormChapterIds(bp.chapterIds || []);
    setFormLang(bp.language);
    setDurationMinutes(String(bp.durationMinutes || 45));
    setInstructions(bp.instructions || '');
    setTagsInput((bp.tags || []).join(', '));
    setIsPublished(bp.isPublished);
    setItems(bp.items.map((it) => structuredClone(it)));
    setQuestionAddTab('bank');
    setBankSearch('');
    setBankIncludeAllChapters(false);
    setEditorOpen(true);
  };

  const toggleFormChapter = (chId: string) => {
    setFormChapterIds((prev) =>
      prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
    );
  };

  const handleAddFromBank = (q: Question) => {
    if (items.some((it) => it.sourceQuestionId === q.id)) {
      return;
    }
    const newItem = platformService.buildPaperItemFromQuestion(q, items.length);
    setItems((prev) => [...prev, newItem]);
  };

  const handleAddAllBankQuestions = () => {
    const existingIds = new Set(items.map((it) => it.sourceQuestionId));
    const toAdd = bankQuestions
      .filter((q) => !existingIds.has(q.id))
      .map((q, idx) => platformService.buildPaperItemFromQuestion(q, items.length + idx));
    if (toAdd.length === 0) {
      return;
    }
    setItems((prev) => [...prev, ...toAdd]);
  };

  const handleAddCustomQuestion = () => {
    if (!customPrompt.trim()) {
      pushToast({ title: 'প্রশ্নের বিবরণ লিখুন', variant: 'error' });
      return;
    }
    const subId = effectiveFormSubject?.id || formSubjectId;
    const chId = formChapterIds[0] || formSubjectChapters[0]?.id || 'ch-custom';
    const marksNum = Math.max(1, Number(customMarks) || 1);
    const labels = formLang === 'en' ? ['A', 'B', 'C', 'D'] : ['ক', 'খ', 'গ', 'ঘ'];
    const optTexts = [customOptA, customOptB, customOptC, customOptD];
    const options =
      customType === 'mcq'
        ? labels.map((lbl, idx) => ({
            id: `opt-${idx + 1}`,
            label: lbl,
            text: optTexts[idx]?.trim() || `${lbl}`,
            isCorrect: idx === customCorrectIdx,
          }))
        : undefined;

    // Also store in extraQuestions so it stays reusable in the database by Class, Subject & Chapter
    const savedQ = platformService.upsertExtraQuestion(
      {
        domain: 'academic',
        classId: formClassObj?.id || formClassId,
        groupId: effectiveFormGroupId || null,
        subjectId: subId,
        chapterId: chId,
        questionTypeCode: customType,
        language: formLang,
        difficulty: 'medium',
        marks: marksNum,
        status: 'published',
        approvalStatus: 'approved',
        prompt: customPrompt.trim(),
        stimulus: customStimulus.trim() || undefined,
        options,
        correctAnswerText:
          customType === 'mcq'
            ? `${labels[customCorrectIdx]}) ${optTexts[customCorrectIdx]?.trim() || ''}`
            : customAnswerText.trim() || undefined,
      },
      user?.fullName || 'অ্যাডমিন'
    );

    const newItem = platformService.buildPaperItemFromQuestion(savedQ, items.length);
    setItems((prev) => [...prev, newItem]);
    setCustomPrompt('');
    setCustomStimulus('');
    setCustomOptA('');
    setCustomOptB('');
    setCustomOptC('');
    setCustomOptD('');
    setCustomAnswerText('');
    bumpRevision();
  };

  const moveItem = (idx: number, dir: 'up' | 'down') => {
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((it, i) => ({ ...it, orderIndex: i }));
    });
  };

  const handleSaveBuiltInPaper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast({ title: 'প্রশ্নপত্রের শিরোনাম লিখুন', variant: 'error' });
      return;
    }
    if (!effectiveFormSubject) {
      pushToast({ title: 'বিষয় নির্বাচন করুন', variant: 'error' });
      return;
    }
    if (items.length === 0) {
      pushToast({
        title: 'কমপক্ষে একটি প্রশ্ন যোগ করুন',
        description: 'প্রশ্নব্যাংক থেকে বাছাই করুন অথবা নতুন প্রশ্ন তৈরি করুন।',
        variant: 'error',
      });
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    platformService.upsertBuiltInPaper(
      {
        id: editingId || undefined,
        title: title.trim(),
        examName: examName.trim() || 'মডেল টেস্ট',
        description: description.trim() || undefined,
        classId: formClassObj?.id || formClassId,
        groupId: effectiveFormGroupId || null,
        subjectId: effectiveFormSubject.id,
        chapterIds: formChapterIds,
        language: formLang,
        durationMinutes: Math.max(5, Number(durationMinutes) || 45),
        instructions: instructions.trim() || 'সকল প্রশ্নের উত্তর দাও।',
        tags,
        items: items.map((it, i) => ({ ...it, orderIndex: i })),
        isPublished,
      },
      user?.fullName || 'অ্যাডমিন'
    );

    bumpRevision();
    setEditorOpen(false);
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-5 font-bangla">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5EFE2] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#EAC779]" />
            <span>বিল্ট-ইন প্রশ্নপত্র ডাটাবেস</span>
          </h1>
          <p className="text-sm text-[#9DA6B5] mt-0.5">
            ক্লাস, বিষয় ও অধ্যায় অনুযায়ী রেডি প্রশ্নপত্র তৈরি করে রাখুন — বিল্ডারে "বিল্ট-ইন প্রশ্ন" বাটনে ক্লিক করলেই কার্ড আকারে দেখাবে।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/academic"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#121824] px-3.5 py-2 text-xs font-semibold text-[#EAC779] hover:border-[#EAC779]"
          >
            <Layers className="h-4 w-4" />
            <span>একাডেমিক বিল্ডারে দেখুন</span>
          </Link>
          <Button onClick={openNewModal}>
            <Plus className="h-4 w-4" />
            <span>নতুন বিল্ট-ইন প্রশ্নপত্র যোগ করুন</span>
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <FormField compact label="শ্রেণি">
            <Select
              value={filterClassId}
              onChange={(e) => {
                setFilterClassId(e.target.value);
                setFilterSubjectId('all');
                setFilterChapterId('all');
              }}
              className="!min-h-[36px] !py-1 !text-xs"
            >
              <option value="all">সব শ্রেণি</option>
              {sortedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBn}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField compact label="বিষয়">
            <Select
              value={filterSubjectId}
              onChange={(e) => {
                setFilterSubjectId(e.target.value);
                setFilterChapterId('all');
              }}
              className="!min-h-[36px] !py-1 !text-xs"
            >
              <option value="all">সব বিষয়</option>
              {filterSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField compact label="অধ্যায়">
            <Select
              value={filterChapterId}
              onChange={(e) => setFilterChapterId(e.target.value)}
              disabled={filterChapters.length === 0}
              className="!min-h-[36px] !py-1 !text-xs"
            >
              <option value="all">সব অধ্যায়</option>
              {filterChapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  অধ্যায় {toBanglaDigits(ch.chapterNumber)}: {ch.nameBn}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField compact label="ভার্সন">
            <Select
              value={filterLang}
              onChange={(e) => setFilterLang(e.target.value as 'all' | 'bn' | 'en')}
              className="!min-h-[36px] !py-1 !text-xs"
            >
              <option value="all">সব ভার্সন</option>
              <option value="bn">বাংলা ভার্সন</option>
              <option value="en">English Version</option>
            </Select>
          </FormField>

          <FormField compact label="অনুসন্ধান">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="শিরোনাম বা ট্যাগ..."
                className="pl-8 !min-h-[36px] !py-1 !text-xs"
              />
            </div>
          </FormField>
        </div>
      </Card>

      {/* Cards Grid */}
      {builtInList.length === 0 ? (
        <EmptyState
          title="কোনো বিল্ট-ইন প্রশ্নপত্র পাওয়া যায়নি"
          description="নির্বাচিত শ্রেণি ও অধ্যায়ের জন্য নতুন বিল্ট-ইন প্রশ্নপত্র তৈরি করুন।"
          action={
            <Button onClick={openNewModal}>
              <Plus className="h-4 w-4" />
              <span>নতুন বিল্ট-ইন প্রশ্নপত্র তৈরি করুন</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {builtInList.map((bp) => {
            const totalMarks = bp.items.reduce((sum, it) => sum + (it.customMarks || 0), 0);
            const chTitles = getChapterTitles(bp);
            return (
              <Card key={bp.id} className="p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-[#D4A853]/15 border border-[#D4A853]/35 px-2 py-0.5 font-bold text-[#EAC779]">
                        {getClassName(bp.classId)}
                      </span>
                      <span className="rounded bg-sky-950/70 border border-sky-500/35 px-2 py-0.5 font-semibold text-sky-200">
                        {getSubjectName(bp.subjectId)}
                      </span>
                      <span className="rounded bg-white/5 border border-white/15 px-2 py-0.5 text-slate-200">
                        {bp.language === 'en' ? 'English' : 'বাংলা'}
                      </span>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        bp.isPublished
                          ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {bp.isPublished ? 'প্রকাশিত' : 'গোপন'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#F5EFE2] leading-snug">{bp.title}</h3>
                    <p className="text-xs text-[#F57C1F] font-semibold mt-0.5">{bp.examName}</p>
                  </div>

                  {bp.description && (
                    <p className="text-xs text-[#9DA6B5] line-clamp-2">{bp.description}</p>
                  )}

                  {chTitles.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {chTitles.map((t) => (
                        <span
                          key={t}
                          className="rounded bg-[#0A0D12] border border-[#D4A853]/20 px-2 py-0.5 text-[11px] text-[#CBD5E1]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5 text-[#EAC779]" />
                      {toBanglaDigits(bp.items.length)}টি প্রশ্ন
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                      মান: {toBanglaDigits(totalMarks)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-sky-400" />
                      {toBanglaDigits(bp.durationMinutes)} মি.
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => openEditModal(bp)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>সম্পাদনা</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        platformService.toggleBuiltInPaperPublish(bp.id, user.fullName);
                        bumpRevision();
                      }}
                      title={bp.isPublished ? 'লুকান' : 'প্রকাশ করুন'}
                      className="rounded-lg border border-slate-700 bg-[#121824] p-2 text-slate-300 hover:text-white cursor-pointer"
                    >
                      {bp.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(bp)}
                      title="মুছে ফেলুন"
                      className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-2 text-rose-300 hover:bg-rose-800/60 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        maxWidth="max-w-5xl"
        title={editingId ? 'বিল্ট-ইন প্রশ্নপত্র সম্পাদনা' : 'নতুন বিল্ট-ইন প্রশ্নপত্র তৈরি করুন'}
        description="শ্রেণি, বিষয় ও অধ্যায় নির্বাচন করে ডাটাবেসে বিল্ট-ইন প্রশ্নপত্র সংরক্ষণ করুন।"
      >
        <form onSubmit={handleSaveBuiltInPaper} className="space-y-4 font-bangla">
          {/* Basic Info & Curriculum Mapping */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <FormField compact label="শ্রেণি" required>
              <Select
                value={formClassObj?.id || formClassId}
                onChange={(e) => {
                  setFormClassId(e.target.value);
                  setFormGroupId('');
                  setFormChapterIds([]);
                }}
                className="!min-h-[36px] !py-1 !text-xs"
              >
                {sortedClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBn}
                  </option>
                ))}
              </Select>
            </FormField>

            {formClassObj?.hasGroups && (
              <FormField compact label="বিভাগ" required>
                <Select
                  value={effectiveFormGroupId}
                  onChange={(e) => {
                    setFormGroupId(e.target.value);
                    setFormChapterIds([]);
                  }}
                  className="!min-h-[36px] !py-1 !text-xs"
                >
                  {formGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nameBn}
                    </option>
                  ))}
                </Select>
              </FormField>
            )}

            <FormField compact label="বিষয়" required>
              <Select
                value={effectiveFormSubject?.id || ''}
                onChange={(e) => {
                  setFormSubjectId(e.target.value);
                  setFormChapterIds([]);
                }}
                className="!min-h-[36px] !py-1 !text-xs"
              >
                {formSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField compact label="ভার্সন / ভাষা" required>
              <Select
                value={formLang}
                onChange={(e) => setFormLang(e.target.value as 'bn' | 'en')}
                className="!min-h-[36px] !py-1 !text-xs"
              >
                <option value="bn">বাংলা ভার্সন</option>
                <option value="en">English Version</option>
              </Select>
            </FormField>
          </div>

          {/* Multi-Chapter Checkboxes */}
          <div className="rounded-xl border border-[#D4A853]/25 bg-[#090C12] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#EAC779]">
                অধ্যায় / চ্যাপ্টার নির্বাচন করুন ({toBanglaDigits(formChapterIds.length)}টি নির্বাচিত)
              </span>
              {formSubjectChapters.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFormChapterIds(
                      formChapterIds.length === formSubjectChapters.length
                        ? []
                        : formSubjectChapters.map((c) => c.id)
                    )
                  }
                  className="text-xs text-[#F57C1F] hover:underline font-semibold cursor-pointer"
                >
                  {formChapterIds.length === formSubjectChapters.length ? 'সব বাতিল' : 'সব অধ্যায়'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {formSubjectChapters.map((ch) => {
                const active = formChapterIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleFormChapter(ch.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#F57C1F] bg-[#F57C1F]/15 text-[#F5EFE2]'
                        : 'border-slate-700 bg-[#111622] text-slate-300 hover:border-[#D4A853]/50'
                    }`}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded flex items-center justify-center border ${
                        active
                          ? 'bg-[#F57C1F] border-[#F57C1F] text-white'
                          : 'border-slate-500 text-transparent'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                    <span>
                      অধ্যায় {toBanglaDigits(ch.chapterNumber)}: {ch.nameBn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField compact label="প্রশ্নপত্রের শিরোনাম" required className="sm:col-span-2">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: অষ্টম শ্রেণি গণিত — অধ্যায় ৪ মডেল টেস্ট"
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>

            <FormField compact label="পরীক্ষার নাম">
              <Input
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="যেমন: অধ্যায়ভিত্তিক মডেল টেস্ট"
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField compact label="সময় (মিনিট)">
              <Input
                type="number"
                min={5}
                max={300}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>
            <FormField compact label="ট্যাগ (কমা দিয়ে)" className="sm:col-span-2">
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="বোর্ড স্ট্যান্ডার্ড, MCQ + CQ"
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField compact label="সংক্ষিপ্ত বিবরণ">
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="কার্ডে প্রদর্শিত বিবরণ..."
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>
            <FormField compact label="পরীক্ষার নির্দেশনা">
              <Input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="!min-h-[36px] !py-1 !text-xs"
              />
            </FormField>
          </div>

          {/* Question Selector + Selected List Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Left: Pick from Database OR Quick Create */}
            <div className="rounded-xl border border-[#D4A853]/25 bg-[#090C12] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="inline-flex rounded-lg bg-[#121722] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setQuestionAddTab('bank')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      questionAddTab === 'bank'
                        ? 'bg-[#F57C1F] text-white'
                        : 'text-[#9DA6B5] hover:text-white'
                    }`}
                  >
                    ডাটাবেস প্রশ্ন ({toBanglaDigits(bankQuestions.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestionAddTab('custom')}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      questionAddTab === 'custom'
                        ? 'bg-[#F57C1F] text-white'
                        : 'text-[#9DA6B5] hover:text-white'
                    }`}
                  >
                    + নতুন প্রশ্ন লিখুন
                  </button>
                </div>
                {questionAddTab === 'bank' && bankQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddAllBankQuestions}
                    className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                  >
                    + সব যোগ করুন
                  </button>
                )}
              </div>

              {questionAddTab === 'bank' ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <Input
                        value={bankSearch}
                        onChange={(e) => setBankSearch(e.target.value)}
                        placeholder="প্রশ্ন খুঁজুন..."
                        className="pl-8 !min-h-[32px] !py-1 !text-xs"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bankIncludeAllChapters}
                        onChange={(e) => setBankIncludeAllChapters(e.target.checked)}
                        className="accent-[#F57C1F]"
                      />
                      <span>সব অধ্যায়</span>
                    </label>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {bankQuestions.length === 0 ? (
                      <p className="text-xs text-[#9DA6B5] text-center py-6">
                        নির্বাচিত শ্রেণি/বিষয়/অধ্যায়ে কোনো প্রশ্ন পাওয়া যায়নি। পাশে "+ নতুন প্রশ্ন লিখুন" ট্যাব থেকে সরাসরি যোগ করতে পারেন।
                      </p>
                    ) : (
                      bankQuestions.map((q) => {
                        const already = items.some((it) => it.sourceQuestionId === q.id);
                        return (
                          <div
                            key={q.id}
                            className="rounded-lg border border-slate-700/80 bg-[#111622] p-2 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[10px] text-[#EAC779] font-bold">
                                <span>{q.questionTypeCode.toUpperCase()}</span>
                                <span>·</span>
                                <span>মান: {toBanglaDigits(q.marks)}</span>
                              </div>
                              <p className="text-xs text-[#F5EFE2] line-clamp-2 mt-0.5">
                                {stripHtmlToText(q.prompt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddFromBank(q)}
                              disabled={already}
                              className={`shrink-0 rounded px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                already
                                  ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-[#00A859] hover:bg-[#008F4B] text-white'
                              }`}
                            >
                              {already ? 'যুক্ত' : '+ যোগ'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={customType}
                      onChange={(e) => setCustomType(e.target.value as QuestionTypeCode)}
                      className="!min-h-[32px] !py-1 !text-xs"
                    >
                      <option value="mcq">MCQ (বহুনির্বাচনি)</option>
                      <option value="short">সংক্ষিপ্ত প্রশ্ন</option>
                      <option value="math">গাণিতিক সমস্যা</option>
                      <option value="broad">বড় / রচনামূলক</option>
                    </Select>
                    <Input
                      type="number"
                      min={1}
                      value={customMarks}
                      onChange={(e) => setCustomMarks(e.target.value)}
                      placeholder="মান"
                      className="!min-h-[32px] !py-1 !text-xs"
                    />
                  </div>
                  <Textarea
                    rows={2}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="প্রশ্নের মূল লেখা লিখুন..."
                    className="!py-1.5 !text-xs"
                  />
                  {customType === 'mcq' ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { val: customOptA, set: setCustomOptA, idx: 0, lbl: 'ক / A' },
                        { val: customOptB, set: setCustomOptB, idx: 1, lbl: 'খ / B' },
                        { val: customOptC, set: setCustomOptC, idx: 2, lbl: 'গ / C' },
                        { val: customOptD, set: setCustomOptD, idx: 3, lbl: 'ঘ / D' },
                      ].map((opt) => (
                        <div key={opt.idx} className="flex items-center gap-1">
                          <input
                            type="radio"
                            name="customCorrect"
                            checked={customCorrectIdx === opt.idx}
                            onChange={() => setCustomCorrectIdx(opt.idx)}
                            title="সঠিক উত্তর"
                            className="accent-[#00A859]"
                          />
                          <Input
                            value={opt.val}
                            onChange={(e) => opt.set(e.target.value)}
                            placeholder={`অপশন ${opt.lbl}`}
                            className="!min-h-[30px] !py-0.5 !text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Input
                      value={customAnswerText}
                      onChange={(e) => setCustomAnswerText(e.target.value)}
                      placeholder="উত্তর (ঐচ্ছিক)"
                      className="!min-h-[32px] !py-1 !text-xs"
                    />
                  )}
                  <Button type="button" size="sm" onClick={handleAddCustomQuestion} className="w-full">
                    <Plus className="h-3.5 w-3.5" />
                    <span>প্রশ্নটি ডাটাবেস ও বিল্ট-ইন সেটে যুক্ত করুন</span>
                  </Button>
                </div>
              )}
            </div>

            {/* Right: Selected Questions inside this Built-in Paper */}
            <div className="rounded-xl border border-[#D4A853]/25 bg-[#090C12] p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/10 pb-2 text-xs">
                <span className="font-bold text-[#F5EFE2]">
                  নির্বাচিত প্রশ্নসমূহ ({toBanglaDigits(items.length)}টি)
                </span>
                <span className="font-bold text-emerald-400">
                  মোট মান: {toBanglaDigits(items.reduce((s, it) => s + (it.customMarks || 0), 0))}
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {items.length === 0 ? (
                  <p className="text-xs text-[#9DA6B5] text-center py-8">
                    বাম পাশ থেকে প্রশ্ন যোগ করুন।
                  </p>
                ) : (
                  items.map((it, idx) => (
                    <div
                      key={it.id}
                      className="rounded-lg border border-slate-700/80 bg-[#111622] p-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#EAC779]">
                          <span>#{toBanglaDigits(idx + 1)}</span>
                          <span className="text-slate-400">
                            ({it.snapshot.questionTypeCode.toUpperCase()})
                          </span>
                        </div>
                        <p className="text-xs text-[#F5EFE2] line-clamp-2 mt-0.5">
                          {stripHtmlToText(it.snapshot.prompt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Input
                          type="number"
                          min={1}
                          value={it.customMarks}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setItems((prev) =>
                              prev.map((row) =>
                                row.id === it.id ? { ...row, customMarks: val } : row
                              )
                            );
                          }}
                          className="!w-12 !min-h-[28px] !py-0.5 !px-1.5 !text-xs text-center"
                          title="মান"
                        />
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 'up')}
                          disabled={idx === 0}
                          className="rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 'down')}
                          disabled={idx === items.length - 1}
                          className="rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((row) => row.id !== it.id))
                          }
                          className="rounded border border-rose-500/40 p-1 text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <label className="inline-flex items-center gap-2 text-xs text-[#F5EFE2] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="accent-[#00A859]"
              />
              <span>বিল্ডারে "বিল্ট-ইন প্রশ্ন" কার্ডে প্রকাশিত রাখুন</span>
            </label>

            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditorOpen(false)}>
                বাতিল
              </Button>
              <Button type="submit">
                <Save className="h-4 w-4" />
                <span>{editingId ? 'পরিবর্তন সংরক্ষণ করুন' : 'বিল্ট-ইন প্রশ্নপত্র সংরক্ষণ করুন'}</span>
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            platformService.deleteBuiltInPaper(deleteTarget.id, user.fullName);
            bumpRevision();
          }
          setDeleteTarget(null);
        }}
        title="বিল্ট-ইন প্রশ্নপত্র মুছে ফেলবেন?"
        message={
          deleteTarget
            ? `"${deleteTarget.title}" স্থায়ীভাবে মুছে ফেলা হবে।`
            : ''
        }
        confirmLabel="মুছে ফেলুন"
        danger
      />
    </div>
  );
}
