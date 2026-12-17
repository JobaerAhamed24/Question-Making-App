import PptxGenJS from 'pptxgenjs';
import { mockDb } from '../lib/mockDb';
import { parseBulkQuestionsText } from '../lib/bulkQuestionParser';
import type {
  SlideBackgroundStyle,
  SlideContentCard,
  SlideDeck,
  SlideDeckConfig,
  SlideItem,
  SlideMcqInput,
  SlideTemplateId,
} from '../types/domain';

export interface SlideTemplatePreset {
  id: SlideTemplateId;
  name: string;
  nameBn: string;
  categoryBn: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  secondaryAccent: string;
  headerRibbonBg: string;
  frameBorderColor: string;
  fontFamily: string;
  backgroundStyle: SlideBackgroundStyle;
  showTopHeaderRibbon: boolean;
  showQuestionFrame: boolean;
  optionsRightColumn: boolean;
}

export const SLIDE_COLORFUL_PALETTE = [
  '#38BDF8', // Sky Cyan
  '#FACC15', // Vivid Gold
  '#34D399', // Emerald Mint
  '#F472B6', // Neon Rose
  '#A78BFA', // Soft Violet
  '#FB923C', // Warm Tangerine
];

export const SLIDE_TEMPLATES: SlideTemplatePreset[] = [
  {
    id: 'acs-cyber-grid',
    name: 'ACS Studio Cyber Grid',
    nameBn: 'ACS স্টুডিও ব্ল্যাক গ্রিড',
    categoryBn: 'ক্লাস ও স্মার্টবোর্ড',
    bgColor: '#030508',
    surfaceColor: '#091020',
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
    accentColor: '#38BDF8',
    secondaryAccent: '#FACC15',
    headerRibbonBg: '#0B1D51',
    frameBorderColor: '#38BDF8',
    fontFamily: 'Plus Jakarta Sans',
    backgroundStyle: 'cyber-grid',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: true,
  },
  {
    id: 'chemistry-lab-teal',
    name: 'Science Molecule Teal',
    nameBn: 'সায়েন্স মলিকিউল টিল',
    categoryBn: 'বিজ্ঞান ও রসায়ন',
    bgColor: '#061A1E',
    surfaceColor: '#0B2B32',
    textColor: '#F0FDFA',
    mutedColor: '#99F6E4',
    accentColor: '#2DD4BF',
    secondaryAccent: '#FDE047',
    headerRibbonBg: '#0F3D46',
    frameBorderColor: '#2DD4BF',
    fontFamily: 'Inter',
    backgroundStyle: 'molecule',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'varsity-indigo-tech',
    name: 'Varsity Admission Pro',
    nameBn: 'ভার্সিটি অ্যাডমিশন নেভি',
    categoryBn: 'অ্যাডমিশন ক্লাস',
    bgColor: '#081024',
    surfaceColor: '#101F40',
    textColor: '#F8FAFC',
    mutedColor: '#CBD5E1',
    accentColor: '#60A5FA',
    secondaryAccent: '#FBBF24',
    headerRibbonBg: '#172E6E',
    frameBorderColor: '#60A5FA',
    fontFamily: 'Inter',
    backgroundStyle: 'diagonal',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: true,
  },
  {
    id: 'quantum-violet-neon',
    name: 'Quantum Neon Glow',
    nameBn: 'কোয়ান্টাম অররা ভায়োলেট',
    categoryBn: 'আধুনিক নিয়ন',
    bgColor: '#0F0821',
    surfaceColor: '#1C113B',
    textColor: '#FAF5FF',
    mutedColor: '#D8B4FE',
    accentColor: '#E879F9',
    secondaryAccent: '#22D3EE',
    headerRibbonBg: '#3B0764',
    frameBorderColor: '#C084FC',
    fontFamily: 'Poppins',
    backgroundStyle: 'gradient',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    nameBn: 'রয়্যাল অবসিডিয়ান গোল্ড',
    categoryBn: 'প্রিমিয়াম স্টুডিও',
    bgColor: '#0B0F17',
    surfaceColor: '#141B29',
    textColor: '#F5EFE3',
    mutedColor: '#98A4B8',
    accentColor: '#D4A853',
    secondaryAccent: '#34D399',
    headerRibbonBg: '#1A202E',
    frameBorderColor: '#D4A853',
    fontFamily: 'Plus Jakarta Sans',
    backgroundStyle: 'gradient',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'academic-navy',
    name: 'Academic Navy',
    nameBn: 'একাডেমিক নেভি ব্লুপ্রিন্ট',
    categoryBn: 'প্রকৌশল ও গণিত',
    bgColor: '#071630',
    surfaceColor: '#10254A',
    textColor: '#F4F7FC',
    mutedColor: '#A3B6D4',
    accentColor: '#56B4E9',
    secondaryAccent: '#FDE047',
    headerRibbonBg: '#0E2E63',
    frameBorderColor: '#56B4E9',
    fontFamily: 'Inter',
    backgroundStyle: 'blueprint',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'forest-chalk',
    name: 'Chalkboard Forest',
    nameBn: 'চকবোর্ড গ্রিন ক্লাস',
    categoryBn: 'স্মার্ট চকবোর্ড',
    bgColor: '#0F241D',
    surfaceColor: '#17362B',
    textColor: '#F2F5F0',
    mutedColor: '#A9C2B8',
    accentColor: '#34D399',
    secondaryAccent: '#FDE047',
    headerRibbonBg: '#123D2D',
    frameBorderColor: '#34D399',
    fontFamily: 'Inter',
    backgroundStyle: 'grid',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'editorial-cream',
    name: 'Editorial Paper',
    nameBn: 'এডিটোরিয়াল ক্রিম পেপার',
    categoryBn: 'প্রিন্ট ও নোটস',
    bgColor: '#FAF7F0',
    surfaceColor: '#EFE9DC',
    textColor: '#1F2328',
    mutedColor: '#5B6470',
    accentColor: '#9F6A1E',
    secondaryAccent: '#B91C1C',
    headerRibbonBg: '#7C2D12',
    frameBorderColor: '#9F6A1E',
    fontFamily: 'Plus Jakarta Sans',
    backgroundStyle: 'solid',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'minimal-studio',
    name: 'Minimal Whiteboard',
    nameBn: 'মিনিমাল হোয়াইটবোর্ড',
    categoryBn: 'পরিষ্কার দিন-আলো',
    bgColor: '#F8FAFC',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    mutedColor: '#475569',
    accentColor: '#1D4ED8',
    secondaryAccent: '#DC2626',
    headerRibbonBg: '#1E3A8A',
    frameBorderColor: '#2563EB',
    fontFamily: 'Inter',
    backgroundStyle: 'grid',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
  {
    id: 'sunset-terracotta',
    name: 'Warm Coral Studio',
    nameBn: 'ওয়ার্ম টেরাকোটা ও কোরাল',
    categoryBn: 'সৃজনশীল প্রেজেন্টেশন',
    bgColor: '#1A1114',
    surfaceColor: '#291A1F',
    textColor: '#FFF7ED',
    mutedColor: '#FDBA74',
    accentColor: '#FB7185',
    secondaryAccent: '#FBBF24',
    headerRibbonBg: '#7F1D1D',
    frameBorderColor: '#FB923C',
    fontFamily: 'Poppins',
    backgroundStyle: 'diagonal',
    showTopHeaderRibbon: true,
    showQuestionFrame: true,
    optionsRightColumn: false,
  },
];

export const SLIDE_FONT_OPTIONS = [
  { value: 'Inter', label: 'Inter (English Clean — Default)' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (English Modern)' },
  { value: 'Poppins', label: 'Poppins (English Geometric)' },
  { value: 'Roboto', label: 'Roboto (English Classic)' },
  { value: 'Noto Sans Bengali', label: 'Noto Sans Bengali (স্পষ্ট বাংলা)' },
  { value: 'Noto Serif Bengali', label: 'Noto Serif Bengali (বোর্ড ও বইয়ের ফন্ট)' },
  { value: 'Tiro Bangla', label: 'Tiro Bangla (ক্লাসিক বাংলা)' },
  { value: 'Hind Siliguri', label: 'Hind Siliguri (কমপ্যাক্ট বাংলা)' },
];

export function createPresetLogoSvg(
  kind: 'atom' | 'flask' | 'cap' | 'math',
  accentHex = '#38BDF8'
): string {
  const safeAccent = accentHex || '#38BDF8';
  let inner = '';
  if (kind === 'flask') {
    inner = `<path d="M22 12h20M26 12v14l-11 20a4 4 0 0 0 3.5 6h27a4 4 0 0 0 3.5-6l-11-20V12" fill="none" stroke="${safeAccent}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 40h26" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/><circle cx="29" cy="45" r="2.2" fill="#FACC15"/><circle cx="36" cy="43" r="1.8" fill="#34D399"/>`;
  } else if (kind === 'atom') {
    inner = `<circle cx="32" cy="32" r="4.5" fill="#FACC15"/><ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="${safeAccent}" stroke-width="3" transform="rotate(30 32 32)"/><ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#34D399" stroke-width="3" transform="rotate(-30 32 32)"/><ellipse cx="32" cy="32" rx="22" ry="9" fill="none" stroke="#F472B6" stroke-width="2.5" transform="rotate(90 32 32)"/>`;
  } else if (kind === 'cap') {
    inner = `<path d="M8 26l24-11 24 11-24 11-24-11z" fill="${safeAccent}" fill-opacity="0.25" stroke="${safeAccent}" stroke-width="3" stroke-linejoin="round"/><path d="M17 31v11c0 4 7 8 15 8s15-4 15-8V31" fill="none" stroke="#FACC15" stroke-width="3"/><path d="M52 28v14" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/>`;
  } else {
    inner = `<rect x="10" y="10" width="44" height="44" rx="10" fill="${safeAccent}" fill-opacity="0.16" stroke="${safeAccent}" stroke-width="3"/><text x="32" y="42" text-anchor="middle" font-size="28" font-weight="bold" fill="#FACC15" font-family="serif">π</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${inner}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createDefaultDeckConfig(): SlideDeckConfig {
  const tpl = SLIDE_TEMPLATES[0];
  return {
    title: 'রসায়ন ২য় পত্র — অর্থনৈতিক রসায়ন',
    subtitle: 'বোর্ড MCQ ও মূল ধারণা অনুশীলনী ক্লাস',
    presenterName: 'প্রশ্নঘর একাডেমি',
    templateId: tpl.id,
    aspectRatio: '16:9',
    layoutMode: 'grid-2x2',
    backgroundStyle: tpl.backgroundStyle,
    typographyScale: 'standard',
    answerRevealMode: 'question-only',
    fontFamily: tpl.fontFamily,
    customBgColor: tpl.bgColor,
    customTextColor: tpl.textColor,
    customAccentColor: tpl.accentColor,
    includeTitleSlide: true,
    includeSummarySlide: false,
    leftLogoUrl: createPresetLogoSvg('flask', tpl.accentColor),
    rightLogoUrl: createPresetLogoSvg('atom', tpl.secondaryAccent),
    watermarkLogoUrl: '',
    logoSizePx: 42,
    headerRibbonText: 'Chemistry Class Studio',
    footerWatermark: 't.me/YourChannel',
    showTopHeaderRibbon: tpl.showTopHeaderRibbon,
    showQuestionFrame: tpl.showQuestionFrame,
    optionsRightColumn: tpl.optionsRightColumn,
  };
}

function splitPromptAndBoardRef(prompt: string): { cleanPrompt: string; boardRef?: string } {
  const boardMatch = prompt.match(/(\[[^\]]*(?:বো\.|বোর্ড|Board|প্রশ্ন|DU|BUET|CKRUET|GST|RU|CU|JU)[^\]]*\])\s*$/i);
  if (!boardMatch) return { cleanPrompt: prompt.replace(/^❖\s*/, '').trim() };
  const cleanPrompt = prompt
    .slice(0, boardMatch.index)
    .replace(/^❖\s*/, '')
    .trim();
  return {
    cleanPrompt,
    boardRef: boardMatch[1].trim(),
  };
}

export function autoColorizeSlides(slides: SlideItem[]): SlideItem[] {
  return slides.map((s, idx) => {
    const color = SLIDE_COLORFUL_PALETTE[idx % SLIDE_COLORFUL_PALETTE.length];
    return {
      ...s,
      highlightColor: color,
      contentCards: s.contentCards?.map((c, ci) => ({
        ...c,
        accent: SLIDE_COLORFUL_PALETTE[(idx + ci) % SLIDE_COLORFUL_PALETTE.length],
      })),
      elements: s.elements?.map((el, ei) => {
        if (el.type === 'badge') {
          return {
            ...el,
            borderColor: SLIDE_COLORFUL_PALETTE[(idx + ei) % SLIDE_COLORFUL_PALETTE.length],
          };
        }
        return el;
      }),
    };
  });
}

/**
 * Takes ANY random/unstructured text (mixed lecture notes, bullets, headings, board tags, or MCQs)
 * and automatically formats it into colorful, balanced, presentation-ready slides!
 */
export function generateSlidesFromRandomText(
  rawText: string,
  config: SlideDeckConfig
): SlideItem[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const stamp = Date.now().toString(36);
  const slides: SlideItem[] = [];

  if (config.includeTitleSlide) {
    slides.push({
      id: `slide-cover-${stamp}`,
      kind: 'title',
      title: config.title || 'ক্লাস প্রেজেন্টেশন',
      subtitle: config.subtitle || 'গুরুত্বপূর্ণ প্রশ্ন ও ধারণা',
      prompt: config.presenterName || undefined,
      highlightColor: config.customAccentColor || '#38BDF8',
    });
  }

  // Split text into blank-line blocks first, while also checking within blocks for embedded MCQs or headings
  const rawBlocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  let currentHeading = config.title || 'মূল আলোচনা';
  let currentCards: SlideContentCard[] = [];
  let qCounter = 0;

  const flushConceptSlide = (slideIdxHint: number) => {
    if (currentCards.length === 0) return;
    slides.push({
      id: `slide-auto-${stamp}-${slides.length}-${slideIdxHint}`,
      kind: 'custom',
      title: currentHeading,
      prompt: currentCards.length === 1 && !currentCards[0].title ? currentCards[0].body : undefined,
      contentCards:
        currentCards.length === 1 && !currentCards[0].title ? undefined : [...currentCards],
      highlightColor: SLIDE_COLORFUL_PALETTE[slides.length % SLIDE_COLORFUL_PALETTE.length],
    });
    currentCards = [];
  };

  const pushNonMcqLines = (lines: string[], seedIdx: number) => {
    lines.forEach((line, li) => {
      const idx = seedIdx * 100 + li;
      const isExplicitHeading =
        line.startsWith('#') ||
        /^(?:অধ্যায়|টপিক|বিষয়|ধাপ|Chapter|Topic)\s*[:.-]/i.test(line) ||
        (line.length < 48 &&
          !line.includes(':') &&
          !line.includes('：') &&
          !line.includes('।') &&
          !/^[-•*❖★0-9০-৯]/.test(line) &&
          lines.length > 1 &&
          li === 0);

      if (isExplicitHeading) {
        flushConceptSlide(idx);
        const cleanTitle = line
          .replace(/^#+\s*/, '')
          .replace(/^(?:টপিক|অধ্যায়|বিষয়|Topic|Chapter)\s*[:.-]\s*/i, '')
          .trim();
        currentHeading = cleanTitle || currentHeading;
        if (line.startsWith('#')) {
          slides.push({
            id: `slide-div-${stamp}-${idx}`,
            kind: 'divider',
            title: cleanTitle,
            subtitle: config.subtitle,
            highlightColor: SLIDE_COLORFUL_PALETTE[slides.length % SLIDE_COLORFUL_PALETTE.length],
          });
        }
        return;
      }

      const cleaned = line.replace(/^[-•*❖★✓✔➤▶]\s*/, '').trim();
      if (!cleaned) return;
      const kvMatch = cleaned.match(/^([^:：]{2,42})\s*[:：]\s*(.+)$/);
      const cardAccent =
        SLIDE_COLORFUL_PALETTE[(currentCards.length + slides.length) % SLIDE_COLORFUL_PALETTE.length];

      if (kvMatch) {
        currentCards.push({
          id: `card-${stamp}-${idx}`,
          title: kvMatch[1].trim(),
          body: kvMatch[2].trim(),
          accent: cardAccent,
        });
      } else if (cleaned.length > 190 && (cleaned.includes('।') || cleaned.includes('. '))) {
        const sentences = cleaned
          .split(/(?<=[।.])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
        let buf = '';
        sentences.forEach((sent, si) => {
          if ((buf + ' ' + sent).length > 155 && buf) {
            currentCards.push({
              id: `card-${stamp}-${idx}-${si}`,
              title: `পয়েন্ট ${currentCards.length + 1}`,
              body: buf.trim(),
              accent:
                SLIDE_COLORFUL_PALETTE[(currentCards.length + slides.length) % SLIDE_COLORFUL_PALETTE.length],
            });
            if (currentCards.length >= 4) flushConceptSlide(idx);
            buf = sent;
          } else {
            buf = buf ? `${buf} ${sent}` : sent;
          }
        });
        if (buf.trim()) {
          currentCards.push({
            id: `card-${stamp}-${idx}-end`,
            title: `পয়েন্ট ${currentCards.length + 1}`,
            body: buf.trim(),
            accent:
              SLIDE_COLORFUL_PALETTE[(currentCards.length + slides.length) % SLIDE_COLORFUL_PALETTE.length],
          });
        }
      } else {
        currentCards.push({
          id: `card-${stamp}-${idx}`,
          title: currentCards.length === 0 ? `পয়েন্ট ${currentCards.length + 1}` : undefined,
          body: cleaned,
          accent: cardAccent,
        });
      }

      if (currentCards.length >= 4) {
        flushConceptSlide(idx);
      }
    });
  };

  // Process each block in order: extract MCQs if block parses as MCQ(s), otherwise build heading/concept cards
  const optionLineRe = /^[A-Da-dকখগঘ][).:-]\s+/;

  rawBlocks.forEach((blk, blkIdx) => {
    const blkLines = blk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const hasOptionsInBlock = blkLines.filter((l) => optionLineRe.test(l)).length >= 2;

    if (hasOptionsInBlock) {
      // Split leading non-MCQ heading lines if any exist right above the question in the same block
      const parsedBlock = parseBulkQuestionsText(blk, {
        preferredType: 'auto',
        languageMode: 'auto',
        difficulty: 'medium',
        defaultMarks: 1,
      });
      const blockMcqs = parsedBlock.questions.filter((q) => (q.options?.length ?? 0) >= 2);

      if (blockMcqs.length > 0) {
        // Check if block starts with `#` or `টপিক:` lines before the first question line
        const firstMcqPromptSnippet = (blockMcqs[0].stimulus || blockMcqs[0].prompt || '').slice(0, 14);
        const leadingLines: string[] = [];
        for (const l of blkLines) {
          if (
            l.startsWith('#') ||
            /^(?:অধ্যায়|টপিক|বিষয়|Chapter|Topic)\s*[:.-]/i.test(l)
          ) {
            leadingLines.push(l);
          } else if (firstMcqPromptSnippet && l.includes(firstMcqPromptSnippet.slice(0, 8))) {
            break;
          } else {
            break;
          }
        }
        if (leadingLines.length > 0) {
          pushNonMcqLines(leadingLines, blkIdx);
        }

        flushConceptSlide(blkIdx);

        blockMcqs.forEach((q) => {
          qCounter++;
          const fullPrompt = q.stimulus ? `${q.stimulus}\n${q.prompt}` : q.prompt;
          const { cleanPrompt, boardRef } = splitPromptAndBoardRef(fullPrompt);
          const color = SLIDE_COLORFUL_PALETTE[qCounter % SLIDE_COLORFUL_PALETTE.length];
          slides.push({
            id: `slide-mcq-${stamp}-${qCounter}`,
            kind: 'question',
            questionNumber: qCounter,
            title: `প্রশ্ন ${qCounter}`,
            prompt: cleanPrompt,
            boardRef,
            highlightColor: color,
            options: (q.options || []).map((o) => ({
              label: o.label,
              text: o.text,
              isCorrect: o.isCorrect,
            })),
            explanation: q.explanation,
            notes: q.explanation ? `ব্যাখ্যা: ${q.explanation}` : undefined,
          });
        });
        return;
      }
    }

    // Also try line-by-line bulk MCQ fallback only if block contains multiple compact numbered MCQs without blank lines
    if (blkLines.length >= 6 && blkLines.filter((l) => optionLineRe.test(l)).length >= 4) {
      const parsedCompact = parseBulkQuestionsText(blk, {
        preferredType: 'auto',
        languageMode: 'auto',
        difficulty: 'medium',
        defaultMarks: 1,
      });
      const compactMcqs = parsedCompact.questions.filter((q) => (q.options?.length ?? 0) >= 2);
      if (compactMcqs.length > 0) {
        flushConceptSlide(blkIdx);
        compactMcqs.forEach((q) => {
          qCounter++;
          const fullPrompt = q.stimulus ? `${q.stimulus}\n${q.prompt}` : q.prompt;
          const { cleanPrompt, boardRef } = splitPromptAndBoardRef(fullPrompt);
          slides.push({
            id: `slide-mcq-${stamp}-${qCounter}`,
            kind: 'question',
            questionNumber: qCounter,
            title: `প্রশ্ন ${qCounter}`,
            prompt: cleanPrompt,
            boardRef,
            highlightColor: SLIDE_COLORFUL_PALETTE[qCounter % SLIDE_COLORFUL_PALETTE.length],
            options: (q.options || []).map((o) => ({
              label: o.label,
              text: o.text,
              isCorrect: o.isCorrect,
            })),
            explanation: q.explanation,
            notes: q.explanation ? `ব্যাখ্যা: ${q.explanation}` : undefined,
          });
        });
        return;
      }
    }

    pushNonMcqLines(blkLines, blkIdx);
  });

  flushConceptSlide(rawBlocks.length);

  if (config.includeSummarySlide) {
    slides.push({
      id: `slide-summary-${stamp}`,
      kind: 'summary',
      title: 'ধন্যবাদ সবাইকে',
      subtitle: config.footerWatermark || config.presenterName || 'নিয়মিত অনুশীলন করুন',
      prompt: config.title,
      highlightColor: config.customAccentColor || '#38BDF8',
    });
  }

  return autoColorizeSlides(slides);
}

