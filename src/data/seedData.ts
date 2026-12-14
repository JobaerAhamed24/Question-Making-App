import type {
  AcademicClass,
  AcademicGroup,
  ActivityLog,
  Chapter,
  ContactMessage,
  ExamAttempt,
  ExportRecord,
  FaqItem,
  LiveExam,
  Notice,
  Payment,
  PaymentMethod,
  Plan,
  Question,
  QuestionPaper,
  QuestionType,
  SiteSettings,
  SlideDeck,
  Subject,
  Subscription,
  Topic,
  UserProfile,
} from '../types/domain';
import { NCTB_CLASSES, NCTB_GROUPS, NCTB_SUBJECTS } from './curriculumData';

export interface AppDatabaseState {
  users: UserProfile[];
  passwordsByUserId: Record<string, string>;
  classes: AcademicClass[];
  groups: AcademicGroup[];
  subjects: Subject[];
  chapters: Chapter[];
  topics: Topic[];
  questionTypes: QuestionType[];
  questions: Question[];
  plans: Plan[];
  paymentMethods: PaymentMethod[];
  payments: Payment[];
  subscriptions: Subscription[];
  favoritesByUserId: Record<string, string[]>;
  savedByUserId: Record<string, string[]>;
  papers: QuestionPaper[];
  exports: ExportRecord[];
  notices: Notice[];
  faqs: FaqItem[];
  contactMessages: ContactMessage[];
  siteSettings: SiteSettings;
  activityLogs: ActivityLog[];
  exams: LiveExam[];
  examAttempts: ExamAttempt[];
  slideDecks: SlideDeck[];
}

const createdAt = '2026-01-01T00:00:00.000Z';
const activeUntil = '2099-12-31T23:59:59.000Z';

export const DEFAULT_PRIVACY_SETTINGS = {
  showProfilePublicly: true,
  showSchool: true,
  showExamHistory: true,
  showSubjectPerformance: true,
  showAchievements: true,
};

export const GEOMETRY_TRIANGLE_SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><rect width="400" height="240" fill="#f5efe2"/><path d="M100 190 205 40l105 150Z" fill="none" stroke="#263a34" stroke-width="5"/><path d="M205 40v150" stroke="#c58a3a" stroke-width="3" stroke-dasharray="8 7"/><text x="196" y="218" font-family="sans-serif" font-size="18" fill="#263a34">Triangle</text></svg>')}`;
export const PHYSICS_CIRCUIT_SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><rect width="400" height="240" fill="#f5efe2"/><path d="M80 60h90m60 0h90v120h-90m-60 0H80V60m90-16v32m60-32v32m-70 72h80m-65-12 50 24m-50 0 50-24" fill="none" stroke="#263a34" stroke-width="5"/><circle cx="200" cy="60" r="30" fill="none" stroke="#c58a3a" stroke-width="4"/><text x="188" y="67" font-family="sans-serif" font-size="18" fill="#263a34">R</text></svg>')}`;

const classes: AcademicClass[] = structuredClone(NCTB_CLASSES);

const groups: AcademicGroup[] = structuredClone(NCTB_GROUPS);

const subjects: Subject[] = structuredClone(NCTB_SUBJECTS);

