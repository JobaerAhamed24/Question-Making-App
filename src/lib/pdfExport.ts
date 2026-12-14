import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { PaperPageSize, SlideAspectRatio } from '../types/domain';
import { triggerBlobDownload } from './docxExport';

const PDF_PAGE_DIMENSIONS_MM: Record<PaperPageSize, [number, number]> = {
  A4: [210, 297],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  A5: [148, 210],
};

const SLIDE_PDF_DIMENSIONS_MM: Record<SlideAspectRatio, [number, number]> = {
  '16:9': [297, 167.06],
  '16:10': [297, 185.625],
  '4:3': [297, 222.75],
};

async function renderElementToCanvas(
  element: HTMLElement,
  backgroundColor: string,
  pixelRatio?: number
): Promise<HTMLCanvasElement> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness check rejects
    }
  }

  const rect = element.getBoundingClientRect();
  const targetWidth = Math.max(1, Math.round(element.offsetWidth || rect.width));
  const targetHeight = Math.max(1, Math.round(element.scrollHeight || rect.height));

  // Adaptive HD pixelRatio (up to 3.5x / ~336 DPI) while staying safe under browser canvas limits
  const resolvedRatio =
    pixelRatio ?? (targetHeight > 3800 ? 2.5 : targetHeight > 2400 ? 3 : 3.5);

  const baseOptions = {
    pixelRatio: resolvedRatio,
    backgroundColor,
    width: targetWidth,
    height: targetHeight,
    cacheBust: false,
    style: {
      margin: '0',
      marginTop: '0',
      marginRight: '0',
      marginBottom: '0',
      marginLeft: '0',
      boxShadow: 'none',
      borderRadius: '0',
      transform: 'none',
    },
    filter: (node: HTMLElement) => {
      if (node instanceof HTMLElement && node.classList.contains('no-print')) {
        return false;
      }
      return true;
    },
  };

  try {
    return await toCanvas(element, baseOptions);
  } catch {
    // Fallback if any external stylesheet blocks cssRules access during font embedding
    return await toCanvas(element, {
      ...baseOptions,
      skipFonts: true,
    });
  }
}

/**
 * Exports one or more rendered DOM sheet elements (e.g. Question Paper + optional OMR Sheet)
 * directly to a multi-page downloadable .pdf file with pixel-accurate Bengali typography and HD clarity.
 */
export async function exportSheetsToPdf(params: {
  elements: HTMLElement[];
  filename: string;
  pageSize?: PaperPageSize;
  backgroundColor?: string;
}): Promise<void> {
  const { elements, filename, pageSize = 'A4', backgroundColor = '#FFFFFF' } = params;
  const validElements = elements.filter(Boolean);
  if (validElements.length === 0) {
    throw new Error('কোনো প্রশ্নপত্রের শীট পাওয়া যায়নি।');
  }

  const [pdfWidthMm, pdfHeightMm] = PDF_PAGE_DIMENSIONS_MM[pageSize] || PDF_PAGE_DIMENSIONS_MM.A4;
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pdfWidthMm, pdfHeightMm],
    compress: true,
  });

  let isFirstPage = true;

  for (const el of validElements) {
    const canvas = await renderElementToCanvas(el, backgroundColor);
    const canvasW = canvas.width;
    const canvasH = canvas.height;
    if (canvasW === 0 || canvasH === 0) continue;

    // Height of a single PDF page in canvas pixels when width fills pdfWidthMm edge-to-edge
    const pageHeightPx = Math.floor((canvasW * pdfHeightMm) / pdfWidthMm);

    // If the sheet fits cleanly within a single page (with 1.5% rounding tolerance)
    if (canvasH <= pageHeightPx * 1.015) {
      if (!isFirstPage) {
        pdf.addPage([pdfWidthMm, pdfHeightMm], 'portrait');
      }
      isFirstPage = false;

      const drawW = pdfWidthMm;
      const rawDrawH = (canvasH * pdfWidthMm) / canvasW;
      const drawH = Math.min(pdfHeightMm, rawDrawH);
      const imgData = canvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', 0, 0, drawW, drawH, undefined, 'SLOW');
      continue;
    }

    // Multi-page vertical slicing for longer question papers (full width, zero horizontal shift)
    let yOffsetPx = 0;
    while (yOffsetPx < canvasH) {
      const remainingPx = canvasH - yOffsetPx;
      const sliceHeightPx = Math.min(pageHeightPx, remainingPx);

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvasW;
      sliceCanvas.height = sliceHeightPx;
      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvasW, sliceHeightPx);
        ctx.drawImage(
          canvas,
          0,
          yOffsetPx,
          canvasW,
          sliceHeightPx,
          0,
          0,
          canvasW,
          sliceHeightPx
        );
      }

      if (!isFirstPage) {
        pdf.addPage([pdfWidthMm, pdfHeightMm], 'portrait');
      }
      isFirstPage = false;

      const sliceHeightMm = (sliceHeightPx * pdfWidthMm) / canvasW;
      const sliceData = sliceCanvas.toDataURL('image/png');
      pdf.addImage(sliceData, 'PNG', 0, 0, pdfWidthMm, sliceHeightMm, undefined, 'SLOW');

      yOffsetPx += sliceHeightPx;
    }
  }

  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const pdfBlob = pdf.output('blob');
  triggerBlobDownload(pdfBlob, safeFilename);
}

/**
 * Exports a slide deck directly to a crisp full-bleed landscape .pdf file
 * matching the presentation's exact aspect ratio (16:9, 16:10, or 4:3).
 */
export async function exportSlidesToPdf(params: {
  slideElements: HTMLElement[];
  filename: string;
  aspectRatio?: SlideAspectRatio;
  backgroundColor?: string;
}): Promise<void> {
  const {
    slideElements,
    filename,
    aspectRatio = '16:9',
    backgroundColor = '#0B0F17',
  } = params;

  const validSlides = slideElements.filter(Boolean);
  if (validSlides.length === 0) {
    throw new Error('কোনো স্লাইড পাওয়া যায়নি।');
  }

  const [pdfWidthMm, pdfHeightMm] =
    SLIDE_PDF_DIMENSIONS_MM[aspectRatio] || SLIDE_PDF_DIMENSIONS_MM['16:9'];

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [pdfWidthMm, pdfHeightMm],
    compress: true,
  });

  // Use JPEG for large decks (>25 slides) to stay fast & memory-safe; PNG for smaller decks
  const useJpeg = validSlides.length > 25;
  const pixelRatio = validSlides.length > 40 ? 1.25 : 1.5;

  let hasAddedPage = false;

  for (const slideEl of validSlides) {
    const canvas = await renderElementToCanvas(slideEl, backgroundColor, pixelRatio);
    if (canvas.width === 0 || canvas.height === 0) continue;

    if (hasAddedPage) {
      pdf.addPage([pdfWidthMm, pdfHeightMm], 'landscape');
    }
    hasAddedPage = true;

    const imgData = useJpeg
      ? canvas.toDataURL('image/jpeg', 0.94)
      : canvas.toDataURL('image/png');

    pdf.addImage(
      imgData,
      useJpeg ? 'JPEG' : 'PNG',
      0,
      0,
      pdfWidthMm,
      pdfHeightMm,
      undefined,
      'FAST'
    );
  }

  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const pdfBlob = pdf.output('blob');
  triggerBlobDownload(pdfBlob, safeFilename);
}