export function getSampleMcqs12(): SlideMcqInput[] {
  const state = mockDb.getState();
  const publishedMcqs = state.questions
    .filter((q) => q.status === 'published' && q.questionTypeCode === 'mcq' && (q.options?.length ?? 0) >= 2)
    .slice(0, 12);

  return publishedMcqs.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: (q.options ?? []).map((opt) => ({
      label: opt.label,
      text: opt.text,
      isCorrect: opt.isCorrect,
    })),
    explanation: q.explanation,
  }));
}

export function getSampleRawMcqText12(): string {
  const items = getSampleMcqs12();
  return items
    .map((item, idx) => {
      const correctOpt = item.options.find((o) => o.isCorrect);
      const opts = item.options.map((o) => `${o.label}) ${o.text}`).join('\n');
      const exp = item.explanation ? `\nব্যাখ্যা: ${item.explanation}` : '';
      return `${idx + 1}. ${item.prompt}\n${opts}\nউত্তর: ${correctOpt?.label ?? 'ক'}${exp}`;
    })
    .join('\n\n');
}

function normalizeBengaliDigits(str: string): string {
  const map: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return str.replace(/[০-৯]/g, (d) => map[d] ?? d);
}

export function parseMcqTextToItems(rawText: string): SlideMcqInput[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Try JSON format first if user pasted JSON array
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Array<{
        prompt?: string;
        question?: string;
        options?: Array<string | { label?: string; text: string; isCorrect?: boolean }>;
        answer?: string | number;
        explanation?: string;
      }>;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => Boolean(item.prompt || item.question))
          .map((item, idx) => {
            const labels = ['ক', 'খ', 'গ', 'ঘ'];
            const opts = (item.options ?? []).map((opt, oi) => {
              if (typeof opt === 'string') {
                return {
                  label: labels[oi] ?? String.fromCharCode(65 + oi),
                  text: opt,
                  isCorrect: item.answer === oi || item.answer === labels[oi] || item.answer === String.fromCharCode(65 + oi),
                };
              }
              return {
                label: opt.label ?? labels[oi] ?? String.fromCharCode(65 + oi),
                text: opt.text,
                isCorrect: Boolean(opt.isCorrect),
              };
            });
            if (opts.length > 0 && !opts.some((o) => o.isCorrect)) {
              opts[0].isCorrect = true;
            }
            return {
              id: `mcq-json-${idx}-${Date.now()}`,
              prompt: (item.prompt ?? item.question ?? '').trim(),
              options: opts,
              explanation: item.explanation?.trim(),
            };
          });
      }
    } catch {
      // Fall through to plain text parser
    }
  }

  // Plain-text parser supporting Bengali and English MCQs separated by blank lines or numbered headings
  const lines = trimmed.split(/\r?\n/);
  const blocks: string[][] = [];
  let currentBlock: string[] = [];

  const questionStartRe = /^(?:Q?\s*[0-9০-৯]+[.)।:-]\s+|প্রশ্ন\s*[0-9০-৯]*[:.-]\s+)/i;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (currentBlock.length > 0) {
        blocks.push(currentBlock);
        currentBlock = [];
      }
      continue;
    }
    if (questionStartRe.test(line) && currentBlock.length >= 2) {
      blocks.push(currentBlock);
      currentBlock = [line];
    } else {
      currentBlock.push(line);
    }
  }
  if (currentBlock.length > 0) blocks.push(currentBlock);

  const optionRe = /^([A-Da-dকখগঘ])[).:-]\s+(.+)$/;
  const answerRe = /^(?:Answer|Ans|Correct|উত্তর|সঠিক উত্তর)\s*[:.-]\s*(.+)$/i;
  const explanationRe = /^(?:Explanation|Note|ব্যাখ্যা)\s*[:.-]\s*(.+)$/i;

  const parsed: SlideMcqInput[] = [];

  blocks.forEach((block, blockIndex) => {
    let promptLines: string[] = [];
    const options: Array<{ label: string; text: string; isCorrect: boolean }> = [];
    let answerHint = '';
    let explanation = '';

    for (const line of block) {
      const ansMatch = line.match(answerRe);
      if (ansMatch) {
        answerHint = ansMatch[1].trim();
        continue;
      }
      const expMatch = line.match(explanationRe);
      if (expMatch) {
        explanation = expMatch[1].trim();
        continue;
      }
      const optMatch = line.match(optionRe);
      if (optMatch) {
        let optText = optMatch[2].trim();
        let isMarked = false;
        if (optText.startsWith('*') || optText.endsWith('*') || /\((?:correct|সঠিক)\)/i.test(optText)) {
          isMarked = true;
          optText = optText.replace(/^\*|\*$/g, '').replace(/\((?:correct|সঠিক)\)/gi, '').trim();
        }
        options.push({
          label: optMatch[1].toUpperCase(),
          text: optText,
          isCorrect: isMarked,
        });
        continue;
      }

      if (options.length === 0) {
        const cleaned = line.replace(questionStartRe, '').trim();
        promptLines.push(cleaned);
      }
    }

    const prompt = promptLines.join(' ').trim();
    if (!prompt || options.length < 2) return;

    if (!options.some((o) => o.isCorrect) && answerHint) {
      const normalizedHint = normalizeBengaliDigits(answerHint).toUpperCase().replace(/[).]/g, '').trim();
      const matched = options.find(
        (o) =>
          o.label.toUpperCase() === normalizedHint ||
          o.text.toUpperCase() === normalizedHint ||
          normalizedHint.startsWith(o.label.toUpperCase())
      );
      if (matched) {
        matched.isCorrect = true;
      }
    }
    if (!options.some((o) => o.isCorrect)) {
      options[0].isCorrect = true;
    }

    parsed.push({
      id: `mcq-parsed-${blockIndex}-${Date.now()}`,
      prompt,
      options,
      explanation: explanation || undefined,
    });
  });

  return parsed;
}

