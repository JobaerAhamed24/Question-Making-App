import type {
  QuestionPaperItem,
  SlideDeckConfig,
  SlideItem,
  SlideMcqInput,
} from '../../types/domain';

export type EpicPenTool =
  | 'cursor'
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'text'
  | 'eraser';

export interface PenPoint {
  x: number;
  y: number;
}

export interface PenCanvasItem {
  id: string;
  tool: Exclude<EpicPenTool, 'cursor'>;
  color: string;
  size: number;
  points: PenPoint[]; // Normalized 0..1 relative to boardStageRef
  text?: string;
}

export type BoardTheme = 'chalk' | 'navy' | 'white';
export type ViewDeviceMode = 'desktop' | 'tab' | 'mobile';
export type OptionColumnsMode = 'auto' | 1 | 2;
export type SmartboardLayoutMode = 'compact' | 'classic';

export interface SlideAppearanceSettings {
  layoutMode: SmartboardLayoutMode;
  showHeaderInfo: boolean;
  boxMarginTopPx: number;
  boxPaddingTopPx: number;
  boxPaddingBottomPx: number;
  boxPaddingXPx: number;
  questionFontSize: number;
  questionWidthPct: number;
  questionMinHeightPx: number;
  questionTextColor: string;
  questionBgColor: string;
  optionFontSize: number;
  optionWidthPct: number;
  optionHeightPx: number;
  optionColumns: OptionColumnsMode;
  optionBgColor: string;
  boxWidthPx: number;
  boxMinHeightPx: number;
  boxBgColor: string;
}

export const DEFAULT_APPEARANCE: SlideAppearanceSettings = {
  layoutMode: 'compact',
  showHeaderInfo: false,
  boxMarginTopPx: 8,
  boxPaddingTopPx: 14,
  boxPaddingBottomPx: 24,
  boxPaddingXPx: 22,
  questionFontSize: 24,
  questionWidthPct: 100,
  questionMinHeightPx: 0,
  questionTextColor: '',
  questionBgColor: '',
  optionFontSize: 19,
  optionWidthPct: 100,
  optionHeightPx: 58,
  optionColumns: 'auto',
  optionBgColor: '',
  boxWidthPx: 880,
  boxMinHeightPx: 480,
  boxBgColor: '',
};

export interface SavedSmartboardWorkspace {
  version: 1;
  updatedAt: string;
  strokesBySlide: Record<string, PenCanvasItem[]>;
  blankSlides: Record<string, boolean>;
  tempItems: QuestionPaperItem[];
  sourceMode: 'paper' | 'temp';
  boardTheme: BoardTheme;
  viewMode: ViewDeviceMode;
  lastIdx: number;
  exportIncludeAnswers: boolean;
  appearance: SlideAppearanceSettings;
}

export interface SavedSlideMakerWorkspace {
  version: 1;
  updatedAt: string;
  config: SlideDeckConfig;
  sourceMcqs: SlideMcqInput[];
  slides: SlideItem[];
  activeIndex: number;
  smartAppearance: SlideAppearanceSettings;
  viewMode: ViewDeviceMode;
  strokesBySlide: Record<string, PenCanvasItem[]>;
  blankSlides: Record<string, boolean>;
  exportIncludeAnswers: boolean;
  pptxRenderMode: 'hq-visual' | 'editable';
  tempMcqs: SlideMcqInput[];
  sourceMode: 'main' | 'temp';
  dockOpen: boolean;
}

export const EPIC_PRIMARY_COLORS = [
  { label: 'সায়ান নীল', value: '#00B4D8' },
  { label: 'হলুদ', value: '#FDE047' },
  { label: 'ম্যাজেন্টা গোলাপি', value: '#FF1493' },
  { label: 'গাঢ় কালো', value: '#0F172A' },
];

export const EPIC_EXTRA_COLORS = [
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'পান্না সবুজ', value: '#22C55E' },
  { label: 'লাল', value: '#EF4444' },
  { label: 'কমলা', value: '#F97316' },
  { label: 'বেগুনি', value: '#A855F7' },
];

export const EPIC_PEN_SIZES = [2, 4, 7, 11] as const;

export const QUESTION_TEXT_COLOR_SWATCHES = [
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'উষ্ণ হলুদ', value: '#FDE047' },
  { label: 'আকাশি নীল', value: '#7DD3FC' },
  { label: 'উজ্জ্বল সবুজ', value: '#6EE7B7' },
  { label: 'সফট কমলা', value: '#FDBA74' },
  { label: 'গাঢ় কালো', value: '#0F172A' },
];

export const QUESTION_BG_COLOR_SWATCHES = [
  { label: 'গাঢ় স্লেট', value: '#1E293B' },
  { label: 'চকবোর্ড সবুজ', value: '#14532D' },
  { label: 'গভীর নীল', value: '#1E3A8A' },
  { label: 'মেরুন', value: '#7F1D1D' },
  { label: 'সফট ক্রিম', value: '#FEF9C3' },
  { label: 'সাদা', value: '#FFFFFF' },
];

export const OPTION_COLOR_SWATCHES = [
  { label: 'গাঢ় স্লেট', value: '#1E293B' },
  { label: 'চকবোর্ড সবুজ', value: '#14532D' },
  { label: 'গভীর নীল', value: '#1E3A8A' },
  { label: 'বেগুনি', value: '#4C1D95' },
  { label: 'মেরুন', value: '#7F1D1D' },
  { label: 'হালকা ধূসর', value: '#F1F5F9' },
  { label: 'সাদা', value: '#FFFFFF' },
];

export const BOX_COLOR_SWATCHES = [
  { label: 'গাঢ় পান্না', value: '#122B22' },
  { label: 'ডার্ক নেভি', value: '#0F1E38' },
  { label: 'চারকোল', value: '#18181B' },
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'সফট ক্রিম', value: '#FAF8F5' },
];