function buildSubjectChaptersAndTopics(subjectList: Subject[]): { chapters: Chapter[]; topics: Topic[] } {
  const generatedChapters: Chapter[] = [];
  const generatedTopics: Topic[] = [];

  const getTemplates = (sub: Subject): Array<{ name: string; nameBn: string; topics: Array<{ name: string; nameBn: string }> }> => {
    const id = sub.id.toLowerCase();
    const en = sub.name.toLowerCase();

    if (id.includes('bangla-2') || en.includes('bangla 2nd')) {
      return [
        {
          name: 'Language & Phonology',
          nameBn: 'ভাষা ও ধ্বনিতত্ত্ব',
          topics: [
            { name: 'Origin and Nature of Bangla Language', nameBn: 'বাংলা ভাষার উৎপত্তি ও বৈশিষ্ট্য' },
            { name: 'Vowels, Consonants and Pronunciation Rules', nameBn: 'ধ্বনি, বর্ণ ও উচ্চারণ বিধি' },
          ],
        },
        {
          name: 'Word Formation & Grammar',
          nameBn: 'শব্দগঠন ও ব্যাকরণ',
          topics: [
            { name: 'Parts of Speech & Sandhi', nameBn: 'পদ প্রকরণ ও সন্ধি' },
            { name: 'Samas, Prefixes & Suffixes', nameBn: 'সমাস, উপসর্গ ও প্রত্যয়' },
          ],
        },
        {
          name: 'Composition & Writing',
          nameBn: 'নির্মিতি ও রচনা',
          topics: [
            { name: 'Summary, Precis & Amplification', nameBn: 'সারাংশ, সারমর্ম ও ভাবসম্প্রসারণ' },
            { name: 'Formal Letters, Reports & Essays', nameBn: 'আবেদনপত্র, প্রতিবেদন ও প্রবন্ধ রচনা' },
          ],
        },
      ];
    }

    if (id.includes('bangla')) {
      return [
        {
          name: 'Prose & Short Stories',
          nameBn: 'গদ্য ও ছোটগল্প',
          topics: [
            { name: 'Theme, Plot & Character Analysis', nameBn: 'মূলভাব, কাহিনি ও চরিত্র বিশ্লেষণ' },
            { name: 'Author Introduction & Vocabulary', nameBn: 'লেখক পরিচিতি ও শব্দার্থ' },
          ],
        },
        {
          name: 'Poetry & Rhymes',
          nameBn: 'পদ্য ও কবিতা',
          topics: [
            { name: 'Poetic Imagery & Central Theme', nameBn: 'কবিতার মূলভাব ও কাব্যসৌন্দর্য' },
            { name: 'Explanations & Creative Questions', nameBn: 'ব্যাখ্যা ও সৃজনশীল অনুশীলন' },
          ],
        },
        {
          name: 'Supplementary Reader & Drama',
          nameBn: 'সহপাঠ ও নাটক',
          topics: [
            { name: 'Novel & Drama Appreciation', nameBn: 'উপন্যাস ও নাটক পাঠ বিশ্লেষণ' },
          ],
        },
      ];
    }

    if (id.includes('english-2') || en.includes('english 2nd')) {
      return [
        {
          name: 'Parts of Speech, Articles & Prepositions',
          nameBn: 'পার্টস অব স্পিচ, আর্টিকেল ও প্রিপজিশন',
          topics: [
            { name: 'Use of Articles & Appropriate Prepositions', nameBn: 'আর্টিকেল ও প্রিপজিশনের ব্যবহার' },
            { name: 'Modifiers & Connectors', nameBn: 'মডিফায়ার ও লিংকিং ওয়ার্ডস' },
          ],
        },
        {
          name: 'Tense, Voice & Narration',
          nameBn: 'টেন্স, ভয়েস ও ন্যারেশন',
          topics: [
            { name: 'Right Form of Verbs', nameBn: 'ক্রিয়ার সঠিক রূপ' },
            { name: 'Changing Sentences & Speech', nameBn: 'বাক্য রূপান্তর ও উক্তি পরিবর্তন' },
          ],
        },
        {
          name: 'Composition & Formal Writing',
          nameBn: 'কম্পোজিশন ও ফরমাল রাইটিং',
          topics: [
            { name: 'Paragraph, Application & Email Writing', nameBn: 'প্যারাগ্রাফ, আবেদনপত্র ও ইমেইল' },
            { name: 'Essay & Report Writing', nameBn: 'রচনা ও প্রতিবেদন লিখন' },
          ],
        },
      ];
    }

    if (id.includes('english')) {
      return [
        {
          name: 'Reading Comprehension',
          nameBn: 'রিডিং কম্প্রিহেনশন',
          topics: [
            { name: 'Seen Passage & Vocabulary', nameBn: 'সিন প্যাসেজ ও শব্দভাণ্ডার' },
            { name: 'Information Transfer & Summary', nameBn: 'তথ্য স্থানান্তর ও সারসংক্ষেপ' },
          ],
        },
        {
          name: 'Cloze Test & Rearranging',
          nameBn: 'ক্লোজ টেস্ট ও রিঅ্যারেঞ্জিং',
          topics: [
            { name: 'Fill in the Blanks with & without Clues', nameBn: 'ক্লুসহ ও ক্লুবিহীন শূন্যস্থান পূরণ' },
            { name: 'Rearranging Sentences', nameBn: 'বাক্য সাজানো' },
          ],
        },
        {
          name: 'Guided & Creative Writing',
          nameBn: 'গাইডেড ও ক্রিয়েটিভ রাইটিং',
          topics: [
            { name: 'Story Completion & Dialogue Writing', nameBn: 'গল্প সম্পূর্ণকরণ ও সংলাপ রচনা' },
          ],
        },
      ];
    }

    if (id.includes('physics-2')) {
      return [
        {
          name: 'Thermodynamics',
          nameBn: 'তাপগতিবিদ্যা',
          topics: [
            { name: 'Laws of Thermodynamics', nameBn: 'তাপগতিবিদ্যার সূত্রাবলি' },
            { name: 'Heat Engine & Entropy', nameBn: 'তাপ ইঞ্জিন ও এনট্রপি' },
          ],
        },
        {
          name: 'Electrostatics & Current Electricity',
          nameBn: 'স্থির তড়িৎ ও চল তড়িৎ',
          topics: [
            { name: "Coulomb's Law & Electric Potential", nameBn: 'কুলম্বের সূত্র ও তড়িৎ বিভব' },
            { name: "Ohm's Law & Kirchhoff's Circuits", nameBn: 'ওহমের সূত্র ও কার্শফের বর্তনী' },
          ],
        },
        {
          name: 'Optics & Modern Physics',
          nameBn: 'আলোকবিজ্ঞান ও আধুনিক পদার্থবিজ্ঞান',
          topics: [
            { name: 'Interference & Diffraction of Light', nameBn: 'আলোর ব্যতিচার ও অপবর্তন' },
            { name: 'Photoelectric Effect & Nuclear Physics', nameBn: 'আলোক তড়িৎ ক্রিয়া ও নিউক্লিয়ার পদার্থবিজ্ঞান' },
          ],
        },
      ];
    }

    if (id.includes('physics')) {
      return [
        {
          name: 'Physical World & Measurement',
          nameBn: 'ভৌত জগৎ ও পরিমাপ',
          topics: [
            { name: 'Units, Dimensions & Errors', nameBn: 'একক, মাত্রা ও ত্রুটি বিশ্লেষণ' },
            { name: 'Vectors & Scalar Quantities', nameBn: 'ভেক্টর ও স্কেলার রাশি' },
          ],
        },
        {
          name: 'Motion, Force & Newtonian Mechanics',
          nameBn: 'গতি, বল ও নিউটনিয়ান বলবিদ্যা',
          topics: [
            { name: 'Equations of Motion', nameBn: 'গতির সমীকরণসমূহ' },
            { name: "Newton's Laws & Momentum", nameBn: 'নিউটনের সূত্র ও ভরবেগ' },
          ],
        },
        {
          name: 'Work, Power & Energy',
          nameBn: 'কাজ, ক্ষমতা ও শক্তি',
          topics: [
            { name: 'Kinetic & Potential Energy', nameBn: 'গতিশক্তি ও বিভবশক্তি' },
            { name: 'Conservation of Energy', nameBn: 'শক্তির সংরক্ষণশীলতা নীতি' },
          ],
        },
      ];
    }

    if (id.includes('chemistry-2')) {
      return [
        {
          name: 'Environmental Chemistry',
          nameBn: 'পরিবেশ রসায়ন',
          topics: [
            { name: 'Gas Laws & Ideal Gas Equation', nameBn: 'গ্যাসের সূত্র ও আদর্শ গ্যাস সমীকরণ' },
            { name: 'Acid-Base Theories & Water Pollution', nameBn: 'অম্ল-ক্ষারক মতবাদ ও পানি দূষণ' },
          ],
        },
        {
          name: 'Organic Chemistry',
          nameBn: 'জৈব রসায়ন',
          topics: [
            { name: 'Hydrocarbons & Functional Groups', nameBn: 'হাইড্রোকার্বন ও কার্যকরী মূলক' },
            { name: 'Reaction Mechanisms & Isomerism', nameBn: 'বিক্রিয়া কৌশল ও সমানুতা' },
          ],
        },
      ];
    }

    if (id.includes('chemistry')) {
      return [
        {
          name: 'Structure of Matter & Atomic Models',
          nameBn: 'পদার্থের গঠন ও পরমাণু মডেল',
          topics: [
            { name: 'Electron Configuration & Quantum Numbers', nameBn: 'ইলেকট্রন বিন্যাস ও কোয়ান্টাম সংখ্যা' },
            { name: 'Periodic Table & Chemical Bonding', nameBn: 'পর্যায় সারণি ও রাসায়নিক বন্ধন' },
          ],
        },
        {
          name: 'Chemical Changes & Equilibrium',
          nameBn: 'রাসায়নিক পরিবর্তন ও সাম্যাবস্থা',
          topics: [
            { name: 'Reaction Rate & Equilibrium Constant', nameBn: 'বিক্রিয়ার হার ও সাম্যধ্রুবক' },
            { name: 'pH Scale & Buffer Solutions', nameBn: 'pH স্কেল ও বাফার দ্রবণ' },
          ],
        },
      ];
    }

    if (id.includes('biology-2')) {
      return [
        {
          name: 'Animal Diversity & Classification',
          nameBn: 'প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস',
          topics: [
            { name: 'Basis of Classification & Phyla', nameBn: 'শ্রেণিবিন্যাসের ভিত্তি ও পর্বসমূহ' },
          ],
        },
        {
          name: 'Human Physiology',
          nameBn: 'মানব শারীরতত্ত্ব',
          topics: [
            { name: 'Digestion, Blood Circulation & Respiration', nameBn: 'পরিপাক, রক্ত সংবহন ও শ্বসন' },
            { name: 'Genetics & Evolution', nameBn: 'জিনতত্ত্ব ও বিবর্তন' },
          ],
        },
      ];
    }

    if (id.includes('biology')) {
      return [
        {
          name: 'Cell & Its Structure',
          nameBn: 'কোষ ও এর গঠন',
          topics: [
            { name: 'Cell Organelles & DNA Structure', nameBn: 'কোষীয় অঙ্গাণু ও ডিএনএ গঠন' },
            { name: 'Cell Division: Mitosis & Meiosis', nameBn: 'কোষ বিভাজন: মাইটোসিস ও মিয়োসিস' },
          ],
        },
        {
          name: 'Plant Physiology & Tissue Systems',
          nameBn: 'উদ্ভিদ শারীরতত্ত্ব ও টিস্যুতন্ত্র',
          topics: [
            { name: 'Photosynthesis & Respiration', nameBn: 'সালোকসংশ্লেষণ ও শ্বসন' },
          ],
        },
      ];
    }

    if (id.includes('hmath-2')) {
      return [
        {
          name: 'Complex Numbers & Polynomials',
          nameBn: 'জটিল সংখ্যা ও বহুপদী',
          topics: [
            { name: 'Modulus, Argument & Roots', nameBn: 'মডুলাস, আর্গুমেন্ট ও মূল নির্ণয়' },
            { name: 'Quadratic & Cubic Equations', nameBn: 'দ্বিঘাত ও ত্রিঘাত সমীকরণ' },
          ],
        },
        {
          name: 'Conics & Mechanics',
          nameBn: 'কনিক ও বলবিদ্যা',
          topics: [
            { name: 'Parabola, Ellipse & Hyperbola', nameBn: 'পরাবৃত্ত, উপবৃত্ত ও অধিবৃত্ত' },
          ],
        },
      ];
    }

    if (id.includes('hmath') || id.includes('math')) {
      return [
        {
          name: 'Numbers, Sets & Functions',
          nameBn: 'সংখ্যা, সেট ও ফাংশন',
          topics: [
            { name: 'Real Numbers & Operations', nameBn: 'বাস্তব সংখ্যা ও প্রক্রিয়া' },
            { name: 'Sets, Relations & Functions', nameBn: 'সেট, অন্বয় ও ফাংশন' },
          ],
        },
        {
          name: 'Algebraic Expressions & Equations',
          nameBn: 'বীজগণিতীয় রাশি ও সমীকরণ',
          topics: [
            { name: 'Factorization & Formulas', nameBn: 'উৎপাদকে বিশ্লেষণ ও সূত্রাবলি' },
            { name: 'Linear & Quadratic Equations', nameBn: 'সরল ও দ্বিঘাত সমীকরণ' },
          ],
        },
        {
          name: 'Geometry & Mensuration',
          nameBn: 'জ্যামিতি ও পরিমিতি',
          topics: [
            { name: 'Triangles, Circles & Theorems', nameBn: 'ত্রিভুজ, বৃত্ত ও উপপাদ্য' },
            { name: 'Area & Volume Calculations', nameBn: 'ক্ষেত্রফল ও আয়তন নির্ণয়' },
          ],
        },
      ];
    }

    if (id.includes('ict')) {
      return [
        {
          name: 'Information Technology & Global Village',
          nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি ও বিশ্বগ্রাম',
          topics: [
            { name: 'Global Village & Communication Systems', nameBn: 'বিশ্বগ্রাম ও কমিউনিকেশন সিস্টেমস' },
            { name: 'Networking & Internet Security', nameBn: 'নেটওয়ার্কিং ও সাইবার নিরাপত্তা' },
          ],
        },
        {
          name: 'Number Systems, Digital Logic & Programming',
          nameBn: 'সংখ্যা পদ্ধতি, ডিজিটাল ডিভাইস ও প্রোগ্রামিং',
          topics: [
            { name: 'Binary, Octal & Hexadecimal Conversion', nameBn: 'সংখ্যা পদ্ধতি রূপান্তর' },
            { name: 'Logic Gates, HTML & C Programming', nameBn: 'লজিক গেট, HTML ও প্রোগ্রামিং' },
          ],
        },
      ];
    }

    if (id.includes('accounting')) {
      return [
        {
          name: 'Introduction to Accounting & Transactions',
          nameBn: 'হিসাববিজ্ঞান পরিচিতি ও লেনদেন',
          topics: [
            { name: 'Accounting Equation & Double Entry', nameBn: 'হিসাব সমীকরণ ও দুতরফা দাখিলা পদ্ধতি' },
            { name: 'Journal, Ledger & Trial Balance', nameBn: 'জাবেদা, খতিয়ান ও রেওয়ামিল' },
          ],
        },
        {
          name: 'Financial Statements & Costing',
          nameBn: 'আর্থিক বিবরণী ও ব্যয় হিসাব',
          topics: [
            { name: 'Income Statement & Balance Sheet', nameBn: 'বিশদ আয় বিবরণী ও আর্থিক অবস্থার বিবরণী' },
          ],
        },
      ];
    }

    if (id.includes('science')) {
      return [
        {
          name: 'Living World & Environment',
          nameBn: 'জীবজগৎ ও পরিবেশ',
          topics: [
            { name: 'Classification of Living Organisms', nameBn: 'জীবের শ্রেণিবিন্যাস ও বৈশিষ্ট্য' },
            { name: 'Ecosystem & Biodiversity', nameBn: 'বাস্তুতন্ত্র ও জীববৈচিত্র্য' },
          ],
        },
        {
          name: 'Matter, Energy & Motion',
          nameBn: 'পদার্থ, শক্তি ও গতি',
          topics: [
            { name: 'States of Matter & Chemical Reactions', nameBn: 'পদার্থের অবস্থা ও রাসায়নিক বিক্রিয়া' },
            { name: 'Light, Sound & Electricity', nameBn: 'আলো, শব্দ ও বিদ্যুৎ' },
          ],
        },
      ];
    }

    return [
      {
        name: `Core Concepts of ${sub.name}`,
        nameBn: `${sub.nameBn} — মৌলিক ধারণা`,
        topics: [
          { name: 'Introduction & Key Principles', nameBn: 'পরিচিতি ও মূল নীতিমালা' },
          { name: 'Foundational Terms & Examples', nameBn: 'মৌলিক পরিভাষা ও উদাহরণ' },
        ],
      },
      {
        name: `Applied Studies in ${sub.name}`,
        nameBn: `${sub.nameBn} — বিশ্লেষণ ও প্রয়োগ`,
        topics: [
          { name: 'Analytical Exercises & Practice', nameBn: 'বিশ্লেষণধর্মী অনুশীলন ও প্রয়োগ' },
        ],
      },
    ];
  };

  for (const subject of subjectList) {
    const templates = getTemplates(subject);
    templates.forEach((tpl, idx) => {
      const chNum = idx + 1;
      const chId = `ch-${subject.id}-${chNum}`;
      generatedChapters.push({
        id: chId,
        subjectId: subject.id,
        chapterNumber: chNum,
        name: tpl.name,
        nameBn: tpl.nameBn,
        displayOrder: chNum,
        curriculumVersion: 'NCTB-2025',
        isActive: true,
      });
      tpl.topics.forEach((t, tIdx) => {
        generatedTopics.push({
          id: tIdx === 0 ? `topic-${chId}` : `topic-${chId}-${tIdx + 1}`,
          chapterId: chId,
          name: t.name,
          nameBn: t.nameBn,
          displayOrder: tIdx + 1,
          isActive: true,
        });
      });
    });
  }

  return { chapters: generatedChapters, topics: generatedTopics };
}

