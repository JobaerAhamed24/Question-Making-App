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
