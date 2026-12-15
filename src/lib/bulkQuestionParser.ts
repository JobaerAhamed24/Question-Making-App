import { normalizeLatexMathText } from './richText';
import type {
  CreativeSubPart,
  QuestionDifficulty,
  QuestionOption,
  QuestionTypeCode,
} from '../types/domain';

export interface ParsedBulkQuestionDraft {
  sourceNumber?: string;
  questionTypeCode: QuestionTypeCode;
  language: 'bn' | 'en';
  prompt: string;
  stimulus?: string;
  equationLatex?: string;
  marks: number;
  difficulty: QuestionDifficulty;
  options?: QuestionOption[];
  subParts?: CreativeSubPart[];
  correctAnswerText?: string;
  explanation?: string;
}

export interface BulkParseResult {
  questions: ParsedBulkQuestionDraft[];
  stats: {
    total: number;
    mcq: number;
    cq: number;
    short: number;
    other: number;
    withAnswers: number;
    withExplanations: number;
  };
}

export interface BulkParseDefaults {
  preferredType: 'auto' | QuestionTypeCode;
  languageMode: 'auto' | 'bn' | 'en';
  difficulty: QuestionDifficulty;
  defaultMarks: number;
}

const BN_DIGIT_MAP: Record<string, string> = {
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

const BN_OPT_LABELS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];
const EN_OPT_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

function toAsciiDigits(str: string): string {
  return str.replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
}

export function stripSourceQuestionNumber(raw: string): {
  sourceNumber?: string;
  cleaned: string;
} {
  const trimmed = raw.trim();
  const match = trimmed.match(
    /^(?:(?:প্রশ্ন\s*(?:নং)?|Question|Ques\.?|Q\.?)\s*[-:.#]?\s*)?(?:[\[(]([০-৯0-9]{1,5})[\])]|([০-৯0-9]{1,5})\s*[.):।-])(?![০-৯0-9])\s*([\s\S]*)$/iu
  );
  if (!match) {
    return { cleaned: trimmed };
  }
  const sourceNumber = toAsciiDigits(match[1] || match[2] || '');
  return {
    sourceNumber: sourceNumber || undefined,
    cleaned: (match[3] || '').trim(),
  };
}

function detectLanguage(text: string, fallback: 'bn' | 'en'): 'bn' | 'en' {
  const bnCount = (text.match(/[\u0980-\u09FF]/g) || []).length;
  const enCount = (text.match(/[A-Za-z]/g) || []).length;
  if (bnCount >= 3 && bnCount >= enCount * 0.35) return 'bn';
  if (enCount >= 4 && bnCount === 0) return 'en';
  return fallback;
}

function normalizeLabelToken(raw: string): string {
  return raw.replace(/[().:\s]/g, '').trim().toUpperCase();
}

function resolveCorrectOptionIndex(
  options: QuestionOption[],
  answerHint: string
): number {
  const hint = answerHint.trim();
  if (!hint) return -1;

  // Try matching label prefix: "ক", "খ)", "(গ)", "A", "B.", "1"
  const labelMatch = hint.match(/^[\[(]?\s*([ক-চA-Fa-f1-6])\s*[)\].:-]?/u);
  if (labelMatch) {
    const token = normalizeLabelToken(labelMatch[1]);
    const idxByLabel = options.findIndex(
      (o) => normalizeLabelToken(o.label) === token
    );
    if (idxByLabel >= 0) return idxByLabel;

    // Cross-map Bengali/English index (ক->0, A->0, etc.)
    const bnIdx = BN_OPT_LABELS.indexOf(labelMatch[1]);
    if (bnIdx >= 0 && bnIdx < options.length) return bnIdx;
    const enIdx = EN_OPT_LABELS.indexOf(token);
    if (enIdx >= 0 && enIdx < options.length) return enIdx;
  }

  // Fallback: match by option text content
  const cleanHint = hint.replace(/^[\[(]?[ক-চA-Fa-f][)\].:\s-]+/u, '').trim().toLowerCase();
  if (cleanHint) {
    const idxByText = options.findIndex(
      (o) => o.text.trim().toLowerCase() === cleanHint
    );
    if (idxByText >= 0) return idxByText;
  }

  return -1;
}

function cleanOptionMarker(rawText: string): { text: string; markedCorrect: boolean } {
  let text = rawText.trim();
  let markedCorrect = false;
  if (/[*✓✔]|\[\s*সঠিক\s*\]|\(\s*correct\s*\)/iu.test(text)) {
    markedCorrect = true;
    text = text
      .replace(/[*✓✔]|\[\s*সঠিক\s*\]|\(\s*correct\s*\)/giu, '')
      .trim();
  }
  return { text, markedCorrect };
}

function parseInlineOptions(text: string): Array<{ label: string; text: string; markedCorrect: boolean }> {
  // Matches: ক) ... খ) ..., (ক) ... (খ) ..., A) ... B) ..., (A) ... (B) ..., ক. ... খ. ...
  const regex =
    /(?:^|\s)([(\[]?[ক-চA-Fa-f][)\].])(?=\s|\S)/gu;
  const matches: Array<{ index: number; fullLen: number; label: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const token = m[1];
    const startIdx = m.index + (m[0].length - token.length);
    const label = token.replace(/[()[\].]/g, '').trim();
    // Avoid false-positives inside words or single English articles like "A dog" unless followed by separator
    if (/[A-Fa-f]/.test(label) && token === `${label}.` && startIdx > 0) {
      const prevChar = text[startIdx - 1];
      if (!/\s/.test(prevChar)) continue;
    }
    matches.push({ index: startIdx, fullLen: token.length, label });
  }

  if (matches.length < 2) return [];
  // Require sequential option start (ক or A or a) to avoid stray letters
  const firstUpper = matches[0].label.toUpperCase();
  if (firstUpper !== 'ক' && firstUpper !== 'A') return [];

  const parsed: Array<{ label: string; text: string; markedCorrect: boolean }> = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i].fullLen;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const segment = text.slice(start, end).trim();
    const cleaned = cleanOptionMarker(segment);
    parsed.push({
      label: matches[i].label,
      text: cleaned.text,
      markedCorrect: cleaned.markedCorrect,
    });
  }
  return parsed.filter((p) => p.text.length > 0);
}