const { chapters, topics } = buildSubjectChaptersAndTopics(subjects);

const questionTypes: QuestionType[] = [
  { id: 'qt-mcq', code: 'mcq', name: 'Multiple Choice', nameBn: 'বহুনির্বাচনি', defaultMarks: 1, isActive: true },
  { id: 'qt-cq', code: 'cq', name: 'Creative Question', nameBn: 'সৃজনশীল', defaultMarks: 10, isActive: true },
  { id: 'qt-short', code: 'short', name: 'Short Answer', nameBn: 'সংক্ষিপ্ত উত্তর', defaultMarks: 2, isActive: true },
  { id: 'qt-fill', code: 'fill_blank', name: 'Fill in the Blank', nameBn: 'শূন্যস্থান পূরণ', defaultMarks: 1, isActive: true },
  { id: 'qt-true-false', code: 'true_false', name: 'True or False', nameBn: 'সত্য বা মিথ্যা', defaultMarks: 1, isActive: true },
  { id: 'qt-math', code: 'math', name: 'Mathematics', nameBn: 'গাণিতিক সমস্যা', defaultMarks: 5, isActive: true },
  { id: 'qt-image', code: 'image_based', name: 'Image Based', nameBn: 'চিত্রভিত্তিক', defaultMarks: 2, isActive: true },
];

