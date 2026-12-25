import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type SpeechLanguage = 'en' | 'bn' | 'ar';
export type SpeechLanguagePreference = SpeechLanguage | 'auto';
export type SpeechBackend = 'native-android' | 'web-speech' | 'none';
export type SpeechStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface SpeechState {
  status: SpeechStatus;
  activeId: string | null;
  language: SpeechLanguage | null;
  chunkIndex: number;
  totalChunks: number;
  backend: SpeechBackend;
  message: string | null;
}

interface QalbTtsEvent {
  type: 'start' | 'done' | 'error' | 'interrupted' | 'stopped';
  utteranceId: string;
  message?: string;
}

interface QalbTtsPlugin {
  isAvailable(): Promise<{ available: boolean; engine: string }>;
  getVoices(): Promise<{
    voices: Array<{ name: string; locale: string; lang: string; requiresNetwork: boolean }>;
  }>;
  checkLanguage(options: { lang: SpeechLanguage }): Promise<{
    supported: boolean;
    status: 'available' | 'missing_data' | 'not_supported' | 'engine_unavailable';
    resolvedLocale: string | null;
  }>;
  speak(options: {
    text: string;
    lang: SpeechLanguage;
    utteranceId: string;
    rate?: number;
  }): Promise<{
    started: boolean;
    utteranceId?: string;
    resolvedLocale?: string;
    reason?: string;
    message?: string;
  }>;
  stop(): Promise<{ stopped: boolean }>;
  addListener(
    eventName: 'ttsEvent',
    listenerFunc: (event: QalbTtsEvent) => void
  ): Promise<PluginListenerHandle>;
}

const QalbTts = registerPlugin<QalbTtsPlugin>('QalbTts');

const LANGUAGE_LABELS: Record<SpeechLanguage, string> = {
  en: 'English',
  bn: 'Bengali (বাংলা)',
  ar: 'Arabic (العربية)',
};

const PREFERRED_LOCALE_TAGS: Record<SpeechLanguage, string[]> = {
  bn: ['bn-bd', 'bn-in', 'bn'],
  ar: ['ar-sa', 'ar-eg', 'ar'],
  en: ['en-us', 'en-gb', 'en'],
};

const IDLE_STATE: SpeechState = {
  status: 'idle',
  activeId: null,
  language: null,
  chunkIndex: 0,
  totalChunks: 0,
  backend: 'none',
  message: null,
};

/**
 * Cleans assistant text for clipboard copy while strictly preserving Bengali, Arabic,
 * English, Unicode conjuncts/diacritics, paragraph breaks, bullets, and formatting text.
 */
export function cleanTextForClipboard(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n?/g, '\n')
    // Strip ASCII control characters except tab (\t) and newline (\n), plus leading BOM
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFEFF]/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Detects whether an answer should be spoken in Bengali ('bn'), Arabic ('ar'),
 * or English ('en'). Honors an explicit preference when that script is present.
 */
export function detectSpeechLanguage(
  text: string,
  preferred: SpeechLanguagePreference = 'auto'
): SpeechLanguage {
  const sample = text || '';
  const bnCount = (sample.match(/[\u0980-\u09FF]/g) || []).length;
  const arCount = (sample.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) || []).length;
  const enCount = (sample.match(/[A-Za-z]/g) || []).length;

  const total = bnCount + arCount + enCount;
  if (total === 0) {
    return preferred !== 'auto' ? preferred : 'en';
  }

  // Respect explicit user choice if that script is meaningfully present in the answer
  if (preferred === 'bn' && bnCount > 0) return 'bn';
  if (preferred === 'ar' && arCount > 0) return 'ar';
  if (preferred === 'en' && enCount > 0 && bnCount < enCount && arCount < enCount) return 'en';

  if (bnCount >= arCount && bnCount >= enCount && bnCount > 0) {
    return 'bn';
  }
  if (arCount >= bnCount && arCount >= enCount && arCount > 0) {
    return 'ar';
  }
  return 'en';
}

/**
 * Strips markdown presentation syntax for natural TTS reading while preserving
 * Bengali, Arabic, English, punctuation pauses, and verse/hadith numbers.
 */