function parseBottomAnswerKey(rawText: string): {
  bodyText: string;
  answerMap: Map<string, string>;
  explanationMap: Map<string, string>;
} {
  const answerMap = new Map<string, string>();
  const explanationMap = new Map<string, string>();
  const keyHeadingMatch = rawText.match(
    /\n\s*(?:উত্তরমালা|উত্তর\s*ও\s*ব্যাখ্যা|সঠিক\s*উত্তর\s*সমূহ|Answer\s*Key|Answers)\s*[:：\-]?\s*\n([\s\S]+)$/iu
  );
  if (!keyHeadingMatch || keyHeadingMatch.index === undefined) {
    return { bodyText: rawText, answerMap, explanationMap };
  }

  const bodyText = rawText.slice(0, keyHeadingMatch.index).trim();
  const keyBlock = keyHeadingMatch[1];

  // If lines have explanations like "১. গ — ব্যাখ্যা: ...", parse line-by-line first
  const keyLines = keyBlock.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of keyLines) {
    const lineWithExp = line.match(
      /^([০-৯0-9]{1,5})\s*[.):\-–]\s*\(?([ক-চA-Fa-f])\)?\s*(?:[—–\-|]|(?:\(\s*)?(?:ব্যাখ্যা|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]?\s*)(.+?)\)?$/iu
    );
    if (lineWithExp) {
      const numKey = toAsciiDigits(lineWithExp[1]).replace(/^0+/, '') || '0';
      const ansLabel = lineWithExp[2].trim();
      const expText = lineWithExp[3]
        .replace(/^(?:ব্যাখ্যা|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]\s*/iu, '')
        .trim();
      if (numKey && ansLabel) answerMap.set(numKey, ansLabel);
      if (numKey && expText) explanationMap.set(numKey, expText);
    }
  }

  // Also match compact grid pairs like "১. ক   ৫. ঘ   ৯. খ"
  const pairRegex = /([০-৯0-9]{1,5})\s*[.):\-–]\s*\(?([ক-চA-Fa-f])\)?/gu;
  let m: RegExpExecArray | null;
  while ((m = pairRegex.exec(keyBlock)) !== null) {
    const numKey = toAsciiDigits(m[1]).replace(/^0+/, '') || '0';
    const ansLabel = m[2].trim();
    if (numKey && ansLabel && !answerMap.has(numKey)) {
      answerMap.set(numKey, ansLabel);
    }
  }

  return { bodyText, answerMap, explanationMap };
}

