import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createHttpServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PDFDocument as PDFDocumentType } from 'pdf-lib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && process.argv[idx + 1]) {
    const cliPort = Number(process.argv[idx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  return Number(process.env.PORT) || 3000;
}

const PORT = resolvePort();
const PAGES_PER_BATCH = 4;
const MAX_PDF_BYTES = 35 * 1024 * 1024; // 35MB max raw PDF

const VALID_QUESTION_TYPES = new Set([
  'mcq',
  'cq',
  'short',
  'broad',
  'fill_blank',
  'true_false',
  'matching',
  'math',
  'image_based',
]);

interface ExtractedOption {
  label: string;
  text: string;
  isCorrect: boolean;
}

interface ExtractedSubPart {
  label: string;
  prompt: string;
  marks: number;
  answer: string;
}

interface ExtractedQuestion {
  questionTypeCode: string;
  language: 'bn' | 'en';
  prompt: string;
  stimulus?: string;
  equationLatex?: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  correctAnswerText?: string;
  explanation?: string;
  options?: ExtractedOption[];
  subParts?: ExtractedSubPart[];
}

interface ExtractPdfRequestBody {
  pdfBase64?: string;
  fileName?: string;
  mode?: 'auto' | 'bn' | 'en';
  preferredType?: string;
  defaults?: {
    className?: string;
    subjectName?: string;
    chapterName?: string;
    marks?: number;
    difficulty?: 'easy' | 'medium' | 'hard';
  };
}

async function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY পাওয়া যায়নি। অনুগ্রহ করে Settings > Secrets প্যানেলে আপনার API Key যাচাই করুন।'
    );
  }
  const genaiModule = await import('@google/genai');
  const ai = new genaiModule.GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, ThinkingLevel: genaiModule.ThinkingLevel, Type: genaiModule.Type };
}