export function prepareTextForSpeech(markdown: string): string {
  if (!markdown) return '';
  let text = markdown.replace(/\r\n?/g, '\n');

  // Remove fenced code block markers but keep readable inner text
  text = text.replace(/```[a-zA-Z0-9_-]*\n?/g, '\n');

  // Convert markdown links [Label](url) -> Label
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)\s]+\)/gi, '$1');

  // Remove bare URLs so TTS does not spell out query strings
  text = text.replace(/https?:\/\/\S+/gi, '');

  // Strip table separator lines (e.g. | --- | --- |)
  text = text.replace(/^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/gm, '');

  // Convert table cell dividers to gentle pauses
  text = text.replace(/\|/g, ', ');

  // Remove headings, blockquotes, horizontal rules, and bullet glyphs (keep line break pauses)
  text = text
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*_]){3,}\s*$/gm, '\n')
    .replace(/^\s*[-*•●▪◦]\s+/gm, '')
    .replace(/^\s*(\d+)\.\s+/gm, '$1. ');

  // Remove inline markdown emphasis and backticks while preserving Unicode scripts
  text = text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;।؟]|$)/g, '$1$2')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;।؟]|$)/g, '$1$2');

  // Strip leftover stray markdown symbols
  text = text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFEFF]/g, '')
    .replace(/[*`~]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();

  return text;
}

function splitOverlongSegment(segment: string, maxChars: number): string[] {
  const words = segment.split(/\s+/).filter(Boolean);
  const parts: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word;
      } else {
        for (let i = 0; i < word.length; i += maxChars) {
          parts.push(word.slice(i, i + maxChars));
        }
      }
      continue;
    }

    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      parts.push(current);
      if (word.length <= maxChars) {
        current = word;
      } else {
        current = '';
        for (let i = 0; i < word.length; i += maxChars) {
          parts.push(word.slice(i, i + maxChars));
        }
      }
    }
  }

  if (current) {
    parts.push(current);
  }
  return parts;
}

/**
 * Splits prepared text into natural, bounded utterances across paragraphs and
 * English/Bengali/Arabic sentence boundaries so Android TTS and Web Speech never
 * truncate or freeze on long answers.
 */
export function splitSpeechIntoChunks(text: string, maxChars = 190): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const flushBuffer = () => {
    if (buffer.trim()) {
      chunks.push(buffer.trim());
    }
    buffer = '';
  };

  for (const paragraph of paragraphs) {
    // Split on English (. ! ?), Bengali danda (।), and Arabic (؟ ؛) sentence endings
    const sentences = paragraph
      .split(/(?<=[.!?।؟؛])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      if (sentence.length <= maxChars) {
        if (!buffer) {
          buffer = sentence;
        } else if (buffer.length + 1 + sentence.length <= maxChars) {
          buffer = `${buffer} ${sentence}`;
        } else {
          flushBuffer();
          buffer = sentence;
        }
        continue;
      }

      flushBuffer();
      // Break long sentences on clause punctuation first
      const clauses = sentence
        .split(/(?<=[,;،:])\s+/)
        .map((c) => c.trim())
        .filter(Boolean);

      for (const clause of clauses) {
        if (clause.length <= maxChars) {
          if (!buffer) {
            buffer = clause;
          } else if (buffer.length + 1 + clause.length <= maxChars) {
            buffer = `${buffer} ${clause}`;
          } else {
            flushBuffer();
            buffer = clause;
          }
        } else {
          flushBuffer();
          chunks.push(...splitOverlongSegment(clause, maxChars));
        }
      }
      flushBuffer();
    }

    // Keep paragraph breaks as natural pauses
    flushBuffer();
  }

  return chunks;
}

export function getUnavailableVoiceMessage(
  lang: SpeechLanguage,
  backend: SpeechBackend,
  reason?: string
): string {
  const label = LANGUAGE_LABELS[lang];
  if (backend === 'native-android') {
    if (reason === 'missing_data') {
      return `${label} voice data is not downloaded on this device. Open Android Settings → System → Languages → Text-to-speech output to install it.`;
    }
    if (reason === 'engine_unavailable') {
      return 'Device Text-to-Speech is unavailable. Check that a speech engine is enabled in Android Settings.';
    }
    return `${label} voice is not available on this device's Text-to-Speech engine. Install a ${label} voice in Android Settings to listen.`;
  }

  if (backend === 'web-speech') {
    return `${label} voice is not available in this browser. Install or select a ${label} system voice to listen.`;
  }

  return 'Read aloud is not supported on this device or browser.';
}

function isNativeAndroidTtsAvailable(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === 'android' &&
      Capacitor.isPluginAvailable('QalbTts')
    );
  } catch {
    return false;
  }
}

function getWebSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return null;
  }
  return window.speechSynthesis;
}

