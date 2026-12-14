import type {
  AcademicClass,
  AcademicGroup,
  AcademicGroupCode,
  EducationLevel,
  Subject,
  SubjectCategory,
} from '../types/domain';

export const EDUCATION_LEVEL_LABELS: Record<
  EducationLevel,
  { name: string; nameBn: string; rangeLabel: string; rangeLabelBn: string }
> = {
  primary: {
    name: 'Primary',
    nameBn: 'প্রাথমিক স্তর',
    rangeLabel: 'Class 1–5',
    rangeLabelBn: 'শ্রেণি ১–৫',
  },
  secondary: {
    name: 'Secondary',
    nameBn: 'মাধ্যমিক স্তর',
    rangeLabel: 'Class 6–10',
    rangeLabelBn: 'শ্রেণি ৬–১০',
  },
  higher_secondary: {
    name: 'Higher Secondary',
    nameBn: 'উচ্চ মাধ্যমিক স্তর',
    rangeLabel: 'Class 11–12',
    rangeLabelBn: 'শ্রেণি ১১–১২',
  },
};

export const SUBJECT_CATEGORY_LABELS: Record<
  SubjectCategory,
  { name: string; nameBn: string }
> = {
  compulsory: { name: 'Compulsory', nameBn: 'আবশ্যিক' },
  group: { name: 'Group Subject', nameBn: 'বিভাগভিত্তিক' },
  optional: { name: 'Optional', nameBn: 'ঐচ্ছিক' },
  fourth: { name: 'Fourth Subject', nameBn: 'চতুর্থ বিষয়' },
};

export function inferEducationLevel(levelOrder: number): EducationLevel {
  if (levelOrder <= 5) return 'primary';
  if (levelOrder <= 10) return 'secondary';
  return 'higher_secondary';
}

export const NCTB_CLASSES: AcademicClass[] = [
  { id: 'cls-1', name: 'Class 1', nameBn: 'প্রথম শ্রেণি', slug: 'class-1', levelOrder: 1, educationLevel: 'primary', hasGroups: false, isActive: true },
  { id: 'cls-2', name: 'Class 2', nameBn: 'দ্বিতীয় শ্রেণি', slug: 'class-2', levelOrder: 2, educationLevel: 'primary', hasGroups: false, isActive: true },
  { id: 'cls-3', name: 'Class 3', nameBn: 'তৃতীয় শ্রেণি', slug: 'class-3', levelOrder: 3, educationLevel: 'primary', hasGroups: false, isActive: true },
  { id: 'cls-4', name: 'Class 4', nameBn: 'চতুর্থ শ্রেণি', slug: 'class-4', levelOrder: 4, educationLevel: 'primary', hasGroups: false, isActive: true },
  { id: 'cls-5', name: 'Class 5', nameBn: 'পঞ্চম শ্রেণি', slug: 'class-5', levelOrder: 5, educationLevel: 'primary', hasGroups: false, isActive: true },
  { id: 'cls-6', name: 'Class 6', nameBn: 'ষষ্ঠ শ্রেণি', slug: 'class-6', levelOrder: 6, educationLevel: 'secondary', hasGroups: false, isActive: true },
  { id: 'cls-7', name: 'Class 7', nameBn: 'সপ্তম শ্রেণি', slug: 'class-7', levelOrder: 7, educationLevel: 'secondary', hasGroups: false, isActive: true },
  { id: 'cls-8', name: 'Class 8', nameBn: 'অষ্টম শ্রেণি', slug: 'class-8', levelOrder: 8, educationLevel: 'secondary', hasGroups: false, isActive: true },
  { id: 'cls-9', name: 'Class 9-10', nameBn: 'নবম-দশম শ্রেণি', slug: 'class-9-10', levelOrder: 9, educationLevel: 'secondary', hasGroups: true, isActive: true },
  { id: 'cls-11', name: 'Class 11-12', nameBn: 'একাদশ-দ্বাদশ শ্রেণি', slug: 'class-11-12', levelOrder: 11, educationLevel: 'higher_secondary', hasGroups: true, isActive: true },
];