function stripLeadingQuestionNumber(text: string): string {
  return String(text || '')
    .trim()
    .replace(
      /^(?:(?:প্রশ্ন\s*(?:নং)?|Question|Ques\.?|Q\.?)\s*[-:.#]?\s*)?(?:[\[(]?[০-৯0-9]{1,5}[\])]|[০-৯0-9]{1,5}\s*[.):।-])\s*/iu,
      ''
    )
    .trim();
}

function detectLanguage(text: string, fallback: 'bn' | 'en'): 'bn' | 'en' {
  const bengaliChars = (text.match(/[\u0980-\u09FF]/g) || []).length;
  const latinChars = (text.match(/[A-Za-z]/g) || []).length;
  if (bengaliChars >= 4 && bengaliChars >= latinChars * 0.4) return 'bn';
  if (latinChars >= 6 && bengaliChars === 0) return 'en';
  return fallback;
}

function normalizeExtractedQuestions(
  rawList: unknown,
  options: {
    mode: 'auto' | 'bn' | 'en';
    preferredType: string;
    defaultMarks: number;
    defaultDifficulty: 'easy' | 'medium' | 'hard';
  }
): ExtractedQuestion[] {
  if (!Array.isArray(rawList)) return [];

  const bnLabels = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];
  const enLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
  const normalized: ExtractedQuestion[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;

    const rawPrompt = stripLeadingQuestionNumber(String(raw.prompt || ''));
    const rawStimulus = String(raw.stimulus || '').trim();
    if (!rawPrompt && !rawStimulus) continue;

    const fallbackLang: 'bn' | 'en' = options.mode === 'en' ? 'en' : 'bn';
    const rawLang = raw.language === 'en' || raw.language === 'bn' ? raw.language : null;
    const language: 'bn' | 'en' =
      options.mode === 'bn' || options.mode === 'en'
        ? options.mode
        : rawLang || detectLanguage(`${rawPrompt} ${rawStimulus}`, fallbackLang);

    let questionTypeCode = String(raw.questionTypeCode || '').trim().toLowerCase();
    if (options.preferredType !== 'auto' && VALID_QUESTION_TYPES.has(options.preferredType)) {
      questionTypeCode = options.preferredType;
    } else if (!VALID_QUESTION_TYPES.has(questionTypeCode)) {
      if (Array.isArray(raw.subParts) && raw.subParts.length > 0) questionTypeCode = 'cq';
      else if (Array.isArray(raw.options) && raw.options.length >= 2) questionTypeCode = 'mcq';
      else questionTypeCode = 'short';
    }

    const difficulty: 'easy' | 'medium' | 'hard' =
      raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
        ? raw.difficulty
        : options.defaultDifficulty;

    const defaultLabels = language === 'en' ? enLabels : bnLabels;
    const parsedOptions: ExtractedOption[] | undefined =
      questionTypeCode === 'mcq' && Array.isArray(raw.options) && raw.options.length >= 2
        ? raw.options
            .slice(0, 6)
            .map((opt, idx) => {
              const o = (opt && typeof opt === 'object' ? opt : {}) as Record<string, unknown>;
              const label = String(o.label || defaultLabels[idx] || String(idx + 1))
                .replace(/[().]/g, '')
                .trim();
              return {
                label: label || defaultLabels[idx] || String(idx + 1),
                text: String(o.text || '').trim(),
                isCorrect: Boolean(o.isCorrect),
              };
            })
            .filter((o) => o.text.length > 0)
        : undefined;

    if (parsedOptions && parsedOptions.length >= 2 && !parsedOptions.some((o) => o.isCorrect)) {
      const answerHint = String(raw.correctAnswerText || '').trim().toLowerCase();
      let matchedIdx = -1;
      if (answerHint) {
        matchedIdx = parsedOptions.findIndex(
          (o) =>
            answerHint === o.label.toLowerCase() ||
            answerHint.startsWith(`${o.label.toLowerCase()})`) ||
            answerHint.startsWith(`${o.label.toLowerCase()}.`) ||
            answerHint.includes(o.text.toLowerCase())
        );
      }
      if (matchedIdx >= 0) {
        parsedOptions[matchedIdx].isCorrect = true;
      }
    }

    const parsedSubParts: ExtractedSubPart[] | undefined =
      questionTypeCode === 'cq' && Array.isArray(raw.subParts) && raw.subParts.length > 0
        ? raw.subParts
            .slice(0, 6)
            .map((sp, idx) => {
              const s = (sp && typeof sp === 'object' ? sp : {}) as Record<string, unknown>;
              const label = String(s.label || bnLabels[idx] || String(idx + 1))
                .replace(/[().]/g, '')
                .trim();
              const spMarks = Number(s.marks);
              return {
                label: label || bnLabels[idx] || String(idx + 1),
                prompt: stripLeadingQuestionNumber(String(s.prompt || '')),
                marks: Number.isFinite(spMarks) && spMarks > 0 ? spMarks : idx + 1,
                answer: String(s.answer || '').trim(),
              };
            })
            .filter((sp) => sp.prompt.length > 0)
        : undefined;

    const rawMarks = Number(raw.marks);
    const computedCqMarks = parsedSubParts?.reduce((sum, sp) => sum + sp.marks, 0);
    const marks =
      questionTypeCode === 'cq' && computedCqMarks && computedCqMarks > 0
        ? computedCqMarks
        : Number.isFinite(rawMarks) && rawMarks > 0
        ? rawMarks
        : questionTypeCode === 'mcq'
        ? 1
        : options.defaultMarks;

    const rightOpt = parsedOptions?.find((o) => o.isCorrect);
    const correctAnswerText = rightOpt
      ? `${rightOpt.label}) ${rightOpt.text}`
      : String(raw.correctAnswerText || '').trim() || undefined;

    normalized.push({
      questionTypeCode,
      language,
      prompt:
        rawPrompt ||
        (language === 'en'
          ? 'Answer the following questions based on the stem:'
          : 'উদ্দীপকের আলোকে নিচের প্রশ্নগুলোর উত্তর দাও:'),
      stimulus: questionTypeCode === 'cq' && rawStimulus ? rawStimulus : undefined,
      equationLatex:
        questionTypeCode === 'math' && String(raw.equationLatex || '').trim()
          ? String(raw.equationLatex).trim()
          : undefined,
      marks,
      difficulty,
      correctAnswerText,
      explanation: String(raw.explanation || '').trim() || undefined,
      options: parsedOptions && parsedOptions.length >= 2 ? parsedOptions : undefined,
      subParts: parsedSubParts && parsedSubParts.length > 0 ? parsedSubParts : undefined,
    });
  }

  return normalized;
}

function formatGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown error');
  const upper = rawMessage.toUpperCase();

  if (upper.includes('GEMINI_API_KEY')) {
    return { status: 400, message: rawMessage };
  }
  if (upper.includes('LEAKED')) {
    return {
      status: 403,
      message:
        'বর্তমান GEMINI_API_KEY-টি Google-এ leaked/ব্লক হিসেবে চিহ্নিত হয়েছে। অনুগ্রহ করে Settings > Secrets প্যানেল থেকে নতুন একটি বৈধ GEMINI_API_KEY সেট করুন।',
    };
  }
  if (upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID') || upper.includes('403') || upper.includes('401')) {
    return {
      status: 403,
      message:
        'Gemini API Key অনুমোদিত নয় বা সঠিক নয়। অনুগ্রহ করে Settings > Secrets প্যানেলে API Key পরীক্ষা করুন।',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API কোটা সীমা পূর্ণ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets প্যানেল থেকে বিলিং-সক্রিয় API Key ব্যবহার করুন।',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      message: 'অনুরোধকৃত Gemini মডেলটি পাওয়া যায়নি। সার্ভার কনফিগারেশন যাচাই করুন।',
    };
  }
  return {
    status: 500,
    message: `PDF বিশ্লেষণ ব্যর্থ হয়েছে: ${rawMessage}`,
  };
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toUpperCase() : '';
      const isAuthOrQuotaError =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('GEMINI_API_KEY');
      if (isAuthOrQuotaError || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function buildPdfExtractionSchema(TypeEnum: typeof import('@google/genai').Type) {
  return {
    type: TypeEnum.OBJECT,
    properties: {
      questions: {
        type: TypeEnum.ARRAY,
        description: 'All questions extracted accurately from the PDF pages.',
        items: {
          type: TypeEnum.OBJECT,
          properties: {
            questionTypeCode: {
              type: TypeEnum.STRING,
              description:
                'One of: mcq, cq, short, broad, fill_blank, true_false, matching, math, image_based',
            },
            language: {
              type: TypeEnum.STRING,
              description: 'bn for Bengali questions, en for English questions',
            },
            prompt: {
              type: TypeEnum.STRING,
              description:
                'The clean question text WITHOUT any leading question number like 1., ১., ০৫., Q1:, etc.',
            },
            stimulus: {
              type: TypeEnum.STRING,
              description: 'Creative question stem / passage (উদ্দীপক) if CQ, otherwise empty string.',
            },
            equationLatex: {
              type: TypeEnum.STRING,
              description: 'Main mathematical formula or equation if math type, otherwise empty string.',
            },
            marks: {
              type: TypeEnum.INTEGER,
              description: 'Numeric marks for the question (e.g., 1 for MCQ, 10 for CQ, 2 for short).',
            },
            difficulty: {
              type: TypeEnum.STRING,
              description: 'easy, medium, or hard',
            },
            correctAnswerText: {
              type: TypeEnum.STRING,
              description: 'Correct answer or model answer if visible or solvable.',
            },
            explanation: {
              type: TypeEnum.STRING,
              description: 'Short solution or explanation if available in the PDF.',
            },
            options: {
              type: TypeEnum.ARRAY,
              description: 'MCQ options (empty array if not MCQ).',
              items: {
                type: TypeEnum.OBJECT,
                properties: {
                  label: { type: TypeEnum.STRING },
                  text: { type: TypeEnum.STRING },
                  isCorrect: { type: TypeEnum.BOOLEAN },
                },
                required: ['label', 'text', 'isCorrect'],
              },
            },
            subParts: {
              type: TypeEnum.ARRAY,
              description: 'CQ sub-parts like ক, খ, গ, ঘ (empty array if not CQ).',
              items: {
                type: TypeEnum.OBJECT,
                properties: {
                  label: { type: TypeEnum.STRING },
                  prompt: { type: TypeEnum.STRING },
                  marks: { type: TypeEnum.INTEGER },
                  answer: { type: TypeEnum.STRING },
                },
                required: ['label', 'prompt', 'marks', 'answer'],
              },
            },
          },
          required: ['questionTypeCode', 'language', 'prompt', 'marks', 'difficulty'],
        },
      },
    },
    required: ['questions'],
  };
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);

  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.post('/api/gemini/extract-pdf', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ExtractPdfRequestBody;
    const rawBase64 = String(body.pdfBase64 || '')
      .replace(/^data:application\/pdf;base64,/i, '')
      .trim();

    if (!rawBase64) {
      res.status(400).json({ error: 'PDF ফাইল পাওয়া যায়নি। অনুগ্রহ করে একটি বৈধ PDF ফাইল আপলোড করুন।' });
      return;
    }

    const pdfBytes = Buffer.from(rawBase64, 'base64');
    if (pdfBytes.length === 0 || pdfBytes.length > MAX_PDF_BYTES) {
      res.status(400).json({
        error: 'PDF ফাইলটি খালি অথবা সর্বোচ্চ ৩৫ মেগাবাইট সীমা অতিক্রম করেছে।',
      });
      return;
    }

    let geminiCtx: Awaited<ReturnType<typeof getGeminiClient>>;
    try {
      geminiCtx = await getGeminiClient();
    } catch (err) {
      const formatted = formatGeminiErrorMessage(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }
    const { ai, ThinkingLevel, Type } = geminiCtx;
    const extractionSchema = buildPdfExtractionSchema(Type);

    const { PDFDocument } = await import('pdf-lib');
    let sourceDoc: PDFDocumentType;
    try {
      sourceDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    } catch {
      res.status(400).json({
        error: 'PDF ফাইলটি পড়া যাচ্ছে না। পাসওয়ার্ড-সুরক্ষিত বা ক্ষতিগ্রস্ত PDF ছাড়া অন্য ফাইল চেষ্টা করুন।',
      });
      return;
    }

    const totalPages = sourceDoc.getPageCount();
    if (totalPages === 0) {
      res.status(400).json({ error: 'আপলোড করা PDF ফাইলটিতে কোনো পৃষ্ঠা পাওয়া যায়নি।' });
      return;
    }

    const mode: 'auto' | 'bn' | 'en' =
      body.mode === 'bn' || body.mode === 'en' ? body.mode : 'auto';
    const preferredType = String(body.preferredType || 'auto');
    const defaultMarks = Math.max(1, Number(body.defaults?.marks) || 1);
    const defaultDifficulty: 'easy' | 'medium' | 'hard' =
      body.defaults?.difficulty === 'easy' || body.defaults?.difficulty === 'hard'
        ? body.defaults.difficulty
        : 'medium';

    // Build page chunks
    const batches: Array<{ startPage: number; endPage: number; indices: number[] }> = [];
    for (let start = 0; start < totalPages; start += PAGES_PER_BATCH) {
      const end = Math.min(totalPages - 1, start + PAGES_PER_BATCH - 1);
      const indices: number[] = [];
      for (let i = start; i <= end; i++) indices.push(i);
      batches.push({ startPage: start + 1, endPage: end + 1, indices });
    }

    // Stream SSE progress so large multi-page PDFs extract reliably without timeout
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientDisconnected = false;
    res.on('close', () => {
      clientDisconnected = true;
    });

    const sendSse = (event: string, data: unknown) => {
      if (clientDisconnected || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const classCtx = body.defaults?.className || '';
    const subjectCtx = body.defaults?.subjectName || '';
    const chapterCtx = body.defaults?.chapterName || '';

    const systemInstruction = [
      'You are an expert Bangladeshi academic curriculum question extractor supporting both Bengali (Unicode Bangla) and English scripts.',
      'Analyze every page of the attached PDF carefully and extract ALL exam questions present in those pages.',
      'CRITICAL NUMBERING RULE: Strip all original question numbers (such as "1.", "১.", "০২.", "Q3:", "(5)", "প্রশ্ন-৪:") from the start of the "prompt" field. Return clean question text only.',
      'For MCQ questions: extract every option (keep original labels like ক, খ, গ, ঘ for Bengali or A, B, C, D for English). Set isCorrect=true on the right option if indicated in the PDF (bold/tick/underline/answer key on page) or if clearly solvable.',
      'For Creative Questions (CQ / সৃজনশীল): place the stem/উদ্দীপক paragraph into "stimulus", set "prompt" to the standard instruction ("উদ্দীপকের আলোকে নিচের প্রশ্নগুলোর উত্তর দাও:" for bn or "Answer the following questions based on the stem:" for en), and put sub-questions ক, খ, গ, ঘ (or a, b, c, d) into "subParts" with their marks.',
      'For fill-in-the-blank, use "________" for the blank and place the missing word in "correctAnswerText".',
      'Return valid JSON matching the schema. Do not invent fake questions that are not in the PDF.',
    ].join('\n');

    sendSse('start', {
      totalPages,
      totalBatches: batches.length,
      fileName: body.fileName || 'uploaded.pdf',
    });

    let totalExtracted = 0;

    try {
      for (let bIdx = 0; bIdx < batches.length; bIdx++) {
        if (clientDisconnected) break;
        const batch = batches[bIdx];

        let chunkBase64 = rawBase64;
        if (batches.length > 1) {
          const chunkDoc = await PDFDocument.create();
          const copiedPages = await chunkDoc.copyPages(sourceDoc, batch.indices);
          copiedPages.forEach((p) => chunkDoc.addPage(p));
          const chunkBytes = await chunkDoc.save();
          chunkBase64 = Buffer.from(chunkBytes).toString('base64');
        }

        const userPromptLines = [
          `Extract all questions from pages ${batch.startPage} to ${batch.endPage} of this PDF.`,
          classCtx || subjectCtx || chapterCtx
            ? `Academic context: ${[classCtx, subjectCtx, chapterCtx].filter(Boolean).join(' · ')}.`
            : '',
          mode === 'bn'
            ? 'Language mode: Bengali (bn).'
            : mode === 'en'
            ? 'Language mode: English (en).'
            : 'Detect language automatically (bn or en) for each question.',
          preferredType !== 'auto'
            ? `Treat extracted questions as type "${preferredType}" unless unmistakably a different structure.`
            : 'Auto-detect questionTypeCode (mcq, cq, short, broad, fill_blank, true_false, matching, math, image_based).',
        ]
          .filter(Boolean)
          .join('\n');

        const response = await generateWithRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: chunkBase64,
                  },
                },
                { text: userPromptLines },
              ],
            },
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: extractionSchema,
            },
          })
        );

        const rawJsonText = (response.text ?? '{"questions":[]}').trim();
        let parsed: { questions?: unknown[] } = { questions: [] };
        try {
          parsed = JSON.parse(rawJsonText) as { questions?: unknown[] };
        } catch {
          const objMatch = rawJsonText.match(/\{[\s\S]*\}/);
          if (objMatch) {
            parsed = JSON.parse(objMatch[0]) as { questions?: unknown[] };
          }
        }

        const questions = normalizeExtractedQuestions(parsed.questions, {
          mode,
          preferredType,
          defaultMarks,
          defaultDifficulty,
        });

        totalExtracted += questions.length;

        sendSse('batch', {
          batchIndex: bIdx + 1,
          totalBatches: batches.length,
          startPage: batch.startPage,
          endPage: batch.endPage,
          questions,
          totalExtracted,
        });
      }

      sendSse('done', { totalExtracted, totalPages });
      if (!res.writableEnded) res.end();
    } catch (err) {
      const formatted = formatGeminiErrorMessage(err);
      sendSse('error', formatted);
      if (!res.writableEnded) res.end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
<<<<<<< HEAD
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
=======
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vitePromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      return createViteServer({
        server: {
          middlewareMode: true,
          ...(hmrDisabled ? { hmr: false, ws: false } : {}),
        },
        appType: 'spa',
      });
    })();

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite middleware:', err);
    });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
>>>>>>> d747a1fac1eb7d835862b5e2e798c8bb36bdea9c
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`QuestionBank server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