function pickBestWebVoice(
  voices: SpeechSynthesisVoice[],
  lang: SpeechLanguage
): SpeechSynthesisVoice | null {
  const candidates = voices.filter((v) => {
    const vLang = (v.lang || '').toLowerCase();
    return vLang === lang || vLang.startsWith(`${lang}-`) || vLang.startsWith(`${lang}_`);
  });

  if (candidates.length === 0) return null;

  const preferredOrder = PREFERRED_LOCALE_TAGS[lang];
  const score = (voice: SpeechSynthesisVoice): number => {
    const norm = (voice.lang || '').toLowerCase().replace('_', '-');
    const localeRank = preferredOrder.findIndex((tag) => norm === tag);
    const baseScore = localeRank >= 0 ? (preferredOrder.length - localeRank) * 10 : 5;
    const localBonus = voice.localService ? 3 : 0;
    return baseScore + localBonus;
  };

  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0];
}

async function waitForWebVoices(synth: SpeechSynthesis, timeoutMs = 800): Promise<SpeechSynthesisVoice[]> {
  const initial = synth.getVoices();
  if (initial.length > 0) return initial;

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
      window.clearTimeout(timer);
      resolve(synth.getVoices());
    };
    const handleVoicesChanged = () => {
      if (synth.getVoices().length > 0) done();
    };
    const timer = window.setTimeout(done, timeoutMs);
    synth.addEventListener?.('voiceschanged', handleVoicesChanged);
  });
}

class AiSpeechController {
  private state: SpeechState = { ...IDLE_STATE };
  private listeners = new Set<(state: SpeechState) => void>();
  private chunks: string[] = [];
  private activeLang: SpeechLanguage = 'en';
  private activeBackend: SpeechBackend = 'none';
  private activeUtteranceId: string | null = null;
  private selectedWebVoice: SpeechSynthesisVoice | null = null;
  private sessionSeq = 0;
  private activeSession = 0;
  private nativeListenerHandle: PluginListenerHandle | null = null;
  private nativeListenerPromise: Promise<void> | null = null;
  private lifecycleBound = false;

  getState(): SpeechState {
    return { ...this.state };
  }

  subscribe(listener: (state: SpeechState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<SpeechState>): void {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  private bindLifecycleInterruptions(): void {
    if (this.lifecycleBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.lifecycleBound = true;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.isBusyOrPaused()) {
        void this.stop();
      }
    });

    window.addEventListener('pagehide', () => {
      if (this.isBusyOrPaused()) {
        void this.stop();
      }
    });
  }

  private isBusyOrPaused(): boolean {
    return (
      this.state.status === 'loading' ||
      this.state.status === 'playing' ||
      this.state.status === 'paused'
    );
  }

  private async ensureNativeListener(): Promise<void> {
    if (this.nativeListenerHandle) return;
    if (this.nativeListenerPromise) return this.nativeListenerPromise;

    this.nativeListenerPromise = QalbTts.addListener('ttsEvent', (event) => {
      if (!event.utteranceId || event.utteranceId !== this.activeUtteranceId) {
        return;
      }
      const eventSession = this.activeSession;

      if (event.type === 'start') {
        if (this.activeSession === eventSession && this.state.status === 'loading') {
          this.emit({ status: 'playing', message: null });
        }
        return;
      }

      if (event.type === 'done') {
        this.activeUtteranceId = null;
        if (this.activeSession !== eventSession) return;
        const nextIndex = this.state.chunkIndex + 1;
        if (nextIndex < this.chunks.length) {
          this.emit({ chunkIndex: nextIndex });
          void this.speakNativeChunk(eventSession, nextIndex);
        } else {
          this.resetToIdle();
        }
        return;
      }

      if (event.type === 'interrupted' || event.type === 'stopped') {
        this.activeUtteranceId = null;
        if (this.activeSession === eventSession) {
          this.resetToIdle();
        }
        return;
      }

      if (event.type === 'error') {
        this.activeUtteranceId = null;
        if (this.activeSession === eventSession) {
          const prevId = this.state.activeId;
          const prevLang = this.state.language;
          this.clearSessionData();
          this.emit({
            status: 'error',
            activeId: prevId,
            language: prevLang,
            chunkIndex: 0,
            totalChunks: 0,
            backend: 'native-android',
            message: event.message || 'Audio playback could not continue on this device.',
          });
        }
      }
    })
      .then((handle) => {
        this.nativeListenerHandle = handle;
      })
      .catch(() => {
        this.nativeListenerPromise = null;
      });

    return this.nativeListenerPromise;
  }

  private clearSessionData(): void {
    this.activeSession = ++this.sessionSeq;
    this.activeUtteranceId = null;
    this.chunks = [];
    this.selectedWebVoice = null;
  }

  private resetToIdle(): void {
    this.clearSessionData();
    this.emit({ ...IDLE_STATE, backend: this.activeBackend });
  }

