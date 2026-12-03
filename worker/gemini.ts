import { GoogleGenAI, Type } from '@google/genai';
import {
  validateAndGroundCitations,
  type RawGeminiAssistantOutput,
  type ValidatedAssistantOutput,
} from '../server/citationValidator.ts';
import type {
  AIChatMessage,
  AppLanguage,
  MadhabId,
  QuizCategory,
  QuizDifficulty,
  QuizQuestion,
} from '../src/types/noor.ts';
import { logAiUsage } from './db.ts';
import {
  assembleRagContext,
  retrieveIslamicSourcesWorker,
  type RetrievalResult,
} from './ragEngine.ts';
import type { Env } from './types.ts';

function getGeminiClient(env: Env): GoogleGenAI {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the Worker.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeoutAndRetry<T>(
  operation: () => Promise<T>,
  timeoutMs = 45000,
  maxRetries = 2
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await Promise.race([
        operation(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI request timed out. Please retry.')), timeoutMs)
        ),
      ]);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|timed out/i.test(msg);
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export interface AssistantPipelineResponse {
  validated: ValidatedAssistantOutput;
  retrieval: RetrievalResult;
  latencyMs: number;
  usage: { promptTokens: number; responseTokens: number };
}

export async function askIslamicAssistantWorker(params: {
  env: Env;
  ctx?: ExecutionContext;
  question: string;
  language: AppLanguage | 'auto';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  preferredMadhab?: MadhabId;
}): Promise<AssistantPipelineResponse> {
  const start = Date.now();
  const ai = getGeminiClient(params.env);

  const retrieval = await retrieveIslamicSourcesWorker({
    db: params.env.DB,
    ctx: params.ctx,
    question: params.question,
    requestedLanguage: params.language,
    history: params.history,
  });

  const ragContext = assembleRagContext(retrieval);

  const languageDirective =
    retrieval.detectedLanguage === 'bn'
      ? 'Respond in clear, respectful Bengali (বাংলা), keeping Arabic Quran/Hadith terms accurate. Explain retrieved sources in Bengali without fabricating translations.'
      : retrieval.detectedLanguage === 'ar'
        ? 'Respond in clear, respectful Classical/Modern Standard Arabic (العربية الفصحى).'
        : 'Respond in clear, respectful English.';

  const madhabGuidance = params.preferredMadhab
    ? `User profile preference notes ${params.preferredMadhab} school for prayer timings; however, when juristic differences exist, present recognized Sunni Madhab views (Hanafi, Maliki, Shafi'i, Hanbali) respectfully when reliably sourced without forcing a single view.`
    : `When juristic differences exist among Hanafi, Maliki, Shafi'i, and Hanbali schools, explain respectfully and attribute views accurately without inventing evidence or claiming false consensus.`;

  const systemInstruction = `You are Noor AI, a source-grounded Islamic knowledge companion.

NON-NEGOTIABLE PRINCIPLES:
1. Religious Accuracy:
   - Treat Quranic text with absolute reverence. Never rewrite or invent Quran verses.
   - Never invent Hadith, Hadith numbers, collections, narrators, authenticity gradings, book titles, page numbers, or scholar quotations.
   - Never claim scholarly consensus (Ijma) when legitimate scholarly difference exists.
2. Grounding in Retrieved Context:
   - Prioritize the [RETRIEVED_*] context provided below.
   - If [INVALID_REFERENCE_ALERTS] or [UNVERIFIED_HADITH_ALERTS] appear in context, explicitly inform the user that the requested reference is invalid or could not be verified—NEVER confirm a fabricated reference.
   - If no relevant verified source is retrieved, be honest that primary verification is unavailable from the retrieved sources.
   - Only include quranReferences or hadithReferences when genuinely relevant and grounded; do NOT force citations onto general conversational greetings or simple non-scriptural questions.
3. Humility & Safety:
   - You are an educational assistant, NOT a Mufti. Never issue binding personal fatwas.
   - For marriage/divorce (Talaq/Khula), inheritance (Faraid), medical, mental health, abuse, legal, or complex financial matters, provide cautious educational framing and clearly recommend qualified local scholars and/or licensed professionals.
4. Respect & Clarity:
   - Maintain dignified Islamic etiquette, zero sectarian hostility, and direct, clear answers tailored to the question's complexity.
5. Language:
   - ${languageDirective}
6. Madhab Awareness:
   - ${madhabGuidance}`;

  const historyContext = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Noor AI'}: ${m.content.slice(0, 320)}`)
    .join('\n');

  const prompt = `${ragContext}

${historyContext ? `[RECENT_CONVERSATION_CONTEXT]\n${historyContext}\n\n` : ''}[USER_QUESTION]
${params.question}`;

  const response = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: {
              type: Type.STRING,
              description:
                'Direct, clear, respectful answer to the user question in the target language.',
            },
            explanation: {
              type: Type.STRING,
              description:
                'Optional concise contextual explanation when helpful (empty string if answer already covers everything simply).',
            },
            quranReferences: {
              type: Type.ARRAY,
              description:
                'Relevant Quran citations grounded in retrieved context or confirmed Surah:Ayah (empty array if not needed).',
              items: {
                type: Type.OBJECT,
                properties: {
                  surahAndAyah: {
                    type: Type.STRING,
                    description: 'Exact format e.g. Al-Baqarah (2:255)',
                  },
                  summary: {
                    type: Type.STRING,
                    description: 'Accurate meaning or context of the verse.',
                  },
                },
                required: ['surahAndAyah', 'summary'],
              },
            },
            hadithReferences: {
              type: Type.ARRAY,
              description:
                'Relevant Hadith citations ONLY from retrieved context or reliably established collections (empty array if not applicable or uncertain).',
              items: {
                type: Type.OBJECT,
                properties: {
                  collectionAndNumber: {
                    type: Type.STRING,
                    description: 'e.g. Sahih al-Bukhari #1',
                  },
                  gradingOrStatus: {
                    type: Type.STRING,
                    description: 'e.g. Sahih (Authentic) or Needs primary verification',
                  },
                  summary: {
                    type: Type.STRING,
                    description: 'Accurate summary of the narration.',
                  },
                },
                required: ['collectionAndNumber', 'gradingOrStatus', 'summary'],
              },
            },
            madhabNotes: {
              type: Type.STRING,
              description:
                'Differences across Hanafi, Shafi’i, Maliki, Hanbali or scholarly positions ONLY when relevant and grounded; otherwise empty string.',
            },
            scholarlyDisclaimer: {
              type: Type.STRING,
              description:
                'Brief reminder that Noor AI provides educational guidance, not a formal fatwa.',
            },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 concise follow-up questions in the same language.',
            },
          },
          required: [
            'answer',
            'explanation',
            'quranReferences',
            'hadithReferences',
            'madhabNotes',
            'scholarlyDisclaimer',
            'suggestedFollowUps',
          ],
        },
      },
    })
  );

  const text = (response.text ?? '{}').trim();
  const rawParsed = JSON.parse(text) as RawGeminiAssistantOutput;
  const validated = validateAndGroundCitations(rawParsed, retrieval);

  const latencyMs = Date.now() - start;
  const promptTokens = response.usageMetadata?.promptTokenCount ?? 0;
  const responseTokens = response.usageMetadata?.candidatesTokenCount ?? 0;

  const logPromise = logAiUsage(params.env.DB, {
    endpoint: '/api/ai/ask',
    intent: retrieval.intent,
    language: retrieval.detectedLanguage,
    promptTokens,
    responseTokens,
    latencyMs,
    retrievedCount:
      retrieval.ayahs.length +
      retrieval.hadiths.length +
      retrieval.duas.length +
      retrieval.fiqhEntries.length,
  }).catch(() => {});

  if (params.ctx) {
    params.ctx.waitUntil(logPromise);
  } else {
    await logPromise;
  }

  return {
    validated,
    retrieval,
    latencyMs,
    usage: { promptTokens, responseTokens },
  };
}

