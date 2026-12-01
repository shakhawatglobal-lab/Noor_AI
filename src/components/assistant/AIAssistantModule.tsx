import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { api } from '../../services/api';
import type { AppLanguage, CitationVerificationStatus } from '../../types/noor';
import { copyToClipboard, shareIslamicText } from '../../utils/shareUtils';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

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
      toneClass: 'text-[#0D4A38] dark:text-emerald-300',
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

function formatSourceStatusLabel(status: string): string {
  if (status === 'verified_primary') return 'Verified Primary';
  if (status === 'verified_translation') return 'Verified Translation';
  if (status === 'reviewed_reference') return 'Reviewed Reference';
  return 'Unverified';
}

export function AIAssistantModule() {
  const {
    conversations,
    setConversations,
    activeConversationId,
    setActiveConversationId,
    chatMessages,
    setChatMessages,
    startNewConversation,
    selectConversation,
    removeConversation,
    clearChat,
    prefilledAiPrompt,
    clearPrefilledAiPrompt,
    toggleBookmark,
    isBookmarked,
  } = useNoor();

  const [input, setInput] = useState('');
  const [aiLanguage, setAiLanguage] = useState<AppLanguage | 'auto'>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, loading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLastFailedQuestion(null);
    setLoading(true);
    setInput('');

    const optimisticUserId = `temp-u-${Date.now()}`;
    setChatMessages((prev) => [
      ...prev,
      {
        id: optimisticUserId,
        conversationId: activeConversationId,
        role: 'user',
        content: trimmed,
        language: aiLanguage,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await api.askAI({
        question: trimmed,
        language: aiLanguage,
        conversationId: activeConversationId,
      });
      setChatMessages(res.messages);
      if (res.conversations) setConversations(res.conversations);
      if (res.activeConversationId) setActiveConversationId(res.activeConversationId);
    } catch (err) {
      setChatMessages((prev) => prev.filter((m) => m.id !== optimisticUserId));
      setLastFailedQuestion(trimmed);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Noor AI assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (prefilledAiPrompt) {
      const q = prefilledAiPrompt;
      clearPrefilledAiPrompt();
      void sendQuestion(q);
    }
  }, [prefilledAiPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleCopy = async (id: string, text: string) => {
    const res = await copyToClipboard(text);
    if (res.ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } else if (res.error) {
      setError(res.error);
    }
  };

  const handleShare = async (msgContent: string) => {
    const shareText = `${msgContent}\n\n— Shared from Noor AI`;
    const res = await shareIslamicText({ title: 'Noor AI Answer', text: shareText });
    if (res.ok && res.method === 'clipboard') {
      setShareNote('Answer copied to clipboard for sharing.');
      setTimeout(() => setShareNote(null), 2500);
    } else if (!res.ok && res.method === 'failed' && res.error) {
      setError(res.error);
    }
  };

  const handleStartNewConversation = async () => {
    setError(null);
    setLastFailedQuestion(null);
    try {
      await startNewConversation();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to start a new conversation right now.'
      );
    }
  };

  const handleClearChat = async () => {
    setError(null);
    setLastFailedQuestion(null);
    try {
      await clearChat();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear conversation history.');
    }
  };

  const handleSelectConversation = async (id: string) => {
    setError(null);
    setLastFailedQuestion(null);
    try {
      await selectConversation(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation.');
    }
  };

  const handleRemoveConversation = async (id: string) => {
    setError(null);
    try {
      await removeConversation(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete conversation.');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <SectionHeader
        title="Islamic AI Assistant"
        subtitle="Source-grounded in verified Quran & Hadith · Educational guidance, not a formal fatwa"
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleStartNewConversation()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3 py-1.5 text-xs font-medium text-[#0D4A38] dark:text-emerald-300 hover:border-[#0D4A38] dark:hover:border-emerald-500 cursor-pointer"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>New chat</span>
            </button>
            <button
              type="button"
              onClick={() => void handleClearChat()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3 py-1.5 text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Clear chat</span>
            </button>
          </div>
        }
      />

      {/* Conversation Switcher */}
      {conversations.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`inline-flex items-center rounded-xl border transition-colors shrink-0 ${
                  isActive
                    ? 'border-[#0D4A38] dark:border-emerald-500 bg-[#EEF3EF] dark:bg-[#132820]'
                    : 'border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleSelectConversation(conv.id)}
                  className={`min-h-[44px] px-3 text-xs font-medium max-w-[190px] truncate cursor-pointer ${
                    isActive
                      ? 'text-[#0D261E] dark:text-emerald-300'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                  title={conv.title}
                >
                  {conv.title}
                </button>
                {conversations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveConversation(conv.id)}
                    aria-label={`Delete conversation ${conv.title}`}
                    className="min-h-[44px] min-w-[36px] pr-2 flex items-center justify-center text-[#60736B] dark:text-[#869E93] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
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
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] self-start">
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
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                aiLanguage === lang.id
                  ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                  : 'text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>

        {shareNote && (
          <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
            {shareNote}
          </p>
        )}
      </div>

      {/* Suggested Starter Questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendQuestion(q)}
            className="text-left min-h-[44px] rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-xs text-[#243B32] dark:text-[#C5D8CE] hover:border-[#0D4A38] dark:hover:border-emerald-500 transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="space-y-4">
        {chatMessages.map((msg) => {
          const isUser = msg.role === 'user';
          const bmId = `ai-${msg.id}`;
          const bookmarked = isBookmarked(bmId);
          const isArabicText =
            /[\u0600-\u06FF]{8,}/.test(msg.content) && !/[a-zA-Z]{6,}/.test(msg.content);

          if (isUser) {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#0D4A38] dark:bg-emerald-700 px-4 py-3 text-sm text-white">
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          }

          return (
            <SurfaceCard key={msg.id} className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D4A38] dark:text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Noor AI · Educational Response</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(msg.id, msg.content)}
                    aria-label="Copy answer"
                    className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <Check className="h-4 w-4 text-emerald-600" />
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
                          msg.content.slice(0, 72) + (msg.content.length > 72 ? '...' : ''),
                        subtitle: 'Noor AI Answer',
                        translation: msg.content,
                        reference:
                          msg.quranReferences?.[0]?.surahAndAyah ||
                          msg.hadithReferences?.[0]?.collectionAndNumber ||
                          'Educational Guidance',
                        createdAt: new Date().toISOString(),
                      })
                    }
                    aria-label="Bookmark answer"
                    className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        bookmarked
                          ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                          : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare(msg.content)}
                    aria-label="Share answer"
                    className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Primary Direct Answer */}
              <div
                dir={isArabicText ? 'rtl' : 'auto'}
                className={`text-[15px] leading-relaxed text-[#142A21] dark:text-[#E2ECE7] whitespace-pre-wrap ${
                  isArabicText ? 'font-arabic text-xl' : ''
                }`}
              >
                {msg.content}
              </div>

              {/* Contextual Explanation */}
              {msg.explanation &&
                msg.explanation.trim().length > 0 &&
                msg.explanation.trim() !== msg.content.trim() && (
                  <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] space-y-1">
                    <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                      Context & Explanation
                    </p>
                    <p
                      dir="auto"
                      className="text-xs sm:text-[13px] leading-relaxed text-[#395047] dark:text-[#B4C8BE] whitespace-pre-wrap"
                    >
                      {msg.explanation}
                    </p>
                  </div>
                )}

              {/* Verified Quran Citations */}
              {msg.quranReferences && msg.quranReferences.length > 0 && (
                <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] space-y-2.5">
                  <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                    Quran Evidence
                  </p>
                  <div className="space-y-2.5">
                    {msg.quranReferences.map((ref, idx) => {
                      const vMeta = formatVerificationLabel(ref.verificationStatus);
                      return (
                        <div
                          key={idx}
                          className="rounded-xl bg-[#FAF8F3] dark:bg-[#0A1913] border border-[#E5EAE5] dark:border-[#1A3127] p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                              {ref.surahAndAyah}
                            </span>
                            <span className={`font-medium ${vMeta.toneClass}`}>
                              {vMeta.label}
                            </span>
                          </div>
                          {ref.arabicText && (
                            <p
                              dir="rtl"
                              className="font-arabic text-lg leading-loose text-[#0D261E] dark:text-[#ECF3EF] text-right pt-1"
                            >
                              {ref.arabicText}
                            </p>
                          )}
                          {ref.translationText && (
                            <p className="text-xs text-[#243B32] dark:text-[#C5D8CE] leading-relaxed">
                              “{ref.translationText}”
                            </p>
                          )}
                          {ref.summary && (
                            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] leading-relaxed">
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
              {msg.hadithReferences && msg.hadithReferences.length > 0 && (
                <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] space-y-2.5">
                  <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                    Hadith Evidence & Verification Status
                  </p>
                  <div className="space-y-2.5">
                    {msg.hadithReferences.map((ref, idx) => {
                      const vMeta = formatVerificationLabel(ref.verificationStatus);
                      return (
                        <div
                          key={idx}
                          className="rounded-xl bg-[#FAF8F3] dark:bg-[#0A1913] border border-[#E5EAE5] dark:border-[#1A3127] p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                              {ref.collectionAndNumber}
                            </span>
                            <span className={`font-medium ${vMeta.toneClass}`}>
                              {ref.gradingOrStatus}
                            </span>
                          </div>
                          {ref.narrator && (
                            <p className="text-[11px] text-[#60736B] dark:text-[#869E93]">
                              Narrated by {ref.narrator}
                            </p>
                          )}
                          {ref.arabicText && (
                            <p
                              dir="rtl"
                              className="font-arabic text-base leading-loose text-[#0D261E] dark:text-[#ECF3EF] text-right pt-0.5"
                            >
                              {ref.arabicText}
                            </p>
                          )}
                          <p className="text-xs text-[#395047] dark:text-[#B4C8BE] leading-relaxed">
                            {ref.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Differences Across Schools of Thought */}
              {msg.madhabNotes && msg.madhabNotes.trim().length > 0 && (
                <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] text-xs text-[#4F635B] dark:text-[#9CB3A8] leading-relaxed">
                  <span className="font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                    Schools of Thought Perspective:{' '}
                  </span>
                  {msg.madhabNotes}
                </div>
              )}

              {/* Consulted Knowledge Sources */}
              {msg.sourcesUsed && msg.sourcesUsed.length > 0 && (
                <div className="pt-2.5 border-t border-[#E8ECE8] dark:border-[#1D352B] text-[11px] text-[#60736B] dark:text-[#869E93]">
                  <span className="font-semibold text-[#395047] dark:text-[#B4C8BE]">
                    Sources Consulted:{' '}
                  </span>
                  {msg.sourcesUsed
                    .map((s) => `${s.title} (${formatSourceStatusLabel(s.verificationStatus)})`)
                    .join(' · ')}
                </div>
              )}

              {/* Scholarly Reminder */}
              {msg.scholarlyDisclaimer && (
                <p className="pt-2 border-t border-[#E8ECE8] dark:border-[#1D352B] text-[11px] text-[#60736B] dark:text-[#869E93]">
                  {msg.scholarlyDisclaimer}
                </p>
              )}

              {/* Follow-up prompts */}
              {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {msg.suggestedFollowUps.map((f, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void sendQuestion(f)}
                      className="min-h-[40px] text-left text-xs font-medium text-[#0D4A38] dark:text-emerald-300 bg-[#EEF3EF] dark:bg-[#173026] hover:bg-[#DFECE2] dark:hover:bg-[#1F3F32] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </SurfaceCard>
          );
        })}

        {loading && (
          <SurfaceCard className="p-5 flex items-center gap-3">
            <div className="h-5 w-5 rounded-full border-2 border-[#0D4A38]/20 border-t-[#0D4A38] dark:border-emerald-400/20 dark:border-t-emerald-400 animate-spin" />
            <span className="text-sm text-[#4F635B] dark:text-[#9CB3A8]">
              Retrieving verified Islamic sources and validating citations...
            </span>
          </SurfaceCard>
        )}

        {error && (
          <SurfaceCard className="p-4 border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-800 dark:text-rose-200">
            <span>{error}</span>
            {lastFailedQuestion && (
              <button
                type="button"
                onClick={() => void sendQuestion(lastFailedQuestion)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-1.5 text-xs font-medium self-start sm:self-auto shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
          </SurfaceCard>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Question Composer */}
      <SurfaceCard className="p-3 sm:p-4 sticky bottom-20 lg:bottom-4 shadow-lg shadow-black/5">
        <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about Quran, Hadith, Salah, Ramadan, or Islamic ethics..."
            aria-label="Ask Noor AI"
            className="flex-1 min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-4 text-sm text-[#0D261E] dark:text-[#ECF3EF] placeholder:text-[#788B83] focus:outline-none focus:ring-2 focus:ring-[#0D4A38] dark:focus:ring-emerald-400"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D4A38] hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </SurfaceCard>
    </div>
  );
}