const users: UserProfile[] = [
  {
    id: 'u-admin',
    fullName: 'Administrator',
    email: 'admin@example.com',
    phone: '01700000000',
    institution: 'প্রশ্নঘর একাডেমিক বোর্ড',
    role: 'admin',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS, showProfilePublicly: false },
    createdAt,
  },
  {
    id: 'u-student-active',
    fullName: 'নাদিয়া আক্তার',
    email: 'nadia@example.com',
    phone: '01711000111',
    institution: 'ভিকারুননিসা নূন স্কুল অ্যান্ড কলেজ',
    classId: 'cls-8',
    bio: 'গণিত অলিম্পিয়াড ও বিজ্ঞান প্রজেক্ট নিয়ে কাজ করতে ভালোবাসি।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
  {
    id: 'u-student-expired',
    fullName: 'ফারহানা রহমান',
    email: 'farhana@example.com',
    phone: '01711000112',
    institution: 'রাজউক উত্তরা মডেল কলেজ',
    classId: 'cls-9',
    bio: 'বিজ্ঞান বিভাগের শিক্ষার্থী, নিয়মিত মডেল টেস্ট অনুশীলন করি।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
  {
    id: 'u-student-unsub',
    fullName: 'তানভীর হাসান',
    email: 'tanvir@example.com',
    phone: '01711000113',
    institution: 'সেন্ট জোসেফ উচ্চ মাধ্যমিক বিদ্যালয়',
    classId: 'cls-9',
    bio: 'এসএসসি পরীক্ষার্থী, পদার্থবিজ্ঞান ও উচ্চতর গণিত প্রিয় বিষয়।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
  {
    id: 'u-student-rafiq',
    fullName: 'রফিকুল ইসলাম',
    email: 'rafiq@example.com',
    phone: '01711000114',
    institution: 'ঢাকা রেসিডেনসিয়াল মডেল কলেজ',
    classId: 'cls-8',
    bio: 'প্রতিদিন অন্তত একটি লাইভ পরীক্ষায় অংশ নেওয়ার লক্ষ্য।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
  {
    id: 'u-student-samira',
    fullName: 'সামিরা চৌধুরী',
    email: 'samira@example.com',
    phone: '01711000115',
    institution: 'হলি ক্রস উচ্চ বালিকা বিদ্যালয়',
    classId: 'cls-9',
    bio: 'ইংরেজি ও সাধারণ বিজ্ঞানে সর্বোচ্চ নির্ভুলতা বজায় রাখার চেষ্টা করি।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
  {
    id: 'u-student-mehedi',
    fullName: 'মেহেদী হাসান',
    email: 'mehedi@example.com',
    phone: '01711000116',
    institution: 'নটর ডেম কলেজ স্কুল শাখা',
    classId: 'cls-9',
    bio: 'জ্যামিতি ও বীজগণিত অনুশীলন।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: {
      ...DEFAULT_PRIVACY_SETTINGS,
      showSchool: false,
      showExamHistory: false,
    },
    createdAt,
  },
  {
    id: 'u-student-tasnim',
    fullName: 'তাসনিম জাহান',
    email: 'tasnim@example.com',
    phone: '01711000117',
    institution: 'চট্টগ্রাম কলেজিয়েট স্কুল',
    classId: 'cls-6',
    bio: 'ষষ্ঠ শ্রেণির গণিত অনুশীলনকারী।',
    role: 'student',
    status: 'active',
    emailVerified: true,
    preferredLanguage: 'bn',
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    createdAt,
  },
];

interface RawMcqSeed {
  id: string;
  level: 6 | 7 | 8 | 9;
  subjectKey: 'math' | 'science' | 'english';
  language: 'bn' | 'en';
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

const rawMcqSeeds: RawMcqSeed[] = [
  // Class 8 Mathematics (12 rich MCQs for Live Exam & Slides)
  {
    id: 'q-8-math-mcq-2',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'প্যাটার্ন ২, ৫, ৮, ১১, ... এর পরবর্তী সংখ্যাটি কত?',
    options: ['১২', '১৩', '১৪', '১৫'],
    correctIndex: 2,
    explanation: 'প্রতিটি পদ পূর্ববর্তী পদের চেয়ে ৩ বেশি; ১১ + ৩ = ১৪।',
  },
  {
    id: 'q-8-math-mcq-3',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: '(a + b)² - (a - b)² এর মান নিচের কোনটি?',
    options: ['2(a² + b²)', '4ab', '2ab', 'a² - b²'],
    correctIndex: 1,
    explanation: '(a + b)² - (a - b)² = (a² + 2ab + b²) - (a² - 2ab + b²) = 4ab।',
  },
  {
    id: 'q-8-math-mcq-4',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'বার্ষিক ১০% মুনাফায় ২০০০ টাকার ৩ বছরের সরল মুনাফা কত টাকা?',
    options: ['৫০০ টাকা', '৬০০ টাকা', '৭৫০ টাকা', '৮০০ টাকা'],
    correctIndex: 1,
    explanation: 'সরল মুনাফা I = Pnr = ২০০০ × ৩ × (১০/১০০) = ৬০০ টাকা।',
  },
  {
    id: 'q-8-math-mcq-5',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'একটি বর্গক্ষেত্রের পরিসীমা ৩৬ সেমি হলে এর ক্ষেত্রফল কত বর্গসেমি?',
    options: ['৩৬', '৬৪', '৮১', '১০৮'],
    correctIndex: 2,
    explanation: 'এক বাহুর দৈর্ঘ্য = ৩৬ ÷ ৪ = ৯ সেমি; অতএব ক্ষেত্রফল = ৯² = ৮১ বর্গসেমি।',
  },
  {
    id: 'q-8-math-mcq-6',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'সেট A = {x : x জোড় মৌলিক সংখ্যা} হলে A-এর উপাদান সংখ্যা কত?',
    options: ['০', '১', '২', 'অসীম'],
    correctIndex: 1,
    explanation: 'একমাত্র জোড় মৌলিক সংখ্যা হলো ২, তাই A = {2} এবং উপাদান সংখ্যা ১।',
  },
  {
    id: 'q-8-math-mcq-7',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'x + 1/x = 4 হলে x² + 1/x² এর মান কত?',
    options: ['১২', '১৪', '১৬', '১৮'],
    correctIndex: 1,
    explanation: 'x² + 1/x² = (x + 1/x)² - 2 = ৪² - ২ = ১৪।',
  },
  {
    id: 'q-8-math-mcq-8',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'hard',
    prompt: 'কোনো চতুর্ভুজের চারটি কোণের অনুপাত ১ : ২ : ২ : ৪ হলে ক্ষুদ্রতম কোণটির মান কত?',
    options: ['৩০°', '৪০°', '৪৫°', '৬০°'],
    correctIndex: 1,
    explanation: 'অনুপাতের যোগফল ১+২+২+৪ = ৯; ক্ষুদ্রতম কোণ = (১/৯) × ৩৬০° = ৪০°।',
  },
  {
    id: 'q-8-math-mcq-9',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'একটি সমকোণী ত্রিভুজের সূক্ষ্মকোণদ্বয়ের সমষ্টি কত ডিগ্রি?',
    options: ['৪৫°', '৬০°', '৯০°', '১৮০°'],
    correctIndex: 2,
    explanation: 'ত্রিভুজের তিন কোণের সমষ্টি ১৮০°, একটি ৯০° হলে বাকি দুটির সমষ্টি ৯০°।',
  },
  {
    id: 'q-8-math-mcq-10',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: '৫ সেন্টিমিটার ব্যাসার্ধের বৃত্তের বৃহত্তম জ্যা-এর দৈর্ঘ্য কত?',
    options: ['৫ সেমি', '৮ সেমি', '১০ সেমি', '১৫ সেমি'],
    correctIndex: 2,
    explanation: 'বৃত্তের বৃহত্তম জ্যা হলো ব্যাস = ২ × ব্যাসার্ধ = ২ × ৫ = ১০ সেমি।',
  },
  {
    id: 'q-8-math-mcq-11',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'hard',
    prompt: 'একটি ঘনকের এক ধার ৪ সেমি হলে এর সমগ্র তলের ক্ষেত্রফল কত বর্গসেমি?',
    options: ['৬৪', '৭২', '৯৬', '১২৮'],
    correctIndex: 2,
    explanation: 'ঘনকের সমগ্র তলের ক্ষেত্রফল = ৬a² = ৬ × ৪² = ৯৬ বর্গসেমি।',
  },
  {
    id: 'q-8-math-mcq-12',
    level: 8,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: '১২, ১৫, ১৮ এর গ.সা.গু কত?',
    options: ['২', '৩', '৬', '৯'],
    correctIndex: 1,
    explanation: '১২, ১৫ এবং ১৮ সংখ্যাগুলো ৩ দ্বারা নিঃশেষে বিভাজ্য এবং ৩-ই বৃহত্তম সাধারণ গুণনীয়ক।',
  },
  // Class 9 General Science (10 MCQs)
  {
    id: 'q-9-sci-mcq-1',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'উদ্ভিদ কোষের কোন অঙ্গাণুটিকে "কোষের শক্তিঘর" বলা হয়?',
    options: ['রাইবোজোম', 'মাইটোকন্ড্রিয়া', 'গলগি বডি', 'লাইসোজোম'],
    correctIndex: 1,
    explanation: 'মাইটোকন্ড্রিয়ায় শ্বসনের মাধ্যমে ATP আকারে শক্তি উৎপন্ন হয়।',
  },
  {
    id: 'q-9-sci-mcq-2',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'মানবদেহের স্বাভাবিক রক্তচাপ (সিস্টোলিক/ডায়াস্টোলিক) কত?',
    options: ['১০০/৭০ mmHg', '১২০/৮০ mmHg', '১৪০/৯০ mmHg', '৯০/৬০ mmHg'],
    correctIndex: 1,
    explanation: 'একজন সুস্থ প্রাপ্তবয়স্ক মানুষের স্বাভাবিক রক্তচাপ ১২০/৮০ mmHg।',
  },
  {
    id: 'q-9-sci-mcq-3',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'পানির pH মান বিশুদ্ধ অবস্থায় কত হয়?',
    options: ['৫.৫', '৬.৫', '৭.০', '৮.০'],
    correctIndex: 2,
    explanation: 'বিশুদ্ধ পানি নিরপেক্ষ হওয়ায় ২৫° সে. তাপমাত্রায় এর pH মান ৭.০।',
  },
  {
    id: 'q-9-sci-mcq-4',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'দৃশ্যমান আলোর কোন বর্ণের তরঙ্গদৈর্ঘ্য সবচেয়ে বেশি?',
    options: ['বেগুনি', 'সবুজ', 'হলুদ', 'লাল'],
    correctIndex: 3,
    explanation: 'দৃশ্যমান বর্ণালির মধ্যে লাল আলোর তরঙ্গদৈর্ঘ্য সর্বোচ্চ (~৭০০ nm)।',
  },
  {
    id: 'q-9-sci-mcq-5',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'সালোকসংশ্লেষণ প্রক্রিয়ায় কোন গ্যাসটি উপজাত হিসেবে নির্গত হয়?',
    options: ['কার্বন ডাই-অক্সাইড', 'নাইট্রোজেন', 'অক্সিজেন', 'মিথেন'],
    correctIndex: 2,
    explanation: 'উদ্ভিদ সালোকসংশ্লেষণে শর্করা তৈরি করার পাশাপাশি অক্সিজেন গ্যাস ত্যাগ করে।',
  },
  {
    id: 'q-9-sci-mcq-6',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'কোন ভিটামিনের অভাবে রাতকানা রোগ হয়?',
    options: ['ভিটামিন এ', 'ভিটামিন বি', 'ভিটামিন সি', 'ভিটামিন ডি'],
    correctIndex: 0,
    explanation: 'ভিটামিন এ (রেটিনল)-এর অভাবে চোখের রড কোষের কার্যকারিতা কমে রাতকানা রোগ হয়।',
  },
  {
    id: 'q-9-sci-mcq-7',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'hard',
    prompt: 'তড়িৎ ক্ষমতার (Electric Power) এসআই একক কী?',
    options: ['ভোল্ট', 'অ্যাম্পিয়ার', 'ওয়াট', 'ওহম'],
    correctIndex: 2,
    explanation: 'তড়িৎ ক্ষমতা P = VI এবং এর এসআই একক হলো ওয়াট (Watt)।',
  },
  {
    id: 'q-9-sci-mcq-8',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'শব্দের বেগ নিচের কোন মাধ্যমে সবচেয়ে বেশি?',
    options: ['শূন্য মাধ্যম', 'বায়ু', 'পানি', 'লোহা'],
    correctIndex: 3,
    explanation: 'শব্দ কঠিন মাধ্যমে (লোহা) সবচেয়ে দ্রুত সঞ্চালিত হয় এবং শূন্য মাধ্যমে চলে না।',
  },
  {
    id: 'q-9-sci-mcq-9',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'মানবদেহের রক্তের কোন কণিকা রোগজীবাণু ধ্বংস করতে সাহায্য করে?',
    options: ['লোহিত রক্তকণিকা', 'শ্বেত রক্তকণিকা', 'অণুচক্রিকা', 'প্লাজমা'],
    correctIndex: 1,
    explanation: 'শ্বেত রক্তকণিকা ফ্যাগোসাইটোসিস ও অ্যান্টিবডি তৈরির মাধ্যমে দেহকে জীবাণু থেকে রক্ষা করে।',
  },
  {
    id: 'q-9-sci-mcq-10',
    level: 9,
    subjectKey: 'science',
    language: 'bn',
    difficulty: 'hard',
    prompt: 'বায়ুমণ্ডলে নাইট্রোজেন গ্যাসের শতকরা পরিমাণ প্রায় কত?',
    options: ['২১%', '৫৮%', '৭৮%', '৯২%'],
    correctIndex: 2,
    explanation: 'বায়ুমণ্ডলে প্রায় ৭৮.০৯% নাইট্রোজেন এবং প্রায় ২০.৯৫% অক্সিজেন থাকে।',
  },
  // Class 9-10 Mathematics (9 MCQs)
  {
    id: 'q-9-math-mcq-2',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'sin 30° + cos 60° এর মান কত?',
    options: ['০', '১/২', '১', '√৩'],
    correctIndex: 2,
    explanation: 'sin 30° = ১/২ এবং cos 60° = ১/২; অতএব ১/২ + ১/২ = ১।',
  },
  {
    id: 'q-9-math-mcq-3',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'x² - 5x + 6 = 0 সমীকরণের মূলদ্বয় কী কী?',
    options: ['১, ৬', '২, ৩', '-২, -৩', '৩, ৪'],
    correctIndex: 1,
    explanation: '(x - 2)(x - 3) = 0; সুতরাং মূলদ্বয় ২ এবং ৩।',
  },
  {
    id: 'q-9-math-mcq-4',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'log₂(32) এর মান কত?',
    options: ['৩', '৪', '৫', '৬'],
    correctIndex: 2,
    explanation: '2⁵ = 32, তাই log₂(32) = 5।',
  },
  {
    id: 'q-9-math-mcq-5',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: '১ + ২ + ৩ + ... + ১০ ধারাটির সমষ্টি কত?',
    options: ['৪৫', '৫০', '৫৫', '৬০'],
    correctIndex: 2,
    explanation: 'n(n+1)/2 = ১০ × ১১ / ২ = ৫৫।',
  },
  {
    id: 'q-9-math-mcq-6',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'hard',
    prompt: 'একটি সমবৃত্তভূমিক সিলিন্ডারের ব্যাসার্ধ r এবং উচ্চতা h হলে এর বক্রতলের ক্ষেত্রফল কত?',
    options: ['πr²h', '2πrh', '2πr(r+h)', 'πr²'],
    correctIndex: 1,
    explanation: 'সিলিন্ডারের বক্রতলের ক্ষেত্রফল = ভূমির পরিধি × উচ্চতা = 2πrh।',
  },
  {
    id: 'q-9-math-mcq-7',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'sec²θ - tan²θ এর মান নিচের কোনটি?',
    options: ['০', '১', '২', '-১'],
    correctIndex: 1,
    explanation: 'ত্রিকোণমিতিক অভেদ অনুযায়ী sec²θ - tan²θ = 1।',
  },
  {
    id: 'q-9-math-mcq-8',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'medium',
    prompt: 'কোনো অনুক্রমের n-তম পদ 2n - 1 হলে এর দশম পদ কত?',
    options: ['১৭', '১৯', '২১', '২৩'],
    correctIndex: 1,
    explanation: 'n = ১০ বসালে ২(১০) - ১ = ১৯।',
  },
  {
    id: 'q-9-math-mcq-9',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'easy',
    prompt: 'বৃত্তের অভ্যন্তরস্থ অর্ধবৃত্তস্থ কোণের মান কত?',
    options: ['৪৫°', '৬০°', '৯০°', '১২০°'],
    correctIndex: 2,
    explanation: 'অর্ধবৃত্তস্থ কোণ সর্বদা এক সমকোণ বা ৯০°।',
  },
  {
    id: 'q-9-math-mcq-10',
    level: 9,
    subjectKey: 'math',
    language: 'bn',
    difficulty: 'hard',
    prompt: '৪, ৬, ৮, ১০, ১২ উপাত্তগুলোর মধ্যক কত?',
    options: ['৬', '৮', '৯', '১০'],
    correctIndex: 1,
    explanation: 'মানের ক্রমানুসারে সাজানো ৫টি সংখ্যার মাঝের ৩য় সংখ্যাটি হলো ৮।',
  },
  // Class 8 English (10 MCQs)
  {
    id: 'q-8-eng-mcq-1',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'easy',
    prompt: 'Choose the correct form of the verb: Neither of the two boys ____ present today.',
    options: ['were', 'are', 'was', 'have'],
    correctIndex: 2,
    explanation: '"Neither of" takes a singular verb, so "was" is grammatically correct.',
  },
  {
    id: 'q-8-eng-mcq-2',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'easy',
    prompt: 'What is the synonym of "Diligent"?',
    options: ['Careless', 'Hardworking', 'Indifferent', 'Fragile'],
    correctIndex: 1,
    explanation: '"Diligent" means showing care and conscientious effort, synonymous with "Hardworking".',
  },
  {
    id: 'q-8-eng-mcq-3',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'medium',
    prompt: 'Identify the correct passive voice of: "She writes a letter."',
    options: [
      'A letter was written by her.',
      'A letter is wrote by her.',
      'A letter is written by her.',
      'A letter has been written by her.',
    ],
    correctIndex: 2,
    explanation: 'Present simple active converts to "am/is/are + past participle".',
  },
  {
    id: 'q-8-eng-mcq-4',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'medium',
    prompt: 'Fill in the blank: He is good ____ mathematics.',
    options: ['in', 'on', 'at', 'with'],
    correctIndex: 2,
    explanation: 'The standard collocation for skill in a subject is "good at".',
  },
  {
    id: 'q-8-eng-mcq-5',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'easy',
    prompt: 'Which word is an abstract noun?',
    options: ['River', 'Honesty', 'Mountain', 'Book'],
    correctIndex: 1,
    explanation: '"Honesty" refers to a quality or concept rather than a physical object.',
  },
  {
    id: 'q-8-eng-mcq-6',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'medium',
    prompt: 'Choose the antonym of "Abundant":',
    options: ['Plentiful', 'Scarce', 'Generous', 'Vast'],
    correctIndex: 1,
    explanation: '"Abundant" means existing in large quantities; its opposite is "Scarce".',
  },
  {
    id: 'q-8-eng-mcq-7',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'medium',
    prompt: 'Select the correctly spelled word:',
    options: ['Accomodation', 'Accommodation', 'Acommodation', 'Accommadation'],
    correctIndex: 1,
    explanation: '"Accommodation" has double "c" and double "m".',
  },
  {
    id: 'q-8-eng-mcq-8',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'hard',
    prompt: 'Hardly had we reached the station ____ the train left.',
    options: ['than', 'then', 'when', 'while'],
    correctIndex: 2,
    explanation: 'The correlative conjunction pair is "Hardly ... when".',
  },
  {
    id: 'q-8-eng-mcq-9',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'easy',
    prompt: 'Complete the sentence: Look! The birds ____ in the sky.',
    options: ['fly', 'flew', 'are flying', 'have flew'],
    correctIndex: 2,
    explanation: '"Look!" indicates an action happening right now (Present Continuous).',
  },
  {
    id: 'q-8-eng-mcq-10',
    level: 8,
    subjectKey: 'english',
    language: 'en',
    difficulty: 'medium',
    prompt: 'Which sentence is punctuated correctly?',
    options: [
      'What a beautiful day it is!',
      'What a beautiful day it is?',
      'What, a beautiful day it is.',
      'What a beautiful day, it is!',
    ],
    correctIndex: 0,
    explanation: 'Exclamatory sentences starting with "What a..." end with an exclamation mark.',
  },
];

const labelsBn = ['ক', 'খ', 'গ', 'ঘ'];
const labelsEn = ['A', 'B', 'C', 'D'];

const baseClassQuestions: Question[] = classes.flatMap((item) => {
  const subjectId = `sub-${item.levelOrder}-math`;
  const chapterId = `ch-${subjectId}-1`;
  return [
    {
      id: `q-${item.levelOrder}-math-mcq-1`,
      classId: item.id,
      subjectId,
      chapterId,
      topicId: `topic-${chapterId}`,
      questionTypeCode: 'mcq',
      language: 'bn',
      difficulty: 'easy',
      marks: 1,
      status: 'published',
      prompt: `${item.nameBn} এর গণিত: একটি সংখ্যার দ্বিগুণের সাথে ৩ যোগ করলে ১৩ হয়। সংখ্যাটি কত?`,
      options: [
        { id: `q-${item.levelOrder}-a`, label: 'ক', text: '৪', isCorrect: false },
        { id: `q-${item.levelOrder}-b`, label: 'খ', text: '৫', isCorrect: true },
        { id: `q-${item.levelOrder}-c`, label: 'গ', text: '৬', isCorrect: false },
        { id: `q-${item.levelOrder}-d`, label: 'ঘ', text: '৭', isCorrect: false },
      ],
      correctAnswerText: '৫',
      explanation: '২x + ৩ = ১৩ ⇒ ২x = ১০ ⇒ x = ৫।',
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: `q-${item.levelOrder}-math-draft-1`,
      classId: item.id,
      subjectId,
      chapterId,
      questionTypeCode: 'short',
      language: 'bn',
      difficulty: 'medium',
      marks: 2,
      status: 'draft',
      prompt: 'একটি জোড় মৌলিক সংখ্যার উদাহরণ দাও।',
      correctAnswerText: '২',
      createdAt,
      updatedAt: createdAt,
    },
  ];
});

const richMcqQuestions: Question[] = rawMcqSeeds.map((seed) => {
  const classId = `cls-${seed.level}`;
  const subjectId = `sub-${seed.level}-${seed.subjectKey}`;
  const chapterId = `ch-${subjectId}-1`;
  const labels = seed.language === 'bn' ? labelsBn : labelsEn;
  return {
    id: seed.id,
    classId,
    subjectId,
    chapterId,
    topicId: `topic-${chapterId}`,
    questionTypeCode: 'mcq',
    language: seed.language,
    difficulty: seed.difficulty,
    marks: 1,
    status: 'published',
    prompt: seed.prompt,
    options: seed.options.map((text, idx) => ({
      id: `${seed.id}-opt-${idx}`,
      label: labels[idx],
      text,
      isCorrect: idx === seed.correctIndex,
    })),
    correctAnswerText: seed.options[seed.correctIndex],
    explanation: seed.explanation,
    createdAt,
    updatedAt: createdAt,
  };
});

const questions: Question[] = [...baseClassQuestions, ...richMcqQuestions];

const plans: Plan[] = [
  { id: 'plan-c6-monthly', name: 'Class 6 Monthly', nameBn: 'ষষ্ঠ শ্রেণি মাসিক', audienceLabel: 'Class 6', description: 'Class 6 question bank access for 30 days.', priceBdt: 249, originalPriceBdt: 299, currency: 'BDT', durationDays: 30, includedClassIds: ['cls-6'], features: ['Question bank access', 'Custom paper creation'], isActive: true, displayOrder: 1 },
  { id: 'plan-junior-bundle', name: 'Junior Bundle', nameBn: 'জুনিয়র বান্ডেল', audienceLabel: 'Classes 6–8', description: 'Access to classes 6, 7, and 8 for 30 days.', priceBdt: 499, currency: 'BDT', durationDays: 30, includedClassIds: ['cls-6', 'cls-7', 'cls-8'], features: ['Three classes', 'Custom paper creation'], isActive: true, displayOrder: 2 },
  { id: 'plan-c8-monthly', name: 'Class 8 Monthly', nameBn: 'অষ্টম শ্রেণি মাসিক', audienceLabel: 'Class 8', description: 'Class 8 question bank access for 30 days.', priceBdt: 249, currency: 'BDT', durationDays: 30, includedClassIds: ['cls-8'], features: ['Question bank access'], isActive: true, displayOrder: 3 },
];

const paymentMethods: PaymentMethod[] = [
  { id: 'pm-bkash', name: 'bKash', accountNumber: '01XXXXXXXXX', accountType: 'Personal', instructions: 'Send the payment and enter the transaction ID.', isActive: true },
  { id: 'pm-nagad', name: 'Nagad', accountNumber: '01XXXXXXXXX', accountType: 'Personal', instructions: 'Send the payment and enter the transaction ID.', isActive: true },
];

const subscriptions: Subscription[] = [
  { id: 'sub-active-6', userId: 'u-student-active', planId: 'plan-c6-monthly', planNameSnapshot: 'Class 6 Monthly', priceSnapshotBdt: 249, durationDaysSnapshot: 30, grantedClassIds: ['cls-6', 'cls-8'], status: 'active', startsAt: createdAt, expiresAt: activeUntil, createdAt },
  { id: 'sub-expired-6', userId: 'u-student-expired', planId: 'plan-c6-monthly', planNameSnapshot: 'Class 6 Monthly', priceSnapshotBdt: 249, durationDaysSnapshot: 30, grantedClassIds: ['cls-6'], status: 'expired', startsAt: '2024-01-01T00:00:00.000Z', expiresAt: '2024-01-31T23:59:59.000Z', createdAt },
];

const siteSettings: SiteSettings = {
  brandName: 'প্রশ্নঘর',
  heroHeadline: 'প্রশ্নপত্র তৈরি, স্লাইড তৈরি ও লাইভ পরীক্ষা — এক প্ল্যাটফর্মে',
  heroSubheadline: 'শিক্ষক ও শিক্ষার্থীদের জন্য আধুনিক প্রশ্নব্যাংক, স্বয়ংক্রিয় MCQ স্লাইড তৈরি এবং রিয়েল-টাইম অনলাইন পরীক্ষা প্ল্যাটফর্ম।',
  supportEmail: 'support@example.com',
  supportPhone: '+8801700000000',
  officeAddress: 'ঢাকা, বাংলাদেশ',
  renewalRuleNotice: 'নতুন সাবস্ক্রিপশন অনুমোদনের সময় থেকেই কার্যকর হবে।',
  demoDisclaimer: 'এটি একটি ইন্টারেক্টিভ প্রোটোটাইপ সংস্করণ (রিয়াল ডেমো ডেটা)।',
};

function createSeedExams(): LiveExam[] {
  const now = Date.now();
  const hours = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  const c8MathIds = questions.filter((q) => q.classId === 'cls-8' && q.subjectId === 'sub-8-math' && q.questionTypeCode === 'mcq' && q.status === 'published').map((q) => q.id);
  const c9SciIds = questions.filter((q) => q.classId === 'cls-9' && q.subjectId === 'sub-9-science' && q.questionTypeCode === 'mcq' && q.status === 'published').map((q) => q.id);
  const c9MathIds = questions.filter((q) => q.classId === 'cls-9' && q.subjectId === 'sub-9-math' && q.questionTypeCode === 'mcq' && q.status === 'published').map((q) => q.id);
  const c8EngIds = questions.filter((q) => q.classId === 'cls-8' && q.subjectId === 'sub-8-english' && q.questionTypeCode === 'mcq' && q.status === 'published').map((q) => q.id);

  return [
    {
      id: 'exam-live-math-8',
      title: 'অষ্টম শ্রেণি গণিত — সাপ্তাহিক লাইভ চ্যালেঞ্জ',
      description: 'প্যাটার্ন, বীজগণিত ও জ্যামিতি বিষয়ের ১২টি বাছাইকৃত বহুনির্বাচনি প্রশ্ন নিয়ে লাইভ মূল্যায়ন।',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      questionIds: c8MathIds,
      durationMinutes: 15,
      marksPerQuestion: 1,
      negativeMarkingPerWrong: 0.25,
      totalMarks: c8MathIds.length * 1,
      startsAt: hours(-2),
      endsAt: hours(48),
      accessMode: 'public',
      createdByUserId: 'u-admin',
      createdByName: 'প্রশ্নঘর একাডেমিক বোর্ড',
      createdAt,
    },
    {
      id: 'exam-live-science-9',
      title: 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান — কোষ ও শক্তি মডেল টেস্ট',
      description: 'উদ্ভিদ কোষ, আলো, শব্দ ও স্বাস্থ্যবিজ্ঞানের ওপর দ্রুতগতির ১০ মিনিটের লাইভ পরীক্ষা।',
      classId: 'cls-9',
      subjectId: 'sub-9-science',
      questionIds: c9SciIds,
      durationMinutes: 10,
      marksPerQuestion: 2,
      negativeMarkingPerWrong: 0,
      totalMarks: c9SciIds.length * 2,
      startsAt: hours(-1),
      endsAt: hours(36),
      accessMode: 'public',
      createdByUserId: 'u-admin',
      createdByName: 'প্রশ্নঘর একাডেমিক বোর্ড',
      createdAt,
    },
    {
      id: 'exam-private-math-10',
      title: 'এসএসসি গণিত স্পেশাল (প্রাইভেট ব্যাচ)',
      description: 'নবম-দশম শ্রেণির ত্রিকোণমিতি, লগারিদম ও জ্যামিতির বিশেষ প্রাইভেট পরীক্ষা। (টেস্ট কোড: MATH2026)',
      classId: 'cls-9',
      subjectId: 'sub-9-math',
      questionIds: c9MathIds,
      durationMinutes: 12,
      marksPerQuestion: 1,
      negativeMarkingPerWrong: 0.25,
      totalMarks: c9MathIds.length * 1,
      startsAt: hours(-1),
      endsAt: hours(72),
      accessMode: 'private',
      accessCode: 'MATH2026',
      createdByUserId: 'u-admin',
      createdByName: 'প্রশ্নঘর একাডেমিক বোর্ড',
      createdAt,
    },
    {
      id: 'exam-upcoming-eng-8',
      title: 'Class 8 English Grammar Sprint',
      description: 'Subject-verb agreement, voice change, preposition, and vocabulary practice test.',
      classId: 'cls-8',
      subjectId: 'sub-8-english',
      questionIds: c8EngIds,
      durationMinutes: 10,
      marksPerQuestion: 1,
      negativeMarkingPerWrong: 0,
      totalMarks: c8EngIds.length * 1,
      startsAt: hours(6),
      endsAt: hours(96),
      accessMode: 'public',
      createdByUserId: 'u-admin',
      createdByName: 'প্রশ্নঘর একাডেমিক বোর্ড',
      createdAt,
    },
    {
      id: 'exam-ended-math-8',
      title: 'অষ্টম শ্রেণি গণিত — মাসিক মূল্যায়ন (সম্পন্ন)',
      description: 'পূর্ববর্তী সপ্তাহের সমাপ্ত মাসিক মূল্যায়ন পরীক্ষা।',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      questionIds: c8MathIds.slice(0, 10),
      durationMinutes: 12,
      marksPerQuestion: 1,
      negativeMarkingPerWrong: 0,
      totalMarks: 10,
      startsAt: hours(-96),
      endsAt: hours(-24),
      accessMode: 'public',
      createdByUserId: 'u-admin',
      createdByName: 'প্রশ্নঘর একাডেমিক বোর্ড',
      createdAt,
    },
  ];
}

function createSeedAttempts(): ExamAttempt[] {
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400 * 1000).toISOString();
  return [
    {
      id: 'att-1',
      examId: 'exam-ended-math-8',
      examTitle: 'অষ্টম শ্রেণি গণিত — মাসিক মূল্যায়ন (সম্পন্ন)',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      userId: 'u-student-active',
      userName: 'নাদিয়া আক্তার',
      answers: {},
      totalQuestions: 10,
      correctCount: 10,
      wrongCount: 0,
      unansweredCount: 0,
      rawScore: 10,
      negativeDeducted: 0,
      finalScore: 10,
      totalMarks: 10,
      accuracyPercent: 100,
      timeTakenSeconds: 410,
      submittedAt: daysAgo(2),
    },
    {
      id: 'att-2',
      examId: 'exam-live-science-9',
      examTitle: 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান — কোষ ও শক্তি মডেল টেস্ট',
      classId: 'cls-9',
      subjectId: 'sub-9-science',
      userId: 'u-student-active',
      userName: 'নাদিয়া আক্তার',
      answers: {},
      totalQuestions: 10,
      correctCount: 9,
      wrongCount: 1,
      unansweredCount: 0,
      rawScore: 18,
      negativeDeducted: 0,
      finalScore: 18,
      totalMarks: 20,
      accuracyPercent: 90,
      timeTakenSeconds: 365,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-3',
      examId: 'exam-live-science-9',
      examTitle: 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান — কোষ ও শক্তি মডেল টেস্ট',
      classId: 'cls-9',
      subjectId: 'sub-9-science',
      userId: 'u-student-samira',
      userName: 'সামিরা চৌধুরী',
      answers: {},
      totalQuestions: 10,
      correctCount: 10,
      wrongCount: 0,
      unansweredCount: 0,
      rawScore: 20,
      negativeDeducted: 0,
      finalScore: 20,
      totalMarks: 20,
      accuracyPercent: 100,
      timeTakenSeconds: 340,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-4',
      examId: 'exam-ended-math-8',
      examTitle: 'অষ্টম শ্রেণি গণিত — মাসিক মূল্যায়ন (সম্পন্ন)',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      userId: 'u-student-samira',
      userName: 'সামিরা চৌধুরী',
      answers: {},
      totalQuestions: 10,
      correctCount: 8,
      wrongCount: 2,
      unansweredCount: 0,
      rawScore: 8,
      negativeDeducted: 0,
      finalScore: 8,
      totalMarks: 10,
      accuracyPercent: 80,
      timeTakenSeconds: 490,
      submittedAt: daysAgo(3),
    },
    {
      id: 'att-5',
      examId: 'exam-live-math-8',
      examTitle: 'অষ্টম শ্রেণি গণিত — সাপ্তাহিক লাইভ চ্যালেঞ্জ',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      userId: 'u-student-rafiq',
      userName: 'রফিকুল ইসলাম',
      answers: {},
      totalQuestions: 12,
      correctCount: 11,
      wrongCount: 1,
      unansweredCount: 0,
      rawScore: 11,
      negativeDeducted: 0.25,
      finalScore: 10.75,
      totalMarks: 12,
      accuracyPercent: 92,
      timeTakenSeconds: 512,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-6',
      examId: 'exam-live-science-9',
      examTitle: 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান — কোষ ও শক্তি মডেল টেস্ট',
      classId: 'cls-9',
      subjectId: 'sub-9-science',
      userId: 'u-student-rafiq',
      userName: 'রফিকুল ইসলাম',
      answers: {},
      totalQuestions: 10,
      correctCount: 8,
      wrongCount: 2,
      unansweredCount: 0,
      rawScore: 16,
      negativeDeducted: 0,
      finalScore: 16,
      totalMarks: 20,
      accuracyPercent: 80,
      timeTakenSeconds: 430,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-7',
      examId: 'exam-private-math-10',
      examTitle: 'এসএসসি গণিত স্পেশাল (প্রাইভেট ব্যাচ)',
      classId: 'cls-9',
      subjectId: 'sub-9-math',
      userId: 'u-student-unsub',
      userName: 'তানভীর হাসান',
      answers: {},
      totalQuestions: 10,
      correctCount: 9,
      wrongCount: 1,
      unansweredCount: 0,
      rawScore: 9,
      negativeDeducted: 0.25,
      finalScore: 8.75,
      totalMarks: 10,
      accuracyPercent: 90,
      timeTakenSeconds: 470,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-8',
      examId: 'exam-live-science-9',
      examTitle: 'নবম-দশম শ্রেণি সাধারণ বিজ্ঞান — কোষ ও শক্তি মডেল টেস্ট',
      classId: 'cls-9',
      subjectId: 'sub-9-science',
      userId: 'u-student-expired',
      userName: 'ফারহানা রহমান',
      answers: {},
      totalQuestions: 10,
      correctCount: 8,
      wrongCount: 1,
      unansweredCount: 1,
      rawScore: 16,
      negativeDeducted: 0,
      finalScore: 16,
      totalMarks: 20,
      accuracyPercent: 80,
      timeTakenSeconds: 480,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-9',
      examId: 'exam-private-math-10',
      examTitle: 'এসএসসি গণিত স্পেশাল (প্রাইভেট ব্যাচ)',
      classId: 'cls-9',
      subjectId: 'sub-9-math',
      userId: 'u-student-mehedi',
      userName: 'মেহেদী হাসান',
      answers: {},
      totalQuestions: 10,
      correctCount: 8,
      wrongCount: 2,
      unansweredCount: 0,
      rawScore: 8,
      negativeDeducted: 0.5,
      finalScore: 7.5,
      totalMarks: 10,
      accuracyPercent: 80,
      timeTakenSeconds: 530,
      submittedAt: daysAgo(1),
    },
    {
      id: 'att-10',
      examId: 'exam-ended-math-8',
      examTitle: 'অষ্টম শ্রেণি গণিত — মাসিক মূল্যায়ন (সম্পন্ন)',
      classId: 'cls-8',
      subjectId: 'sub-8-math',
      userId: 'u-student-tasnim',
      userName: 'তাসনিম জাহান',
      answers: {},
      totalQuestions: 10,
      correctCount: 7,
      wrongCount: 3,
      unansweredCount: 0,
      rawScore: 7,
      negativeDeducted: 0,
      finalScore: 7,
      totalMarks: 10,
      accuracyPercent: 70,
      timeTakenSeconds: 560,
      submittedAt: daysAgo(2),
    },
  ];
}

export function createSeedDatabase(): AppDatabaseState {
  return {
    users,
    passwordsByUserId: Object.fromEntries(users.map((user) => [user.id, 'demo1234'])),
    classes,
    groups,
    subjects,
    chapters,
    topics,
    questionTypes,
    questions,
    plans,
    paymentMethods,
    payments: [],
    subscriptions,
    favoritesByUserId: { 'u-student-active': ['q-6-math-mcq-1', 'q-8-math-mcq-2'] },
    savedByUserId: { 'u-student-active': ['q-6-math-mcq-1'] },
    papers: [
      {
        id: 'paper-expired-student-1',
        userId: 'u-student-expired',
        title: 'গণিত অনুশীলনী',
        examName: 'মডেল পরীক্ষা',
        classId: 'cls-6',
        subjectId: 'sub-6-math',
        schoolName: 'প্রশ্নঘর',
        examDate: '2026-12-01',
        durationMinutes: 60,
        instructions: 'সব প্রশ্নের উত্তর দাও।',
        includeStudentFields: true,
        includeHeaderFooter: true,
        includePageNumbers: true,
        items: [
          {
            id: 'paper-expired-student-item-1',
            sourceQuestionId: 'q-6-math-mcq-1',
            orderIndex: 0,
            customMarks: 1,
            snapshot: {
              classId: 'cls-6',
              subjectId: 'sub-6-math',
              chapterId: 'ch-sub-6-math-1',
              questionTypeCode: 'mcq',
              language: 'bn',
              prompt: '২ + ৩ = কত?',
              options: [
                { id: 'paper-opt-a', label: 'ক', text: '৪', isCorrect: false },
                { id: 'paper-opt-b', label: 'খ', text: '৫', isCorrect: true },
                { id: 'paper-opt-c', label: 'গ', text: '৬', isCorrect: false },
                { id: 'paper-opt-d', label: 'ঘ', text: '৭', isCorrect: false },
              ],
              correctAnswerText: '৫',
              explanation: '২ এর সঙ্গে ৩ যোগ করলে ৫ হয়।',
            },
          },
        ],
        createdAt,
        updatedAt: createdAt,
      },
    ],
    exports: [],
    notices: [
      { id: 'notice-welcome', title: 'স্বাগতম', body: 'প্রশ্নঘর-এ এখন অটো স্লাইড মেকার এবং চর্চা-স্টাইল লাইভ পরীক্ষা যুক্ত হয়েছে!', isPublished: true, createdAt },
    ],
    faqs: [
      { id: 'faq-1', question: 'কীভাবে প্রশ্নপত্র তৈরি করব?', answer: 'ড্যাশবোর্ড থেকে প্রশ্ন নির্বাচন করে প্রিন্ট-রেডি প্রশ্নপত্র তৈরি ও PDF/DOCX এক্সপোর্ট করুন।', category: 'প্রশ্নপত্র', displayOrder: 1, isPublished: true },
      { id: 'faq-2', question: 'অটো স্লাইড মেকারে কয়টি MCQ দিয়ে স্লাইড বানানো যায়?', answer: '১০ থেকে ১০০টি MCQ পেস্ট করে অথবা প্রশ্নব্যাংক থেকে এনে সাথে সাথে প্রশ্ন ও উত্তর-রিভিল স্লাইড তৈরি করা যায় এবং .pptx ও PDF ডাউনলোড করা যায়।', category: 'স্লাইড মেকার', displayOrder: 2, isPublished: true },
      { id: 'faq-3', question: 'লাইভ পরীক্ষায় কি নেগেটিভ মার্কিং থাকে?', answer: 'পরীক্ষা নির্মাতা চাইলে নেগেটিভ মার্কিং (যেমন প্রতি ভুল উত্তরে ০.২৫ কাটা) চালু করতে পারেন অথবা ০ রাখতে পারেন।', category: 'লাইভ পরীক্ষা', displayOrder: 3, isPublished: true },
    ],
    contactMessages: [],
    siteSettings,
    activityLogs: [],
    exams: createSeedExams(),
    examAttempts: createSeedAttempts(),
    slideDecks: [],
  };
}