export function parseBulkExplanationsText(rawText: string): {
  numbered: Map<string, string>;
  sequential: string[];
} {
  const numbered = new Map<string, string>();
  const trimmed = rawText.trim();
  if (!trimmed) return { numbered, sequential: [] };

  const blocks = splitIntoQuestionBlocks(trimmed);
  const sequential: string[] = [];

  for (const block of blocks) {
    const cleanBlock = normalizeLatexMathText(block, true)
      .replace(/^(?:ব্যাখ্যা|বিবরণ|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]\s*/iu, '')
      .trim();
    const { sourceNumber, cleaned } = stripSourceQuestionNumber(cleanBlock);
    const finalExp = cleaned
      .replace(/^(?:ব্যাখ্যা|বিবরণ|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]\s*/iu, '')
      .trim();
    if (!finalExp) continue;
    sequential.push(finalExp);
    if (sourceNumber) {
      const normalizedNum = sourceNumber.replace(/^0+/, '') || '0';
      if (!numbered.has(normalizedNum)) {
        numbered.set(normalizedNum, finalExp);
      }
    }
  }

  return { numbered, sequential };
}

function tryParseSpreadsheetRows(
  text: string,
  defaults: BulkParseDefaults
): ParsedBulkQuestionDraft[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  const hasTabs = lines.filter((l) => l.includes('\t')).length >= Math.max(1, Math.floor(lines.length * 0.6));
  const hasPipes =
    !hasTabs &&
    lines.filter((l) => (l.match(/\|/g) || []).length >= 2).length >=
      Math.max(1, Math.floor(lines.length * 0.6));

  if (!hasTabs && !hasPipes) return null;
  const sep = hasTabs ? '\t' : '|';

  const parsed: ParsedBulkQuestionDraft[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim());
    if (cols.length < 2) continue;
    // Skip obvious CSV/TSV header row
    if (
      i === 0 &&
      /^(?:question|prompt|প্রশ্ন|sl|no|#)/iu.test(cols[0]) &&
      /(?:option|ans|উত্তর|বিকল্প)/iu.test(cols.join(' '))
    ) {
      continue;
    }

    const { sourceNumber, cleaned } = stripSourceQuestionNumber(cols[0]);
    if (!cleaned) continue;

    const fallbackLang: 'bn' | 'en' = defaults.languageMode === 'en' ? 'en' : 'bn';
    const language =
      defaults.languageMode === 'auto'
        ? detectLanguage(cleaned, fallbackLang)
        : defaults.languageMode;

    if (cols.length >= 5) {
      const optTexts = cols.slice(1, 5).filter(Boolean);
      const ansHint = cols[5] || '';
      const explanation = cols[6] || undefined;
      const labels = language === 'en' ? EN_OPT_LABELS : BN_OPT_LABELS;
      const options: QuestionOption[] = optTexts.map((t, idx) => {
        const cleanedOpt = cleanOptionMarker(t);
        return {
          id: `opt-${idx + 1}`,
          label: labels[idx] || String(idx + 1),
          text: cleanedOpt.text,
          isCorrect: cleanedOpt.markedCorrect,
        };
      });
      if (!options.some((o) => o.isCorrect) && ansHint) {
        const hit = resolveCorrectOptionIndex(options, ansHint);
        if (hit >= 0) options[hit].isCorrect = true;
      }
      const rightOpt = options.find((o) => o.isCorrect);
      parsed.push({
        sourceNumber,
        questionTypeCode: defaults.preferredType === 'auto' ? 'mcq' : defaults.preferredType,
        language,
        prompt: cleaned,
        marks: defaults.defaultMarks || 1,
        difficulty: defaults.difficulty,
        options,
        correctAnswerText: rightOpt ? `${rightOpt.label}) ${rightOpt.text}` : ansHint || undefined,
        explanation,
      });
    } else {
      const answer = cols[1] || undefined;
      const explanation = cols[2] || undefined;
      parsed.push({
        sourceNumber,
        questionTypeCode:
          defaults.preferredType === 'auto'
            ? cleaned.includes('____')
              ? 'fill_blank'
              : 'short'
            : defaults.preferredType,
        language,
        prompt: cleaned.replace(/_{3,}/g, '________'),
        marks: defaults.defaultMarks || 2,
        difficulty: defaults.difficulty,
        correctAnswerText: answer,
        explanation,
      });
    }
  }

  return parsed.length > 0 ? parsed : null;
}