export async function generateIslamicQuizWorker(params: {
  env: Env;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  language: AppLanguage;
}): Promise<QuizQuestion[]> {
  const ai = getGeminiClient(params.env);

  const langLabel =
    params.language === 'bn'
      ? 'Bengali (বাংলা)'
      : params.language === 'ar'
        ? 'Arabic (العربية)'
        : 'English';

  const response = await withTimeoutAndRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate 5 accurate multiple-choice Islamic knowledge questions.
Category: ${params.category}
Difficulty: ${params.difficulty}
Language: ${langLabel}

Strict requirements:
- Every question must be historically and scripturally accurate.
- Provide 4 plausible answer options and exact 0-based correctIndex.
- Include a concise explanation and a verifiable primary source reference (e.g., Quran Surah:Ayah, Sahih al-Bukhari #, Sahih Muslim #, or Seerah Ibn Hisham / Ar-Raheeq Al-Makhtum).
- Never invent Quran verses or Hadith numbers.`,
      config: {
        systemInstruction:
          'You are an Islamic curriculum designer producing accurate, source-verified educational quiz questions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
              sourceReference: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctIndex', 'explanation', 'sourceReference'],
          },
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '[]').trim()) as Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    sourceReference: string;
  }>;

  return raw.slice(0, 5).map((item, idx) => ({
    id: `ai-quiz-${Date.now()}-${idx}`,
    category: params.category,
    difficulty: params.difficulty,
    question: item.question,
    options: item.options.slice(0, 4),
    correctIndex: Math.min(Math.max(0, item.correctIndex), Math.max(0, item.options.length - 1)),
    explanation: item.explanation,
    sourceReference: `${item.sourceReference} · AI-assisted (verify with primary text)`,
    isAiGenerated: true,
  }));
}

export function buildWelcomeAssistantMessage(conversationId = 'conv-default'): AIChatMessage {
  return {
    id: `welcome-noor-${conversationId}`,
    conversationId,
    role: 'assistant',
    content:
      'Assalamu Alaikum wa Rahmatullahi wa Barakatuh. Ask any question about the Quran, Hadith, daily worship, Fiqh differences, or Seerah in English, Bengali, or Arabic. Noor AI retrieves verified primary sources before answering and validates every citation.',
    explanation: '',
    language: 'en',
    intent: 'general',
    quranReferences: [],
    hadithReferences: [],
    madhabNotes: '',
    sourcesUsed: [],
    scholarlyDisclaimer:
      'Noor AI provides educational Islamic guidance and is not a qualified Mufti. Consult a trusted local scholar for complex personal rulings.',
    suggestedFollowUps: [
      'What are the virtues of Ayat al-Kursi (2:255)?',
      'আমি কি সফরে নামাজ কসর করতে পারি?',
      'هل يجوز قصر الصلاة أثناء السفر؟',
    ],
    createdAt: new Date().toISOString(),
  };
}
