import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { triggerBlobDownload } from '../../lib/docxExport';
import { stripHtmlToText } from '../../lib/richText';
import type { QuestionPaperItem } from '../../types/domain';
import type { PenCanvasItem } from './smartboardPenTypes';
import { renderInkLayerToCanvas } from './smartboardStorage';

function stripHash(hex: string): string {
  return hex.replace(/^#/, '').trim() || '0F241D';
}

function sanitizeFileName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  return cleaned || fallback;
}

async function waitForImagesAndFonts(root: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects
    }
  }
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          window.setTimeout(done, 1500);
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore decode error
        }
      }
    })
  );
}

export async function captureSmartboardSlideCanvas(params: {
  stageEl: HTMLElement;
  strokes: PenCanvasItem[];
  backgroundColor: string;
  pixelRatio: number;
}): Promise<HTMLCanvasElement> {
  const { stageEl, strokes, backgroundColor, pixelRatio } = params;
  await waitForImagesAndFonts(stageEl);

  const rect = stageEl.getBoundingClientRect();
  const logicalW = Math.max(1, Math.round(stageEl.offsetWidth || rect.width));
  const logicalH = Math.max(1, Math.round(stageEl.scrollHeight || rect.height));

  const captureOptions = {
    pixelRatio,
    backgroundColor,
    width: logicalW,
    height: logicalH,
    cacheBust: false,
    style: {
      margin: '0',
      transform: 'none',
    },
    filter: (node: HTMLElement) => {
      if (node instanceof HTMLElement && node.dataset.exportSkip === 'true') {
        return false;
      }
      return true;
    },
  };

  let baseCanvas: HTMLCanvasElement;
  try {
    baseCanvas = await toCanvas(stageEl, captureOptions);
  } catch {
    baseCanvas = await toCanvas(stageEl, {
      ...captureOptions,
      skipFonts: true,
    });
  }

  if (strokes.length > 0) {
    const inkCanvas = renderInkLayerToCanvas(strokes, logicalW, logicalH, pixelRatio);
    const ctx = baseCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(inkCanvas, 0, 0, baseCanvas.width, baseCanvas.height);
    }
  }

  return baseCanvas;
}

export interface GenericSlideExportEntry {
  key: string;
  notes?: string;
}

export interface GenericDeckExportParams {
  entries: GenericSlideExportEntry[];
  strokesBySlide: Record<string, PenCanvasItem[]>;
  stageBgHex: string;
  baseFilename: string;
  presentationTitle: string;
  authorName: string;
  prepareSlideElement: (index: number) => Promise<HTMLElement | null>;
  onProgress?: (done: number, total: number) => void;
}

export async function exportGenericDeckToPdf(params: GenericDeckExportParams): Promise<void> {
  const { entries, strokesBySlide, stageBgHex, baseFilename, prepareSlideElement, onProgress } =
    params;

  if (entries.length === 0) {
    throw new Error('ডাউনলোড করার জন্য কোনো স্লাইড পাওয়া যায়নি।');
  }

  const useJpeg = entries.length > 25;
  const pixelRatio = entries.length > 35 ? 1.6 : 2;
  const pdfWidthMm = 297;

  let pdf: jsPDF | null = null;

  for (let i = 0; i < entries.length; i++) {
    onProgress?.(i + 1, entries.length);
    const stageEl = await prepareSlideElement(i);
    if (!stageEl) continue;

    const entry = entries[i];
    const strokes = strokesBySlide[entry.key] || [];

    const canvas = await captureSmartboardSlideCanvas({
      stageEl,
      strokes,
      backgroundColor: stageBgHex,
      pixelRatio,
    });

    if (canvas.width <= 0 || canvas.height <= 0) continue;

    const pageHeightMm = Math.max(
      120,
      Number(((pdfWidthMm * canvas.height) / canvas.width).toFixed(2))
    );
    const orientation = pdfWidthMm >= pageHeightMm ? 'landscape' : 'portrait';

    if (!pdf) {
      pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: [pdfWidthMm, pageHeightMm],
        compress: true,
      });
    } else {
      pdf.addPage([pdfWidthMm, pageHeightMm], orientation);
    }

    const imgData = useJpeg
      ? canvas.toDataURL('image/jpeg', 0.95)
      : canvas.toDataURL('image/png');

    pdf.addImage(
      imgData,
      useJpeg ? 'JPEG' : 'PNG',
      0,
      0,
      pdfWidthMm,
      pageHeightMm,
      undefined,
      'FAST'
    );
  }

  if (!pdf) {
    throw new Error('PDF তৈরি করা যায়নি।');
  }

  const safeName = sanitizeFileName(baseFilename, 'smartboard-slides');
  const blob = pdf.output('blob');
  triggerBlobDownload(blob, `${safeName}.pdf`);
}