export const NCTB_GROUPS: AcademicGroup[] = [
  // Class 9-10 (SSC) Groups (preserving existing IDs grp-science, grp-arts, grp-commerce)
  { id: 'grp-science', classId: 'cls-9', code: 'science', name: 'Science', nameBn: 'বিজ্ঞান', isActive: true },
  { id: 'grp-arts', classId: 'cls-9', code: 'humanities', name: 'Humanities', nameBn: 'মানবিক', isActive: true },
  { id: 'grp-commerce', classId: 'cls-9', code: 'business', name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা', isActive: true },

  // Class 11-12 (HSC) Groups
  { id: 'grp-science-11', classId: 'cls-11', code: 'science', name: 'Science', nameBn: 'বিজ্ঞান', isActive: true },
  { id: 'grp-arts-11', classId: 'cls-11', code: 'humanities', name: 'Humanities', nameBn: 'মানবিক', isActive: true },
  { id: 'grp-commerce-11', classId: 'cls-11', code: 'business', name: 'Business Studies', nameBn: 'ব্যবসায় শিক্ষা', isActive: true },
];

export function normalizeLegacyClassId(classId: string): string {
  if (classId === 'cls-10') return 'cls-9';
  if (classId === 'cls-12') return 'cls-11';
  return classId;
}

export function normalizeLegacyGroupId(groupId: string | null | undefined): string | null | undefined {
  if (!groupId) return groupId;
  if (groupId === 'grp-science-10') return 'grp-science';
  if (groupId === 'grp-arts-10') return 'grp-arts';
  if (groupId === 'grp-commerce-10') return 'grp-commerce';
  if (groupId === 'grp-science-12') return 'grp-science-11';
  if (groupId === 'grp-arts-12') return 'grp-arts-11';
  if (groupId === 'grp-commerce-12') return 'grp-commerce-11';
  return groupId;
}

export function normalizeLegacySubjectId(subjectId: string): string {
  if (subjectId.startsWith('sub-10-')) return `sub-9-${subjectId.slice('sub-10-'.length)}`;
  if (subjectId.startsWith('sub-12-')) return `sub-11-${subjectId.slice('sub-12-'.length)}`;
  return subjectId;
}

export function normalizeLegacyChapterId(chapterId: string): string {
  if (chapterId.startsWith('ch-sub-10-')) return `ch-sub-9-${chapterId.slice('ch-sub-10-'.length)}`;
  if (chapterId.startsWith('ch-sub-12-')) return `ch-sub-11-${chapterId.slice('ch-sub-12-'.length)}`;
  return chapterId;
}

export function normalizeLegacyTopicId(topicId: string | null | undefined): string | null | undefined {
  if (!topicId) return topicId;
  if (topicId.startsWith('topic-ch-sub-10-')) return `topic-ch-sub-9-${topicId.slice('topic-ch-sub-10-'.length)}`;
  if (topicId.startsWith('topic-ch-sub-12-')) return `topic-ch-sub-11-${topicId.slice('topic-ch-sub-12-'.length)}`;
  return topicId;
}

function groupIdFor(level: 9 | 11, code: AcademicGroupCode): string {
  if (level === 9) {
    if (code === 'science') return 'grp-science';
    if (code === 'humanities') return 'grp-arts';
    return 'grp-commerce';
  }
  if (code === 'science') return `grp-science-${level}`;
  if (code === 'humanities') return `grp-arts-${level}`;
  return `grp-commerce-${level}`;
}

function buildPrimarySubjects(): Subject[] {
  const result: Subject[] = [];

  for (const level of [1, 2] as const) {
    const classId = `cls-${level}`;
    result.push(
      { id: `sub-${level}-bangla`, classId, category: 'compulsory', name: 'Amar Bangla Boi', nameBn: 'আমার বাংলা বই', code: `BAN-${level}`, isActive: true },
      { id: `sub-${level}-english`, classId, category: 'compulsory', name: 'English for Today', nameBn: 'ইংরেজি', code: `ENG-${level}`, isActive: true },
      { id: `sub-${level}-math`, classId, category: 'compulsory', name: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', code: `MATH-${level}`, isActive: true }
    );
  }

  for (const level of [3, 4, 5] as const) {
    const classId = `cls-${level}`;
    result.push(
      { id: `sub-${level}-bangla`, classId, category: 'compulsory', name: 'Amar Bangla Boi', nameBn: 'আমার বাংলা বই', code: `BAN-${level}`, isActive: true },
      { id: `sub-${level}-english`, classId, category: 'compulsory', name: 'English for Today', nameBn: 'ইংরেজি', code: `ENG-${level}`, isActive: true },
      { id: `sub-${level}-math`, classId, category: 'compulsory', name: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', code: `MATH-${level}`, isActive: true },
      { id: `sub-${level}-science`, classId, category: 'compulsory', name: 'Elementary Science', nameBn: 'প্রাথমিক বিজ্ঞান', code: `SCI-${level}`, isActive: true },
      { id: `sub-${level}-bgs`, classId, category: 'compulsory', name: 'Bangladesh and Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', code: `BGS-${level}`, isActive: true },
      { id: `sub-${level}-religion`, classId, category: 'compulsory', name: 'Religion and Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', code: `REL-${level}`, isActive: true }
    );
  }

  return result;
}

function buildJuniorSecondarySubjects(): Subject[] {
  const result: Subject[] = [];
  for (const level of [6, 7, 8] as const) {
    const classId = `cls-${level}`;
    // Preserve exact legacy IDs for 1st paper & core subjects; separate 2nd papers cleanly
    result.push(
      { id: `sub-${level}-bangla`, classId, category: 'compulsory', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: `BAN1-${level}`, isActive: true },
      { id: `sub-${level}-bangla-2`, classId, category: 'compulsory', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', code: `BAN2-${level}`, isActive: true },
      { id: `sub-${level}-english`, classId, category: 'compulsory', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: `ENG1-${level}`, isActive: true },
      { id: `sub-${level}-english-2`, classId, category: 'compulsory', name: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', code: `ENG2-${level}`, isActive: true },
      { id: `sub-${level}-math`, classId, category: 'compulsory', name: 'Mathematics', nameBn: 'গণিত', code: `MATH-${level}`, isActive: true },
      { id: `sub-${level}-science`, classId, category: 'compulsory', name: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', code: `SCI-${level}`, isActive: true },
      { id: `sub-${level}-bgs`, classId, category: 'compulsory', name: 'Bangladesh and Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', code: `BGS-${level}`, isActive: true },
      { id: `sub-${level}-ict`, classId, category: 'compulsory', name: 'Information and Communication Technology', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: `ICT-${level}`, isActive: true },
      { id: `sub-${level}-religion`, classId, category: 'compulsory', name: 'Religion and Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', code: `REL-${level}`, isActive: true },
      { id: `sub-${level}-agri`, classId, category: 'optional', name: 'Agriculture Studies', nameBn: 'কৃষি শিক্ষা', code: `AGR-${level}`, isActive: true },
      { id: `sub-${level}-home`, classId, category: 'optional', name: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', code: `HOM-${level}`, isActive: true },
      { id: `sub-${level}-work`, classId, category: 'optional', name: 'Work and Life Oriented Education', nameBn: 'কর্ম ও জীবনমুখী শিক্ষা', code: `WLO-${level}`, isActive: true }
    );
  }
  return result;
}

function buildSscSubjects(): Subject[] {
  const result: Subject[] = [];
  for (const level of [9] as const) {
    const classId = `cls-${level}`;
    const gSci = groupIdFor(level, 'science');
    const gArt = groupIdFor(level, 'humanities');
    const gBus = groupIdFor(level, 'business');

    // Common compulsory for all 3 groups (groupId: null) — 1st & 2nd Papers separated
    result.push(
      { id: `sub-${level}-bangla`, classId, groupId: null, category: 'compulsory', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: '101', isActive: true },
      { id: `sub-${level}-bangla-2`, classId, groupId: null, category: 'compulsory', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', code: '102', isActive: true },
      { id: `sub-${level}-english`, classId, groupId: null, category: 'compulsory', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: '107', isActive: true },
      { id: `sub-${level}-english-2`, classId, groupId: null, category: 'compulsory', name: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', code: '108', isActive: true },
      { id: `sub-${level}-math`, classId, groupId: null, category: 'compulsory', name: 'Mathematics', nameBn: 'গণিত', code: '109', isActive: true },
      { id: `sub-${level}-ict`, classId, groupId: null, category: 'compulsory', name: 'Information and Communication Technology', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '154', isActive: true },
      { id: `sub-${level}-religion`, classId, groupId: null, category: 'compulsory', name: 'Religion and Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', code: '111', isActive: true },

      // Science-compulsory board subject & Science Group subjects
      { id: `sub-${level}-bgs`, classId, groupId: gSci, groupIds: [gSci], category: 'compulsory', name: 'Bangladesh and Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', code: '150', isActive: true },
      { id: `sub-${level}-physics`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Physics', nameBn: 'পদার্থবিজ্ঞান', code: '136', isActive: true },
      { id: `sub-${level}-chemistry`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Chemistry', nameBn: 'রসায়ন', code: '137', isActive: true },
      { id: `sub-${level}-biology`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Biology', nameBn: 'জীববিজ্ঞান', code: '138', isActive: true },
      { id: `sub-${level}-hmath`, classId, groupId: gSci, groupIds: [gSci], category: 'fourth', name: 'Higher Mathematics', nameBn: 'উচ্চতর গণিত', code: '126', isActive: true },

      // General Science (Compulsory for Humanities & Business Studies; keep legacy id sub-{level}-science)
      { id: `sub-${level}-science`, classId, groupId: gArt, groupIds: [gArt, gBus], category: 'compulsory', name: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', code: '127', isActive: true },

      // Humanities Group Subjects
      { id: `sub-${level}-history`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'History of Bangladesh and World Civilization', nameBn: 'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা', code: '153', isActive: true },
      { id: `sub-${level}-geography`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Geography and Environment', nameBn: 'ভূগোল ও পরিবেশ', code: '110', isActive: true },
      { id: `sub-${level}-economics`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Economics', nameBn: 'অর্থনীতি', code: '141', isActive: true },
      { id: `sub-${level}-civics`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Civics and Citizenship', nameBn: 'পৌরনীতি ও নাগরিকতা', code: '140', isActive: true },

      // Business Studies Group Subjects
      { id: `sub-${level}-accounting`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Accounting', nameBn: 'হিসাববিজ্ঞান', code: '146', isActive: true },
      { id: `sub-${level}-finance`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Finance and Banking', nameBn: 'ফিন্যান্স ও ব্যাংকিং', code: '152', isActive: true },
      { id: `sub-${level}-business-ent`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Business Entrepreneurship', nameBn: 'ব্যবসায় উদ্যোগ', code: '143', isActive: true },

      // Cross-group Fourth & Optional Subjects (Class 9-10)
      { id: `sub-${level}-agri`, classId, groupId: null, groupIds: [gSci, gArt, gBus], category: 'fourth', name: 'Agriculture Studies', nameBn: 'কৃষি শিক্ষা', code: '134', isActive: true },
      { id: `sub-${level}-home-sci`, classId, groupId: null, groupIds: [gSci, gArt, gBus], category: 'optional', name: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', code: '151', isActive: true }
    );
  }
  return result;
}

function buildHscSubjects(): Subject[] {
  const result: Subject[] = [];
  for (const level of [11] as const) {
    const classId = `cls-${level}`;
    const gSci = groupIdFor(level, 'science');
    const gArt = groupIdFor(level, 'humanities');
    const gBus = groupIdFor(level, 'business');

    // Common Compulsory across all 3 HSC groups — 1st & 2nd Papers separated
    result.push(
      { id: `sub-${level}-bangla`, classId, groupId: null, category: 'compulsory', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: '101', isActive: true },
      { id: `sub-${level}-bangla-2`, classId, groupId: null, category: 'compulsory', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', code: '102', isActive: true },
      { id: `sub-${level}-english`, classId, groupId: null, category: 'compulsory', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: '107', isActive: true },
      { id: `sub-${level}-english-2`, classId, groupId: null, category: 'compulsory', name: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', code: '108', isActive: true },
      { id: `sub-${level}-ict`, classId, groupId: null, category: 'compulsory', name: 'Information and Communication Technology', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '275', isActive: true },

      // HSC Science Group — 1st & 2nd Papers separated
      { id: `sub-${level}-physics`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Physics 1st Paper', nameBn: 'পদার্থবিজ্ঞান ১ম পত্র', code: '174', isActive: true },
      { id: `sub-${level}-physics-2`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Physics 2nd Paper', nameBn: 'পদার্থবিজ্ঞান ২য় পত্র', code: '175', isActive: true },
      { id: `sub-${level}-chemistry`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Chemistry 1st Paper', nameBn: 'রসায়ন ১ম পত্র', code: '176', isActive: true },
      { id: `sub-${level}-chemistry-2`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Chemistry 2nd Paper', nameBn: 'রসায়ন ২য় পত্র', code: '177', isActive: true },
      { id: `sub-${level}-biology`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Biology 1st Paper', nameBn: 'জীববিজ্ঞান ১ম পত্র', code: '178', isActive: true },
      { id: `sub-${level}-biology-2`, classId, groupId: gSci, groupIds: [gSci], category: 'group', name: 'Biology 2nd Paper', nameBn: 'জীববিজ্ঞান ২য় পত্র', code: '179', isActive: true },
      { id: `sub-${level}-hmath`, classId, groupId: gSci, groupIds: [gSci], category: 'fourth', name: 'Higher Mathematics 1st Paper', nameBn: 'উচ্চতর গণিত ১ম পত্র', code: '265', isActive: true },
      { id: `sub-${level}-hmath-2`, classId, groupId: gSci, groupIds: [gSci], category: 'fourth', name: 'Higher Mathematics 2nd Paper', nameBn: 'উচ্চতর গণিত ২য় পত্র', code: '266', isActive: true },
      { id: `sub-${level}-stats-sci`, classId, groupId: gSci, groupIds: [gSci, gBus], category: 'fourth', name: 'Statistics 1st Paper', nameBn: 'পরিসংখ্যান ১ম পত্র', code: '129', isActive: true },
      { id: `sub-${level}-stats-sci-2`, classId, groupId: gSci, groupIds: [gSci, gBus], category: 'fourth', name: 'Statistics 2nd Paper', nameBn: 'পরিসংখ্যান ২য় পত্র', code: '130', isActive: true },

      // HSC Humanities / Arts Group — 1st & 2nd Papers separated
      { id: `sub-${level}-economics`, classId, groupId: gArt, groupIds: [gArt, gBus], category: 'group', name: 'Economics 1st Paper', nameBn: 'অর্থনীতি ১ম পত্র', code: '109', isActive: true },
      { id: `sub-${level}-economics-2`, classId, groupId: gArt, groupIds: [gArt, gBus], category: 'group', name: 'Economics 2nd Paper', nameBn: 'অর্থনীতি ২য় পত্র', code: '110', isActive: true },
      { id: `sub-${level}-civics`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Civics and Good Governance 1st Paper', nameBn: 'পৌরনীতি ও সুশাসন ১ম পত্র', code: '269', isActive: true },
      { id: `sub-${level}-civics-2`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Civics and Good Governance 2nd Paper', nameBn: 'পৌরনীতি ও সুশাসন ২য় পত্র', code: '270', isActive: true },
      { id: `sub-${level}-history`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'History 1st Paper', nameBn: 'ইতিহাস ১ম পত্র', code: '304', isActive: true },
      { id: `sub-${level}-history-2`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'History 2nd Paper', nameBn: 'ইতিহাস ২য় পত্র', code: '305', isActive: true },
      { id: `sub-${level}-islamic-history`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Islamic History and Culture 1st Paper', nameBn: 'ইসলামের ইতিহাস ও সংস্কৃতি ১ম পত্র', code: '267', isActive: true },
      { id: `sub-${level}-islamic-history-2`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Islamic History and Culture 2nd Paper', nameBn: 'ইসলামের ইতিহাস ও সংস্কৃতি ২য় পত্র', code: '268', isActive: true },
      { id: `sub-${level}-sociology`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Sociology 1st Paper', nameBn: 'সমাজবিজ্ঞান ১ম পত্র', code: '117', isActive: true },
      { id: `sub-${level}-sociology-2`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Sociology 2nd Paper', nameBn: 'সমাজবিজ্ঞান ২য় পত্র', code: '118', isActive: true },
      { id: `sub-${level}-logic`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Logic 1st Paper', nameBn: 'যুক্তিবিদ্যা ১ম পত্র', code: '121', isActive: true },
      { id: `sub-${level}-logic-2`, classId, groupId: gArt, groupIds: [gArt], category: 'group', name: 'Logic 2nd Paper', nameBn: 'যুক্তিবিদ্যা ২য় পত্র', code: '122', isActive: true },
      { id: `sub-${level}-geography`, classId, groupId: gArt, groupIds: [gArt], category: 'fourth', name: 'Geography 1st Paper', nameBn: 'ভূগোল ১ম পত্র', code: '125', isActive: true },
      { id: `sub-${level}-geography-2`, classId, groupId: gArt, groupIds: [gArt], category: 'fourth', name: 'Geography 2nd Paper', nameBn: 'ভূগোল ২য় পত্র', code: '126', isActive: true },
      { id: `sub-${level}-social-work`, classId, groupId: gArt, groupIds: [gArt], category: 'optional', name: 'Social Work 1st Paper', nameBn: 'সমাজকর্ম ১ম পত্র', code: '271', isActive: true },
      { id: `sub-${level}-social-work-2`, classId, groupId: gArt, groupIds: [gArt], category: 'optional', name: 'Social Work 2nd Paper', nameBn: 'সমাজকর্ম ২য় পত্র', code: '272', isActive: true },

      // HSC Business Studies / Commerce Group — 1st & 2nd Papers separated
      { id: `sub-${level}-accounting`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Accounting 1st Paper', nameBn: 'হিসাববিজ্ঞান ১ম পত্র', code: '253', isActive: true },
      { id: `sub-${level}-accounting-2`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Accounting 2nd Paper', nameBn: 'হিসাববিজ্ঞান ২য় পত্র', code: '254', isActive: true },
      { id: `sub-${level}-bom`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Business Organization and Management 1st Paper', nameBn: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র', code: '277', isActive: true },
      { id: `sub-${level}-bom-2`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Business Organization and Management 2nd Paper', nameBn: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ২য় পত্র', code: '278', isActive: true },
      { id: `sub-${level}-fbi`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Finance, Banking and Insurance 1st Paper', nameBn: 'ফিন্যান্স, ব্যাংকিং ও বিমা ১ম পত্র', code: '292', isActive: true },
      { id: `sub-${level}-fbi-2`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Finance, Banking and Insurance 2nd Paper', nameBn: 'ফিন্যান্স, ব্যাংকিং ও বিমা ২য় পত্র', code: '293', isActive: true },
      { id: `sub-${level}-pmm`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Production Management and Marketing 1st Paper', nameBn: 'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র', code: '286', isActive: true },
      { id: `sub-${level}-pmm-2`, classId, groupId: gBus, groupIds: [gBus], category: 'group', name: 'Production Management and Marketing 2nd Paper', nameBn: 'উৎপাদন ব্যবস্থাপনা ও বিপণন ২য় পত্র', code: '287', isActive: true },

      // HSC Optional / Fourth Subjects — 1st & 2nd Papers separated
      { id: `sub-${level}-agri`, classId, groupId: null, groupIds: [gSci, gArt, gBus], category: 'fourth', name: 'Agriculture Education 1st Paper', nameBn: 'কৃষি শিক্ষা ১ম পত্র', code: '239', isActive: true },
      { id: `sub-${level}-agri-2`, classId, groupId: null, groupIds: [gSci, gArt, gBus], category: 'fourth', name: 'Agriculture Education 2nd Paper', nameBn: 'কৃষি শিক্ষা ২য় পত্র', code: '240', isActive: true },
      { id: `sub-${level}-psychology`, classId, groupId: null, groupIds: [gSci, gArt], category: 'optional', name: 'Psychology 1st Paper', nameBn: 'মনোবিজ্ঞান ১ম পত্র', code: '123', isActive: true },
      { id: `sub-${level}-psychology-2`, classId, groupId: null, groupIds: [gSci, gArt], category: 'optional', name: 'Psychology 2nd Paper', nameBn: 'মনোবিজ্ঞান ২য় পত্র', code: '124', isActive: true }
    );
  }
  return result;
}

export const NCTB_SUBJECTS: Subject[] = [
  ...buildPrimarySubjects(),
  ...buildJuniorSecondarySubjects(),
  ...buildSscSubjects(),
  ...buildHscSubjects(),
];

/**
 * Helper to retrieve combined subjects for a class and optional group.
 * - For Classes 1–8 (hasGroups = false), returns all subjects for that class regardless of groupId.
 * - For Classes 9–12 (hasGroups = true), combines common compulsory subjects (no specific group)
 *   with group-specific, optional, and fourth subjects assigned to the selected groupId.
 */
export function getSubjectsForClassAndGroup(
  allSubjects: Subject[],
  cls: AcademicClass | undefined,
  selectedGroupId?: string | null,
  includeInactive = false
): Subject[] {
  if (!cls) return [];
  const base = allSubjects.filter(
    (s) => s.classId === cls.id && (includeInactive || s.isActive)
  );
  if (!cls.hasGroups || !selectedGroupId) {
    return base;
  }
  return base.filter((s) => {
    const hasSpecificGroups =
      (s.groupIds && s.groupIds.length > 0) || Boolean(s.groupId);
    if (!hasSpecificGroups) return true; // Common across all groups
    if (s.groupIds && s.groupIds.length > 0) {
      return s.groupIds.includes(selectedGroupId);
    }
    return s.groupId === selectedGroupId;
  });
}

export function subjectBelongsToGroup(subject: Subject, groupId: string | null): boolean {
  const hasSpecificGroups =
    (subject.groupIds && subject.groupIds.length > 0) || Boolean(subject.groupId);
  if (!groupId) return !hasSpecificGroups;
  if (!hasSpecificGroups) return true;
  if (subject.groupIds && subject.groupIds.length > 0) {
    return subject.groupIds.includes(groupId);
  }
  return subject.groupId === groupId;
}

/**
 * Prevents duplicate subjects within the same class and group scope.
 */
export function findDuplicateSubject(
  existingSubjects: Subject[],
  candidate: {
    id?: string;
    classId: string;
    groupId?: string | null;
    groupIds?: string[];
    name: string;
    nameBn: string;
    code: string;
  }
): Subject | undefined {
  const normEn = candidate.name.trim().toLowerCase();
  const normBn = candidate.nameBn.trim().toLowerCase();
  const normCode = candidate.code.trim().toLowerCase();

  const candidateGroups =
    candidate.groupIds && candidate.groupIds.length > 0
      ? candidate.groupIds
      : candidate.groupId
      ? [candidate.groupId]
      : [];

  return existingSubjects.find((s) => {
    if (candidate.id && s.id === candidate.id) return false;
    if (s.classId !== candidate.classId) return false;

    const existingGroups =
      s.groupIds && s.groupIds.length > 0
        ? s.groupIds
        : s.groupId
        ? [s.groupId]
        : [];

    // Overlap occurs if either is common (empty group list) or they share any groupId
    const groupsOverlap =
      candidateGroups.length === 0 ||
      existingGroups.length === 0 ||
      candidateGroups.some((g) => existingGroups.includes(g));

    if (!groupsOverlap) return false;

    const sameName =
      (normEn && s.name.trim().toLowerCase() === normEn) ||
      (normBn && s.nameBn.trim().toLowerCase() === normBn);
    const sameCode = normCode && normCode !== 'SUB' && s.code.trim().toLowerCase() === normCode;
    return sameName || sameCode;
  });
}

export interface ClassDisplayCard {
  id: string;
  primaryClass: AcademicClass;
  memberClassIds: string[];
  name: string;
  nameBn: string;
  educationLevel: EducationLevel;
  hasGroups: boolean;
  levelOrder: number;
}

/**
 * Returns display cards for active classes.
 * Class 9-10 (cls-9) and Class 11-12 (cls-11) are unified across the entire system;
 * if any legacy cls-10 or cls-12 entry exists, it is absorbed cleanly.
 */
export function buildClassDisplayCards(classes: AcademicClass[]): ClassDisplayCard[] {
  const sorted = classes
    .filter((c) => c.isActive)
    .slice()
    .sort((a, b) => a.levelOrder - b.levelOrder);

  const cards: ClassDisplayCard[] = [];
  const consumedIds = new Set<string>();

  for (const cls of sorted) {
    if (consumedIds.has(cls.id)) continue;

    if (cls.levelOrder === 9 || cls.id === 'cls-9') {
      const cls10 = sorted.find((c) => c.levelOrder === 10 || c.id === 'cls-10');
      consumedIds.add(cls.id);
      if (cls10) consumedIds.add(cls10.id);
      cards.push({
        id: 'card-9-10',
        primaryClass: cls,
        memberClassIds: cls10 ? [cls.id, cls10.id] : [cls.id],
        name: 'Class 9-10',
        nameBn: 'নবম-দশম শ্রেণি',
        educationLevel: cls.educationLevel || 'secondary',
        hasGroups: cls.hasGroups || Boolean(cls10?.hasGroups),
        levelOrder: 9,
      });
      continue;
    }

    if (cls.levelOrder === 11 || cls.id === 'cls-11') {
      const cls12 = sorted.find((c) => c.levelOrder === 12 || c.id === 'cls-12');
      consumedIds.add(cls.id);
      if (cls12) consumedIds.add(cls12.id);
      cards.push({
        id: 'card-11-12',
        primaryClass: cls,
        memberClassIds: cls12 ? [cls.id, cls12.id] : [cls.id],
        name: 'Class 11-12',
        nameBn: 'একাদশ-দ্বাদশ শ্রেণি',
        educationLevel: cls.educationLevel || 'higher_secondary',
        hasGroups: cls.hasGroups || Boolean(cls12?.hasGroups),
        levelOrder: 11,
      });
      continue;
    }

    consumedIds.add(cls.id);
    cards.push({
      id: cls.id,
      primaryClass: cls,
      memberClassIds: [cls.id],
      name: cls.name,
      nameBn: cls.nameBn,
      educationLevel: cls.educationLevel || inferEducationLevel(cls.levelOrder),
      hasGroups: cls.hasGroups,
      levelOrder: cls.levelOrder,
    });
  }

  return cards;
}