export function generateSlidesFromMcqs(
  mcqs: SlideMcqInput[],
  config: SlideDeckConfig
): SlideItem[] {
  const slides: SlideItem[] = [];

  if (config.includeTitleSlide) {
    slides.push({
      id: `slide-title-${Date.now()}`,
      kind: 'title',
      title: config.title || 'MCQ উপস্থাপনা',
      subtitle: `${config.subtitle || 'অনুশীলনী স্লাইড'} • মোট ${mcqs.length}টি প্রশ্ন`,
      notes: `উপস্থাপক: ${config.presenterName}`,
    });
  }

  const questionSlides: SlideItem[] = mcqs.map((q, index) => {
    const { cleanPrompt, boardRef } = splitPromptAndBoardRef(q.prompt);
    return {
      id: `slide-q-${index}-${q.id}`,
      kind: 'question',
      questionNumber: index + 1,
      title: `প্রশ্ন ${index + 1}`,
      prompt: cleanPrompt,
      boardRef: q.boardRef || boardRef,
      highlightColor: SLIDE_COLORFUL_PALETTE[index % SLIDE_COLORFUL_PALETTE.length],
      options: structuredClone(q.options),
      explanation: q.explanation,
      notes: q.explanation ? `ব্যাখ্যা: ${q.explanation}` : undefined,
    };
  });

  const answerSlides: SlideItem[] = mcqs.map((q, index) => {
    const correct = q.options.find((o) => o.isCorrect);
    const { cleanPrompt, boardRef } = splitPromptAndBoardRef(q.prompt);
    return {
      id: `slide-a-${index}-${q.id}`,
      kind: 'answer',
      questionNumber: index + 1,
      title: `সঠিক উত্তর — প্রশ্ন ${index + 1}`,
      subtitle: correct ? `উত্তর: (${correct.label}) ${correct.text}` : undefined,
      prompt: cleanPrompt,
      boardRef: q.boardRef || boardRef,
      highlightColor: SLIDE_COLORFUL_PALETTE[index % SLIDE_COLORFUL_PALETTE.length],
      options: structuredClone(q.options),
      explanation: q.explanation || 'সঠিক বিকল্পটি হাইলাইট করা হয়েছে।',
      notes: q.explanation,
    };
  });

  if (config.answerRevealMode === 'after-each') {
    for (let i = 0; i < mcqs.length; i++) {
      slides.push(questionSlides[i]);
      slides.push(answerSlides[i]);
    }
  } else if (config.answerRevealMode === 'at-end') {
    slides.push(...questionSlides);
    slides.push(...answerSlides);
  } else {
    slides.push(...questionSlides);
  }

  if (config.includeSummarySlide) {
    slides.push({
      id: `slide-summary-${Date.now()}`,
      kind: 'summary',
      title: 'স্লাইড সারসংক্ষেপ ও ধন্যবাদ',
      subtitle: `মোট ${mcqs.length}টি বহুনির্বাচনি প্রশ্ন পর্যালোচনা সম্পন্ন হয়েছে`,
      prompt: config.presenterName
        ? `উপস্থাপনায়: ${config.presenterName}`
        : 'নিয়মিত অনুশীলন ও লাইভ পরীক্ষায় অংশ নিন।',
    });
  }

  return slides;
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, '').trim() || '0B0F17';
}

