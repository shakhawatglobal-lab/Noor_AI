import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Globe,
  HeartHandshake,
  History,
  Loader2,
  Mic,
  MicOff,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  SlidersHorizontal,
  Square,
  SquarePen,
  Trash2,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import {
  aiSpeechController,
  cleanTextForClipboard,
  type SpeechState,
} from '../../services/aiSpeech';
import { verifyOnlineConnectivity } from '../../services/pwa';
import type { AppLanguage } from '../../types/noor';
import { resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { copyToClipboard, shareIslamicText } from '../../utils/shareUtils';
import { CollapsibleReferences } from './CollapsibleReferences';
import { MarkdownMessage } from './MarkdownMessage';

const SUGGESTED_QUESTIONS = [
  'What is the significance of Ayat al-Kursi (2:255)?',
  'নামাজে খুশু বা মনোযোগ বাড়ানোর কুরআন ও সুন্নাহ ভিত্তিক উপায় কী?',
  'How do the four Sunni Madhabs differ on Raf al-Yadayn?',
  'ما هي آداب الدعاء وأوقات الإجابة المأثورة؟',
];

const LANGUAGE_OPTIONS: ReadonlyArray<{
  id: AppLanguage | 'auto';
  label: string;
  shortLabel: string;
}> = [
  { id: 'auto', label: 'Auto Detect', shortLabel: 'Auto' },
  { id: 'en', label: 'English', shortLabel: 'EN' },
  { id: 'bn', label: 'বাংলা', shortLabel: 'বাং' },
  { id: 'ar', label: 'العربية', shortLabel: 'ع' },
];

const AUTO_EXPAND_REFS_KEY = 'qalb_ai_auto_expand_refs';

type OpenPopover = 'none' | 'mode' | 'language' | 'more';

function isSyntheticWelcomeMessage(id: string): boolean {
  return id === 'welcome-offline' || id.startsWith('welcome-noor-');
}

function readAutoExpandRefs(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUTO_EXPAND_REFS_KEY) === '1';
  } catch {
    return false;
  }
}

function saveAutoExpandRefs(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_EXPAND_REFS_KEY, value ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
}

function formatMadhabLabel(madhab?: string): string {
  if (!madhab) return 'Standard';
  return madhab.charAt(0).toUpperCase() + madhab.slice(1);
}

