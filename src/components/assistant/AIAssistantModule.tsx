import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  HeartHandshake,
  MessageSquarePlus,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { verifyOnlineConnectivity } from '../../services/pwa';
import type { AppLanguage, CitationVerificationStatus } from '../../types/noor';
import { copyToClipboard, shareIslamicText } from '../../utils/shareUtils';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const SUGGESTED_QUESTIONS = [
  'What is the significance of Ayat al-Kursi (2:255) in daily protection?',
  'নামাজে খুশু বা মনোযোগ বাড়ানোর কুরআন ও সুন্নাহ ভিত্তিক উপায় কী?',
  'How do the four Sunni Madhabs differ on raising hands (Raf al-Yadayn) in Salah?',
  'ما هي آداب الدعاء وأوقات الإجابة المأثورة؟',
];

function formatVerificationLabel(status?: CitationVerificationStatus): {
  label: string;
  toneClass: string;
} {
  if (status === 'verified_retrieved') {
    return {
      label: 'Verified · Retrieved',
      toneClass: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  if (status === 'valid_reference_unverified_text') {
    return {
      label: 'Reference Valid · Text Not Retrieved',
      toneClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  return {
    label: 'Unverified / Invalid Reference',
    toneClass: 'text-rose-700 dark:text-rose-300',
  };
}

function formatSourceStatusLabel(status?: string): string {
  if (status === 'verified_primary') return 'Verified Primary';
  if (status === 'verified_translation') return 'Verified Translation';
  if (status === 'reviewed_reference') return 'Reviewed Reference';
  return 'Unverified';
}

export function AIAssistantModule() {
  const {
    preferences,
    isOnline,
    setActiveTab,
    openTool,
    conversations,
    activeConversationId,
    chatMessages,
    aiQueuesByConv,
    aiActiveByConv,
    aiFailedByConv,
    enqueueAiQuestion,
    retryFailedAiQuestion,
    dismissFailedAiQuestion,
    cancelAiRequest,
    startNewConversation,
    selectConversation,
    removeConversation,
    clearChat,
    prefilledAiPrompt,
    clearPrefilledAiPrompt,
    toggleBookmark,
    isBookmarked,
  } = useNoor();
  const t = getTranslations(preferences.language);

  const [input, setInput] = useState('');
  const [aiLanguage, setAiLanguage] = useState<AppLanguage | 'auto'>('auto');
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceBaseInputRef = useRef<string>('');
  const safeConversations = Array.isArray(conversations) ? conversations : [];
  const safeMessages = Array.isArray(chatMessages) ? chatMessages : [];
  const activeReq = aiActiveByConv[activeConversationId];
  const queuedJobs = aiQueuesByConv[activeConversationId] ?? [];
  const failedPrompts = aiFailedByConv[activeConversationId] ?? [];

  const speechCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }).SpeechRecognition ??
          (window as unknown as {
            webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
          }).webkitSpeechRecognition)
      : undefined;

  const stopVoiceDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  useEffect(() => {
    return () => {
      stopVoiceDictation();
    };
  }, []);

  const getVoiceLangTag = (): string => {
    const resolved = aiLanguage === 'auto' ? preferences.language : aiLanguage;
    if (resolved === 'bn') return 'bn-BD';
    if (resolved === 'ar') return 'ar-SA';
    return 'en-US';
  };

  const toggleVoiceDictation = () => {
    setVoiceNote(null);

    if (isListening) {
      stopVoiceDictation();
      return;
    }

    if (!speechCtor) {
      setVoiceNote(
        'Voice input is not supported in this browser. Try Chrome, Edge, or Safari, or type your question.'
      );
      return;
    }

    try {
      const recognition = new speechCtor();
      recognition.lang = getVoiceLangTag();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      voiceBaseInputRef.current = input.trim();

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let finalSegment = '';
        let interimSegment = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalSegment += transcript + ' ';
          } else {
            interimSegment += transcript;
          }
        }
        const combinedVoice = `${finalSegment}${interimSegment}`.trim();
        const base = voiceBaseInputRef.current;
        setInput(base && combinedVoice ? `${base} ${combinedVoice}` : combinedVoice || base);
      };

      recognition.onerror = (event) => {
        const errCode = event?.error ?? '';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setVoiceNote(
            'Microphone access was denied. Allow microphone permission in your browser to dictate questions.'
          );
        } else if (errCode === 'audio-capture') {
          setVoiceNote('No active microphone found on this device.');
        } else if (errCode === 'no-speech') {
          setVoiceNote('No speech detected. Tap the microphone and speak clearly.');
        } else if (errCode !== 'aborted') {
          setVoiceNote('Voice dictation stopped. You can tap the microphone again or edit the text.');
        }
        stopVoiceDictation();
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      stopVoiceDictation();
      setVoiceNote('Unable to start microphone dictation on this device.');
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: activeReq?.streamContent ? 'auto' : 'smooth',
    });
  }, [
    safeMessages.length,
    activeReq?.requestId,
    activeReq?.streamContent?.length,
    queuedJobs.length,
    failedPrompts.length,
  ]);

  const sendQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    stopVoiceDictation();
    setLocalError(null);
    setVoiceNote(null);
    setInput('');

    enqueueAiQuestion({
      question: trimmed,
      language: aiLanguage,
      conversationId: activeConversationId,
    });
  };

  useEffect(() => {
    if (prefilledAiPrompt) {
      const q = prefilledAiPrompt;
      clearPrefilledAiPrompt();
      enqueueAiQuestion({
        question: q,
        language: aiLanguage,
        conversationId: activeConversationId,
      });
    }
  }, [prefilledAiPrompt, activeConversationId, aiLanguage, clearPrefilledAiPrompt, enqueueAiQuestion]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleCopy = async (id: string, text: string) => {
    const res = await copyToClipboard(text);
    if (res.ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleShare = async (msgContent: string) => {
    const shareText = `${msgContent}\n\n— Shared from QALB (قلب)`;
    const res = await shareIslamicText({ title: 'QALB AI Answer', text: shareText });
    if (res.ok && res.method === 'clipboard') {
      setShareNote('Answer copied to clipboard for sharing.');
      setTimeout(() => setShareNote(null), 2500);
    } else if (!res.ok && res.method === 'failed' && res.error) {
      setLocalError(res.error);
    }
  };

  const handleStartNewConversation = async () => {
    if (!isOnline) {
      const reachable = await verifyOnlineConnectivity();
      if (!reachable) {
        setLocalError(t.assistant.offlineBannerTitle);
        return;
      }
    }
    setLocalError(null);
    try {
      await startNewConversation();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to start a new conversation right now.'
      );
    }
  };

  const handleClearChat = async () => {
    if (!isOnline) {
      const reachable = await verifyOnlineConnectivity();
      if (!reachable) {
        setLocalError(t.assistant.offlineBannerTitle);
        return;
      }
    }
    setLocalError(null);
    try {
      await clearChat();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to clear conversation history.');
    }
  };

  const handleSelectConversation = async (id: string) => {
    setLocalError(null);
    try {
      await selectConversation(id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to load conversation.');
    }
  };

  const handleRemoveConversation = async (id: string) => {
    setLocalError(null);
    try {
      await removeConversation(id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to delete conversation.');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <FeatureHeroBanner
        accent="turquoise"
        compact
        arabicTitle="نُورُ العِلْم"
        title={t.assistant.title}
        subtitle={t.assistant.subtitle}
        icon={<Sparkles className="h-5 w-5" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleStartNewConversation()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>{t.assistant.newChat}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleClearChat()}
              aria-label="Clear chat"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-[#08151A] hover:border-rose-400/50 hover:text-rose-700 dark:hover:text-rose-300 px-3 text-xs font-semibold text-[#315452] dark:text-[#B5D0CC] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear chat</span>
            </button>
          </div>
        }
      />

      {/* Offline Mode Protective Notice (keeps existing messages readable & offline tools 1 click away) */}
      {!isOnline && (
        <SurfaceCard
          accent="amber"
          className="p-4 bg-amber-50/75 dark:bg-amber-950/25 space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-md shrink-0">
              <WifiOff className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-amber-100">
                {t.assistant.offlineBannerTitle}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#496584] dark:text-amber-200/80">
                {t.assistant.offlineBannerBody}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('quran')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/12 px-3.5 text-xs font-semibold text-sky-800 dark:text-sky-200 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{t.nav.quran}</span>
            </button>
            <button
              type="button"
              onClick={() => openTool('dua')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 cursor-pointer"
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>{t.home.duaLabel} &amp; {t.home.hadithLabel}</span>
            </button>
          </div>
        </SurfaceCard>
      )}

      {/* Conversation Switcher */}
      {safeConversations.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {safeConversations.map((conv) => {
            if (!conv?.id) return null;
            const isActive = conv.id === activeConversationId;
            const convActive = Boolean(aiActiveByConv[conv.id]);
            const convQueuedCount = aiQueuesByConv[conv.id]?.length ?? 0;
            return (
              <div
                key={conv.id}
                className={`inline-flex items-center rounded-xl border transition-all shrink-0 ${
                  isActive
                    ? 'border-indigo-500/50 bg-indigo-500/12 dark:bg-[#16274F] shadow-sm'
                    : 'border-sky-300/40 dark:border-sky-400/20 bg-white/90 dark:bg-[#0D1E3A]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleSelectConversation(conv.id)}
                  className={`min-h-[44px] px-3.5 text-xs font-semibold max-w-[210px] inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'text-indigo-700 dark:text-sky-300'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                  title={conv.title || 'Conversation'}
                >
                  {convActive && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-sky-500 animate-pulse shrink-0"
                    />
                  )}
                  <span className="truncate">{conv.title || 'Conversation'}</span>
                  {convQueuedCount > 0 && (
                    <span className="text-[10px] font-bold text-indigo-600 dark:text-sky-300 shrink-0">
                      +{convQueuedCount}
                    </span>
                  )}
                </button>
                {safeConversations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveConversation(conv.id)}
                    aria-label={`Delete conversation ${conv.title || ''}`}
                    className="min-h-[44px] min-w-[36px] pr-2 flex items-center justify-center text-[#5C7896] dark:text-[#86A4C4] hover:text-rose-500 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Language Selector & Share Toast */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20 self-start max-w-full">
          {(
            [
              { id: 'auto', label: 'Auto Detect' },
              { id: 'en', label: 'English' },
              { id: 'bn', label: 'বাংলা' },
              { id: 'ar', label: 'العربية' },
            ] as const
          ).map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => setAiLanguage(lang.id)}
              className={`min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                aiLanguage === lang.id
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>

        {shareNote && (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {shareNote}
          </p>
        )}
      </div>

      {/* Suggested Starter Questions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendQuestion(q)}
            className="text-left min-h-[44px] rounded-2xl border border-indigo-400/25 dark:border-sky-400/20 bg-white/95 dark:bg-[#0D1E3A] px-4 py-2.5 text-xs font-medium text-[#0C1E38] dark:text-[#E2EEFF] hover:border-indigo-500/55 dark:hover:border-sky-400/50 hover:shadow-sm transition-all cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread (defensive field guards prevent any runtime render crashes) */}
      <div className="space-y-4">
        {safeMessages.map((msg, msgIndex) => {
          if (!msg || typeof msg !== 'object') return null;
          const safeId = typeof msg.id === 'string' && msg.id ? msg.id : `msg-${msgIndex}`;
          const safeContent = typeof msg.content === 'string' ? msg.content : '';
          const isUser = msg.role === 'user';
          const bmId = `ai-${safeId}`;
          const bookmarked = isBookmarked(bmId);
          const isArabicText =
            /[\u0600-\u06FF]{8,}/.test(safeContent) && !/[a-zA-Z]{6,}/.test(safeContent);

          if (isUser) {
            return (
              <div key={safeId} className="flex justify-end">
                <div className="max-w-[90%] sm:max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 px-4 py-3 text-sm text-white shadow-lg shadow-blue-900/20 break-words">
                  <p className="whitespace-pre-wrap leading-relaxed">{safeContent}</p>
                </div>
              </div>
            );
          }

          const quranRefs = Array.isArray(msg.quranReferences) ? msg.quranReferences : [];
          const hadithRefs = Array.isArray(msg.hadithReferences) ? msg.hadithReferences : [];
          const sourcesUsed = Array.isArray(msg.sourcesUsed) ? msg.sourcesUsed : [];
          const followUps = Array.isArray(msg.suggestedFollowUps)
            ? msg.suggestedFollowUps
            : [];

          return (
            <SurfaceCard key={safeId} accent="royal" className="p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                <span className="inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-sky-300">
                  <span className="h-6 w-6 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white inline-flex items-center justify-center shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <span>QALB AI · Educational Response</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(safeId, safeContent)}
                    aria-label="Copy answer"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                  >
                    {copiedId === safeId ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void toggleBookmark({
                        id: bmId,
                        type: 'ai_answer',
                        title:
                          safeContent.slice(0, 72) + (safeContent.length > 72 ? '...' : ''),
                        subtitle: 'QALB AI Answer',
                        translation: safeContent,
                        reference:
                          quranRefs[0]?.surahAndAyah ||
                          hadithRefs[0]?.collectionAndNumber ||
                          'Educational Guidance',
                        createdAt: new Date().toISOString(),
                      })
                    }
                    aria-label="Bookmark answer"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        bookmarked
                          ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                          : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare(safeContent)}
                    aria-label="Share answer"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Primary Direct Answer */}
              <div
                dir={isArabicText ? 'rtl' : 'auto'}
                className={`text-[15px] leading-relaxed text-[#0C1E38] dark:text-[#F0F7FF] whitespace-pre-wrap ${
                  isArabicText ? 'font-arabic text-xl' : ''
                }`}
              >
                {safeContent}
              </div>

              {/* Contextual Explanation */}
              {typeof msg.explanation === 'string' &&
                msg.explanation.trim().length > 0 &&
                msg.explanation.trim() !== safeContent.trim() && (
                  <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 space-y-1">
                    <p className="text-xs font-semibold text-indigo-700 dark:text-sky-300">
                      Context &amp; Explanation
                    </p>
                    <p
                      dir="auto"
                      className="text-xs sm:text-[13px] leading-relaxed text-[#35506E] dark:text-[#B4CCE6] whitespace-pre-wrap"
                    >
                      {msg.explanation}
                    </p>
                  </div>
                )}

              {/* Verified Quran Citations */}
              {quranRefs.length > 0 && (
                <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 space-y-2.5">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Quran Evidence
                  </p>
                  <div className="space-y-2.5">
                    {quranRefs.map((ref, idx) => {
                      if (!ref || typeof ref !== 'object') return null;
                      const vMeta = formatVerificationLabel(ref.verificationStatus);
                      return (
                        <div
                          key={idx}
                          className="rounded-xl bg-emerald-50/65 dark:bg-[#09182D] border border-emerald-400/25 dark:border-emerald-400/20 p-3.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                              {ref.surahAndAyah || 'Quran Reference'}
                            </span>
                            <span className={`font-semibold ${vMeta.toneClass}`}>
                              {vMeta.label}
                            </span>
                          </div>
                          {ref.arabicText && (
                            <p
                              dir="rtl"
                              className="font-arabic text-lg leading-loose text-[#0C1E38] dark:text-[#F0F7FF] text-right pt-1"
                            >
                              {ref.arabicText}
                            </p>
                          )}
                          {ref.translationText && (
                            <p className="text-xs text-[#2B4664] dark:text-[#C5DBF2] leading-relaxed">
                              “{ref.translationText}”
                            </p>
                          )}
                          {ref.summary && (
                            <p className="text-xs text-[#496584] dark:text-[#98B4D4] leading-relaxed">
                              {ref.summary}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Hadith References with Explicit Verification Grading */}
              {hadithRefs.length > 0 && (
                <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Hadith Evidence &amp; Verification Status
                  </p>
                  <div className="space-y-2.5">
                    {hadithRefs.map((ref, idx) => {
                      if (!ref || typeof ref !== 'object') return null;
                      const vMeta = formatVerificationLabel(ref.verificationStatus);
                      return (
                        <div
                          key={idx}
                          className="rounded-xl bg-amber-50/65 dark:bg-[#0B1730] border border-amber-400/30 dark:border-amber-400/20 p-3.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                              {ref.collectionAndNumber || 'Hadith Reference'}
                            </span>
                            <span className={`font-semibold ${vMeta.toneClass}`}>
                              {ref.gradingOrStatus || vMeta.label}
                            </span>
                          </div>
                          {ref.narrator && (
                            <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                              Narrated by {ref.narrator}
                            </p>
                          )}
                          {ref.arabicText && (
                            <p
                              dir="rtl"
                              className="font-arabic text-base leading-loose text-[#0C1E38] dark:text-[#F0F7FF] text-right pt-0.5"
                            >
                              {ref.arabicText}
                            </p>
                          )}
                          {ref.summary && (
                            <p className="text-xs text-[#35506E] dark:text-[#B4CCE6] leading-relaxed">
                              {ref.summary}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Differences Across Schools of Thought */}
              {typeof msg.madhabNotes === 'string' && msg.madhabNotes.trim().length > 0 && (
                <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 text-xs text-[#496584] dark:text-[#98B4D4] leading-relaxed">
                  <span className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Schools of Thought Perspective:{' '}
                  </span>
                  {msg.madhabNotes}
                </div>
              )}

              {/* Consulted Knowledge Sources */}
              {sourcesUsed.length > 0 && (
                <div className="pt-2.5 border-t border-sky-200/60 dark:border-sky-400/15 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                  <span className="font-semibold text-[#35506E] dark:text-[#B4CCE6]">
                    Sources Consulted:{' '}
                  </span>
                  {sourcesUsed
                    .filter((s) => s && typeof s.title === 'string')
                    .map((s) => `${s.title} (${formatSourceStatusLabel(s.verificationStatus)})`)
                    .join(' · ')}
                </div>
              )}

              {/* Scholarly Reminder */}
              {msg.scholarlyDisclaimer && (
                <p className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                  {msg.scholarlyDisclaimer}
                </p>
              )}

              {/* Follow-up prompts */}
              {followUps.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {followUps.map((f, idx) =>
                    typeof f === 'string' && f.trim() ? (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendQuestion(f)}
                        className="min-h-[40px] text-left text-xs font-semibold text-indigo-800 dark:text-sky-200 bg-indigo-500/10 dark:bg-sky-500/15 hover:bg-indigo-500/18 dark:hover:bg-sky-500/25 px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                      >
                        {f}
                      </button>
                    ) : null
                  )}
                </div>
              )}
            </SurfaceCard>
          );
        })}

        {/* Active Streaming Request */}
        {activeReq && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <div className="max-w-[90%] sm:max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 px-4 py-3 text-sm text-white shadow-lg shadow-blue-900/20 break-words">
                <p className="whitespace-pre-wrap leading-relaxed">{activeReq.question}</p>
              </div>
            </div>

            <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                <span className="inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-sky-300">
                  <span className="h-6 w-6 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white inline-flex items-center justify-center shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    {activeReq.streamContent ? 'QALB AI · Streaming Response' : activeReq.statusText}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => cancelAiRequest(activeConversationId)}
                  aria-label="Stop generating response"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 px-3 text-xs font-semibold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </button>
              </div>

              {activeReq.streamContent ? (
                <div
                  dir="auto"
                  className="text-[15px] leading-relaxed text-[#0C1E38] dark:text-[#F0F7FF] whitespace-pre-wrap"
                >
                  {activeReq.streamContent}
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-4 ml-1 align-middle rounded-sm bg-sky-500 animate-pulse"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-3 py-1">
                  <div className="h-5 w-5 rounded-full border-2 border-sky-500/20 border-t-sky-500 animate-spin shrink-0" />
                  <span className="text-sm font-medium text-[#496584] dark:text-[#98B4D4]">
                    {activeReq.statusText}
                  </span>
                </div>
              )}

              {activeReq.streamExplanation &&
                activeReq.streamExplanation.trim() !== activeReq.streamContent.trim() && (
                  <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 space-y-1">
                    <p className="text-xs font-semibold text-indigo-700 dark:text-sky-300">
                      Context &amp; Explanation
                    </p>
                    <p
                      dir="auto"
                      className="text-xs sm:text-[13px] leading-relaxed text-[#35506E] dark:text-[#B4CCE6] whitespace-pre-wrap"
                    >
                      {activeReq.streamExplanation}
                    </p>
                  </div>
                )}
            </SurfaceCard>
          </div>
        )}

        {/* Queued Follow-Up Questions */}
        {queuedJobs.map((job) => (
          <div key={job.id} className="flex flex-col items-end gap-1">
            <div className="max-w-[90%] sm:max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-sky-500/85 via-blue-600/85 to-indigo-600/85 px-4 py-3 text-sm text-white shadow-md shadow-blue-900/15 break-words">
              <p className="whitespace-pre-wrap leading-relaxed">{job.question}</p>
            </div>
            <span className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4] px-1">
              Queued · waiting turn
            </span>
          </div>
        ))}

        {/* Failed Prompts Preserved Inline with Retry */}
        {failedPrompts.map((fail) => (
          <div key={fail.id} className="space-y-2.5">
            <div className="flex justify-end">
              <div className="max-w-[90%] sm:max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-sky-500/75 via-blue-600/75 to-indigo-600/75 px-4 py-3 text-sm text-white shadow-sm break-words">
                <p className="whitespace-pre-wrap leading-relaxed">{fail.question}</p>
              </div>
            </div>
            <SurfaceCard className="p-4 border-rose-400/50 dark:border-rose-500/40 bg-rose-50/85 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200">
              <div className="space-y-0.5 min-w-0">
                <p>{fail.error}</p>
                {fail.retryAfterSec ? (
                  <p className="text-xs text-rose-700/85 dark:text-rose-300/85">
                    Suggested wait: ~{fail.retryAfterSec}s before retrying.
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => retryFailedAiQuestion(activeConversationId, fail.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.assistant.retryLast}</span>
                </button>
                <button
                  type="button"
                  onClick={() => dismissFailedAiQuestion(activeConversationId, fail.id)}
                  aria-label="Dismiss failed prompt"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-400/40 hover:bg-rose-500/15 text-rose-700 dark:text-rose-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </SurfaceCard>
          </div>
        ))}

        {localError && (
          <SurfaceCard className="p-4 border-rose-400/50 dark:border-rose-500/40 bg-rose-50/85 dark:bg-rose-950/30 flex items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200">
            <span>{localError}</span>
            <button
              type="button"
              onClick={() => setLocalError(null)}
              aria-label="Dismiss message"
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-rose-500/15 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </SurfaceCard>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Question Composer with Voice Dictation (Always Unlocked for Multi-Question Queueing) */}
      <SurfaceCard
        accent="royal"
        className="p-3 sm:p-4 sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-4 shadow-xl shadow-sky-950/15 space-y-2"
      >
        {(isListening || voiceNote) && (
          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            {isListening ? (
              <span className="inline-flex items-center gap-2 font-semibold text-sky-700 dark:text-sky-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span>
                  Listening ({getVoiceLangTag()})… Speak clearly, then tap Send or Stop.
                </span>
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-300">{voiceNote}</span>
            )}
            {voiceNote && !isListening && (
              <button
                type="button"
                onClick={() => setVoiceNote(null)}
                className="text-[11px] underline text-[#5C7896] dark:text-[#98B4D4] cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceDictation}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            title={
              isListening
                ? 'Stop listening'
                : `Voice to text (${getVoiceLangTag()})`
            }
            className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
              isListening
                ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300 shadow-[0_0_16px_-2px_rgba(244,63,94,0.65)] animate-pulse'
                : 'border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-indigo-700 dark:text-sky-300 hover:border-sky-400/70'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening
                ? 'Listening… spoken words appear here'
                : activeReq
                  ? 'Ask a follow-up question (queues automatically)...'
                  : t.assistant.sendPlaceholder
            }
            aria-label="Ask QALB AI"
            className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3.5 sm:px-4 text-sm text-[#0C1E38] dark:text-[#F0F7FF] placeholder:text-[#6B87A6] focus:outline-none focus:ring-2 focus:ring-sky-500/50"
          />

          <button
            type="submit"
            disabled={!input.trim()}
            className="noor-btn-3d min-h-[44px] px-3.5 sm:px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4 rtl:rotate-180" />
            <span className="hidden sm:inline">{t.assistant.sendButton}</span>
          </button>
        </form>
      </SurfaceCard>
    </div>
  );
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}