export async function exportDeckToPptx(deck: SlideDeck): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.title = deck.config.title || 'MCQ Presentation';
  pptx.author = deck.config.presenterName || 'QuestionBank';

  if (deck.config.aspectRatio === '16:10') {
    pptx.layout = 'LAYOUT_16x10';
  } else if (deck.config.aspectRatio === '4:3') {
    pptx.layout = 'LAYOUT_4x3';
  } else {
    pptx.layout = 'LAYOUT_16x9';
  }

  const is4x3 = deck.config.aspectRatio === '4:3';
  const slideW = is4x3 ? 10 : 10;
  const slideH = is4x3 ? 7.5 : deck.config.aspectRatio === '16:10' ? 6.25 : 5.625;

  const bgHex = stripHash(deck.config.customBgColor);
  const textHex = stripHash(deck.config.customTextColor);
  const accentHex = stripHash(deck.config.customAccentColor);
  const fontFace = deck.config.fontFamily || 'Arial';

  for (const item of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: bgHex };

    // Top hairline accent
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: slideW,
      h: 0.08,
      fill: { color: accentHex },
    });

    if (item.kind === 'title' || item.kind === 'summary') {
      slide.addText(item.title, {
        x: 0.8,
        y: slideH * 0.3,
        w: slideW - 1.6,
        h: 1.2,
        fontSize: 30,
        bold: true,
        color: textHex,
        fontFace,
        align: 'center',
      });
      if (item.subtitle) {
        slide.addText(item.subtitle, {
          x: 1.0,
          y: slideH * 0.54,
          w: slideW - 2.0,
          h: 0.7,
          fontSize: 16,
          color: accentHex,
          fontFace,
          align: 'center',
        });
      }
      if (item.prompt) {
        slide.addText(item.prompt, {
          x: 1.2,
          y: slideH * 0.7,
          w: slideW - 2.4,
          h: 0.6,
          fontSize: 13,
          color: textHex,
          fontFace,
          align: 'center',
        });
      }
    } else {
      // Question / Answer / Custom Slide
      slide.addText(item.title, {
        x: 0.6,
        y: 0.35,
        w: slideW - 1.2,
        h: 0.4,
        fontSize: 13,
        bold: true,
        color: accentHex,
        fontFace,
      });

      if (item.prompt) {
        slide.addText(item.prompt, {
          x: 0.6,
          y: 0.85,
          w: slideW - 1.2,
          h: 1.35,
          fontSize: 20,
          bold: true,
          color: textHex,
          fontFace,
          valign: 'top',
        });
      }

      const opts = item.options ?? [];
      const isTwoCol = deck.config.layoutMode !== 'stacked' && opts.length >= 2;
      const startY = 2.35;

      opts.forEach((opt, idx) => {
        const isAnswerSlide = item.kind === 'answer';
        const isCorrect = isAnswerSlide && opt.isCorrect;

        const col = isTwoCol ? idx % 2 : 0;
        const row = isTwoCol ? Math.floor(idx / 2) : idx;
        const boxW = isTwoCol ? (slideW - 1.5) / 2 : slideW - 1.2;
        const boxH = isTwoCol ? 0.95 : 0.62;
        const gapY = isTwoCol ? 0.22 : 0.14;
        const x = 0.6 + col * (boxW + 0.3);
        const y = startY + row * (boxH + gapY);

        slide.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w: boxW,
          h: boxH,
          fill: { color: isCorrect ? '1F5E3B' : bgHex },
          line: { color: isCorrect ? '4ADE80' : accentHex, pt: isCorrect ? 2 : 0.8 },
          rectRadius: 0.08,
        });

        slide.addText(`${opt.label})  ${opt.text}`, {
          x: x + 0.16,
          y: y + 0.06,
          w: boxW - 0.32,
          h: boxH - 0.12,
          fontSize: 15,
          bold: isCorrect,
          color: isCorrect ? 'FFFFFF' : textHex,
          fontFace,
          valign: 'middle',
        });
      });

      if (item.kind === 'answer' && item.explanation) {
        slide.addText(`ব্যাখ্যা: ${item.explanation}`, {
          x: 0.6,
          y: slideH - 0.88,
          w: slideW - 1.2,
          h: 0.58,
          fontSize: 12,
          color: accentHex,
          fontFace,
          valign: 'middle',
        });
      }
    }

    // Export any freeform or duplicated Illustrator elements
    if (item.elements && item.elements.length > 0) {
      for (const el of item.elements) {
        const ex = (el.xPct / 100) * slideW;
        const ey = (el.yPct / 100) * slideH;
        const ew = Math.max(0.5, (el.wPct / 100) * slideW);
        const eh = Math.max(0.35, ((el.hPct ?? 10) / 100) * slideH);
        if (el.type === 'image' && el.imageUrl) {
          try {
            slide.addImage({ data: el.imageUrl, x: ex, y: ey, w: ew, h: eh });
          } catch {
            // ignore unsupported SVG data URI in editable pptx
          }
        } else if (el.type === 'shape') {
          const shapeType =
            el.shapeKind === 'circle'
              ? pptx.ShapeType.ellipse
              : el.shapeKind === 'pill'
                ? pptx.ShapeType.roundRect
                : pptx.ShapeType.rect;
          slide.addShape(shapeType, {
            x: ex,
            y: ey,
            w: ew,
            h: el.shapeKind === 'divider' ? 0.04 : eh,
            fill:
              el.bgColor && el.bgColor !== 'transparent' && el.bgColor.startsWith('#')
                ? { color: stripHash(el.bgColor) }
                : undefined,
            line:
              el.borderColor && el.borderColor.startsWith('#')
                ? { color: stripHash(el.borderColor), pt: el.borderWidth || 1.5 }
                : undefined,
          });
        } else if (el.text) {
          if (el.bgColor && el.bgColor !== 'transparent' && el.bgColor.startsWith('#')) {
            slide.addShape(pptx.ShapeType.roundRect, {
              x: ex,
              y: ey,
              w: ew,
              h: eh,
              fill: { color: stripHash(el.bgColor) },
              line:
                el.borderColor && el.borderColor.startsWith('#')
                  ? { color: stripHash(el.borderColor), pt: el.borderWidth || 1 }
                  : undefined,
            });
          }
          slide.addText(el.text, {
            x: ex,
            y: ey,
            w: ew,
            h: eh,
            fontSize: Math.max(10, Math.round((el.fontSize || 22) * 0.65)),
            bold: el.fontWeight !== 'normal',
            color: el.color && el.color.startsWith('#') ? stripHash(el.color) : textHex,
            align: el.align || 'left',
            fontFace,
          });
        }
      }
    }

    if (item.notes) {
      slide.addNotes(item.notes);
    }
  }

  const safeName = (deck.config.title || 'mcq-slides')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  await pptx.writeFile({ fileName: `${safeName || 'mcq-presentation'}.pptx` });
}