export function AIAssistantModule() {
  const {
    preferences,
    appConfig,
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
  const [autoExpandRefs, setAutoExpandRefs] = useState<boolean>(readAutoExpandRefs);
  const [openPopover, setOpenPopover] = useState<OpenPopover>('none');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speechState, setSpeechState] = useState<SpeechState>(() => aiSpeechController.getState());
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const forceScrollRef = useRef<boolean>(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceBaseInputRef = useRef<string>('');
  const copyTimerRef = useRef<number | null>(null);

  const brandName = appConfig.branding.appName || 'QALB';
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);
  const safeConversations = Array.isArray(conversations) ? conversations : [];
  const safeMessages = useMemo(
    () => (Array.isArray(chatMessages) ? chatMessages : []),
    [chatMessages]
  );
  const visibleMessages = useMemo(
    () =>
      safeMessages.filter(
        (m) =>
          m &&
          typeof m === 'object' &&
          !(typeof m.id === 'string' && isSyntheticWelcomeMessage(m.id))
      ),
    [safeMessages]
  );

  const activeReq = aiActiveByConv[activeConversationId];
  const queuedJobs = aiQueuesByConv[activeConversationId] ?? [];
  const failedPrompts = aiFailedByConv[activeConversationId] ?? [];

  const hasConversationStarted =
    visibleMessages.some((m) => m.role === 'user' || m.role === 'assistant') ||
    Boolean(activeReq) ||
    queuedJobs.length > 0 ||
    failedPrompts.length > 0;

  const activeLanguageOption =
    LANGUAGE_OPTIONS.find((opt) => opt.id === aiLanguage) ?? LANGUAGE_OPTIONS[0];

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

  const stopVoiceDictation = useCallback(() => {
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
  }, []);

  useEffect(() => {
    const unsubscribe = aiSpeechController.subscribe(setSpeechState);
    return () => {
      unsubscribe();
      stopVoiceDictation();
      void aiSpeechController.stop();
      if (copyTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [stopVoiceDictation]);

  // Close popovers on outside click or Escape key
  useEffect(() => {
    if (openPopover === 'none' && !historyOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        openPopover !== 'none' &&
        toolbarRef.current &&
        !toolbarRef.current.contains(event.target as Node)
      ) {
        setOpenPopover('none');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPopover('none');
        setHistoryOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover, historyOpen]);

  // Auto-resize multiline composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 40), 144);
    el.style.height = `${nextHeight}px`;
  }, [input]);

  // Smart scroll tracking — keeps reading position intact when user scrolls up
  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom && el.scrollHeight > el.clientHeight + 80);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    } else {
      bottomRef.current?.scrollIntoView({ behavior });
    }
    isNearBottomRef.current = true;
    setShowScrollButton(false);
  }, []);

  useEffect(() => {
    if (!hasConversationStarted) {
      setShowScrollButton(false);
      isNearBottomRef.current = true;
      return;
    }
    if (forceScrollRef.current || isNearBottomRef.current) {
      const behavior: ScrollBehavior =
        activeReq?.streamContent && !forceScrollRef.current ? 'auto' : 'smooth';
      forceScrollRef.current = false;
      requestAnimationFrame(() => {
        scrollToBottom(behavior);
      });
    }
  }, [
    hasConversationStarted,
    visibleMessages.length,
    activeReq?.requestId,
    activeReq?.streamContent?.length,
    queuedJobs.length,
    failedPrompts.length,
    activeConversationId,
    scrollToBottom,
  ]);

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

  const sendQuestion = useCallback(
    (questionText: string) => {
      const trimmed = questionText.normalize('NFC').trim();
      if (!trimmed) return;

      stopVoiceDictation();
      setLocalError(null);
      setVoiceNote(null);
      setOpenPopover('none');
      setInput('');
      forceScrollRef.current = true;
      isNearBottomRef.current = true;

      enqueueAiQuestion({
        question: trimmed,
        language: aiLanguage,
        conversationId: activeConversationId,
      });
    },
    [activeConversationId, aiLanguage, enqueueAiQuestion, stopVoiceDictation]
  );

  useEffect(() => {
    if (prefilledAiPrompt) {
      const q = prefilledAiPrompt;
      clearPrefilledAiPrompt();
      forceScrollRef.current = true;
      enqueueAiQuestion({
        question: q,
        language: aiLanguage,
        conversationId: activeConversationId,
      });
    }
  }, [
    prefilledAiPrompt,
    activeConversationId,
    aiLanguage,
    clearPrefilledAiPrompt,
    enqueueAiQuestion,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendQuestion(input);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (input.trim()) {
        sendQuestion(input);
      }
    }
  };

  const handleCopy = async (id: string, text: string) => {
    const cleaned = cleanTextForClipboard(text);
    if (!cleaned) return;
    const res = await copyToClipboard(cleaned);
    if (res.ok) {
      if (copyTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyTimerRef.current);
      }
      setCopiedId(id);
      if (typeof window !== 'undefined') {
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
          copyTimerRef.current = null;
        }, 2000);
      }
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleSpeechPlayPause = async (id: string, text: string) => {
    if (isListening) {
      stopVoiceDictation();
    }
    const current = aiSpeechController.getState();
    if (current.activeId === id && (current.status === 'playing' || current.status === 'loading')) {
      await aiSpeechController.pause();
      return;
    }
    if (current.activeId === id && current.status === 'paused') {
      await aiSpeechController.resume();
      return;
    }
    await aiSpeechController.play({
      id,
      text,
      languagePreference: aiLanguage,
    });
  };

  const handleSpeechStop = async () => {
    await aiSpeechController.stop();
  };

  const handleShare = async (msgContent: string) => {
    const shareText = `${msgContent}\n\n— Shared from QALB (قلب)`;
    const res = await shareIslamicText({ title: 'QALB AI Scholar', text: shareText });
    if (res.ok && res.method === 'clipboard') {
      setShareNote('Answer copied for sharing');
      setTimeout(() => setShareNote(null), 2400);
    } else if (!res.ok && res.method === 'failed' && res.error) {
      setLocalError(res.error);
    }
  };

  const handleToggleAutoExpandRefs = () => {
    setAutoExpandRefs((prev) => {
      const next = !prev;
      saveAutoExpandRefs(next);
      return next;
    });
  };

  const handleStartNewConversation = async () => {
    setOpenPopover('none');
    setHistoryOpen(false);
    void aiSpeechController.stop();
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
      isNearBottomRef.current = true;
      setShowScrollButton(false);
      textareaRef.current?.focus();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to start a new conversation right now.'
      );
    }
  };

  const handleClearChat = async () => {
    setOpenPopover('none');
    void aiSpeechController.stop();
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
      isNearBottomRef.current = true;
      setShowScrollButton(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to clear conversation history.');
    }
  };

  const handleSelectConversation = async (id: string) => {
    setHistoryOpen(false);
    setOpenPopover('none');
    setLocalError(null);
    void aiSpeechController.stop();
    forceScrollRef.current = true;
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

  const lastAssistantIdx = (() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      if (visibleMessages[i]?.role === 'assistant') return i;
    }
    return -1;
  })();

  const togglePopover = (target: OpenPopover) => {
    setOpenPopover((prev) => (prev === target ? 'none' : target));
  };

  return (
    <div className="relative flex flex-col flex-1 min-h-0 w-full bg-[#FDFBF7] dark:bg-[#071614] text-[#17302D] dark:text-[#EAF3F0]">
      {/* Subtle top atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(65%_100%_at_50%_0%,rgba(13,148,136,0.07),transparent_72%)] dark:bg-[radial-gradient(65%_100%_at_50%_0%,rgba(45,212,191,0.08),transparent_72%)]"
      />

      {/* Compact Top Toolbar */}
      <div
        ref={toolbarRef}
        className="relative z-20 shrink-0 pt-safe lg:pt-0 border-b border-[#EAE2CF] dark:border-[#183732] bg-[#FDFBF7]/92 dark:bg-[#071614]/92 backdrop-blur-md"
      >
        <div className="mx-auto max-w-4xl h-[52px] px-3 sm:px-5 flex items-center justify-between gap-2">
          {/* Left: QALB logo + AI Scholar title */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <span className="h-7 w-7 rounded-lg bg-[#FDFBF7] border border-[#D9B664]/45 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={brandLogoSrc}
                alt={brandName}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallbackApplied) return;
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                }}
                className="h-full w-full object-cover rounded-[5px]"
              />
            </span>
            <h1 className="text-[15px] font-semibold tracking-tight text-[#0B4F4A] dark:text-[#E5F4F0] whitespace-nowrap truncate">
              AI Scholar
            </h1>
          </div>

          {/* Right: Compact aligned toolbar controls */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleStartNewConversation()}
              aria-label={t.assistant.newChat}
              title={t.assistant.newChat}
              data-testid="ai-new-chat-btn"
              className="h-10 w-10 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center text-[#355A55] dark:text-[#9AC2BA] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer"
            >
              <SquarePen className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover('none');
                setHistoryOpen(true);
              }}
              aria-label="Chat history"
              title="Chat history"
              data-testid="ai-history-btn"
              className="relative h-10 w-10 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center text-[#355A55] dark:text-[#9AC2BA] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer"
            >
              <History className="h-[18px] w-[18px]" />
              {safeConversations.length > 1 && (
                <span className="sr-only">{safeConversations.length} conversations</span>
              )}
            </button>

            {/* AI Mode Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('mode')}
                aria-label="AI Scholar mode and display"
                aria-expanded={openPopover === 'mode'}
                title="AI Mode"
                data-testid="ai-mode-btn"
                className={`h-10 w-10 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  openPopover === 'mode'
                    ? 'bg-[#E9E2D0] dark:bg-[#153630] text-[#0B4F4A] dark:text-[#7CE0D1]'
                    : 'text-[#355A55] dark:text-[#9AC2BA] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2]'
                }`}
              >
                <SlidersHorizontal className="h-[18px] w-[18px]" />
              </button>

              {openPopover === 'mode' && (
                <div
                  role="menu"
                  aria-label="AI Scholar Mode"
                  className="absolute end-0 mt-2 w-72 rounded-2xl border border-[#DFD7C2] dark:border-[#1E423B] bg-[#FDFBF7] dark:bg-[#0B1F1C] shadow-[0_18px_40px_-16px_rgba(11,79,74,0.32)] p-3 space-y-3 z-40"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B4F4A] dark:text-[#E5F4F0]">
                        QALB Scholar
                      </span>
                      <span className="text-[11px] font-medium text-[#0B6862] dark:text-[#66D8C7]">
                        Active
                      </span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-[#526F6A] dark:text-[#93B5AE]">
                      Answers are grounded in verified Quran and Hadith sources with automatic server-side model routing.
                    </p>
                  </div>

                  <div className="border-t border-[#EAE2CF] dark:border-[#183732] pt-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1A3935] dark:text-[#E5F4F0]">
                        Auto-expand references
                      </p>
                      <p className="text-[11px] text-[#5C7A75] dark:text-[#86AFA8]">
                        {autoExpandRefs ? 'Open by default' : 'Collapsed by default'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoExpandRefs}
                      onClick={handleToggleAutoExpandRefs}
                      className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer shrink-0 ${
                        autoExpandRefs
                          ? 'bg-[#0B4F4A] dark:bg-[#1E8A7E]'
                          : 'bg-[#DDD5C1] dark:bg-[#1D403A]'
                      }`}
                    >
                      <span
                        className={`block h-5 w-5 rounded-full bg-[#FDFBF7] shadow-sm transition-transform duration-200 ${
                          autoExpandRefs ? 'translate-x-[22px] rtl:-translate-x-[22px]' : 'translate-x-[2px] rtl:-translate-x-[2px]'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Compact Language Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('language')}
                aria-label={`Response language: ${activeLanguageOption.label}`}
                aria-expanded={openPopover === 'language'}
                title={`Language: ${activeLanguageOption.label}`}
                data-testid="ai-language-btn"
                className={`h-10 sm:h-9 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  openPopover === 'language'
                    ? 'bg-[#E9E2D0] dark:bg-[#153630] text-[#0B4F4A] dark:text-[#7CE0D1]'
                    : 'text-[#355A55] dark:text-[#9AC2BA] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2]'
                }`}
              >
                <Globe className="h-[17px] w-[17px] shrink-0" />
                <span className="hidden sm:inline">{activeLanguageOption.shortLabel}</span>
              </button>

              {openPopover === 'language' && (
                <div
                  role="menu"
                  aria-label="Response language"
                  className="absolute end-0 mt-2 w-44 rounded-2xl border border-[#DFD7C2] dark:border-[#1E423B] bg-[#FDFBF7] dark:bg-[#0B1F1C] shadow-[0_18px_40px_-16px_rgba(11,79,74,0.32)] p-1.5 z-40"
                >
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const selected = aiLanguage === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          setAiLanguage(lang.id);
                          setOpenPopover('none');
                        }}
                        className={`w-full min-h-[38px] px-3 rounded-xl flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0B4F4A]/10 dark:bg-[#196D65]/25 text-[#0B4F4A] dark:text-[#7CE0D1]'
                            : 'text-[#2D4D48] dark:text-[#C5DDD7] hover:bg-[#F2ECE0] dark:hover:bg-[#122D28]'
                        }`}
                      >
                        <span>{lang.label}</span>
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* More Options Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => togglePopover('more')}
                aria-label="More options"
                aria-expanded={openPopover === 'more'}
                title="More options"
                data-testid="ai-more-btn"
                className={`h-10 w-10 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  openPopover === 'more'
                    ? 'bg-[#E9E2D0] dark:bg-[#153630] text-[#0B4F4A] dark:text-[#7CE0D1]'
                    : 'text-[#355A55] dark:text-[#9AC2BA] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2]'
                }`}
              >
                <MoreHorizontal className="h-[18px] w-[18px]" />
              </button>

              {openPopover === 'more' && (
                <div
                  role="menu"
                  aria-label="More options"
                  className="absolute end-0 mt-2 w-56 rounded-2xl border border-[#DFD7C2] dark:border-[#1E423B] bg-[#FDFBF7] dark:bg-[#0B1F1C] shadow-[0_18px_40px_-16px_rgba(11,79,74,0.32)] p-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenPopover('none');
                      setHistoryOpen(true);
                    }}
                    className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#2D4D48] dark:text-[#C5DDD7] hover:bg-[#F2ECE0] dark:hover:bg-[#122D28] transition-colors cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5 text-[#526F6A] dark:text-[#8FB0A9]" />
                    <span>Conversations ({safeConversations.length})</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenPopover('none');
                      setActiveTab('quran');
                    }}
                    className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#2D4D48] dark:text-[#C5DDD7] hover:bg-[#F2ECE0] dark:hover:bg-[#122D28] transition-colors cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#526F6A] dark:text-[#8FB0A9]" />
                    <span>Open {t.nav.quran}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenPopover('none');
                      setActiveTab('settings');
                    }}
                    className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#2D4D48] dark:text-[#C5DDD7] hover:bg-[#F2ECE0] dark:hover:bg-[#122D28] transition-colors cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#526F6A] dark:text-[#8FB0A9]" />
                    <span>App settings</span>
                  </button>

                  <div className="my-1 border-t border-[#EAE2CF] dark:border-[#183732]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleClearChat()}
                    className="w-full min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear current chat</span>
                  </button>

                  <div className="mt-1 px-3 py-1.5 border-t border-[#EAE2CF] dark:border-[#183732] flex items-center justify-between text-[11px] text-[#5C7A75] dark:text-[#86AFA8]">
                    <span>{isOnline ? 'Online' : 'Offline'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatMadhabLabel(preferences.madhab)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Chat Viewport */}
      <div
        ref={scrollContainerRef}
        onScroll={updateScrollState}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain"
      >
        {/* Compact Offline Notice */}
        {!isOnline && (
          <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-3">
            <div className="rounded-2xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/85 dark:bg-amber-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-900 dark:text-amber-100">
              <div className="flex items-start gap-2.5 min-w-0">
                <WifiOff className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold">{t.assistant.offlineBannerTitle}</p>
                  <p className="text-amber-800/85 dark:text-amber-200/80 leading-relaxed">
                    Saved chats stay readable. Quran, Dua &amp; Hadith work offline.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('quran')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-white/80 dark:bg-[#0D2521] px-2.5 font-medium text-[#0B4F4A] dark:text-[#9FDAD0] cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{t.nav.quran}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openTool('dua')}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-white/80 dark:bg-[#0D2521] px-2.5 font-medium text-[#0B4F4A] dark:text-[#9FDAD0] cursor-pointer whitespace-nowrap"
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>{t.home.duaLabel}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {!hasConversationStarted ? (
          /* Serene ChatGPT-Style Empty / Welcome Screen */
          <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
            <div className="w-full max-w-xl flex flex-col items-center text-center">
              <div className="h-12 w-12 rounded-2xl border border-[#D9B664]/45 bg-[#FDFBF7] dark:bg-[#0D2521] p-1 shadow-[0_8px_24px_-12px_rgba(11,79,74,0.3)] mb-4 overflow-hidden">
                <img
                  src={brandLogoSrc}
                  alt="QALB AI Scholar"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied) return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                  }}
                  className="h-full w-full object-cover rounded-[12px]"
                />
              </div>

              <p className="text-xs font-medium text-[#0B6862] dark:text-[#66D8C7] mb-2">
                {brandName} AI Scholar
              </p>

              <h2 className="font-display text-[1.75rem] sm:text-[2.2rem] font-semibold tracking-tight leading-tight text-[#0F2C29] dark:text-[#F2F8F6] text-balance">
                Peace be upon you
              </h2>

              <p className="mt-2 text-[15px] sm:text-base text-[#4B6964] dark:text-[#9BBAB3] max-w-md">
                How can I help you understand Islam today?
              </p>

              <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-start">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    dir="auto"
                    onClick={() => sendQuestion(q)}
                    className="min-h-[48px] rounded-2xl border border-[#E4DCC8] dark:border-[#1D403A] bg-[#FFFFFF]/85 dark:bg-[#0C211E]/80 hover:border-[#0D9488]/55 dark:hover:border-[#5CD0BF]/50 hover:bg-[#FAF6EC] dark:hover:bg-[#102B27] px-4 py-3 text-[13px] leading-snug font-medium text-[#1D3C38] dark:text-[#DCECE7] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Conversation Thread */
          <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-5 pb-6 space-y-7">
            {visibleMessages.map((msg, msgIndex) => {
              const safeId =
                typeof msg.id === 'string' && msg.id ? msg.id : `msg-${msgIndex}`;
              const safeContent = typeof msg.content === 'string' ? msg.content : '';
              const isUser = msg.role === 'user';
              const bmId = `ai-${safeId}`;
              const bookmarked = isBookmarked(bmId);

              if (isUser) {
                return (
                  <div key={safeId} className="flex justify-end">
                    <div className="max-w-[86%] sm:max-w-[76%] rounded-3xl rounded-br-md bg-[#0B4F4A] dark:bg-[#145E58] px-4 py-2.5 text-[15px] leading-relaxed text-[#FDFBF7] shadow-[0_2px_10px_-4px_rgba(11,79,74,0.3)] break-words">
                      <p dir="auto" className="whitespace-pre-wrap">
                        {safeContent}
                      </p>
                    </div>
                  </div>
                );
              }

              // Find the closest preceding user prompt to power Regenerate
              let precedingUserPrompt: string | null = null;
              for (let j = msgIndex - 1; j >= 0; j--) {
                const candidate = visibleMessages[j];
                if (candidate?.role === 'user' && candidate.content?.trim()) {
                  precedingUserPrompt = candidate.content.trim();
                  break;
                }
              }

              const quranRefs = Array.isArray(msg.quranReferences)
                ? msg.quranReferences
                : [];
              const hadithRefs = Array.isArray(msg.hadithReferences)
                ? msg.hadithReferences
                : [];
              const sourcesUsed = Array.isArray(msg.sourcesUsed) ? msg.sourcesUsed : [];
              const followUps = Array.isArray(msg.suggestedFollowUps)
                ? msg.suggestedFollowUps
                : [];
              const hasExtraExplanation =
                typeof msg.explanation === 'string' &&
                msg.explanation.trim().length > 0 &&
                msg.explanation.trim() !== safeContent.trim();
              const combinedAnswer = hasExtraExplanation
                ? `${safeContent.trim()}\n\n${msg.explanation!.trim()}`
                : safeContent;
              const isLatestAssistant = msgIndex === lastAssistantIdx && !activeReq;

              return (
                <article key={safeId} className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <span className="hidden sm:flex h-7 w-7 mt-0.5 rounded-lg border border-[#D9B664]/45 bg-[#FDFBF7] dark:bg-[#0D2521] p-0.5 items-center justify-center overflow-hidden shrink-0">
                      <img
                        src={brandLogoSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallbackApplied) return;
                          e.currentTarget.dataset.fallbackApplied = '1';
                          e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                        }}
                        className="h-full w-full object-cover rounded-[5px]"
                      />
                    </span>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <MarkdownMessage content={combinedAnswer} />

                      {typeof msg.madhabNotes === 'string' &&
                        msg.madhabNotes.trim().length > 0 && (
                          <p
                            dir="auto"
                            className="text-[12.5px] leading-relaxed text-[#4C6864] dark:text-[#9BBAB3] pt-0.5"
                          >
                            <span className="font-semibold text-[#1E443F] dark:text-[#CFE5DF]">
                              Scholarly views:{' '}
                            </span>
                            {msg.madhabNotes}
                          </p>
                        )}

                      {/* Compact action row */}
                      {(() => {
                        const isSpeechActive = speechState.activeId === safeId;
                        const isSpeechLoading = isSpeechActive && speechState.status === 'loading';
                        const isSpeechPlaying = isSpeechActive && speechState.status === 'playing';
                        const isSpeechPaused = isSpeechActive && speechState.status === 'paused';
                        const isSpeechError =
                          isSpeechActive && speechState.status === 'error' && Boolean(speechState.message);
                        const hasReadableText = combinedAnswer.trim().length > 0;
                        const showSpeechProgress =
                          (isSpeechLoading || isSpeechPlaying || isSpeechPaused) &&
                          speechState.totalChunks > 1;

                        return (
                          <div className="space-y-1.5 pt-0.5">
                            <div className="flex flex-wrap items-center gap-0.5 text-[#5C7A75] dark:text-[#86AFA8]">
                              <button
                                type="button"
                                disabled={!hasReadableText}
                                onClick={() => void handleCopy(safeId, combinedAnswer)}
                                aria-label={copiedId === safeId ? 'Answer copied' : 'Copy answer'}
                                title={copiedId === safeId ? 'Copied' : 'Copy'}
                                className={`h-9 rounded-lg flex items-center justify-center gap-1 hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  copiedId === safeId ? 'px-2 text-emerald-700 dark:text-emerald-400' : 'w-9'
                                }`}
                              >
                                {copiedId === safeId ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 shrink-0" />
                                    <span className="text-[11.5px] font-medium" aria-live="polite">
                                      Copied
                                    </span>
                                  </>
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={!hasReadableText}
                                onClick={() => void handleSpeechPlayPause(safeId, combinedAnswer)}
                                aria-label={
                                  isSpeechPlaying
                                    ? 'Pause reading'
                                    : isSpeechPaused
                                    ? 'Resume reading'
                                    : isSpeechLoading
                                    ? 'Preparing audio'
                                    : 'Read answer aloud'
                                }
                                title={
                                  isSpeechPlaying
                                    ? 'Pause'
                                    : isSpeechPaused
                                    ? 'Resume'
                                    : isSpeechLoading
                                    ? 'Preparing audio'
                                    : 'Read aloud'
                                }
                                className={`h-9 w-9 rounded-lg flex items-center justify-center hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isSpeechPlaying || isSpeechLoading || isSpeechPaused
                                    ? 'text-[#0B4F4A] dark:text-[#7CE0CF] bg-[#EFE8D8]/70 dark:bg-[#122F2A]/70'
                                    : ''
                                }`}
                              >
                                {isSpeechLoading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : isSpeechPlaying ? (
                                  <Pause className="h-3.5 w-3.5" />
                                ) : isSpeechPaused ? (
                                  <Play className="h-3.5 w-3.5" />
                                ) : (
                                  <Volume2 className="h-3.5 w-3.5" />
                                )}
                              </button>

                              {(isSpeechLoading || isSpeechPlaying || isSpeechPaused) && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleSpeechStop()}
                                    aria-label="Stop reading"
                                    title="Stop"
                                    className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer text-[#0B4F4A] dark:text-[#7CE0CF]"
                                  >
                                    <Square className="h-3 w-3 fill-current" />
                                  </button>
                                  {showSpeechProgress && (
                                    <span
                                      aria-live="polite"
                                      className="text-[11px] font-medium tabular-nums px-1.5 text-[#5C7A75] dark:text-[#86AFA8]"
                                    >
                                      {speechState.chunkIndex + 1}/{speechState.totalChunks}
                                    </span>
                                  )}
                                </>
                              )}

                              {precedingUserPrompt && (
                                <button
                                  type="button"
                                  onClick={() => sendQuestion(precedingUserPrompt)}
                                  aria-label="Regenerate answer"
                                  title="Regenerate"
                                  className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  void toggleBookmark({
                                    id: bmId,
                                    type: 'ai_answer',
                                    title:
                                      safeContent.slice(0, 72) +
                                      (safeContent.length > 72 ? '...' : ''),
                                    subtitle: 'QALB AI Scholar',
                                    translation: combinedAnswer,
                                    reference:
                                      quranRefs[0]?.surahAndAyah ||
                                      hadithRefs[0]?.collectionAndNumber ||
                                      'Educational Guidance',
                                    createdAt: new Date().toISOString(),
                                  })
                                }
                                aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark answer'}
                                title={bookmarked ? 'Bookmarked' : 'Bookmark'}
                                className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer"
                              >
                                <Bookmark
                                  className={`h-3.5 w-3.5 ${
                                    bookmarked
                                      ? 'fill-[#C9A24B] text-[#C9A24B] dark:fill-[#DFB860] dark:text-[#DFB860]'
                                      : ''
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleShare(combinedAnswer)}
                                aria-label="Share answer"
                                title="Share"
                                className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2] transition-colors cursor-pointer"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {isSpeechError && (
                              <div
                                role="status"
                                aria-live="polite"
                                className="flex items-start justify-between gap-2 text-[12px] leading-snug text-[#7C5313] dark:text-[#F0C97A] bg-[#FBF3E1] dark:bg-[#241C0F] border border-[#E6CE97] dark:border-[#4A3A1B] rounded-lg px-2.5 py-1.5"
                              >
                                <span>{speechState.message}</span>
                                <button
                                  type="button"
                                  onClick={() => aiSpeechController.clearError()}
                                  aria-label="Dismiss audio message"
                                  className="shrink-0 p-0.5 rounded hover:bg-[#E6CE97]/30 dark:hover:bg-[#4A3A1B]/50 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <CollapsibleReferences
                        quranRefs={quranRefs}
                        hadithRefs={hadithRefs}
                        sourcesUsed={sourcesUsed}
                        defaultExpanded={autoExpandRefs}
                      />

                      {msg.scholarlyDisclaimer && (
                        <p className="text-[11.5px] leading-relaxed text-[#647F7A] dark:text-[#84A7A0]">
                          {msg.scholarlyDisclaimer}
                        </p>
                      )}

                      {isLatestAssistant && followUps.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1.5">
                          {followUps.map((f, idx) =>
                            typeof f === 'string' && f.trim() ? (
                              <button
                                key={idx}
                                type="button"
                                dir="auto"
                                onClick={() => sendQuestion(f)}
                                className="text-start min-h-[38px] text-[12.5px] font-medium text-[#0B4F4A] dark:text-[#9FDAD0] border border-[#E2DAC4] dark:border-[#1E423B] bg-[#FFFFFF]/80 dark:bg-[#0C211E]/75 hover:border-[#0D9488]/55 dark:hover:border-[#5CD0BF]/45 px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                              >
                                {f}
                              </button>
                            ) : null
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            {/* Active Streaming Request */}
            {activeReq && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <div className="max-w-[86%] sm:max-w-[76%] rounded-3xl rounded-br-md bg-[#0B4F4A] dark:bg-[#145E58] px-4 py-2.5 text-[15px] leading-relaxed text-[#FDFBF7] shadow-[0_2px_10px_-4px_rgba(11,79,74,0.3)] break-words">
                    <p dir="auto" className="whitespace-pre-wrap">
                      {activeReq.question}
                    </p>
                  </div>
                </div>

                <article className="flex items-start gap-3">
                  <span className="hidden sm:flex h-7 w-7 mt-0.5 rounded-lg border border-[#D9B664]/45 bg-[#FDFBF7] dark:bg-[#0D2521] p-0.5 items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={brandLogoSrc}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied) return;
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                      }}
                      className="h-full w-full object-cover rounded-[5px]"
                    />
                  </span>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    {activeReq.streamContent ? (
                      <MarkdownMessage
                        content={
                          activeReq.streamExplanation &&
                          activeReq.streamExplanation.trim() !==
                            activeReq.streamContent.trim()
                            ? `${activeReq.streamContent.trim()}\n\n${activeReq.streamExplanation.trim()}`
                            : activeReq.streamContent
                        }
                        isStreaming
                      />
                    ) : (
                      <div className="flex items-center gap-2.5 py-1.5 text-sm text-[#4C6864] dark:text-[#9BBAB3]">
                        <span className="h-4 w-4 rounded-full border-2 border-[#0D9488]/25 border-t-[#0D9488] dark:border-[#5CD0BF]/25 dark:border-t-[#5CD0BF] animate-spin shrink-0" />
                        <span>{activeReq.statusText}</span>
                      </div>
                    )}
                  </div>
                </article>
              </div>
            )}

            {/* Queued Follow-Up Questions */}
            {queuedJobs.map((job) => (
              <div key={job.id} className="flex flex-col items-end gap-1">
                <div className="max-w-[86%] sm:max-w-[76%] rounded-3xl rounded-br-md bg-[#0B4F4A]/85 dark:bg-[#145E58]/85 px-4 py-2.5 text-[15px] leading-relaxed text-[#FDFBF7] break-words">
                  <p dir="auto" className="whitespace-pre-wrap">
                    {job.question}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-[#5C7A75] dark:text-[#86AFA8] px-1">
                  Queued · waiting turn
                </span>
              </div>
            ))}

            {/* Failed Prompts with Inline Retry */}
            {failedPrompts.map((fail) => (
              <div key={fail.id} className="space-y-3">
                <div className="flex justify-end">
                  <div className="max-w-[86%] sm:max-w-[76%] rounded-3xl rounded-br-md bg-[#0B4F4A]/75 dark:bg-[#145E58]/75 px-4 py-2.5 text-[15px] leading-relaxed text-[#FDFBF7] break-words">
                    <p dir="auto" className="whitespace-pre-wrap">
                      {fail.question}
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-rose-300/70 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200">
                  <div className="space-y-0.5 min-w-0">
                    <p>{fail.error}</p>
                    {fail.retryAfterSec ? (
                      <p className="text-xs text-rose-700/85 dark:text-rose-300/85 tabular-nums">
                        Suggested wait: ~{fail.retryAfterSec}s before retrying.
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => retryFailedAiQuestion(activeConversationId, fail.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.assistant.retryLast}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissFailedAiQuestion(activeConversationId, fail.id)}
                      aria-label="Dismiss failed prompt"
                      className="h-[38px] w-[38px] rounded-xl border border-rose-300/70 dark:border-rose-500/35 flex items-center justify-center hover:bg-rose-500/15 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Fixed Bottom Composer */}
      <div className="relative z-20 shrink-0 bg-gradient-to-t from-[#FDFBF7] via-[#FDFBF7]/96 to-[#FDFBF7]/75 dark:from-[#071614] dark:via-[#071614]/96 dark:to-[#071614]/75 pt-2 pb-[calc(68px+env(safe-area-inset-bottom,0px)+10px)] lg:pb-4 px-3 sm:px-5">
        {/* Floating Jump-to-Latest Button */}
        {showScrollButton && (
          <div className="absolute -top-11 inset-x-0 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              aria-label="Scroll to latest message"
              className="pointer-events-auto h-9 w-9 rounded-full border border-[#DFD7C2] dark:border-[#1E423B] bg-[#FDFBF7] dark:bg-[#0D2521] text-[#0B4F4A] dark:text-[#9FDAD0] shadow-md flex items-center justify-center hover:bg-[#F5EFE0] dark:hover:bg-[#14352F] transition-colors cursor-pointer"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mx-auto max-w-3xl space-y-1.5">
          {/* Inline subtle error / share / voice feedback */}
          {(localError || shareNote || isListening || voiceNote) && (
            <div className="px-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              {localError ? (
                <div className="w-full rounded-xl border border-rose-300/70 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-950/35 px-3 py-1.5 flex items-center justify-between gap-2 text-rose-800 dark:text-rose-200">
                  <span className="min-w-0">{localError}</span>
                  <button
                    type="button"
                    onClick={() => setLocalError(null)}
                    aria-label="Dismiss message"
                    className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-rose-500/15 cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : isListening ? (
                <span className="inline-flex items-center gap-2 font-medium text-[#0B6862] dark:text-[#66D8C7]">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  <span>Listening ({getVoiceLangTag()})… tap Send or mic when done</span>
                </span>
              ) : voiceNote ? (
                <div className="w-full flex items-center justify-between gap-2 text-amber-800 dark:text-amber-300">
                  <span>{voiceNote}</span>
                  <button
                    type="button"
                    onClick={() => setVoiceNote(null)}
                    className="underline text-[11px] cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              ) : (
                <span className="font-medium text-[#0B6862] dark:text-[#66D8C7]">
                  {shareNote}
                </span>
              )}
            </div>
          )}

          {/* Rounded ChatGPT-style Composer Container */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-1.5 rounded-[26px] border border-[#DDD5C0] dark:border-[#1E423B] bg-[#FFFFFF] dark:bg-[#0C211E] px-2.5 py-2 shadow-[0_8px_28px_-16px_rgba(11,79,74,0.22)] focus-within:border-[#0D9488]/65 dark:focus-within:border-[#5CD0BF]/55 focus-within:ring-2 focus-within:ring-[#0D9488]/15 transition-colors"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              dir="auto"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              onFocus={() => {
                if (hasConversationStarted && isNearBottomRef.current) {
                  setTimeout(() => scrollToBottom('smooth'), 180);
                }
              }}
              placeholder={
                isListening
                  ? 'Listening…'
                  : activeReq
                    ? 'Ask a follow-up…'
                    : 'Message QALB AI Scholar…'
              }
              aria-label="Message QALB AI Scholar"
              className="flex-1 min-w-0 max-h-36 resize-none bg-transparent px-2.5 py-2 text-[15px] leading-[1.45] text-[#132E2A] dark:text-[#EEF7F4] placeholder:text-[#748F8A] dark:placeholder:text-[#7FA29B] focus:outline-none overflow-y-auto"
            />

            <div className="flex items-center gap-1 shrink-0 pb-0.5">
              <button
                type="button"
                onClick={toggleVoiceDictation}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={
                  isListening
                    ? 'Stop listening'
                    : `Voice input (${getVoiceLangTag()})`
                }
                data-testid="ai-voice-btn"
                className={`h-10 w-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : 'text-[#4C6B66] dark:text-[#98BAB3] hover:bg-[#F2ECE0] dark:hover:bg-[#14332E] hover:text-[#0B4F4A] dark:hover:text-[#EAF5F2]'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-[18px] w-[18px]" />
                ) : (
                  <Mic className="h-[18px] w-[18px]" />
                )}
              </button>

              {activeReq && !input.trim() ? (
                <button
                  type="button"
                  onClick={() => cancelAiRequest(activeConversationId)}
                  aria-label="Stop generating response"
                  title="Stop generating"
                  data-testid="ai-stop-btn"
                  className="h-10 w-10 rounded-full bg-[#0B4F4A] hover:bg-[#0D625C] dark:bg-[#1C8277] dark:hover:bg-[#22988B] text-[#FDFBF7] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label={t.assistant.sendButton}
                  title={t.assistant.sendButton}
                  data-testid="ai-send-btn"
                  className="h-10 w-10 rounded-full bg-[#0B4F4A] hover:bg-[#0D625C] dark:bg-[#1C8277] dark:hover:bg-[#22988B] text-[#FDFBF7] flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ArrowUp className="h-[18px] w-[18px] stroke-[2.25]" />
                </button>
              )}
            </div>
          </form>

          <p className="hidden sm:block text-center text-[11px] text-[#6E8984] dark:text-[#7DA099]">
            QALB AI cites verified sources · Consult a qualified scholar for personal rulings.
          </p>
        </div>
      </div>

      {/* Conversation History Drawer (Slide-over on Desktop, Full-height Sheet on Mobile) */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Conversation history"
        >
          <div
            onClick={() => setHistoryOpen(false)}
            className="fixed inset-0 bg-[#041412]/45 backdrop-blur-[2px] cursor-pointer"
            aria-hidden="true"
          />

          <aside className="relative z-10 w-full max-w-xs sm:max-w-sm h-full bg-[#FDFBF7] dark:bg-[#081A17] border-s border-[#E2DAC4] dark:border-[#1A3B35] shadow-2xl flex flex-col pt-safe pb-safe">
            <div className="h-[56px] px-4 border-b border-[#EAE2CF] dark:border-[#183732] flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-[15px] font-semibold text-[#0B4F4A] dark:text-[#E5F4F0]">
                Conversations
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleStartNewConversation()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B4F4A] hover:bg-[#0D625C] dark:bg-[#19746B] dark:hover:bg-[#1D867C] px-3 text-xs font-medium text-[#FDFBF7] transition-colors cursor-pointer"
                >
                  <SquarePen className="h-3.5 w-3.5" />
                  <span>{t.assistant.newChat}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history"
                  className="h-9 w-9 rounded-lg flex items-center justify-center text-[#526F6A] dark:text-[#93B5AE] hover:bg-[#EFE8D8] dark:hover:bg-[#122F2A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1">
              {safeConversations.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-[#647F7A] dark:text-[#86AFA8]">
                  No conversations yet. Start a new chat to ask a question.
                </p>
              ) : (
                safeConversations.map((conv) => {
                  if (!conv?.id) return null;
                  const isActive = conv.id === activeConversationId;
                  const convRunning = Boolean(aiActiveByConv[conv.id]);
                  const convQueued = aiQueuesByConv[conv.id]?.length ?? 0;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center rounded-xl transition-colors ${
                        isActive
                          ? 'bg-[#0B4F4A]/10 dark:bg-[#19746B]/22 text-[#0B4F4A] dark:text-[#E5F4F0]'
                          : 'text-[#2C4C47] dark:text-[#BBD5CF] hover:bg-[#F2ECE0] dark:hover:bg-[#102925]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectConversation(conv.id)}
                        className="flex-1 min-w-0 min-h-[48px] px-3 py-2 text-start flex items-center gap-2.5 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            dir="auto"
                            className={`text-[13.5px] truncate ${
                              isActive ? 'font-semibold' : 'font-medium'
                            }`}
                          >
                            {conv.title || 'New conversation'}
                          </p>
                          {(convRunning || convQueued > 0) && (
                            <p className="text-[11px] text-[#0B6862] dark:text-[#66D8C7] mt-0.5 tabular-nums">
                              {convRunning ? 'Responding…' : ''}
                              {convRunning && convQueued > 0 ? ' · ' : ''}
                              {convQueued > 0 ? `${convQueued} queued` : ''}
                            </p>
                          )}
                        </div>
                      </button>

                      {safeConversations.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveConversation(conv.id)}
                          aria-label={`Delete conversation ${conv.title || ''}`}
                          className="h-10 w-10 mr-1 rounded-lg flex items-center justify-center text-[#6A8681] dark:text-[#84A7A0] hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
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