export async function exportGenericDeckToPptx(params: GenericDeckExportParams): Promise<void> {
  const {
    entries,
    strokesBySlide,
    stageBgHex,
    baseFilename,
    presentationTitle,
    authorName,
    prepareSlideElement,
    onProgress,
  } = params;

  if (entries.length === 0) {
    throw new Error('ডাউনলোড করার জন্য কোনো স্লাইড পাওয়া যায়নি।');
  }

  const useJpeg = entries.length > 25;
  const pixelRatio = entries.length > 35 ? 1.6 : 2;
  const pptx = new PptxGenJS();
  pptx.title = presentationTitle || 'Smartboard Slides';
  pptx.author = authorName || 'QuestionBank';

  const slideWIn = 10;
  let slideHIn = 5.625;
  let layoutDefined = false;

  for (let i = 0; i < entries.length; i++) {
    onProgress?.(i + 1, entries.length);
    const stageEl = await prepareSlideElement(i);
    if (!stageEl) continue;

    const entry = entries[i];
    const strokes = strokesBySlide[entry.key] || [];

    const canvas = await captureSmartboardSlideCanvas({
      stageEl,
      strokes,
      backgroundColor: stageBgHex,
      pixelRatio,
    });

    if (canvas.width <= 0 || canvas.height <= 0) continue;

    if (!layoutDefined) {
      slideHIn = Math.max(
        4,
        Math.min(12, Number(((slideWIn * canvas.height) / canvas.width).toFixed(4)))
      );
      pptx.defineLayout({
        name: 'SMARTBOARD_STAGE',
        width: slideWIn,
        height: slideHIn,
      });
      pptx.layout = 'SMARTBOARD_STAGE';
      layoutDefined = true;
    }

    const slide = pptx.addSlide();
    slide.background = { color: stripHash(stageBgHex) };

    const imgData = useJpeg
      ? canvas.toDataURL('image/jpeg', 0.95)
      : canvas.toDataURL('image/png');

    const imgAspect = canvas.width / canvas.height;
    const deckAspect = slideWIn / slideHIn;
    let drawW = slideWIn;
    let drawH = slideHIn;
    let drawX = 0;
    let drawY = 0;

    if (Math.abs(imgAspect - deckAspect) > 0.01) {
      if (imgAspect < deckAspect) {
        drawH = slideHIn;
        drawW = drawH * imgAspect;
        drawX = (slideWIn - drawW) / 2;
      } else {
        drawW = slideWIn;
        drawH = drawW / imgAspect;
        drawY = (slideHIn - drawH) / 2;
      }
    }

    slide.addImage({
      data: imgData,
      x: drawX,
      y: drawY,
      w: drawW,
      h: drawH,
    });

    if (entry.notes?.trim()) {
      slide.addNotes(entry.notes.trim());
    }
  }

  const safeName = sanitizeFileName(baseFilename, 'smartboard-slides');
  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}

export interface SmartboardDeckExportParams {
  items: QuestionPaperItem[];
  activeSource: 'paper' | 'temp';
  strokesBySlide: Record<string, PenCanvasItem[]>;
  stageBgHex: string;
  baseFilename: string;
  presentationTitle: string;
  authorName: string;
  prepareSlideElement: (index: number) => Promise<HTMLElement | null>;
  onProgress?: (done: number, total: number) => void;
}

function mapPaperItemsToEntries(
  items: QuestionPaperItem[],
  activeSource: 'paper' | 'temp'
): GenericSlideExportEntry[] {
  return items.map((item, i) => {
    const noteParts: string[] = [];
    const promptPlain = stripHtmlToText(item.snapshot.prompt);
    if (promptPlain) noteParts.push(`প্রশ্ন ${i + 1}: ${promptPlain}`);
    if (item.snapshot.options?.length) {
      const rightOpt = item.snapshot.options.find((o) => o.isCorrect);
      if (rightOpt) {
        noteParts.push(`সঠিক উত্তর: ${rightOpt.label}) ${stripHtmlToText(rightOpt.text)}`);
      }
    } else if (item.snapshot.correctAnswerText) {
      noteParts.push(`উত্তর: ${stripHtmlToText(item.snapshot.correctAnswerText)}`);
    }
    if (item.snapshot.explanation) {
      noteParts.push(`ব্যাখ্যা: ${stripHtmlToText(item.snapshot.explanation)}`);
    }
    return {
      key: `${activeSource}:${item.id || i}`,
      notes: noteParts.join('\n'),
    };
  });
}

export async function exportSmartboardDeckToPdf(
  params: SmartboardDeckExportParams
): Promise<void> {
  await exportGenericDeckToPdf({
    entries: mapPaperItemsToEntries(params.items, params.activeSource),
    strokesBySlide: params.strokesBySlide,
    stageBgHex: params.stageBgHex,
    baseFilename: params.baseFilename,
    presentationTitle: params.presentationTitle,
    authorName: params.authorName,
    prepareSlideElement: params.prepareSlideElement,
    onProgress: params.onProgress,
  });
}

export async function exportSmartboardDeckToPptx(
  params: SmartboardDeckExportParams
): Promise<void> {
  await exportGenericDeckToPptx({
    entries: mapPaperItemsToEntries(params.items, params.activeSource),
    strokesBySlide: params.strokesBySlide,
    stageBgHex: params.stageBgHex,
    baseFilename: params.baseFilename,
    presentationTitle: params.presentationTitle,
    authorName: params.authorName,
    prepareSlideElement: params.prepareSlideElement,
    onProgress: params.onProgress,
  });
}
