import {
  normalizeLegacyChapterId,
  normalizeLegacyClassId,
  normalizeLegacyGroupId,
  normalizeLegacySubjectId,
  normalizeLegacyTopicId,
} from '../data/curriculumData';
import { createSeedDatabase, type AppDatabaseState } from '../data/seedData';
import type { ActivityLog, Question, UserProfile } from '../types/domain';

export function getNextQuestionSerial(
  questions: Array<Pick<Question, 'serialNumber'>>
): number {
  let maxSerial = 0;
  for (const q of questions) {
    if (
      typeof q.serialNumber === 'number' &&
      Number.isFinite(q.serialNumber) &&
      q.serialNumber > maxSerial
    ) {
      maxSerial = q.serialNumber;
    }
  }
  return Math.max(questions.length, maxSerial) + 1;
}

export function ensureSequentialQuestionSerials(questions: Question[]): Question[] {
  let maxExisting = 0;
  for (const q of questions) {
    if (
      typeof q.serialNumber === 'number' &&
      Number.isFinite(q.serialNumber) &&
      q.serialNumber > maxExisting
    ) {
      maxExisting = q.serialNumber;
    }
  }
  // Assign sequential numbers from oldest (end of array) to newest (start of array)
  const missingCount = questions.filter(
    (q) => typeof q.serialNumber !== 'number' || !Number.isFinite(q.serialNumber)
  ).length;
  if (missingCount === 0) return questions;

  let next = maxExisting > 0 ? maxExisting + 1 : 1;
  const result = [...questions];
  for (let i = result.length - 1; i >= 0; i--) {
    const q = result[i];
    if (typeof q.serialNumber !== 'number' || !Number.isFinite(q.serialNumber)) {
      result[i] = { ...q, serialNumber: next++ };
    }
  }
  return result;
}

const DB_STORAGE_KEY = 'qb_mock_db_v4';
const SESSION_STORAGE_KEY = 'qb_mock_session_uid_v1';

let cachedState: AppDatabaseState | null = null;
let cachedSessionUserId: string | null | undefined;

const LEGACY_REMOVED_CLASS_IDS = new Set(['cls-10', 'cls-12']);
const LEGACY_REMOVED_GROUP_IDS = new Set([
  'grp-science-10',
  'grp-arts-10',
  'grp-commerce-10',
  'grp-science-12',
  'grp-arts-12',
  'grp-commerce-12',
]);
const LEGACY_DUPLICATE_BASE_Q_IDS = new Set([
  'q-10-math-mcq-1',
  'q-10-math-draft-1',
  'q-12-math-mcq-1',
  'q-12-math-draft-1',
]);

function dedupeIds(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

function readStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode errors; in-memory state stays intact.
  }
}