export const slideService = {
  templates: SLIDE_TEMPLATES,
  fontOptions: SLIDE_FONT_OPTIONS,

  async importMcqsFromQuestionBank(filters?: {
    classId?: string;
    subjectId?: string;
    limit?: number;
  }): Promise<SlideMcqInput[]> {
    const state = mockDb.getState();
    const limit = Math.max(1, Math.min(100, filters?.limit ?? 15));
    const filtered = state.questions
      .filter((q) => q.status === 'published' && q.questionTypeCode === 'mcq' && (q.options?.length ?? 0) >= 2)
      .filter((q) => {
        if (filters?.classId && q.classId !== filters.classId) return false;
        if (filters?.subjectId && q.subjectId !== filters.subjectId) return false;
        return true;
      })
      .slice(0, limit);

    return filtered.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: (q.options ?? []).map((o) => ({
        label: o.label,
        text: o.text,
        isCorrect: o.isCorrect,
      })),
      explanation: q.explanation,
    }));
  },

  async listSavedDecks(): Promise<SlideDeck[]> {
    const state = mockDb.getState();
    return structuredClone(state.slideDecks);
  },

  async saveDeck(deck: SlideDeck): Promise<SlideDeck> {
    const state = mockDb.getState();
    const current = mockDb.getCurrentUser();
    const now = new Date().toISOString();
    const idx = state.slideDecks.findIndex((d) => d.id === deck.id);
    const record: SlideDeck = {
      ...structuredClone(deck),
      userId: current?.id ?? deck.userId,
      updatedAt: now,
    };
    if (idx === -1) {
      state.slideDecks.unshift(record);
    } else {
      state.slideDecks[idx] = record;
    }
    mockDb.save();
    return structuredClone(record);
  },

  async deleteDeck(deckId: string): Promise<void> {
    const state = mockDb.getState();
    state.slideDecks = state.slideDecks.filter((d) => d.id !== deckId);
    mockDb.save();
  },
};
