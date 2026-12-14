import type {
  AcademicClass,
  AcademicGroup,
  ActivityLog,
  Chapter,
  FaqItem,
  Notice,
  Payment,
  PaymentMethod,
  Plan,
  Question,
  SiteSettings,
  Subject,
  Subscription,
  Topic,
  UserRole,
} from '../types/domain';
import {
  findDuplicateSubject,
  inferEducationLevel,
  NCTB_CLASSES,
  NCTB_SUBJECTS,
} from '../data/curriculumData';
import { EXTENDED_NCTB_CHAPTERS, EXTENDED_NCTB_TOPICS } from '../data/platformSeedData';
import type { AppDatabaseState } from '../data/seedData';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { getNextQuestionSerial, mockDb } from '../lib/mockDb';
import { calculateNewSubscriptionWindow } from '../lib/rules';
import {
  mapChapter,
  mapClass,
  mapFaq,
  mapGroup,
  mapNotice,
  mapPayment,
  mapPaymentMethod,
  mapPaper,
  mapPlan,
  mapQuestion,
  mapQuestionType,
  mapSiteSettings,
  mapSubject,
  mapSubscription,
  mapTopic,
  mapUser,
} from './supabaseMappers';

const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

async function ensureSupabaseAcademicRefs(
  items: Array<{ classId: string; subjectId: string; chapterId: string; topicId?: string | null }>
): Promise<void> {
  const classIds = Array.from(new Set(items.map((i) => i.classId).filter(Boolean)));
  const subjectIds = Array.from(new Set(items.map((i) => i.subjectId).filter(Boolean)));
  const chapterMetaById = new Map<string, { subjectId: string }>();
  items.forEach((i) => {
    if (i.chapterId && !chapterMetaById.has(i.chapterId)) {
      chapterMetaById.set(i.chapterId, { subjectId: i.subjectId });
    }
  });
  const chapterIds = Array.from(chapterMetaById.keys());
  const topicMetaById = new Map<string, { chapterId: string }>();
  items.forEach((i) => {
    if (i.topicId && !topicMetaById.has(i.topicId)) {
      topicMetaById.set(i.topicId, { chapterId: i.chapterId });
    }
  });
  const topicIds = Array.from(topicMetaById.keys());

  const [existingClasses, existingSubjects, existingChapters, existingTopics] = await Promise.all([
    classIds.length ? supabase.from('classes').select('id').in('id', classIds) : Promise.resolve({ data: [] }),
    subjectIds.length ? supabase.from('subjects').select('id').in('id', subjectIds) : Promise.resolve({ data: [] }),
    chapterIds.length ? supabase.from('chapters').select('id').in('id', chapterIds) : Promise.resolve({ data: [] }),
    topicIds.length ? supabase.from('topics').select('id').in('id', topicIds) : Promise.resolve({ data: [] }),
  ]);

  const foundClassIds = new Set((existingClasses.data ?? []).map((r) => String(r.id)));
  const missingClasses = classIds
    .filter((cid) => !foundClassIds.has(cid))
    .map((cid) => {
      const seed = NCTB_CLASSES.find((c) => c.id === cid);
      return {
        id: cid,
        name: seed?.name || cid,
        name_bn: seed?.nameBn || cid,
        slug: seed?.slug || cid,
        level_order: seed?.levelOrder || 8,
        has_groups: Boolean(seed?.hasGroups),
        is_active: true,
      };
    });
  if (missingClasses.length > 0) {
    await supabase.from('classes').upsert(missingClasses, { onConflict: 'id' });
  }

  const foundSubjectIds = new Set((existingSubjects.data ?? []).map((r) => String(r.id)));
  const missingSubjects = subjectIds
    .filter((sid) => !foundSubjectIds.has(sid))
    .map((sid) => {
      const seed = NCTB_SUBJECTS.find((s) => s.id === sid);
      const fallbackClassId = items.find((i) => i.subjectId === sid)?.classId || 'cls-8';
      return {
        id: sid,
        class_id: seed?.classId || fallbackClassId,
        group_id: null,
        name: seed?.name || sid,
        name_bn: seed?.nameBn || sid,
        code: seed?.code || sid.toUpperCase(),
        is_active: true,
      };
    });
  if (missingSubjects.length > 0) {
    await supabase.from('subjects').upsert(missingSubjects, { onConflict: 'id' });
  }

  const foundChapterIds = new Set((existingChapters.data ?? []).map((r) => String(r.id)));
  const missingChapters = chapterIds
    .filter((chid) => !foundChapterIds.has(chid))
    .map((chid, idx) => {
      const seed = EXTENDED_NCTB_CHAPTERS.find((c) => c.id === chid);
      const targetSubjectId = chapterMetaById.get(chid)?.subjectId || seed?.subjectId || subjectIds[0];
      return {
        id: chid,
        subject_id: targetSubjectId,
        chapter_number: seed?.chapterNumber || idx + 1,
        name: seed?.name || chid,
        name_bn: seed?.nameBn || chid,
        is_active: true,
      };
    });
  if (missingChapters.length > 0) {
    await supabase.from('chapters').upsert(missingChapters, { onConflict: 'id' });
  }

  const foundTopicIds = new Set((existingTopics.data ?? []).map((r) => String(r.id)));
  const missingTopics = topicIds
    .filter((tid) => !foundTopicIds.has(tid))
    .map((tid) => {
      const seed = EXTENDED_NCTB_TOPICS.find((t) => t.id === tid);
      const targetChapterId = topicMetaById.get(tid)?.chapterId || seed?.chapterId || chapterIds[0];
      return {
        id: tid,
        chapter_id: targetChapterId,
        name: seed?.name || tid,
        name_bn: seed?.nameBn || tid,
        is_active: true,
      };
    });
  if (missingTopics.length > 0) {
    await supabase.from('topics').upsert(missingTopics, { onConflict: 'id' });
  }
}