export const mockDb = {
  getState(): AppDatabaseState {
    if (cachedState) return cachedState;
    const raw = readStorage(DB_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AppDatabaseState;
        const seed = createSeedDatabase();
        const oldHeadline = 'প্রশ্নপত্র তৈরি, স্লাইড মেকার ও লাইভ পরীক্ষা — এক প্ল্যাটফর্মে';
        const siteSettings =
          parsed.siteSettings?.heroHeadline === oldHeadline
            ? { ...parsed.siteSettings, heroHeadline: seed.siteSettings.heroHeadline }
            : parsed.siteSettings ?? seed.siteSettings;

        // Sync unified NCTB classes (1-8, 9-10 as cls-9, 11-12 as cls-11) — strip legacy cls-10 & cls-12
        const seedClassMap = new Map(seed.classes.map((c) => [c.id, c]));
        const existingCustomClasses = (parsed.classes ?? []).filter(
          (c) => !seedClassMap.has(c.id) && !LEGACY_REMOVED_CLASS_IDS.has(c.id)
        );
        const syncedClasses = [
          ...seed.classes.map((fresh) => {
            const existing = (parsed.classes ?? []).find((c) => c.id === fresh.id);
            return existing
              ? {
                  ...existing,
                  name: fresh.name,
                  nameBn: fresh.nameBn,
                  slug: fresh.slug,
                  levelOrder: fresh.levelOrder,
                  educationLevel: fresh.educationLevel,
                  hasGroups: fresh.hasGroups,
                }
              : fresh;
          }),
          ...existingCustomClasses,
        ];

        // Sync unified groups (strip cls-10 & cls-12 duplicate groups)
        const seedGroupMap = new Map(seed.groups.map((g) => [g.id, g]));
        const existingCustomGroups = (parsed.groups ?? []).filter(
          (g) =>
            !seedGroupMap.has(g.id) &&
            !LEGACY_REMOVED_GROUP_IDS.has(g.id) &&
            !LEGACY_REMOVED_CLASS_IDS.has(g.classId)
        );
        const syncedGroups = [
          ...seed.groups.map((fresh) => {
            const existing = (parsed.groups ?? []).find((g) => g.id === fresh.id);
            return existing ? { ...existing, name: fresh.name, nameBn: fresh.nameBn, classId: fresh.classId } : fresh;
          }),
          ...existingCustomGroups,
        ];

        // Sync unified subjects (strip legacy seed sub-10-* and sub-12-*, remap any truly custom subject)
        const seedSubjectMap = new Map(seed.subjects.map((s) => [s.id, s]));
        const existingCustomSubjects = (parsed.subjects ?? [])
          .filter(
            (s) =>
              !seedSubjectMap.has(s.id) &&
              !s.id.startsWith('sub-10-') &&
              !s.id.startsWith('sub-12-')
          )
          .map((s) => ({
            ...s,
            classId: normalizeLegacyClassId(s.classId),
            groupId: normalizeLegacyGroupId(s.groupId) ?? null,
            groupIds: s.groupIds
              ? dedupeIds(s.groupIds.map((gid) => normalizeLegacyGroupId(gid) || gid))
              : undefined,
          }));
        const syncedSubjects = [...seed.subjects, ...existingCustomSubjects];

        // Replace generic old seed chapters/topics while preserving custom admin-added chapters/topics
        const seedChapterMap = new Map(seed.chapters.map((ch) => [ch.id, ch]));
        const legacyGenericBn = new Set(['সংখ্যা ও প্রক্রিয়া', 'জীবজগৎ', 'পঠন দক্ষতা']);
        const customChapters = (parsed.chapters ?? []).filter(
          (ch) =>
            !seedChapterMap.has(ch.id) &&
            !ch.id.startsWith('ch-sub-10-') &&
            !ch.id.startsWith('ch-sub-12-')
        );
        const syncedChapters = [
          ...seed.chapters.map((fresh) => {
            const existing = (parsed.chapters ?? []).find((c) => c.id === fresh.id);
            if (!existing || legacyGenericBn.has(existing.nameBn.trim())) return fresh;
            return existing;
          }),
          ...customChapters,
        ];

        const seedTopicMap = new Map(seed.topics.map((t) => [t.id, t]));
        const customTopics = (parsed.topics ?? []).filter(
          (t) =>
            !seedTopicMap.has(t.id) &&
            !t.id.startsWith('topic-ch-sub-10-') &&
            !t.id.startsWith('topic-ch-sub-12-')
        );
        const syncedTopics = [
          ...seed.topics.map((fresh) => {
            const existing = (parsed.topics ?? []).find((t) => t.id === fresh.id);
            if (!existing || existing.nameBn.trim() === 'পরিচিতি') return fresh;
            return existing;
          }),
          ...customTopics,
        ];

        // Migrate any persisted users, plans, subscriptions, questions, papers, exams, attempts, slideDecks
        const migratedUsers = (parsed.users ?? seed.users).map((u) =>
          u.classId ? { ...u, classId: normalizeLegacyClassId(u.classId) } : u
        );

        const migratedPlans = (parsed.plans ?? seed.plans).map((p) => ({
          ...p,
          includedClassIds: dedupeIds(p.includedClassIds.map(normalizeLegacyClassId)),
        }));

        const migratedSubscriptions = (parsed.subscriptions ?? seed.subscriptions).map((s) => ({
          ...s,
          grantedClassIds: dedupeIds(s.grantedClassIds.map(normalizeLegacyClassId)),
        }));

        const normalizePromptClassText = (prompt: string) =>
          prompt
            .replace(/একাদশ শ্রেণি\s*\(শ্রেণি ১১\)/g, 'একাদশ-দ্বাদশ শ্রেণি')
            .replace(/দ্বাদশ শ্রেণি\s*\(শ্রেণি ১২\)/g, 'একাদশ-দ্বাদশ শ্রেণি')
            .replace(/নবম শ্রেণি\s*\(শ্রেণি ৯\)/g, 'নবম-দশম শ্রেণি')
            .replace(/দশম শ্রেণি\s*\(শ্রেণি ১০\)/g, 'নবম-দশম শ্রেণি')
            .replace(/\s*\(শ্রেণি [০-৯]+\)/g, '');

        const seenQuestionIds = new Set<string>();
        const migratedQuestions = (parsed.questions ?? seed.questions)
          .filter((q) => !LEGACY_DUPLICATE_BASE_Q_IDS.has(q.id))
          .map((q) => ({
            ...q,
            prompt: normalizePromptClassText(q.prompt),
            classId: normalizeLegacyClassId(q.classId),
            groupId: normalizeLegacyGroupId(q.groupId) ?? null,
            subjectId: normalizeLegacySubjectId(q.subjectId),
            chapterId: normalizeLegacyChapterId(q.chapterId),
            topicId: normalizeLegacyTopicId(q.topicId),
          }))
          .filter((q) => {
            if (seenQuestionIds.has(q.id)) return false;
            seenQuestionIds.add(q.id);
            return true;
          });

        const migratedPapers = (parsed.papers ?? seed.papers).map((p) => ({
          ...p,
          classId: normalizeLegacyClassId(p.classId),
          subjectId: normalizeLegacySubjectId(p.subjectId),
          items: p.items.map((item) => ({
            ...item,
            snapshot: {
              ...item.snapshot,
              classId: normalizeLegacyClassId(item.snapshot.classId),
              subjectId: normalizeLegacySubjectId(item.snapshot.subjectId),
              chapterId: normalizeLegacyChapterId(item.snapshot.chapterId),
            },
          })),
        }));

        const migratedExams = (parsed.exams ?? seed.exams).map((ex) => ({
          ...ex,
          title: ex.title.replace('নবম শ্রেণি সাধারণ বিজ্ঞান', 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান'),
          description: ex.description.replace('দশম শ্রেণির ত্রিকোণমিতি', 'নবম-দশম শ্রেণির ত্রিকোণমিতি'),
          classId: normalizeLegacyClassId(ex.classId),
          subjectId: normalizeLegacySubjectId(ex.subjectId),
        }));

        const migratedAttempts = (parsed.examAttempts ?? seed.examAttempts).map((att) => ({
          ...att,
          examTitle: att.examTitle.replace('নবম শ্রেণি সাধারণ বিজ্ঞান', 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান'),
          classId: normalizeLegacyClassId(att.classId),
          subjectId: normalizeLegacySubjectId(att.subjectId),
        }));

        cachedState = {
          ...seed,
          ...parsed,
          users: migratedUsers,
          classes: syncedClasses,
          groups: syncedGroups,
          subjects: syncedSubjects,
          chapters: syncedChapters,
          topics: syncedTopics,
          plans: migratedPlans,
          subscriptions: migratedSubscriptions,
          questions: ensureSequentialQuestionSerials(migratedQuestions),
          papers: migratedPapers,
          siteSettings,
          exams: migratedExams,
          examAttempts: migratedAttempts,
          slideDecks: parsed.slideDecks ?? seed.slideDecks,
        };
        writeStorage(DB_STORAGE_KEY, JSON.stringify(cachedState));
        return cachedState;
      } catch {
        // Fall through to seed
      }
    }
    const seeded = createSeedDatabase();
    seeded.questions = ensureSequentialQuestionSerials(seeded.questions);
    cachedState = seeded;
    writeStorage(DB_STORAGE_KEY, JSON.stringify(cachedState));
    return cachedState;
  },

  save(): void {
    if (!cachedState) return;
    writeStorage(DB_STORAGE_KEY, JSON.stringify(cachedState));
  },

  getCurrentUserId(): string | null {
    if (cachedSessionUserId !== undefined) return cachedSessionUserId;
    cachedSessionUserId = readStorage(SESSION_STORAGE_KEY);
    return cachedSessionUserId;
  },

  setCurrentUserId(userId: string | null): void {
    cachedSessionUserId = userId;
    writeStorage(SESSION_STORAGE_KEY, userId);
  },

  getCurrentUser(): UserProfile | null {
    const uid = this.getCurrentUserId();
    if (!uid) return null;
    const user = this.getState().users.find((u) => u.id === uid) ?? null;
    if (user && user.status === 'suspended') {
      this.setCurrentUserId(null);
      return null;
    }
    return user;
  },

  uid(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
  },

  logActivity(
    actor: UserProfile | null,
    action: string,
    targetType: ActivityLog['targetType'],
    targetId: string,
    details: string
  ): void {
    const state = this.getState();
    state.activityLogs.unshift({
      id: this.uid('log'),
      actorUserId: actor?.id ?? 'system',
      actorName: actor?.fullName ?? 'System',
      actorRole: actor?.role ?? 'student',
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
    if (state.activityLogs.length > 500) {
      state.activityLogs.length = 500;
    }
    this.save();
  },
};