  private async speakNativeChunk(sessionId: number, index: number): Promise<void> {
    if (this.activeSession !== sessionId || index >= this.chunks.length) return;
    const utteranceId = `qalb-${sessionId}-${index}-${Date.now()}`;
    this.activeUtteranceId = utteranceId;

    try {
      const result = await QalbTts.speak({
        text: this.chunks[index],
        lang: this.activeLang,
        utteranceId,
        rate: 0.96,
      });

      if (this.activeSession !== sessionId) {
        return;
      }

      if (!result.started) {
        const failedId = this.state.activeId;
        const failedLang = this.activeLang;
        this.clearSessionData();
        this.emit({
          status: 'error',
          activeId: failedId,
          language: failedLang,
          chunkIndex: 0,
          totalChunks: 0,
          backend: 'native-android',
          message:
            result.message ||
            getUnavailableVoiceMessage(failedLang, 'native-android', result.reason),
        });
      }
    } catch {
      if (this.activeSession !== sessionId) return;
      const failedId = this.state.activeId;
      const failedLang = this.activeLang;
      this.clearSessionData();
      this.emit({
        status: 'error',
        activeId: failedId,
        language: failedLang,
        chunkIndex: 0,
        totalChunks: 0,
        backend: 'native-android',
        message: getUnavailableVoiceMessage(failedLang, 'native-android', 'engine_unavailable'),
      });
    }
  }

  private speakWebChunk(sessionId: number, index: number): void {
    const synth = getWebSpeechSynthesis();
    if (!synth || this.activeSession !== sessionId || index >= this.chunks.length) {
      return;
    }

    const utterance = new SpeechSynthesisUtterance(this.chunks[index]);
    utterance.lang = this.selectedWebVoice?.lang || this.activeLang;
    if (this.selectedWebVoice) {
      utterance.voice = this.selectedWebVoice;
    }
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      if (this.activeSession !== sessionId) return;
      this.emit({ status: 'playing', message: null });
    };

    utterance.onend = () => {
      if (this.activeSession !== sessionId) return;
      const nextIndex = index + 1;
      if (nextIndex < this.chunks.length) {
        this.emit({ chunkIndex: nextIndex });
        this.speakWebChunk(sessionId, nextIndex);
      } else {
        this.resetToIdle();
      }
    };

    utterance.onerror = (event) => {
      if (this.activeSession !== sessionId) return;
      // Ignore expected cancellations triggered by Pause / Stop / switching answers
      if (event.error === 'canceled' || event.error === 'interrupted') {
        return;
      }
      const failedId = this.state.activeId;
      const failedLang = this.activeLang;
      this.clearSessionData();
      this.emit({
        status: 'error',
        activeId: failedId,
        language: failedLang,
        chunkIndex: 0,
        totalChunks: 0,
        backend: 'web-speech',
        message: getUnavailableVoiceMessage(failedLang, 'web-speech'),
      });
    };