async function saveQuestion(input: Omit<Question, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Question> {
  if (!isSupabaseConfigured) {
    const state = mockDb.getState();
    const admin = mockDb.getCurrentUser();
    const now = new Date().toISOString();
    const questionId = input.id || mockDb.uid('q');
    const idx = state.questions.findIndex((q) => q.id === questionId);
    const createdAt = idx !== -1 ? state.questions[idx].createdAt : now;
    const serialNumber =
      idx !== -1
        ? state.questions[idx].serialNumber ?? input.serialNumber ?? getNextQuestionSerial(state.questions)
        : input.serialNumber ?? getNextQuestionSerial(state.questions);
    const saved: Question = {
      ...structuredClone(input),
      id: questionId,
      serialNumber,
      createdAt,
      updatedAt: now,
    };
    if (idx !== -1) state.questions[idx] = saved;
    else state.questions.unshift(saved);
    mockDb.save();
    mockDb.logActivity(admin, idx !== -1 ? 'question.update' : 'question.create', 'question', saved.id, saved.prompt.slice(0, 60));
    return structuredClone(saved);
  }
  await ensureSupabaseAcademicRefs([input]);
  const { data: type, error: typeError } = await supabase.from('question_types').select('id').eq('code', input.questionTypeCode).single();
  if (typeError) throw typeError;
  const questionId = input.id || id('q');
  const now = new Date().toISOString();
  let serialNumber =
    typeof input.serialNumber === 'number' && Number.isFinite(input.serialNumber) && input.serialNumber > 0
      ? input.serialNumber
      : undefined;
  if (!serialNumber) {
    const { data: existingRow } = await supabase
      .from('questions')
      .select('serial_number')
      .eq('id', questionId)
      .maybeSingle();
    if (existingRow?.serial_number) {
      serialNumber = Number(existingRow.serial_number);
    } else {
      const { data: maxRow } = await supabase
        .from('questions')
        .select('serial_number')
        .not('serial_number', 'is', null)
        .order('serial_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      serialNumber = (Number(maxRow?.serial_number) || 0) + 1;
    }
  }
  const { data: saved, error } = await supabase.from('questions').upsert({
    id: questionId,
    serial_number: serialNumber,
    domain: input.domain || 'academic',
    education_board: input.board || null,
    exam_year: input.boardYear || null,
    approval_status: input.approvalStatus || 'approved',
    is_ai_generated: Boolean(input.isAiGenerated),
    class_id: input.classId,
    group_id: input.groupId || null,
    subject_id: input.subjectId,
    chapter_id: input.chapterId,
    topic_id: input.topicId || null,
    question_type_id: type.id,
    question_type_code: input.questionTypeCode,
    language: input.language,
    difficulty: input.difficulty,
    marks: input.marks,
    status: input.status,
    title: input.title || null,
    question_text: input.prompt,
    equation_latex: input.equationLatex || null,
    question_image: input.imageUrl || null,
    image_caption: input.imageCaption || null,
    updated_at: now,
  }).select('*, question_options(*), question_answers(*), question_subparts(*), question_stimuli(*)').single();
  if (error) throw error;

  const childDeletes = await Promise.all([
    supabase.from('question_options').delete().eq('question_id', questionId),
    supabase.from('question_subparts').delete().eq('question_id', questionId),
    supabase.from('question_tags').delete().eq('question_id', questionId),
  ]);
  childDeletes.forEach((result) => { if (result.error) throw result.error; });

  const childWrites: Promise<unknown>[] = [];
  if (input.options?.length) {
    childWrites.push(Promise.resolve(supabase.from('question_options').insert(input.options.map((option, index) => ({
      id: option.id || id('opt'), question_id: questionId, option_label: option.label, option_text: option.text,
      is_correct: option.isCorrect, sort_order: index,
    })))));
  }
  if (input.subParts?.length) {
    childWrites.push(Promise.resolve(supabase.from('question_subparts').insert(input.subParts.map((part, index) => ({
      id: part.id || id('part'), question_id: questionId, subpart_label: part.label, prompt: part.prompt,
      marks: part.marks, answer: part.answer, sort_order: index,
    })))));
  }
  if (input.stimulus) {
    childWrites.push(Promise.resolve(supabase.from('question_stimuli').upsert({ question_id: questionId, stimulus_text: input.stimulus })));
  } else {
    childWrites.push(Promise.resolve(supabase.from('question_stimuli').delete().eq('question_id', questionId)));
  }
  if (input.correctAnswerText || input.explanation) {
    childWrites.push(Promise.resolve(supabase.from('question_answers').upsert({
      question_id: questionId, correct_answer_text: input.correctAnswerText || null, explanation: input.explanation || null,
    })));
  } else {
    childWrites.push(Promise.resolve(supabase.from('question_answers').delete().eq('question_id', questionId)));
  }
  const results = await Promise.all(childWrites);
  for (const result of results) {
    if (result && typeof result === 'object' && 'error' in result && result.error) throw result.error;
  }
  return mapQuestion({ ...saved, question_options: input.options?.map((option, index) => ({
    id: option.id || id('opt'), option_label: option.label, option_text: option.text, is_correct: option.isCorrect, sort_order: index,
  })), question_answers: [{ correct_answer_text: input.correctAnswerText, explanation: input.explanation }],
  question_subparts: input.subParts?.map((part, index) => ({
    id: part.id || id('part'), subpart_label: part.label, prompt: part.prompt, marks: part.marks, answer: part.answer, sort_order: index,
  })), question_stimuli: input.stimulus ? [{ stimulus_text: input.stimulus }] : [] });
}

export const adminService = {
  async getSnapshot(): Promise<Omit<AppDatabaseState, 'passwordsByUserId'>> {
    if (!isSupabaseConfigured) {
      const { passwordsByUserId: _passwords, ...rest } = mockDb.getState();
      return structuredClone(rest);
    }
    const [profiles, roles, classes, groups, subjects, chapters, topics, questionTypes, questions, plans, paymentMethods, payments, subscriptions, favorites, saved, papers, exports, notices, faqs, contactMessages, siteSettings, activityLogs] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('user_roles').select('*'),
      supabase.from('classes').select('*').order('level_order'),
      supabase.from('groups').select('*'),
      supabase.from('subjects').select('*'),
      supabase.from('chapters').select('*'),
      supabase.from('topics').select('*'),
      supabase.from('question_types').select('*'),
      supabase.from('questions').select('*, question_options(*), question_answers(*), question_subparts(*), question_stimuli(*)').order('serial_number', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(10000),
      supabase.from('plans').select('*, plan_classes(class_id), plan_features(feature_text,sort_order)').order('display_order'),
      supabase.from('payment_methods').select('*'),
      supabase.from('payments').select('*, payment_receipts(file_name,storage_path,mime_type)').order('created_at', { ascending: false }),
      supabase.from('subscriptions').select('*, subscription_classes(class_id)').order('created_at', { ascending: false }),
      supabase.from('favorites').select('*'),
      supabase.from('saved_questions').select('*'),
      supabase.from('papers').select('*, paper_questions(*)').order('updated_at', { ascending: false }).limit(500),
      supabase.from('export_history').select('*').order('created_at', { ascending: false }),
      supabase.from('notices').select('*'),
      supabase.from('faqs').select('*'),
      supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(500),
    ]);
    const results = [profiles, roles, classes, groups, subjects, chapters, topics, questionTypes, questions, plans, paymentMethods, payments, subscriptions, favorites, saved, papers, exports, notices, faqs, contactMessages, activityLogs];
    for (const result of results) if (result.error) throw result.error;
    const roleByUser = new Map((roles.data ?? []).map((row) => [row.user_id, row]));
    const toLogs = (activityLogs.data ?? []).map((row) => ({
      id: row.id, actorUserId: row.actor_user_id ?? '', actorName: row.actor_name,
      actorRole: row.actor_role === 'admin' ? 'admin' as const : 'student' as const,
      action: row.action, targetType: row.target_type, targetId: row.target_id, details: row.details, createdAt: row.created_at,
    }));
    return {
      users: (profiles.data ?? []).map((profile) => mapUser(profile, roleByUser.get(profile.id))),
      classes: (classes.data ?? []).map(mapClass), groups: (groups.data ?? []).map(mapGroup),
      subjects: (subjects.data ?? []).map(mapSubject), chapters: (chapters.data ?? []).map(mapChapter),
      topics: (topics.data ?? []).map(mapTopic), questionTypes: (questionTypes.data ?? []).map(mapQuestionType),
      questions: (questions.data ?? []).map(mapQuestion), plans: (plans.data ?? []).map(mapPlan),
      paymentMethods: (paymentMethods.data ?? []).map(mapPaymentMethod), payments: (payments.data ?? []).map(mapPayment),
      subscriptions: (subscriptions.data ?? []).map(mapSubscription),
      favoritesByUserId: (favorites.data ?? []).reduce<Record<string, string[]>>((result, row) => {
        (result[row.user_id] ??= []).push(row.question_id);
        return result;
      }, {}),
      savedByUserId: (saved.data ?? []).reduce<Record<string, string[]>>((result, row) => {
        (result[row.user_id] ??= []).push(row.question_id);
        return result;
      }, {}),
      papers: (papers.data ?? []).map(mapPaper),
      exports: (exports.data ?? []).map((row) => ({
        id: row.id, userId: row.user_id, paperId: row.paper_id, paperTitle: row.paper_title,
        format: row.format, includedAnswerKey: row.included_answer_key, createdAt: row.created_at,
      })),
      notices: (notices.data ?? []).map(mapNotice), faqs: (faqs.data ?? []).map(mapFaq),
      contactMessages: (contactMessages.data ?? []).map((row) => ({
        id: row.id, name: row.name, email: row.email, subject: row.subject, message: row.message,
        status: row.status, createdAt: row.created_at,
      })),
      siteSettings: siteSettings.data ? mapSiteSettings(siteSettings.data) : {
        brandName: '', heroHeadline: '', heroSubheadline: '', supportEmail: '', supportPhone: '',
        officeAddress: '', renewalRuleNotice: '', demoDisclaimer: '',
      },
      activityLogs: toLogs as ActivityLog[],
      exams: [],
      examAttempts: [],
      slideDecks: [],
    };
  },

  async addClass(input: Omit<AcademicClass, 'id'>): Promise<AcademicClass> {
    const educationLevel = input.educationLevel ?? inferEducationLevel(input.levelOrder);
    if (!isSupabaseConfigured) {
      const item: AcademicClass = { ...structuredClone(input), educationLevel, id: mockDb.uid('cls') };
      mockDb.getState().classes.push(item);
      mockDb.save();
      return structuredClone(item);
    }
    const payload = { id: id('cls'), name: input.name, name_bn: input.nameBn, slug: input.slug, level_order: input.levelOrder, has_groups: input.hasGroups, is_active: input.isActive };
    const { data, error } = await supabase.from('classes').insert(payload).select('*').single();
    if (error) throw error;
    return mapClass(data);
  },
  async toggleClassStatus(classId: string, isActive: boolean): Promise<AcademicClass> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const target = state.classes.find((c) => c.id === classId);
      if (!target) throw new Error('শ্রেণি পাওয়া যায়নি।');
      target.isActive = isActive;
      mockDb.save();
      return structuredClone(target);
    }
    const { data, error } = await supabase.from('classes').update({ is_active: isActive }).eq('id', classId).select('*').single();
    if (error) throw error;
    return mapClass(data);
  },
  async addGroup(input: Omit<AcademicGroup, 'id'>): Promise<AcademicGroup> {
    if (!isSupabaseConfigured) {
      const item: AcademicGroup = { ...structuredClone(input), id: mockDb.uid('grp') };
      mockDb.getState().groups.push(item);
      mockDb.save();
      return structuredClone(item);
    }
    const { data, error } = await supabase.from('groups').insert({ id: id('grp'), class_id: input.classId, name: input.name, name_bn: input.nameBn, is_active: input.isActive }).select('*').single();
    if (error) throw error;
    return mapGroup(data);
  },
  async addSubject(input: Omit<Subject, 'id'>): Promise<Subject> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const dup = findDuplicateSubject(state.subjects, input);
      if (dup) {
        throw new Error(`একই শ্রেণি ও বিভাগে "${dup.nameBn}" (${dup.code}) বিষয়টি ইতিমধ্যে রয়েছে।`);
      }
      const item: Subject = { ...structuredClone(input), id: mockDb.uid('sub') };
      state.subjects.push(item);
      mockDb.save();
      return structuredClone(item);
    }
    const { data, error } = await supabase.from('subjects').insert({ id: id('sub'), class_id: input.classId, group_id: input.groupId || null, name: input.name, name_bn: input.nameBn, code: input.code, is_active: input.isActive }).select('*').single();
    if (error) throw error;
    return mapSubject(data);
  },
  async updateSubject(subject: Subject): Promise<Subject> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const dup = findDuplicateSubject(state.subjects, subject);
      if (dup) {
        throw new Error(`একই শ্রেণি ও বিভাগে "${dup.nameBn}" (${dup.code}) বিষয়টি ইতিমধ্যে রয়েছে।`);
      }
      const idx = state.subjects.findIndex((s) => s.id === subject.id);
      if (idx === -1) throw new Error('বিষয়টি পাওয়া যায়নি।');
      const updated = structuredClone(subject);
      state.subjects[idx] = updated;
      mockDb.save();
      return structuredClone(updated);
    }
    const { data, error } = await supabase
      .from('subjects')
      .update({
        class_id: subject.classId,
        group_id: subject.groupId || null,
        name: subject.name,
        name_bn: subject.nameBn,
        code: subject.code,
        is_active: subject.isActive,
      })
      .eq('id', subject.id)
      .select('*')
      .single();
    if (error) throw error;
    return mapSubject(data);
  },
  async deleteSubject(subjectId: string): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      state.subjects = state.subjects.filter((s) => s.id !== subjectId);
      mockDb.save();
      return { ok: true };
    }
    const { error } = await supabase.from('subjects').delete().eq('id', subjectId);
    if (error) throw error;
    return { ok: true };
  },
  async addChapter(input: Omit<Chapter, 'id'>): Promise<Chapter> {
    if (!isSupabaseConfigured) {
      const item: Chapter = { ...structuredClone(input), id: mockDb.uid('ch') };
      mockDb.getState().chapters.push(item);
      mockDb.save();
      return structuredClone(item);
    }
    const { data, error } = await supabase.from('chapters').insert({ id: id('ch'), subject_id: input.subjectId, chapter_number: input.chapterNumber, name: input.name, name_bn: input.nameBn, is_active: input.isActive }).select('*').single();
    if (error) throw error;
    return mapChapter(data);
  },
  async addTopic(input: Omit<Topic, 'id'>): Promise<Topic> {
    if (!isSupabaseConfigured) {
      const item: Topic = { ...structuredClone(input), id: mockDb.uid('top') };
      mockDb.getState().topics.push(item);
      mockDb.save();
      return structuredClone(item);
    }
    const { data, error } = await supabase.from('topics').insert({ id: id('topic'), chapter_id: input.chapterId, name: input.name, name_bn: input.nameBn, is_active: input.isActive }).select('*').single();
    if (error) throw error;
    return mapTopic(data);
  },
  saveQuestion,
  async deleteQuestion(questionId: string): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      state.questions = state.questions.filter((q) => q.id !== questionId);
      mockDb.save();
      return { ok: true };
    }
    const { error } = await supabase.from('questions').delete().eq('id', questionId);
    if (error) throw error;
    return { ok: true };
  },
  async bulkImportQuestions(
    items: Array<Omit<Question, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }>
  ): Promise<{ importedCount: number }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const admin = mockDb.getCurrentUser();
      const now = new Date().toISOString();
      const existingIds = new Set(state.questions.map((q) => q.id));
      let nextSerial = getNextQuestionSerial(state.questions);
      const created: Question[] = [];

      for (const item of items) {
        const questionId = item.id && !existingIds.has(item.id) ? item.id : mockDb.uid('q');
        existingIds.add(questionId);
        const serialNumber =
          typeof item.serialNumber === 'number' && Number.isFinite(item.serialNumber)
            ? item.serialNumber
            : nextSerial++;
        if (serialNumber >= nextSerial) nextSerial = serialNumber + 1;
        created.push({
          ...structuredClone(item),
          id: questionId,
          serialNumber,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (created.length > 0) {
        // Prepend newest batch (highest serial first) while saving only ONCE for high speed
        state.questions.unshift(...[...created].reverse());
        const firstSerial = created[0].serialNumber ?? 1;
        const lastSerial = created[created.length - 1].serialNumber ?? firstSerial;
        mockDb.logActivity(
          admin,
          'question.bulk_import',
          'question',
          created[0].id,
          `${created.length}টি প্রশ্ন (#${firstSerial}–#${lastSerial}) একসাথে যুক্ত`
        );
        mockDb.save();
      }
      return { importedCount: created.length };
    }

    if (items.length === 0) return { importedCount: 0 };

    await ensureSupabaseAcademicRefs(items);

    const [{ data: typeRows, error: typeErr }, { data: maxSerialRow }] = await Promise.all([
      supabase.from('question_types').select('id, code'),
      supabase
        .from('questions')
        .select('serial_number')
        .not('serial_number', 'is', null)
        .order('serial_number', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (typeErr) throw typeErr;

    const typeIdByCode = new Map((typeRows ?? []).map((t) => [String(t.code), String(t.id)]));
    const fallbackTypeId = typeIdByCode.get('short') || (typeRows?.[0]?.id ? String(typeRows[0].id) : 'qt-short');

    let nextSerial = (Number(maxSerialRow?.serial_number) || 0) + 1;
    const now = new Date().toISOString();
    const CHUNK_SIZE = 100;
    let importedCount = 0;

    for (let offset = 0; offset < items.length; offset += CHUNK_SIZE) {
      const slice = items.slice(offset, offset + CHUNK_SIZE);
      const questionRows: Array<Record<string, unknown>> = [];
      const optionRows: Array<Record<string, unknown>> = [];
      const subpartRows: Array<Record<string, unknown>> = [];
      const stimulusRows: Array<Record<string, unknown>> = [];
      const answerRows: Array<Record<string, unknown>> = [];

      for (const item of slice) {
        const questionId = item.id || id('q');
        const serialNumber =
          typeof item.serialNumber === 'number' && Number.isFinite(item.serialNumber) && item.serialNumber >= nextSerial
            ? item.serialNumber
            : nextSerial++;
        if (serialNumber >= nextSerial) nextSerial = serialNumber + 1;

        questionRows.push({
          id: questionId,
          serial_number: serialNumber,
          domain: item.domain || 'academic',
          education_board: item.board || null,
          exam_year: item.boardYear || null,
          approval_status: item.approvalStatus || 'approved',
          is_ai_generated: Boolean(item.isAiGenerated),
          class_id: item.classId,
          group_id: item.groupId || null,
          subject_id: item.subjectId,
          chapter_id: item.chapterId,
          topic_id: item.topicId || null,
          question_type_id: typeIdByCode.get(item.questionTypeCode) || fallbackTypeId,
          question_type_code: item.questionTypeCode,
          language: item.language,
          difficulty: item.difficulty,
          marks: item.marks,
          status: item.status,
          title: item.title || null,
          question_text: item.prompt,
          equation_latex: item.equationLatex || null,
          question_image: item.imageUrl || null,
          image_caption: item.imageCaption || null,
          updated_at: now,
        });

        if (item.options?.length) {
          item.options.forEach((option, index) => {
            optionRows.push({
              id: option.id || id('opt'),
              question_id: questionId,
              option_label: option.label,
              option_text: option.text,
              is_correct: option.isCorrect,
              sort_order: index,
            });
          });
        }
        if (item.subParts?.length) {
          item.subParts.forEach((part, index) => {
            subpartRows.push({
              id: part.id || id('part'),
              question_id: questionId,
              subpart_label: part.label,
              prompt: part.prompt,
              marks: part.marks,
              answer: part.answer || '',
              sort_order: index,
            });
          });
        }
        if (item.stimulus) {
          stimulusRows.push({
            question_id: questionId,
            stimulus_text: item.stimulus,
          });
        }
        if (item.correctAnswerText || item.explanation) {
          answerRows.push({
            question_id: questionId,
            correct_answer_text: item.correctAnswerText || null,
            explanation: item.explanation || null,
          });
        }
      }

      const { error: qErr } = await supabase.from('questions').insert(questionRows);
      if (qErr) throw qErr;

      const childInserts: Array<PromiseLike<{ error: unknown }>> = [];
      if (optionRows.length) childInserts.push(supabase.from('question_options').insert(optionRows));
      if (subpartRows.length) childInserts.push(supabase.from('question_subparts').insert(subpartRows));
      if (stimulusRows.length) childInserts.push(supabase.from('question_stimuli').insert(stimulusRows));
      if (answerRows.length) childInserts.push(supabase.from('question_answers').insert(answerRows));

      const childResults = await Promise.all(childInserts);
      for (const res of childResults) {
        if (res.error) throw res.error;
      }

      importedCount += slice.length;
    }

    return { importedCount };
  },
  async savePlan(input: Omit<Plan, 'id'> & { id?: string }): Promise<Plan> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const plan: Plan = { ...structuredClone(input), id: input.id || mockDb.uid('plan') };
      const idx = state.plans.findIndex((p) => p.id === plan.id);
      if (idx !== -1) state.plans[idx] = plan;
      else state.plans.push(plan);
      mockDb.save();
      return structuredClone(plan);
    }
    const planId = input.id || id('plan');
    const { error } = await supabase.from('plans').upsert({
      id: planId, name: input.name, name_bn: input.nameBn, audience_label: input.audienceLabel,
      description: input.description, price_bdt: input.priceBdt, original_price_bdt: input.originalPriceBdt ?? null,
      currency: input.currency, duration_days: input.durationDays, is_active: input.isActive, display_order: input.displayOrder,
    });
    if (error) throw error;
    const [classDelete, featureDelete] = await Promise.all([
      supabase.from('plan_classes').delete().eq('plan_id', planId),
      supabase.from('plan_features').delete().eq('plan_id', planId),
    ]);
    if (classDelete.error) throw classDelete.error;
    if (featureDelete.error) throw featureDelete.error;
    const [classInsert, featureInsert] = await Promise.all([
      input.includedClassIds.length ? supabase.from('plan_classes').insert(input.includedClassIds.map((classId) => ({ plan_id: planId, class_id: classId }))) : Promise.resolve({ error: null }),
      input.features.length ? supabase.from('plan_features').insert(input.features.map((feature, index) => ({ plan_id: planId, feature_text: feature, sort_order: index }))) : Promise.resolve({ error: null }),
    ]);
    if (classInsert.error) throw classInsert.error;
    if (featureInsert.error) throw featureInsert.error;
    return { ...input, id: planId };
  },
  async savePaymentMethod(input: Omit<PaymentMethod, 'id'> & { id?: string }): Promise<PaymentMethod> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const pm: PaymentMethod = { ...structuredClone(input), id: input.id || mockDb.uid('pm') };
      const idx = state.paymentMethods.findIndex((m) => m.id === pm.id);
      if (idx !== -1) state.paymentMethods[idx] = pm;
      else state.paymentMethods.push(pm);
      mockDb.save();
      return structuredClone(pm);
    }
    const { data, error } = await supabase.from('payment_methods').upsert({
      id: input.id || id('pm'), name: input.name, account_number: input.accountNumber,
      account_type: input.accountType, instructions: input.instructions, is_active: input.isActive,
    }).select('*').single();
    if (error) throw error;
    return mapPaymentMethod(data);
  },
  async reviewPayment(paymentId: string, decision: 'approved' | 'rejected', reviewNote: string): Promise<{ payment: Payment; subscription?: Subscription }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const admin = mockDb.getCurrentUser();
      const idx = state.payments.findIndex((p) => p.id === paymentId);
      if (idx === -1) throw new Error('পেমেন্ট তথ্য পাওয়া যায়নি।');
      const existing = state.payments[idx];
      if (existing.status !== 'pending') throw new Error('এই পেমেন্টটি ইতিমধ্যেই যাচাই করা হয়েছে।');
      const now = new Date();
      const updatedPayment: Payment = {
        ...existing,
        status: decision,
        reviewedByAdminId: admin?.id,
        reviewedAt: now.toISOString(),
        reviewNote:
          reviewNote.trim() ||
          (decision === 'approved' ? 'যাচাইকৃত ও সক্রিয় করা হয়েছে।' : 'পেমেন্ট যাচাই ব্যর্থ হয়েছে।'),
      };
      state.payments[idx] = updatedPayment;
      let createdSub: Subscription | undefined;
      if (decision === 'approved') {
        const plan = state.plans.find((p) => p.id === existing.planId);
        if (plan) {
          for (const sub of state.subscriptions) {
            if (
              sub.userId === existing.userId &&
              sub.status === 'active' &&
              sub.grantedClassIds.some((cid) => plan.includedClassIds.includes(cid))
            ) {
              sub.status = 'expired';
            }
          }
          const win = calculateNewSubscriptionWindow(plan.durationDays, now);
          const newSub: Subscription = {
            id: mockDb.uid('sub'),
            userId: existing.userId,
            planId: plan.id,
            planNameSnapshot: plan.nameBn || plan.name,
            priceSnapshotBdt: plan.priceBdt,
            durationDaysSnapshot: plan.durationDays,
            grantedClassIds: [...plan.includedClassIds],
            status: 'active',
            startsAt: win.startsAt,
            expiresAt: win.expiresAt,
            activatedByAdminId: admin?.id,
            createdAt: now.toISOString(),
          };
          createdSub = newSub;
          state.subscriptions.unshift(newSub);
        }
      }
      mockDb.save();
      mockDb.logActivity(admin, `payment.${decision}`, 'payment', paymentId, `${updatedPayment.planNameSnapshot} (${updatedPayment.transactionRef})`);
      return { payment: structuredClone(updatedPayment), subscription: createdSub ? structuredClone(createdSub) : undefined };
    }
    const { data, error } = await supabase.functions.invoke('review-payment', { body: { paymentId, decision, reviewNote } });
    if (error) throw error;
    const { data: payment, error: paymentError } = await supabase.from('payments').select('*, payment_receipts(file_name,storage_path,mime_type)').eq('id', paymentId).single();
    if (paymentError) throw paymentError;
    return { payment: mapPayment(payment), subscription: data?.result?.subscription ? data.result.subscription as Subscription : undefined };
  },
  async manualActivateSubscription(userId: string, planId: string): Promise<Subscription> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const admin = mockDb.getCurrentUser();
      const plan = state.plans.find((p) => p.id === planId);
      if (!plan) throw new Error('প্ল্যান পাওয়া যায়নি।');
      const now = new Date();
      const win = calculateNewSubscriptionWindow(plan.durationDays, now);
      const sub: Subscription = {
        id: mockDb.uid('sub'),
        userId,
        planId: plan.id,
        planNameSnapshot: `${plan.nameBn || plan.name} (অ্যাডমিন প্রদত্ত)`,
        priceSnapshotBdt: plan.priceBdt,
        durationDaysSnapshot: plan.durationDays,
        grantedClassIds: [...plan.includedClassIds],
        status: 'active',
        startsAt: win.startsAt,
        expiresAt: win.expiresAt,
        activatedByAdminId: admin?.id,
        createdAt: now.toISOString(),
      };
      state.subscriptions.unshift(sub);
      mockDb.save();
      mockDb.logActivity(admin, 'subscription.manual_activate', 'subscription', sub.id, `${userId} -> ${plan.name}`);
      return structuredClone(sub);
    }
    const { data, error } = await supabase.rpc('admin_activate_subscription', { p_user_id: userId, p_plan_id: planId });
    if (error) throw error;
    return mapSubscription(data);
  },
  async updateSubscriptionStatus(subscriptionId: string, status: Subscription['status']): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const target = state.subscriptions.find((s) => s.id === subscriptionId);
      if (target) target.status = status;
      mockDb.save();
      return { ok: true };
    }
    const { error } = await supabase.from('subscriptions').update({ status }).eq('id', subscriptionId);
    if (error) throw error;
    return { ok: true };
  },
  async updateUserStatus(userId: string, status: 'active' | 'suspended'): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const target = state.users.find((u) => u.id === userId);
      if (target) target.status = status;
      mockDb.save();
      return { ok: true };
    }
    const { error } = await supabase.from('profiles').update({ status }).eq('id', userId);
    if (error) throw error;
    return { ok: true };
  },
  async updateUserRole(userId: string, role: UserRole): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const current = mockDb.getCurrentUser();
      if (!current || current.id === userId) throw new Error('নিজের অ্যাডমিন ভূমিকা পরিবর্তন করা যাবে না।');
      const target = mockDb.getState().users.find((u) => u.id === userId);
      if (target) target.role = role;
      mockDb.save();
      return { ok: true };
    }
    const { data: actor, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!actor.user || actor.user.id === userId) throw new Error('নিজের অ্যাডমিন ভূমিকা পরিবর্তন করা যাবে না।');
    const { error } = await supabase.from('user_roles').upsert({ user_id: userId, role, assigned_by: actor.user.id });
    if (error) throw error;
    return { ok: true };
  },
  async updateSiteSettings(settings: SiteSettings): Promise<SiteSettings> {
    if (!isSupabaseConfigured) {
      mockDb.getState().siteSettings = structuredClone(settings);
      mockDb.save();
      return structuredClone(settings);
    }
    const { data, error } = await supabase.from('site_settings').upsert({
      id: 1, brand_name: settings.brandName, hero_headline: settings.heroHeadline,
      hero_subheadline: settings.heroSubheadline, support_email: settings.supportEmail,
      support_phone: settings.supportPhone, office_address: settings.officeAddress,
      renewal_rule_notice: settings.renewalRuleNotice, demo_disclaimer: settings.demoDisclaimer,
    }).select('*').single();
    if (error) throw error;
    return mapSiteSettings(data);
  },
  async saveNotice(input: Omit<Notice, 'id' | 'createdAt'> & { id?: string }): Promise<Notice> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const idx = input.id ? state.notices.findIndex((n) => n.id === input.id) : -1;
      const notice: Notice = {
        ...structuredClone(input),
        id: input.id || mockDb.uid('notice'),
        createdAt: idx !== -1 ? state.notices[idx].createdAt : new Date().toISOString(),
      };
      if (idx !== -1) state.notices[idx] = notice;
      else state.notices.unshift(notice);
      mockDb.save();
      return structuredClone(notice);
    }
    const { data, error } = await supabase.from('notices').upsert({ id: input.id || id('notice'), title: input.title, body: input.body, is_published: input.isPublished }).select('*').single();
    if (error) throw error;
    return mapNotice(data);
  },
  async saveFaq(input: Omit<FaqItem, 'id'> & { id?: string }): Promise<FaqItem> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      const faq: FaqItem = { ...structuredClone(input), id: input.id || mockDb.uid('faq') };
      const idx = state.faqs.findIndex((f) => f.id === faq.id);
      if (idx !== -1) state.faqs[idx] = faq;
      else state.faqs.push(faq);
      mockDb.save();
      return structuredClone(faq);
    }
    const { data, error } = await supabase.from('faqs').upsert({ id: input.id || id('faq'), question: input.question, answer: input.answer, category: input.category, display_order: input.displayOrder, is_published: input.isPublished }).select('*').single();
    if (error) throw error;
    return mapFaq(data);
  },
  async resolveContactMessage(messageId: string): Promise<{ ok: boolean }> {
    if (!isSupabaseConfigured) {
      const target = mockDb.getState().contactMessages.find((m) => m.id === messageId);
      if (target) target.status = 'resolved';
      mockDb.save();
      return { ok: true };
    }
    const { error } = await supabase.from('contact_messages').update({ status: 'resolved' }).eq('id', messageId);
    if (error) throw error;
    return { ok: true };
  },
  async getActivityLogs(): Promise<{ logs: ActivityLog[] }> {
    if (!isSupabaseConfigured) {
      return { logs: structuredClone(mockDb.getState().activityLogs) };
    }
    const { data, error } = await supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) throw error;
    return { logs: (data ?? []).map((row) => ({ id: row.id, actorUserId: row.actor_user_id ?? '', actorName: row.actor_name, actorRole: row.actor_role === 'admin' ? 'admin' as const : 'student' as const, action: row.action, targetType: row.target_type, targetId: row.target_id, details: row.details, createdAt: row.created_at })) };
  },
  async getReports(): Promise<{ totalUsers: number; totalQuestions: number; publishedQuestions: number; totalPapers: number; totalExports: number; pendingPayments: number; approvedRevenueBdt: number }> {
    if (!isSupabaseConfigured) {
      const state = mockDb.getState();
      return {
        totalUsers: state.users.length,
        totalQuestions: state.questions.length,
        publishedQuestions: state.questions.filter((q) => q.status === 'published').length,
        totalPapers: state.papers.length,
        totalExports: state.exports.length,
        pendingPayments: state.payments.filter((p) => p.status === 'pending').length,
        approvedRevenueBdt: state.payments
          .filter((p) => p.status === 'approved')
          .reduce((total, row) => total + Number(row.expectedAmountBdt), 0),
      };
    }
    const [users, questions, published, papers, exports, pending, approved] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('questions').select('id', { count: 'exact', head: true }),
      supabase.from('questions').select('id', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('papers').select('id', { count: 'exact', head: true }),
      supabase.from('export_history').select('id', { count: 'exact', head: true }),
      supabase.from('payments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('payments').select('expected_amount_bdt').eq('status', 'approved'),
    ]);
    for (const result of [users, questions, published, papers, exports, pending, approved]) if (result.error) throw result.error;
    return {
      totalUsers: users.count ?? 0, totalQuestions: questions.count ?? 0, publishedQuestions: published.count ?? 0,
      totalPapers: papers.count ?? 0, totalExports: exports.count ?? 0, pendingPayments: pending.count ?? 0,
      approvedRevenueBdt: (approved.data ?? []).reduce((total, row) => total + Number(row.expected_amount_bdt), 0),
    };
  },
};
