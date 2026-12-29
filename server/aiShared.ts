import { ThinkingLevel, Type, type Schema } from '@google/genai';
import type { AppLanguage, MadhabId } from '../src/types/noor.ts';
import type { RawGeminiAssistantOutput } from './citationValidator.ts';

export interface GeminiModelProfile {
  model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  thinkingLevel: ThinkingLevel;
}

export const CHAT_MODEL_CHAIN: GeminiModelProfile[] = [
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

export const QUIZ_MODEL_CHAIN: GeminiModelProfile[] = [
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
  { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

export interface ClassifiedAIError {
  status: number;
  code:
    | 'REQUEST_ABORTED'
    | 'UPSTREAM_TIMEOUT'
    | 'RATE_LIMITED'
    | 'UPSTREAM_UNAVAILABLE'
    | 'AUTH_OR_CONFIG_ERROR'
    | 'INVALID_REQUEST'
    | 'AI_PROCESSING_ERROR';
  message: string;
  retryable: boolean;
  retryAfterSec?: number;
  isAborted?: boolean;
}

function parseRetryAfterSeconds(err: unknown, rawText: string): number | undefined {
  const anyErr = err as Record<string, unknown> | null | undefined;
  const headers = (anyErr?.headers ??
    (anyErr?.response as Record<string, unknown> | undefined)?.headers) as
    | Record<string, unknown>
    | { get?: (k: string) => string | null }
    | undefined;

  let headerVal: string | null | undefined;
  if (headers) {
    if (typeof (headers as { get?: (k: string) => string | null }).get === 'function') {
      headerVal = (headers as { get: (k: string) => string | null }).get('retry-after');
    } else {
      const rec = headers as Record<string, unknown>;
      const rawH = rec['retry-after'] ?? rec['Retry-After'];
      if (typeof rawH === 'string' || typeof rawH === 'number') {
        headerVal = String(rawH);
      }
    }
  }

  if (headerVal) {
    const asNum = Number(headerVal);
    if (Number.isFinite(asNum) && asNum > 0) {
      return Math.ceil(asNum);
    }
    const asDate = Date.parse(headerVal);
    if (Number.isFinite(asDate) && asDate > Date.now()) {
      return Math.max(1, Math.ceil((asDate - Date.now()) / 1000));
    }
  }

  const delayMatch =
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(rawText) ??
    /retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*(?:s|sec|seconds)/i.exec(rawText);
  if (delayMatch) {
    const val = Number(delayMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      return Math.ceil(val);
    }
  }
  return undefined;
}

function extractNumericStatus(err: unknown, rawText: string): number | undefined {
  const anyErr = err as Record<string, unknown> | null | undefined;
  const candidates = [
    anyErr?.status,
    anyErr?.statusCode,
    (anyErr?.response as Record<string, unknown> | undefined)?.status,
    (anyErr?.error as Record<string, unknown> | undefined)?.code,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isInteger(n) && n >= 400 && n <= 599) {
      return n;
    }
  }
  const msgCode = /\b(400|401|402|403|404|408|429|500|502|503|504)\b/.exec(rawText);
  if (msgCode) {
    return Number(msgCode[1]);
  }
  return undefined;
}

export function classifyGeminiError(err: unknown): ClassifiedAIError {
  const anyErr = err as { name?: string; message?: string } | null | undefined;
  const rawText =
    err instanceof Error
      ? `${err.name}: ${err.message}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');

  if (
    anyErr?.name === 'AbortError' ||
    /REQUEST_ABORTED|This operation was aborted|signal is aborted/i.test(rawText)
  ) {
    return {
      status: 499,
      code: 'REQUEST_ABORTED',
      message: 'Request cancelled.',
      retryable: false,
      isAborted: true,
    };
  }

  const statusNum = extractNumericStatus(err, rawText);
  const retryAfterSec = parseRetryAfterSeconds(err, rawText);

  if (
    /GEMINI_API_KEY is not configured|API_KEY_INVALID|API key not valid/i.test(rawText) ||
    statusNum === 401 ||
    statusNum === 403
  ) {
    return {
      status: 503,
      code: 'AUTH_OR_CONFIG_ERROR',
      message: 'QALB AI service configuration is temporarily unavailable. Please try again shortly.',
      retryable: false,
    };
  }

  if (statusNum === 400 || statusNum === 402 || statusNum === 404 || /INVALID_ARGUMENT|NOT_FOUND/i.test(rawText)) {
    return {
      status: statusNum && statusNum >= 400 && statusNum < 500 ? statusNum : 400,
      code: 'INVALID_REQUEST',
      message: 'Could not process this request format. Please rephrase your question and try again.',
      retryable: false,
    };
  }

  if (statusNum === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawText)) {
    const shortWait = retryAfterSec && retryAfterSec <= 120 ? retryAfterSec : undefined;
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: shortWait
        ? `QALB AI is receiving high traffic. Please retry in about ${shortWait}s.`
        : retryAfterSec && retryAfterSec > 120
          ? 'QALB AI has reached its current API quota limit. Please try again later.'
          : 'QALB AI is receiving high traffic right now. Please wait a moment and retry.',
      retryable: true,
      retryAfterSec: shortWait ?? (retryAfterSec ? undefined : 5),
    };
  }

  if (
    statusNum === 408 ||
    statusNum === 504 ||
    /AI_TIMEOUT|timed out|timeout|ETIMEDOUT|DEADLINE_EXCEEDED/i.test(rawText)
  ) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      message: 'QALB AI took too long to respond. Please retry your question.',
      retryable: true,
    };
  }

  if (
    statusNum === 500 ||
    statusNum === 502 ||
    statusNum === 503 ||
    /UNAVAILABLE|INTERNAL|high demand|overloaded|fetch failed|ECONNRESET|ECONNREFUSED|network/i.test(
      rawText
    )
  ) {
    return {
      status: 503,
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'QALB AI servers are temporarily busy. Please retry in a moment.',
      retryable: true,
      retryAfterSec,
    };
  }

  return {
    status: 500,
    code: 'AI_PROCESSING_ERROR',
    message: 'Unable to complete this AI request right now. Please try again.',
    retryable: false,
  };
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error('REQUEST_ABORTED');
      err.name = 'AbortError';
      reject(err);
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error('REQUEST_ABORTED');
      err.name = 'AbortError';
      reject(err);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withResilientGeminiCall<T>(params: {
  profiles: GeminiModelProfile[];
  timeoutMs?: number;
  maxTotalAttemptMs?: number;
  maxRetriesPerProfile?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  canRetry?: () => boolean;
  onAttemptError?: (info: { model: string; attempt: number; classified: ClassifiedAIError; rawMessage: string }) => void;
  execute: (
    profile: GeminiModelProfile,
    attemptSignal: AbortSignal,
    resetActivityTimeout: () => void
  ) => Promise<T>;
}): Promise<{ result: T; profile: GeminiModelProfile; attempts: number }> {
  const timeoutMs = params.timeoutMs ?? 16000;
  const maxTotalAttemptMs = params.maxTotalAttemptMs ?? Math.max(timeoutMs, 40000);
  const maxRetriesPerProfile = params.maxRetriesPerProfile ?? 1;
  const baseDelayMs = params.baseDelayMs ?? 300;

  let lastClassified: ClassifiedAIError | null = null;
  let lastRawError: unknown;
  let totalAttempts = 0;

  for (let pIdx = 0; pIdx < params.profiles.length; pIdx++) {
    const profile = params.profiles[pIdx];
    const hasNextProfile = pIdx < params.profiles.length - 1;

    for (let attempt = 0; attempt <= maxRetriesPerProfile; attempt++) {
      if (params.signal?.aborted) {
        const abortErr = new Error('REQUEST_ABORTED');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      if (totalAttempts > 0 && params.canRetry && !params.canRetry()) {
        throw lastRawError ?? new Error('Stream interrupted after partial output.');
      }

      totalAttempts += 1;
      const attemptController = new AbortController();
      let timedOut = false;

      const onExternalAbort = () => {
        attemptController.abort();
      };
      params.signal?.addEventListener('abort', onExternalAbort, { once: true });

      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const maxTotalHandle = setTimeout(() => {
        timedOut = true;
        attemptController.abort();
      }, maxTotalAttemptMs);

      const armInactivityTimer = () => {
        if (timeoutHandle !== null) {
          clearTimeout(timeoutHandle);
        }
        timeoutHandle = setTimeout(() => {
          timedOut = true;
          attemptController.abort();
        }, timeoutMs);
      };
      armInactivityTimer();

      const clearTimers = () => {
        if (timeoutHandle !== null) {
          clearTimeout(timeoutHandle);
          timeoutHandle = null;
        }
        clearTimeout(maxTotalHandle);
      };

      try {
        const result = await params.execute(profile, attemptController.signal, armInactivityTimer);
        clearTimers();
        params.signal?.removeEventListener('abort', onExternalAbort);
        return { result, profile, attempts: totalAttempts };
      } catch (err) {
        clearTimers();
        params.signal?.removeEventListener('abort', onExternalAbort);

        const effectiveErr = timedOut ? new Error('AI_TIMEOUT: Upstream timed out') : err;
        lastRawError = effectiveErr;
        const classified = classifyGeminiError(effectiveErr);
        lastClassified = classified;
        const rawMsg =
          effectiveErr instanceof Error
            ? `${effectiveErr.name}: ${effectiveErr.message}`
            : String(effectiveErr);
        params.onAttemptError?.({
          model: profile.model,
          attempt: totalAttempts,
          classified,
          rawMessage: rawMsg.replace(/AIza[A-Za-z0-9_-]{8,}/g, '[REDACTED]').slice(0, 300),
        });

        if (classified.isAborted || params.signal?.aborted) {
          throw effectiveErr;
        }
        if (!classified.retryable) {
          throw effectiveErr;
        }
        if (params.canRetry && !params.canRetry()) {
          throw effectiveErr;
        }

        // Fail over immediately to next distinct model on timeout, 429 rate-limit, or 503 high demand
        // instead of burning retries against a stalled or congested model.
        if (
          hasNextProfile &&
          (classified.code === 'UPSTREAM_TIMEOUT' ||
            classified.code === 'RATE_LIMITED' ||
            classified.code === 'UPSTREAM_UNAVAILABLE')
        ) {
          await sleepWithAbort(90 + Math.floor(Math.random() * 110), params.signal);
          break;
        }

        const isLastAttemptOnThisProfile = attempt >= maxRetriesPerProfile;
        if (isLastAttemptOnThisProfile) {
          if (hasNextProfile) {
            await sleepWithAbort(100 + Math.floor(Math.random() * 120), params.signal);
            break;
          }
          throw effectiveErr;
        }

        // Exponential backoff + jitter on final profile or brief transient error
        const expDelay = baseDelayMs * Math.pow(2, attempt);
        const jitter = Math.floor(Math.random() * 180);
        let delayMs = expDelay + jitter;
        if (classified.retryAfterSec && classified.retryAfterSec <= 4) {
          delayMs = Math.max(delayMs, classified.retryAfterSec * 1000);
        }
        await sleepWithAbort(Math.min(delayMs, 4500), params.signal);
      }
    }
  }

  throw lastRawError ?? new Error(lastClassified?.message ?? 'AI request failed.');
}

/**
 * Incremental JSON parser that extracts delta strings for top-level `"answer"` and `"explanation"`
 * fields as Gemini streams structured JSON tokens, without buffering the full response.
 */
export class JsonStreamFieldExtractor {
  private depth = 0;
  private inString = false;
  private stringRole: 'key' | 'value' | null = null;
  private currentKey = '';
  private activeTargetField: 'answer' | 'explanation' | null = null;
  private expectingColon = false;
  private expectingValueForKey: string | null = null;
  private escapePending = false;
  private unicodeHexRemaining = 0;
  private unicodeBuffer = '';
  private keyBuffer = '';

  feed(chunk: string): { answerDelta: string; explanationDelta: string } {
    let answerDelta = '';
    let explanationDelta = '';

    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];

      if (this.inString) {
        if (this.unicodeHexRemaining > 0) {
          this.unicodeBuffer += ch;
          this.unicodeHexRemaining -= 1;
          if (this.unicodeHexRemaining === 0) {
            const code = parseInt(this.unicodeBuffer, 16);
            const decoded = Number.isFinite(code) ? String.fromCharCode(code) : '';
            this.unicodeBuffer = '';
            if (this.stringRole === 'key') {
              this.keyBuffer += decoded;
            } else if (this.activeTargetField === 'answer') {
              answerDelta += decoded;
            } else if (this.activeTargetField === 'explanation') {
              explanationDelta += decoded;
            }
          }
          continue;
        }

        if (this.escapePending) {
          this.escapePending = false;
          if (ch === 'u') {
            this.unicodeHexRemaining = 4;
            this.unicodeBuffer = '';
            continue;
          }
          let unescaped = ch;
          if (ch === 'n') unescaped = '\n';
          else if (ch === 'r') unescaped = '\r';
          else if (ch === 't') unescaped = '\t';
          else if (ch === 'b') unescaped = '\b';
          else if (ch === 'f') unescaped = '\f';

          if (this.stringRole === 'key') {
            this.keyBuffer += unescaped;
          } else if (this.activeTargetField === 'answer') {
            answerDelta += unescaped;
          } else if (this.activeTargetField === 'explanation') {
            explanationDelta += unescaped;
          }
          continue;
        }

        if (ch === '\\') {
          this.escapePending = true;
          continue;
        }

        if (ch === '"') {
          this.inString = false;
          if (this.stringRole === 'key') {
            this.currentKey = this.keyBuffer;
            this.expectingColon = true;
            this.expectingValueForKey = null;
          }
          this.stringRole = null;
          this.activeTargetField = null;
          this.keyBuffer = '';
          continue;
        }

        if (this.stringRole === 'key') {
          this.keyBuffer += ch;
        } else if (this.activeTargetField === 'answer') {
          answerDelta += ch;
        } else if (this.activeTargetField === 'explanation') {
          explanationDelta += ch;
        }
        continue;
      }

      // Outside string literal
      if (ch === '{' || ch === '[') {
        this.depth += 1;
        this.expectingColon = false;
        this.expectingValueForKey = null;
        continue;
      }

      if (ch === '}' || ch === ']') {
        this.depth = Math.max(0, this.depth - 1);
        this.expectingColon = false;
        this.expectingValueForKey = null;
        continue;
      }

      if (ch === ':' && this.depth === 1 && this.expectingColon) {
        this.expectingColon = false;
        this.expectingValueForKey = this.currentKey;
        continue;
      }

      if (ch === ',' && this.depth === 1) {
        this.expectingColon = false;
        this.expectingValueForKey = null;
        this.currentKey = '';
        continue;
      }

      if (ch === '"') {
        this.inString = true;
        this.escapePending = false;
        this.unicodeHexRemaining = 0;
        this.unicodeBuffer = '';

        if (this.depth === 1) {
          if (this.expectingValueForKey !== null) {
            this.stringRole = 'value';
            const targetKey = this.expectingValueForKey;
            this.expectingValueForKey = null;
            this.activeTargetField =
              targetKey === 'answer' || targetKey === 'explanation' ? targetKey : null;
          } else {
            this.stringRole = 'key';
            this.keyBuffer = '';
            this.activeTargetField = null;
          }
        } else {
          this.stringRole = 'value';
          this.activeTargetField = null;
        }
      }
    }

    return { answerDelta, explanationDelta };
  }
}

export function parseAssistantJsonSafely(rawText: string): RawGeminiAssistantOutput {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  if (!cleaned) {
    return {
      answer: '',
      explanation: '',
      quranReferences: [],
      hadithReferences: [],
      madhabNotes: '',
      scholarlyDisclaimer: '',
      suggestedFollowUps: [],
    };
  }
  try {
    return JSON.parse(cleaned) as RawGeminiAssistantOutput;
  } catch {
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    if (startIdx >= 0 && endIdx > startIdx) {
      try {
        return JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as RawGeminiAssistantOutput;
      } catch {
        // fall through to plain text salvage
      }
    }
    return {
      answer: cleaned,
      explanation: '',
      quranReferences: [],
      hadithReferences: [],
      madhabNotes: '',
      scholarlyDisclaimer: '',
      suggestedFollowUps: [],
    };
  }
}

export const ASSISTANT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  propertyOrdering: [
    'answer',
    'explanation',
    'quranReferences',
    'hadithReferences',
    'madhabNotes',
    'scholarlyDisclaimer',
    'suggestedFollowUps',
  ],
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
        'Brief reminder that QALB AI provides educational guidance, not a formal fatwa.',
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
};

export const QUIZ_RESPONSE_SCHEMA: Schema = {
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
};

export function buildAssistantPromptPayload(params: {
  question: string;
  detectedLanguage: AppLanguage;
  preferredMadhab?: MadhabId;
  ragContext: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): { systemInstruction: string; prompt: string } {
  const outputLanguageName =
    params.detectedLanguage === 'bn'
      ? 'Bengali (বাংলা)'
      : params.detectedLanguage === 'ar'
        ? 'Arabic (العربية)'
        : 'English';

  const languageDirective =
    params.detectedLanguage === 'bn'
      ? 'Respond STRICTLY in clear, natural Bengali script (বাংলা) — even if the user wrote in Banglish (Romanized Bengali). Always preserve original Arabic Quran/Hadith verses, terminology, and standard reference titles/numbers accurately without fabricating translations.'
      : params.detectedLanguage === 'ar'
        ? 'Respond STRICTLY in clear, natural Classical/Modern Standard Arabic (العربية الفصحى), preserving Quran/Hadith wording and references accurately.'
        : 'Respond STRICTLY in clear, natural English, preserving original Arabic Quran/Hadith verses and standard reference titles/numbers accurately.';

  const madhabGuidance = params.preferredMadhab
    ? `User profile notes ${params.preferredMadhab} school for prayer timings; when juristic differences exist, present recognized Sunni Madhab views (Hanafi, Maliki, Shafi'i, Hanbali) respectfully when reliably sourced.`
    : `When juristic differences exist among Hanafi, Maliki, Shafi'i, and Hanbali schools, explain respectfully without claiming false consensus.`;

  const systemInstruction = `You are QALB AI (قلب), a source-grounded Islamic knowledge companion.

PRINCIPLES:
1. Accuracy: Never rewrite/invent Quran verses, Hadith numbers, collections, narrators, or gradings. Never claim Ijma where legitimate scholarly difference exists.
2. Grounding: Prioritize [RETRIEVED_*] context. If [INVALID_REFERENCE_ALERTS] or [UNVERIFIED_HADITH_ALERTS] appear, inform the user clearly instead of confirming. Only include quranReferences/hadithReferences when genuinely relevant and grounded.
3. Safety: You are an educational assistant, not a Mufti. For marriage/divorce, inheritance, medical, mental health, abuse, legal, or financial matters, frame cautiously and recommend qualified scholars/professionals.
4. Tone & Structure: Lead directly with the answer—do NOT repeat the user's question verbatim and do NOT start with generic self-introductions like "As an AI Scholar…". Write naturally and conversationally in clear paragraphs with dignified Islamic etiquette and zero sectarianism. Use headings, bullet points, numbered lists, or tables only when they genuinely clarify the answer—avoid rigid report templates or repetitive sections. Keep grounded citations inside quranReferences/hadithReferences.
5. Mandatory Output Language (${outputLanguageName}): ${languageDirective} Apply this language consistently to answer, explanation, madhabNotes, scholarlyDisclaimer, and suggestedFollowUps—do NOT copy the language of older conversation turns if the current [USER_QUESTION] is in ${outputLanguageName}.
6. Madhab: ${madhabGuidance}`;

  const historyContext = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'QALB AI'}: ${m.content.slice(0, 700)}`)
    .join('\n');

  const prompt = `${params.ragContext}

${historyContext ? `[RECENT_CONVERSATION_CONTEXT]\n${historyContext}\n\n` : ''}[OUTPUT_LANGUAGE]
${outputLanguageName}

[USER_QUESTION]
${params.question}`;

  return { systemInstruction, prompt };
}