function splitIntoQuestionBlocks(bodyText: string): string[] {
  const lines = bodyText.split(/\r?\n/);

  // Detect lines that clearly start a new numbered question (e.g. "1.", "০৫.", "12)", "Q3:", "প্রশ্ন ৪:")
  // Note: NEVER match option markers like "ক)", "খ.", "A)", "a." or decimal numbers like "3.14".
  const questionStartRegex =
    /^\s*(?:(?:প্রশ্ন\s*(?:নং)?|Question|Ques\.?|Q\.?)\s*[-:.#]?\s*)?(?:[\[(]?[০-৯0-9]{1,5}[\])]|[০-৯0-9]{1,5}\s*[.):।-])(?![০-৯0-9])\s*\S/iu;

  const numberedLineCount = lines.filter((l) => questionStartRegex.test(l)).length;

  const isLeadingStimulusLine = (l: string) =>
    /^(?:নিচের\s+(?:উদ্দীপক|তথ্য|অনুচ্ছেদ|চিত্র)|উদ্দীপক\s*[:：\-–]|Stem\s*[:：\-–]|Passage\s*[:：\-–]|Read\s+the\s+following|\[চিত্র\s*[:：]|\[Figure\s*[:：])/iu.test(
      l.trim()
    );

  if (numberedLineCount >= 2) {
    const blocks: string[] = [];
    let current: string[] = [];
    for (const line of lines) {
      if (questionStartRegex.test(line)) {
        const carriedStem: string[] = [];
        while (current.length > 0 && isLeadingStimulusLine(current[current.length - 1])) {
          carriedStem.unshift(current.pop()!);
        }
        if (current.length > 0) {
          blocks.push(current.join('\n').trim());
        }
        current = [...carriedStem, line];
      } else if (line.trim() || current.length > 0) {
        current.push(line);
      }
    }
    if (current.length > 0) {
      blocks.push(current.join('\n').trim());
    }
    return blocks.filter(Boolean);
  }

  // Next, try splitting by blank lines (double newline), merging orphan option/answer/explanation paragraphs
  const isOptionLine = (l: string) => /^[(\[]?[ক-চA-Fa-f][)\].]\s*/u.test(l);
  const isAnswerOrMetaLine = (l: string) =>
    /^(?:সঠিক\s*উত্তর|উত্তর|Ans(?:wer)?|ব্যাখ্যা|বিবরণ|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]/iu.test(l);

  const rawParagraphBlocks = bodyText
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (rawParagraphBlocks.length > 1) {
    const mergedParagraphs: string[] = [];
    for (const para of rawParagraphBlocks) {
      const firstLine = para.split(/\r?\n/)[0]?.trim() || '';
      if (
        mergedParagraphs.length > 0 &&
        (isOptionLine(firstLine) || isAnswerOrMetaLine(firstLine))
      ) {
        mergedParagraphs[mergedParagraphs.length - 1] += `\n${para}`;
      } else {
        mergedParagraphs.push(para);
      }
    }
    if (mergedParagraphs.length > 1) {
      return mergedParagraphs;
    }
    return mergedParagraphs;
  }

  // Handle unnumbered consecutive questions pasted without blank lines
  const nonEmptyLines = lines.map((l) => l.replace(/\u00A0/g, ' ').trim()).filter(Boolean);
  const hasMarkers =
    nonEmptyLines.some(isOptionLine) || nonEmptyLines.some(isAnswerOrMetaLine);

  if (nonEmptyLines.length > 1 && hasMarkers) {
    const blocks: string[] = [];
    let current: string[] = [];
    let sawOptionsOrAnswer = false;
    for (const line of nonEmptyLines) {
      if (isOptionLine(line) || isAnswerOrMetaLine(line)) {
        current.push(line);
        sawOptionsOrAnswer = true;
      } else if (sawOptionsOrAnswer) {
        blocks.push(current.join('\n').trim());
        current = [line];
        sawOptionsOrAnswer = false;
      } else {
        current.push(line);
      }
    }
    if (current.length > 0) {
      blocks.push(current.join('\n').trim());
    }
    if (blocks.length > 1) return blocks;
  }

  // Dense one-question-per-line list (hundreds/thousands of short questions without blank lines)
  if (nonEmptyLines.length > 1 && !hasMarkers) {
    return nonEmptyLines;
  }

  return bodyText.trim() ? [bodyText.trim()] : [];
}

function parseSingleQuestionBlock(
  block: string,
  defaults: BulkParseDefaults,
  answerMap: Map<string, string>,
  explanationMap: Map<string, string>,
  fallbackIndex: number
): ParsedBulkQuestionDraft | null {
  const lines = block
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00A0/g, ' ').trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  let ansHint = '';
  let explanationText = '';
  let explicitStimulus = '';
  let inExplanationBlock = false;
  const bodyLines: string[] = [];
  const standaloneOptionLines: Array<{ label: string; text: string; markedCorrect: boolean }> = [];

  for (const line of lines) {
    const ansMatch = line.match(
      /^(?:সঠিক\s*উত্তর|উত্তর|Ans(?:wer)?)\s*[:：\-–]\s*(.*)$/iu
    );
    if (ansMatch) {
      inExplanationBlock = false;
      const ansPayload = ansMatch[1].trim();
      if (ansPayload) {
        const inlineExp = ansPayload.match(
          /^(.*?)\s*(?:[|;]\s*)?(?:\(\s*)?(?:ব্যাখ্যা|বিবরণ|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]\s*(.*)$/iu
        );
        if (inlineExp) {
          ansHint = inlineExp[1].trim();
          const cleanedExp = inlineExp[2].replace(/\)\s*$/, '').trim();
          if (cleanedExp) {
            explanationText = explanationText ? `${explanationText}\n${cleanedExp}` : cleanedExp;
          }
        } else {
          ansHint = ansPayload;
        }
      }
      continue;
    }

    const expMatch = line.match(
      /^(?:ব্যাখ্যা|বিবরণ|সমাধান|নোট|Explanation|Note|Sol(?:ution)?)\s*[:：\-–]\s*(.*)$/iu
    );
    if (expMatch) {
      inExplanationBlock = true;
      const expPayload = expMatch[1].trim();
      if (expPayload) {
        explanationText = explanationText
          ? `${explanationText}\n${expPayload}`
          : expPayload;
      }
      continue;
    }

    const stimMatch = line.match(/^(?:উদ্দীপক|Stem|Passage)\s*[:：\-–]\s*(.+)$/iu);
    if (stimMatch) {
      inExplanationBlock = false;
      explicitStimulus = stimMatch[1].trim();
      continue;
    }

    // Check if the line starts with option(s): e.g. "ক) ... খ) ..." or "ক. ..." or "(A) ..."
    const inlineOpts = parseInlineOptions(line);
    if (inlineOpts.length >= 2) {
      inExplanationBlock = false;
      // Wait: what if the question AND options are all on the very same single line?
      const firstOptMatch = line.match(
        /^(.*?)(\s+[(\[]?[কA][)\].]\s+[\s\S]+)$/u
      );
      if (firstOptMatch && firstOptMatch[1].trim() && bodyLines.length === 0) {
        bodyLines.push(firstOptMatch[1].trim());
        const tailOpts = parseInlineOptions(firstOptMatch[2].trim());
        standaloneOptionLines.push(...tailOpts);
      } else {
        standaloneOptionLines.push(...inlineOpts);
      }
      continue;
    }

    const singleOptMatch = line.match(
      /^[(\[]?([ক-চA-Fa-f])[)\].]\s+(.+)$/u
    );
    if (singleOptMatch) {
      inExplanationBlock = false;
      const cleaned = cleanOptionMarker(singleOptMatch[2]);
      standaloneOptionLines.push({
        label: singleOptMatch[1],
        text: cleaned.text,
        markedCorrect: cleaned.markedCorrect,
      });
      continue;
    }

    if (inExplanationBlock) {
      explanationText = `${explanationText}\n${line}`;
      continue;
    }

    bodyLines.push(line);
  }

  const numStartRe =
    /^(?:(?:প্রশ্ন\s*(?:নং)?|Question|Ques\.?|Q\.?)\s*[-:.#]?\s*)?(?:[\[(]?[০-৯0-9]{1,5}[\])]|[০-৯0-9]{1,5}\s*[.):।-])(?![০-৯0-9])\s*\S/iu;
  if (bodyLines.length > 1 && !numStartRe.test(bodyLines[0])) {
    const qLineIdx = bodyLines.findIndex((l, i) => i > 0 && numStartRe.test(l));
    if (qLineIdx > 0) {
      const stemPrefix = bodyLines
        .slice(0, qLineIdx)
        .filter((l) => !/^নিচের\s+উদ্দীপকের\s+আলোকে\s+[০-৯0-9]+\s*নং\s+প্রশ্নের\s+উত্তর\s+দাও\s*[:：]?$/iu.test(l))
        .join('\n')
        .trim();
      if (stemPrefix) {
        explicitStimulus = explicitStimulus ? `${explicitStimulus}\n${stemPrefix}` : stemPrefix;
      }
      bodyLines.splice(0, qLineIdx);
    }
  }

  let promptRaw = bodyLines.join('\n').trim();
  const { sourceNumber, cleaned: cleanedPrompt } = stripSourceQuestionNumber(promptRaw);
  promptRaw = cleanedPrompt;

  // Check if bottom Answer Key has an entry for this question
  const normalizedSource = sourceNumber ? sourceNumber.replace(/^0+/, '') || '0' : '';
  if (!ansHint && answerMap.size > 0) {
    const keyBySource = normalizedSource ? answerMap.get(normalizedSource) : undefined;
    const keyByOrder = answerMap.get(String(fallbackIndex + 1));
    ansHint = keyBySource || keyByOrder || '';
  }
  if (!explanationText && explanationMap.size > 0) {
    const expBySource = normalizedSource ? explanationMap.get(normalizedSource) : undefined;
    const expByOrder = explanationMap.get(String(fallbackIndex + 1));
    explanationText = expBySource || expByOrder || '';
  }

  const fallbackLang: 'bn' | 'en' = defaults.languageMode === 'en' ? 'en' : 'bn';
  const language: 'bn' | 'en' =
    defaults.languageMode === 'auto'
      ? detectLanguage(`${promptRaw} ${explicitStimulus}`, fallbackLang)
      : defaults.languageMode;

  // Determine questionTypeCode
  let questionTypeCode: QuestionTypeCode;
  const looksLikeCqSubparts =
    standaloneOptionLines.length >= 2 &&
    !ansHint &&
    !standaloneOptionLines.some((o) => o.markedCorrect) &&
    standaloneOptionLines.some((o) =>
      /\[\s*[০-৯0-9]+\s*\]|\(\s*[০-৯0-9]+\s*\)|[?？]$/.test(o.text)
    );
  const hasCqSignal =
    defaults.preferredType === 'cq' ||
    looksLikeCqSubparts ||
    (Boolean(explicitStimulus) && !ansHint && standaloneOptionLines.length === 0);

  if (defaults.preferredType !== 'auto') {
    questionTypeCode = defaults.preferredType;
  } else if (hasCqSignal && standaloneOptionLines.length >= 2) {
    questionTypeCode = 'cq';
  } else if (standaloneOptionLines.length >= 2) {
    questionTypeCode = 'mcq';
  } else if (/_{3,}/.test(promptRaw)) {
    questionTypeCode = 'fill_blank';
  } else if (
    /^(?:সত্য|মিথ্যা|true|false)$/iu.test(ansHint) ||
    /\(\s*(?:সত্য|মিথ্যা|True|False)\s*\)$/iu.test(promptRaw)
  ) {
    questionTypeCode = 'true_false';
  } else if (/[=+\-×÷√^²³π∠△]|সমীকরণ|মান নির্ণয়|calculate|solve/iu.test(promptRaw)) {
    questionTypeCode = 'math';
  } else {
    questionTypeCode = 'short';
  }

  // Handle inline True/False suffix like "পৃথিবী গোল। (সত্য)"
  if (questionTypeCode === 'true_false' && !ansHint) {
    const tfSuffix = promptRaw.match(/\(\s*(সত্য|মিথ্যা|True|False)\s*\)\s*$/iu);
    if (tfSuffix) {
      ansHint = tfSuffix[1];
      promptRaw = promptRaw.slice(0, tfSuffix.index).trim();
    }
  }

  if (!promptRaw && !explicitStimulus) return null;

  if (questionTypeCode === 'cq') {
    const subParts: CreativeSubPart[] = standaloneOptionLines.map((part, idx) => {
      const marksMatch = part.text.match(/[\[(]\s*([০-৯0-9]+)\s*[\])]\s*$/u);
      const parsedMarks = marksMatch ? Number(toAsciiDigits(marksMatch[1])) : idx + 1;
      const cleanSubPrompt = marksMatch
        ? part.text.slice(0, marksMatch.index).trim()
        : part.text;
      return {
        id: `sp-${idx + 1}`,
        label: part.label || (language === 'en' ? ['a', 'b', 'c', 'd'][idx] : BN_OPT_LABELS[idx]) || String(idx + 1),
        prompt: cleanSubPrompt,
        marks: Number.isFinite(parsedMarks) && parsedMarks > 0 ? parsedMarks : idx + 1,
        answer: '',
      };
    });
    const cqMarks =
      subParts.length > 0
        ? subParts.reduce((s, p) => s + p.marks, 0)
        : defaults.defaultMarks || 10;

    return {
      sourceNumber,
      questionTypeCode: 'cq',
      language,
      stimulus: explicitStimulus || promptRaw,
      prompt: explicitStimulus
        ? promptRaw ||
          (language === 'en'
            ? 'Answer the following questions based on the stem:'
            : 'উদ্দীপকের আলোকে নিচের প্রশ্নগুলোর উত্তর দাও:')
        : language === 'en'
        ? 'Answer the following questions based on the stem:'
        : 'উদ্দীপকের আলোকে নিচের প্রশ্নগুলোর উত্তর দাও:',
      marks: cqMarks,
      difficulty: defaults.difficulty,
      subParts: subParts.length > 0 ? subParts : undefined,
      correctAnswerText: ansHint || undefined,
      explanation: explanationText || undefined,
    };
  }

  if (questionTypeCode === 'mcq' && standaloneOptionLines.length >= 2) {
    const defaultLabels = language === 'en' ? EN_OPT_LABELS : BN_OPT_LABELS;
    const options: QuestionOption[] = standaloneOptionLines.slice(0, 6).map((opt, idx) => ({
      id: `opt-${idx + 1}`,
      label: opt.label || defaultLabels[idx] || String(idx + 1),
      text: opt.text,
      isCorrect: opt.markedCorrect,
    }));

    if (!options.some((o) => o.isCorrect) && ansHint) {
      const hitIdx = resolveCorrectOptionIndex(options, ansHint);
      if (hitIdx >= 0) {
        options[hitIdx].isCorrect = true;
      }
    }

    const rightOpt = options.find((o) => o.isCorrect);
    return {
      sourceNumber,
      questionTypeCode: 'mcq',
      language,
      stimulus: explicitStimulus || undefined,
      prompt: promptRaw,
      marks: defaults.defaultMarks || 1,
      difficulty: defaults.difficulty,
      options,
      correctAnswerText: rightOpt ? `${rightOpt.label}) ${rightOpt.text}` : ansHint || undefined,
      explanation: explanationText || undefined,
    };
  }

  const normalizedPrompt =
    questionTypeCode === 'fill_blank' ? promptRaw.replace(/_{3,}/g, '________') : promptRaw;

  return {
    sourceNumber,
    questionTypeCode,
    language,
    prompt: normalizedPrompt,
    equationLatex: questionTypeCode === 'math' ? normalizedPrompt : undefined,
    marks:
      defaults.preferredType === 'auto'
        ? questionTypeCode === 'fill_blank' || questionTypeCode === 'true_false'
          ? 1
          : defaults.defaultMarks || 2
        : defaults.defaultMarks,
    difficulty: defaults.difficulty,
    correctAnswerText: ansHint || undefined,
    explanation: explanationText || undefined,
  };
}

export function parseBulkQuestionsText(
  rawText: string,
  defaults: BulkParseDefaults
): BulkParseResult {
  const trimmed = normalizeLatexMathText(rawText.trim(), true);
  if (!trimmed) {
    return {
      questions: [],
      stats: { total: 0, mcq: 0, cq: 0, short: 0, other: 0, withAnswers: 0, withExplanations: 0 },
    };
  }

  // 1. Spreadsheet (Excel / TSV / Pipe) paste format
  const sheetRows = tryParseSpreadsheetRows(trimmed, defaults);
  let questions: ParsedBulkQuestionDraft[];

  if (sheetRows) {
    questions = sheetRows;
  } else {
    const { bodyText, answerMap, explanationMap } = parseBottomAnswerKey(trimmed);
    const blocks = splitIntoQuestionBlocks(bodyText);
    questions = [];
    for (let i = 0; i < blocks.length; i++) {
      const parsed = parseSingleQuestionBlock(blocks[i], defaults, answerMap, explanationMap, i);
      if (parsed) questions.push(parsed);
    }
  }

  let mcq = 0;
  let cq = 0;
  let short = 0;
  let other = 0;
  let withAnswers = 0;
  let withExplanations = 0;

  for (const q of questions) {
    if (q.questionTypeCode === 'mcq') mcq++;
    else if (q.questionTypeCode === 'cq') cq++;
    else if (q.questionTypeCode === 'short') short++;
    else other++;

    if (
      q.correctAnswerText ||
      q.options?.some((o) => o.isCorrect) ||
      q.subParts?.some((sp) => Boolean(sp.answer))
    ) {
      withAnswers++;
    }
    if (q.explanation && q.explanation.trim()) {
      withExplanations++;
    }
  }

  return {
    questions,
    stats: {
      total: questions.length,
      mcq,
      cq,
      short,
      other,
      withAnswers,
      withExplanations,
    },
  };
}
