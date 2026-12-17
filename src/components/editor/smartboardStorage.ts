import {
  DEFAULT_APPEARANCE,
  type PenCanvasItem,
  type SavedSlideMakerWorkspace,
  type SavedSmartboardWorkspace,
} from './smartboardPenTypes';

const STORAGE_PREFIX = 'qb_smartboard_workspace_v1_';
const SLIDEMAKER_STORAGE_KEY = 'qb_slidemaker_workspace_v1';

function getStorageKey(paperId?: string): string {
  const cleanId = (paperId || 'default').trim() || 'default';
  return `${STORAGE_PREFIX}${cleanId}`;
}

export function loadSmartboardWorkspace(paperId?: string): SavedSmartboardWorkspace | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(paperId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSmartboardWorkspace>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      strokesBySlide:
        parsed.strokesBySlide && typeof parsed.strokesBySlide === 'object'
          ? parsed.strokesBySlide
          : {},
      blankSlides:
        parsed.blankSlides && typeof parsed.blankSlides === 'object' ? parsed.blankSlides : {},
      tempItems: Array.isArray(parsed.tempItems) ? parsed.tempItems : [],
      sourceMode: parsed.sourceMode === 'temp' ? 'temp' : 'paper',
      boardTheme:
        parsed.boardTheme === 'navy' || parsed.boardTheme === 'white'
          ? parsed.boardTheme
          : 'chalk',
      viewMode:
        parsed.viewMode === 'tab' || parsed.viewMode === 'mobile' ? parsed.viewMode : 'desktop',
      lastIdx: typeof parsed.lastIdx === 'number' && parsed.lastIdx >= 0 ? parsed.lastIdx : 0,
      exportIncludeAnswers: Boolean(parsed.exportIncludeAnswers),
      appearance: {
        ...DEFAULT_APPEARANCE,
        ...(parsed.appearance && typeof parsed.appearance === 'object' ? parsed.appearance : {}),
      },
    };
  } catch {
    return null;
  }
}

export function saveSmartboardWorkspace(
  paperId: string | undefined,
  workspace: SavedSmartboardWorkspace
): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(getStorageKey(paperId), JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function loadSlideMakerWorkspace(): SavedSlideMakerWorkspace | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SLIDEMAKER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSlideMakerWorkspace>;
    if (!parsed || typeof parsed !== 'object' || !parsed.config || !Array.isArray(parsed.slides)) {
      return null;
    }
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      config: parsed.config,
      sourceMcqs: Array.isArray(parsed.sourceMcqs) ? parsed.sourceMcqs : [],
      slides: parsed.slides,
      activeIndex:
        typeof parsed.activeIndex === 'number' && parsed.activeIndex >= 0 ? parsed.activeIndex : 0,
      smartAppearance: {
        ...DEFAULT_APPEARANCE,
        ...(parsed.smartAppearance && typeof parsed.smartAppearance === 'object'
          ? parsed.smartAppearance
          : {}),
      },
      viewMode:
        parsed.viewMode === 'tab' || parsed.viewMode === 'mobile' ? parsed.viewMode : 'desktop',
      strokesBySlide:
        parsed.strokesBySlide && typeof parsed.strokesBySlide === 'object'
          ? parsed.strokesBySlide
          : {},
      blankSlides:
        parsed.blankSlides && typeof parsed.blankSlides === 'object' ? parsed.blankSlides : {},
      exportIncludeAnswers: Boolean(parsed.exportIncludeAnswers),
      pptxRenderMode: parsed.pptxRenderMode === 'editable' ? 'editable' : 'hq-visual',
      tempMcqs: Array.isArray(parsed.tempMcqs) ? parsed.tempMcqs : [],
      sourceMode: parsed.sourceMode === 'temp' ? 'temp' : 'main',
      dockOpen: typeof parsed.dockOpen === 'boolean' ? parsed.dockOpen : true,
    };
  } catch {
    return null;
  }
}

export function saveSlideMakerWorkspace(workspace: SavedSlideMakerWorkspace): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(SLIDEMAKER_STORAGE_KEY, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export function drawPenCanvasItem(
  ctx: CanvasRenderingContext2D,
  item: PenCanvasItem,
  w: number,
  h: number
): void {
  if (item.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (item.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = item.size * 5;
  } else if (item.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = item.size * 3.8;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = item.size;
  }

  if (item.tool === 'text' && item.text) {
    const pt = item.points[0];
    const fontPx = Math.max(18, item.size * 4.5 + 10);
    ctx.font = `700 ${fontPx}px "Inter", "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(item.text, pt.x * w, pt.y * h);
    ctx.restore();
    return;
  }

  if (
    item.tool === 'line' ||
    item.tool === 'arrow' ||
    item.tool === 'rect' ||
    item.tool === 'circle'
  ) {
    const start = item.points[0];
    const end = item.points[item.points.length - 1];
    const x1 = start.x * w;
    const y1 = start.y * h;
    const x2 = end.x * w;
    const y2 = end.y * h;

    if (item.tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (item.tool === 'arrow') {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.max(12, item.size * 3.5);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - headLen * Math.cos(angle - Math.PI / 6),
        y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        x2 - headLen * Math.cos(angle + Math.PI / 6),
        y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    } else if (item.tool === 'rect') {
      ctx.strokeRect(
        Math.min(x1, x2),
        Math.min(y1, y2),
        Math.abs(x2 - x1),
        Math.abs(y2 - y1)
      );
    } else if (item.tool === 'circle') {
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      const rx = Math.max(2, Math.abs(x2 - x1) / 2);
      const ry = Math.max(2, Math.abs(y2 - y1) / 2);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Freehand pen / highlighter / eraser
  if (item.points.length === 1) {
    const pt = item.points[0];
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(item.points[0].x * w, item.points[0].y * h);
  for (let i = 1; i < item.points.length - 1; i++) {
    const midX = ((item.points[i].x + item.points[i + 1].x) * w) / 2;
    const midY = ((item.points[i].y + item.points[i + 1].y) * h) / 2;
    ctx.quadraticCurveTo(item.points[i].x * w, item.points[i].y * h, midX, midY);
  }
  const last = item.points[item.points.length - 1];
  ctx.lineTo(last.x * w, last.y * h);
  ctx.stroke();
  ctx.restore();
}

export function renderInkLayerToCanvas(
  strokes: PenCanvasItem[],
  logicalW: number,
  logicalH: number,
  pixelRatio: number
): HTMLCanvasElement {
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = Math.max(1, Math.round(logicalW * pixelRatio));
  inkCanvas.height = Math.max(1, Math.round(logicalH * pixelRatio));
  const ctx = inkCanvas.getContext('2d');
  if (ctx && strokes.length > 0) {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    for (const s of strokes) {
      drawPenCanvasItem(ctx, s, logicalW, logicalH);
    }
  }
  return inkCanvas;
}
