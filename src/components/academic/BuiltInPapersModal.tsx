import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Button, Input, Modal, Select } from '../ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { getSubjectsForClassAndGroup } from '../../data/curriculumData';
import { toBanglaDigits } from '../../lib/bn';
import { stripHtmlToText } from '../../lib/richText';
import { platformService } from '../../services/platformService';
import { questionBankService } from '../../services/questionBankService';
import type { BuiltInQuestionPaper } from '../../types/domain';

interface BuiltInPapersModalProps {
  open: boolean;
  onClose: () => void;
  initialClassId?: string;
  initialSubjectId?: string;
  initialLanguage?: 'bn' | 'en';
  schoolName?: string;
  schoolLogoDataUrl?: string;
}

export function BuiltInPapersModal({
  open,
  onClose,
  initialClassId,
  initialSubjectId,
  initialLanguage = 'bn',
  schoolName,
  schoolLogoDataUrl,
}: BuiltInPapersModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const catalogue = questionBankService.getAcademicCatalogue();
  const isBnUi = initialLanguage === 'bn';

  const [filterClassId, setFilterClassId] = useState<string>(initialClassId || 'all');
  const [filterSubjectId, setFilterSubjectId] = useState<string>(initialSubjectId || 'all');
  const [filterChapterId, setFilterChapterId] = useState<string>('all');
  const [filterLang, setFilterLang] = useState<'all' | 'bn' | 'en'>(initialLanguage);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPaper, setPreviewPaper] = useState<BuiltInQuestionPaper | null>(null);

  // Sync modal defaults whenever opened with fresh builder selections
  useEffect(() => {
    if (!open) return;
    setFilterClassId(initialClassId || 'all');
    setFilterSubjectId(initialSubjectId || 'all');
    setFilterChapterId('all');
    setFilterLang(initialLanguage);
    setSearchQuery('');
    setPreviewPaper(null);
  }, [open, initialClassId, initialSubjectId, initialLanguage]);

  const sortedClasses = useMemo(
    () =>
      catalogue.classes
        .filter((c) => c.isActive)
        .slice()
        .sort((a, b) => a.levelOrder - b.levelOrder),
    [catalogue.classes]
  );

  const selectedClassObj = useMemo(
    () => (filterClassId !== 'all' ? sortedClasses.find((c) => c.id === filterClassId) : undefined),
    [sortedClasses, filterClassId]
  );

  const subjectOptions = useMemo(() => {
    if (!selectedClassObj) return catalogue.subjects.filter((s) => s.isActive);
    return getSubjectsForClassAndGroup(catalogue.subjects, selectedClassObj, null, false);
  }, [catalogue.subjects, selectedClassObj]);

  const selectedSubjectObj = useMemo(
    () => (filterSubjectId !== 'all' ? catalogue.subjects.find((s) => s.id === filterSubjectId) : undefined),
    [catalogue.subjects, filterSubjectId]
  );

  const chapterOptions = useMemo(() => {
    if (!selectedSubjectObj) return [];
    return platformService.getMergedChaptersForSubject(selectedSubjectObj);
  }, [selectedSubjectObj]);

  const matchingPapers = useMemo(() => {
    return platformService.queryBuiltInPapers({
      classId: filterClassId !== 'all' ? filterClassId : undefined,
      subjectId: filterSubjectId !== 'all' ? filterSubjectId : undefined,
      chapterIds: filterChapterId !== 'all' ? [filterChapterId] : undefined,
      language: filterLang,
      search: searchQuery,
    });
  }, [filterClassId, filterSubjectId, filterChapterId, filterLang, searchQuery]);

  const getClassName = (cId: string) => {
    const cls = catalogue.classes.find((c) => c.id === cId);
    if (!cls) return cId;
    return isBnUi ? cls.nameBn || cls.name : cls.name || cls.nameBn;
  };

  const getSubjectName = (sId: string) => {
    const clean = sId.replace('sub-c', 'sub-');
    const sub = catalogue.subjects.find((s) => s.id === sId || s.id === clean);
    if (!sub) return sId;
    return isBnUi ? sub.nameBn || sub.name : sub.name || sub.nameBn;
  };

  const getChapterTitles = (bp: BuiltInQuestionPaper) => {
    const cleanSubId = bp.subjectId.replace('sub-c', 'sub-');
    const sub = catalogue.subjects.find((s) => s.id === bp.subjectId || s.id === cleanSubId);
    const merged = sub ? platformService.getMergedChaptersForSubject(sub) : catalogue.chapters;
    return bp.chapterIds.map((chId) => {
      const ch = merged.find((c) => c.id === chId) || catalogue.chapters.find((c) => c.id === chId);
      if (!ch) return chId;
      return bp.language === 'en'
        ? `Ch ${ch.chapterNumber}: ${ch.name}`
        : `অধ্যায় ${toBanglaDigits(ch.chapterNumber)}: ${ch.nameBn}`;
    });
  };

  const handleUseBuiltInPaper = (bp: BuiltInQuestionPaper) => {
    const created = platformService.createPaperFromBuiltIn(bp, {
      userId: user?.id || 'guest',
      schoolName,
      schoolLogoDataUrl,
      classLabel: getClassName(bp.classId),
      subjectLabel: getSubjectName(bp.subjectId),
    });
    onClose();
    navigate(`/paper-editor/${created.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-5xl"
      title={
        isBnUi
          ? 'বিল্ট-ইন তৈরি প্রশ্নপত্র (ক্লাস, বিষয় ও অধ্যায় অনুযায়ী)'
          : 'Built-in Question Papers (By Class, Subject & Chapter)'
      }
      description={
        isBnUi
          ? 'পূর্ব-সংরক্ষিত প্রশ্নপত্রের কার্ড থেকে সরাসরি প্রশ্নপত্র নির্বাচন করে এডিট ও প্রিন্ট করুন।'
          : 'Pick any pre-built question paper card to immediately customize, export PDF, or print.'
      }
    >
      <div className="space-y-4 font-bangla">
        {/* Compact Filter Bar */}
        <div className="rounded-xl border border-[#D4A853]/25 bg-[#090C12] p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#9DA6B5] mb-1">শ্রেণি</label>
            <Select
              value={filterClassId}
              onChange={(e) => {
                setFilterClassId(e.target.value);
                setFilterSubjectId('all');
                setFilterChapterId('all');
              }}
              className="!min-h-[34px] !py-1 !text-xs"
            >
              <option value="all">সব শ্রেণি</option>
              {sortedClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.nameBn}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9DA6B5] mb-1">বিষয়</label>
            <Select
              value={filterSubjectId}
              onChange={(e) => {
                setFilterSubjectId(e.target.value);
                setFilterChapterId('all');
              }}
              className="!min-h-[34px] !py-1 !text-xs"
            >
              <option value="all">সব বিষয়</option>
              {subjectOptions.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.nameBn}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9DA6B5] mb-1">অধ্যায়</label>
            <Select
              value={filterChapterId}
              onChange={(e) => setFilterChapterId(e.target.value)}
              disabled={chapterOptions.length === 0}
              className="!min-h-[34px] !py-1 !text-xs"
            >
              <option value="all">সব অধ্যায়</option>
              {chapterOptions.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  অধ্যায় {toBanglaDigits(ch.chapterNumber)}: {ch.nameBn}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9DA6B5] mb-1">ভার্সন / ভাষা</label>
            <Select
              value={filterLang}
              onChange={(e) => setFilterLang(e.target.value as 'all' | 'bn' | 'en')}
              className="!min-h-[34px] !py-1 !text-xs"
            >
              <option value="all">বাংলা ও English</option>
              <option value="bn">বাংলা ভার্সন</option>
              <option value="en">English Version</option>
            </Select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9DA6B5] mb-1">খুঁজুন</label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#8C95A4] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="শিরোনাম বা ট্যাগ..."
                className="pl-8 !min-h-[34px] !py-1 !text-xs"
              />
            </div>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#CBD5E1]">
            <Sparkles className="h-4 w-4 text-[#EAC779]" />
            <span>
              মোট <strong className="text-[#EAC779]">{toBanglaDigits(matchingPapers.length)}</strong>টি
              বিল্ট-ইন প্রশ্নপত্র পাওয়া গেছে
            </span>
            {(filterClassId !== 'all' || filterSubjectId !== 'all' || filterChapterId !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setFilterClassId('all');
                  setFilterSubjectId('all');
                  setFilterChapterId('all');
                  setFilterLang('all');
                  setSearchQuery('');
                }}
                className="ml-1 text-[#F57C1F] hover:underline font-semibold cursor-pointer"
              >
                (সবগুলো দেখুন)
              </button>
            )}
          </div>
        </div>

        {/* Preview Panel OR Card Grid */}
        {previewPaper ? (
          <div className="rounded-xl border border-[#D4A853]/35 bg-[#0A0E16] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4A853]/20 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded bg-[#D4A853]/15 border border-[#D4A853]/35 px-2 py-0.5 font-semibold text-[#EAC779]">
                    {getClassName(previewPaper.classId)}
                  </span>
                  <span className="rounded bg-sky-950/60 border border-sky-400/35 px-2 py-0.5 font-semibold text-sky-200">
                    {getSubjectName(previewPaper.subjectId)}
                  </span>
                  <span className="rounded bg-emerald-950/60 border border-emerald-400/35 px-2 py-0.5 font-semibold text-emerald-200">
                    {previewPaper.language === 'en' ? 'English Version' : 'বাংলা ভার্সন'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#F5EFE2]">{previewPaper.title}</h3>
                {previewPaper.description && (
                  <p className="text-xs text-[#9DA6B5]">{previewPaper.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => handleUseBuiltInPaper(previewPaper)}>
                  <FileCheck2 className="h-4 w-4" />
                  <span>প্রশ্নপত্রে খুলুন ও এডিট করুন</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewPaper(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>কার্ডে ফিরুন</span>
                </button>
              </div>
            </div>

            <div className="max-h-[45vh] overflow-y-auto space-y-2.5 pr-1">
              {previewPaper.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-700/70 bg-[#111827] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#EAC779]">
                      প্রশ্ন {toBanglaDigits(idx + 1)} ({item.snapshot.questionTypeCode.toUpperCase()})
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                      মান: {toBanglaDigits(item.customMarks)}
                    </span>
                  </div>
                  {item.snapshot.stimulus && (
                    <p className="text-xs text-slate-300 italic bg-slate-900/60 rounded p-2">
                      {stripHtmlToText(item.snapshot.stimulus)}
                    </p>
                  )}
                  <p className="text-sm font-medium text-[#F5EFE2]">
                    {stripHtmlToText(item.snapshot.prompt)}
                  </p>
                  {item.snapshot.options && item.snapshot.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {item.snapshot.options.map((opt) => (
                        <div
                          key={opt.id}
                          className={`rounded px-2 py-1 text-xs ${
                            opt.isCorrect
                              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
                              : 'bg-slate-900/60 border border-slate-700/60 text-slate-300'
                          }`}
                        >
                          <span className="font-bold mr-1">({opt.label})</span>
                          {stripHtmlToText(opt.text)}
                        </div>
                      ))}
                    </div>
                  )}
                  {item.snapshot.subParts && item.snapshot.subParts.length > 0 && (
                    <div className="space-y-1 pt-1 pl-2 border-l-2 border-[#D4A853]/30">
                      {item.snapshot.subParts.map((sp) => (
                        <p key={sp.id} className="text-xs text-slate-300">
                          <span className="font-bold text-[#EAC779] mr-1">{sp.label})</span>
                          {stripHtmlToText(sp.prompt)} ({toBanglaDigits(sp.marks)})
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : matchingPapers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4A853]/35 bg-[#0A0D12] p-8 text-center space-y-3">
            <BookOpen className="h-9 w-9 text-[#EAC779] mx-auto opacity-80" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#F5EFE2]">
                এই শ্রেণি ও বিষয়ে এখনো কোনো বিল্ট-ইন প্রশ্নপত্র নেই
              </h3>
              <p className="text-xs text-[#9DA6B5] max-w-md mx-auto">
                অন্য শ্রেণি বা বিষয়ের তৈরি প্রশ্নপত্র দেখতে নিচের বাটনে ক্লিক করুন।
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFilterClassId('all');
                  setFilterSubjectId('all');
                  setFilterChapterId('all');
                }}
              >
                <Layers className="h-4 w-4" />
                <span>সব শ্রেণির বিল্ট-ইন প্রশ্ন দেখুন</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[58vh] overflow-y-auto pr-1">
            {matchingPapers.map((bp) => {
              const totalMarks = bp.items.reduce((sum, it) => sum + (it.customMarks || 0), 0);
              const chapterTitles = getChapterTitles(bp);
              return (
                <div
                  key={bp.id}
                  className="flex flex-col justify-between rounded-xl border border-[#D4A853]/28 bg-[#0B1019] hover:border-[#F57C1F]/65 p-3.5 space-y-2.5 transition-all shadow-sm"
                >
                  <div className="space-y-1.5">
                    <h3 className="text-sm sm:text-base font-bold text-[#F5EFE2] leading-snug">
                      {bp.title}
                    </h3>
                    <p className="text-xs text-[#9DA6B5] leading-snug">
                      {getClassName(bp.classId)} · {getSubjectName(bp.subjectId)}
                      {chapterTitles.length > 0 ? ` · ${chapterTitles.join(', ')}` : ''}
                      {` · ${bp.language === 'en' ? 'English' : 'বাংলা'}`}
                    </p>
                  </div>

                  {/* Stats + Actions */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-[#EAC779]" />
                        <strong>{toBanglaDigits(bp.items.length)}</strong>টি প্রশ্ন
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                        পূর্ণমান: <strong>{toBanglaDigits(totalMarks)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-sky-400" />
                        <strong>{toBanglaDigits(bp.durationMinutes)}</strong> মিনিট
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPaper(bp)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#121824] hover:border-[#EAC779] px-3 py-2 text-xs font-semibold text-[#F5EFE2] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#EAC779]" />
                        <span>প্রিভিউ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseBuiltInPaper(bp)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008F4B] px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
                      >
                        <FileCheck2 className="h-4 w-4" />
                        <span>প্রশ্নপত্রে খুলুন ও কাস্টমাইজ করুন</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
