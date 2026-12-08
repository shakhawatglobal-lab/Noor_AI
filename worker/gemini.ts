import { GoogleGenAI } from '@google/genai';
import {
  ASSISTANT_RESPONSE_SCHEMA,
  buildAssistantPromptPayload,
  CHAT_MODEL_CHAIN,
  JsonStreamFieldExtractor,
  parseAssistantJsonSafely,
  QUIZ_MODEL_CHAIN,
  QUIZ_RESPONSE_SCHEMA,
  withResilientGeminiCall,
} from '../server/aiShared.ts';
import {
  validateAndGroundCitations,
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

export interface AssistantPipelineResponse {
  validated: ValidatedAssistantOutput;
  retrieval: RetrievalResult;
  latencyMs: number;
  ttftMs?: number;
  model?: string;
  usage: { promptTokens: number; responseTokens: number };
}

export async function askIslamicAssistantWorker(params: {
  env: Env;
  ctx?: ExecutionContext;
  question: string;
  language: AppLanguage | 'auto';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  preferredMadhab?: MadhabId;
  signal?: AbortSignal;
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
  const { systemInstruction, prompt } = buildAssistantPromptPayload({
    question: params.question,
    detectedLanguage: retrieval.detectedLanguage,
    preferredMadhab: params.preferredMadhab,
    ragContext,
    history: params.history,
  });

  const { result: response, profile } = await withResilientGeminiCall({
    profiles: CHAT_MODEL_CHAIN,
    timeoutMs: 16000,
    maxTotalAttemptMs: 28000,
    maxRetriesPerProfile: 1,
    signal: params.signal,
    execute: (p, attemptSignal) =>
      ai.models.generateContent({
        model: p.model,
        contents: prompt,
        config: {
          abortSignal: attemptSignal,
          systemInstruction,
          thinkingConfig: { thinkingLevel: p.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: ASSISTANT_RESPONSE_SCHEMA,
        },
      }),
  });

  const rawParsed = parseAssistantJsonSafely(response.text ?? '{}');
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
    model: profile.model,
    usage: { promptTokens, responseTokens },
  };
}

export async function askIslamicAssistantWorkerStream(params: {
  env: Env;
  ctx?: ExecutionContext;
  question: string;
  language: AppLanguage | 'auto';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  preferredMadhab?: MadhabId;
  signal?: AbortSignal;
  onMeta?: (meta: {
    detectedLanguage: AppLanguage;
    intent: string;
    sourcesCount: number;
  }) => void;
  onDelta?: (delta: { answerDelta: string; explanationDelta: string }) => void;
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

  const retrievedCount =
    retrieval.ayahs.length +
    retrieval.hadiths.length +
    retrieval.duas.length +
    retrieval.fiqhEntries.length;

  params.onMeta?.({
    detectedLanguage: retrieval.detectedLanguage,
    intent: retrieval.intent,
    sourcesCount: retrievedCount,
  });

  const ragContext = assembleRagContext(retrieval);
  const { systemInstruction, prompt } = buildAssistantPromptPayload({
    question: params.question,
    detectedLanguage: retrieval.detectedLanguage,
    preferredMadhab: params.preferredMadhab,
    ragContext,
    history: params.history,
  });

  let emittedVisibleDelta = false;
  let ttftMs: number | undefined;

  const { result: streamResult, profile } = await withResilientGeminiCall({
    profiles: CHAT_MODEL_CHAIN,
    timeoutMs: 16000,
    maxTotalAttemptMs: 42000,
    maxRetriesPerProfile: 1,
    signal: params.signal,
    canRetry: () => !emittedVisibleDelta,
    execute: async (p, attemptSignal, resetActivityTimeout) => {
      const extractor = new JsonStreamFieldExtractor();
      let fullText = '';
      let promptTokens = 0;
      let responseTokens = 0;

      const stream = await ai.models.generateContentStream({
        model: p.model,
        contents: prompt,
        config: {
          abortSignal: attemptSignal,
          systemInstruction,
          thinkingConfig: { thinkingLevel: p.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: ASSISTANT_RESPONSE_SCHEMA,
        },
      });

      for await (const chunk of stream) {
        if (attemptSignal.aborted) {
          const abortErr = new Error('REQUEST_ABORTED');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        const chunkText = chunk.text ?? '';
        if (chunkText) {
          resetActivityTimeout();
          fullText += chunkText;
          const delta = extractor.feed(chunkText);
          if (delta.answerDelta || delta.explanationDelta) {
            if (!emittedVisibleDelta) {
              emittedVisibleDelta = true;
              ttftMs = Date.now() - start;
            }
            params.onDelta?.(delta);
          }
        }
        if (chunk.usageMetadata) {
          promptTokens = chunk.usageMetadata.promptTokenCount ?? promptTokens;
          responseTokens = chunk.usageMetadata.candidatesTokenCount ?? responseTokens;
        }
      }

      return { fullText, promptTokens, responseTokens };
    },
  });

  const rawParsed = parseAssistantJsonSafely(streamResult.fullText);
  const validated = validateAndGroundCitations(rawParsed, retrieval);
  const latencyMs = Date.now() - start;

  const logPromise = logAiUsage(params.env.DB, {
    endpoint: '/api/ai/ask/stream',
    intent: retrieval.intent,
    language: retrieval.detectedLanguage,
    promptTokens: streamResult.promptTokens,
    responseTokens: streamResult.responseTokens,
    latencyMs,
    retrievedCount,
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
    ttftMs: ttftMs ?? latencyMs,
    model: profile.model,
    usage: {
      promptTokens: streamResult.promptTokens,
      responseTokens: streamResult.responseTokens,
    },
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

  const { result: response } = await withResilientGeminiCall({
    profiles: QUIZ_MODEL_CHAIN,
    timeoutMs: 18000,
    maxTotalAttemptMs: 28000,
    maxRetriesPerProfile: 1,
    execute: (p, attemptSignal) =>
      ai.models.generateContent({
        model: p.model,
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
          abortSignal: attemptSignal,
          systemInstruction:
            'You are an Islamic curriculum designer producing accurate, source-verified educational quiz questions.',
          thinkingConfig: { thinkingLevel: p.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: QUIZ_RESPONSE_SCHEMA,
        },
      }),
  });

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