    try {
      synth.cancel();
      synth.speak(utterance);
      // Guard against browsers that omit onstart on consecutive chunks
      if (this.state.status === 'loading') {
        this.emit({ status: 'playing', message: null });
      }
    } catch {
      const failedId = this.state.activeId;
      const failedLang = this.activeLang;
      this.clearSessionData();
      this.emit({
        status: 'error',
        activeId: failedId,
        language: failedLang,
        chunkIndex: 0,
        totalChunks: 0,
        backend: 'web-speech',
        message: getUnavailableVoiceMessage(failedLang, 'web-speech'),
      });
    }
  }

  async play(options: {
    id: string;
    text: string;
    languagePreference?: SpeechLanguagePreference;
  }): Promise<void> {
    this.bindLifecycleInterruptions();

    // Stop any previous playback first
    await this.stop();

    const prepared = prepareTextForSpeech(options.text);
    const chunks = splitSpeechIntoChunks(prepared);
    if (chunks.length === 0) {
      this.emit({
        status: 'error',
        activeId: options.id,
        language: null,
        chunkIndex: 0,
        totalChunks: 0,
        backend: this.activeBackend,
        message: 'There is no readable text in this answer.',
      });
      return;
    }

    const language = detectSpeechLanguage(prepared, options.languagePreference ?? 'auto');
    const sessionId = ++this.sessionSeq;
    this.activeSession = sessionId;
    this.chunks = chunks;
    this.activeLang = language;

    if (isNativeAndroidTtsAvailable()) {
      this.activeBackend = 'native-android';
      this.emit({
        status: 'loading',
        activeId: options.id,
        language,
        chunkIndex: 0,
        totalChunks: chunks.length,
        backend: 'native-android',
        message: null,
      });

      await this.ensureNativeListener();
      if (this.activeSession !== sessionId) return;

      try {
        const availability = await QalbTts.checkLanguage({ lang: language });
        if (this.activeSession !== sessionId) return;

        if (!availability.supported) {
          this.clearSessionData();
          this.emit({
            status: 'error',
            activeId: options.id,
            language,
            chunkIndex: 0,
            totalChunks: 0,
            backend: 'native-android',
            message: getUnavailableVoiceMessage(language, 'native-android', availability.status),
          });
          return;
        }
      } catch {
        if (this.activeSession !== sessionId) return;
        this.clearSessionData();
        this.emit({
          status: 'error',
          activeId: options.id,
          language,
          chunkIndex: 0,
          totalChunks: 0,
          backend: 'native-android',
          message: getUnavailableVoiceMessage(language, 'native-android', 'engine_unavailable'),
        });
        return;
      }

      await this.speakNativeChunk(sessionId, 0);
      return;
    }

    const synth = getWebSpeechSynthesis();
    if (!synth) {
      this.activeBackend = 'none';
      this.clearSessionData();
      this.emit({
        status: 'error',
        activeId: options.id,
        language,
        chunkIndex: 0,
        totalChunks: 0,
        backend: 'none',
        message: getUnavailableVoiceMessage(language, 'none'),
      });
      return;
    }

    this.activeBackend = 'web-speech';
    this.emit({
      status: 'loading',
      activeId: options.id,
      language,
      chunkIndex: 0,
      totalChunks: chunks.length,
      backend: 'web-speech',
      message: null,
    });

    const voices = await waitForWebVoices(synth);
    if (this.activeSession !== sessionId) return;

    const matchingVoice = pickBestWebVoice(voices, language);
    if (!matchingVoice) {
      this.clearSessionData();
      this.emit({
        status: 'error',
        activeId: options.id,
        language,
        chunkIndex: 0,
        totalChunks: 0,
        backend: 'web-speech',
        message: getUnavailableVoiceMessage(language, 'web-speech'),
      });
      return;
    }

    this.selectedWebVoice = matchingVoice;
    this.speakWebChunk(sessionId, 0);
  }

  async pause(): Promise<void> {
    if (this.state.status !== 'playing' && this.state.status !== 'loading') {
      return;
    }
    const pausedChunkIndex = this.state.chunkIndex;
    const pausedId = this.state.activeId;
    const pausedLang = this.state.language;
    const total = this.chunks.length;
    const backend = this.activeBackend;

    // Advance session token so cancellation callbacks do not reset paused state
    this.activeSession = ++this.sessionSeq;
    this.activeUtteranceId = null;

    if (backend === 'native-android') {
      try {
        await QalbTts.stop();
      } catch {
        // Ignore stop errors while pausing
      }
    } else if (backend === 'web-speech') {
      try {
        getWebSpeechSynthesis()?.cancel();
      } catch {
        // Ignore cancel errors while pausing
      }
    }

    if (this.chunks.length > 0 && pausedId) {
      this.emit({
        status: 'paused',
        activeId: pausedId,
        language: pausedLang,
        chunkIndex: pausedChunkIndex,
        totalChunks: total,
        backend,
        message: null,
      });
    }
  }

  async resume(): Promise<void> {
    if (this.state.status !== 'paused' || this.chunks.length === 0 || !this.state.activeId) {
      return;
    }
    const sessionId = ++this.sessionSeq;
    this.activeSession = sessionId;
    const resumeIndex = Math.min(this.state.chunkIndex, this.chunks.length - 1);

    this.emit({ status: 'loading', message: null });

    if (this.activeBackend === 'native-android') {
      await this.speakNativeChunk(sessionId, resumeIndex);
    } else if (this.activeBackend === 'web-speech') {
      this.speakWebChunk(sessionId, resumeIndex);
    }
  }

  async stop(): Promise<void> {
    const wasNative = this.activeBackend === 'native-android' || isNativeAndroidTtsAvailable();
    this.clearSessionData();

    if (wasNative && isNativeAndroidTtsAvailable()) {
      try {
        await QalbTts.stop();
      } catch {
        // Ignore native stop errors
      }
    }

    try {
      getWebSpeechSynthesis()?.cancel();
    } catch {
      // Ignore browser stop errors
    }

    this.emit({ ...IDLE_STATE, backend: this.activeBackend });
  }

  clearError(): void {
    if (this.state.status === 'error') {
      this.emit({ ...IDLE_STATE, backend: this.activeBackend });
    }
  }
}

export const aiSpeechController = new AiSpeechController();
