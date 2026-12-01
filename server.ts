import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer, type Plugin } from 'vite';
import {
  appendChatMessages,
  clearChatMessages,
  deleteBookmark,
  deleteConversation,
  deleteFavorite,
  ensureConversation,
  getBookmarks,
  getChatMessages,
  getFavorites,
  getLearningProgress,
  getPrayerLogs,
  getPreferences,
  getQuizAttempts,
  getReadingProgress,
  getTasbihItems,
  listConversations,
  saveLearningProgress,
  savePrayerLogDay,
  savePreferences,
  saveQuizAttempt,
  saveReadingProgress,
  saveTasbihItems,
  updateConversationTitleIfDefault,
  upsertBookmark,
  upsertFavorite,
} from './server/db.ts';
import {
  askIslamicAssistant,
  buildWelcomeAssistantMessage,
  generateIslamicQuiz,
} from './server/gemini.ts';
import { listKnowledgeSources } from './server/knowledgeSources.ts';
import { calculatePrayerTimes, validateCoordinates } from './server/prayers.ts';
import { getSurahDetail, searchQuranVerses } from './server/quranService.ts';
import { normalizeAdhanSettings } from './src/data/adhanCatalog.ts';
import { DUA_CATEGORIES, VERIFIED_DUAS } from './src/data/duas.ts';
import {
  HADITH_CATEGORIES,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from './src/data/hadiths.ts';
import {
  normalizeArabicForSearch,
  validateDuaDataset,
  validateHadithDataset,
} from './src/data/libraryValidation.ts';
import { SURAHS_META } from './src/data/surahs.ts';
import type {
  AIChatMessage,
  BookmarkItem,
  BookmarkType,
  FavoriteItem,
  FavoriteType,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  QuizCategory,
  QuizDifficulty,
  ReadingProgress,
  TasbihItem,
  UserPreferences,
} from './src/types/noor.ts';

const ALLOWED_BOOKMARK_TYPES = new Set<BookmarkType>([
  'ayah',
  'dua',
  'hadith',
  'ai_answer',
]);
const ALLOWED_FAVORITE_TYPES = new Set<FavoriteType>(['dua', 'hadith', 'ayah']);
const ALLOWED_QUIZ_CATEGORIES = new Set<QuizCategory>([
  'aqeedah',
  'salah',
  'quran',
  'hadith',
  'seerah',
  'manners',
  'ramadan',
  'zakat_hajj',
  'history',
  'Islamic History',
  'Quran',
  'Hadith',
  'Seerah',
  'Basic Islamic Knowledge',
]);
const ALLOWED_QUIZ_DIFFICULTIES = new Set<QuizDifficulty>([
  'Beginner',
  'Intermediate',
  'Advanced',
  'Scholar',
]);
const ALLOWED_QUIZ_LANGUAGES = new Set<'en' | 'bn' | 'ar'>(['en', 'bn', 'ar']);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Lightweight sliding-window rate limiter for AI endpoints
const aiRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 24;

function checkAiRateLimit(req: express.Request, res: express.Response): boolean {
  const key = req.ip || 'local';
  const now = Date.now();
  const timestamps = (aiRateBuckets.get(key) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      error: 'Too many AI requests in a short period. Please wait a moment and try again.',
    });
    return false;
  }
  timestamps.push(now);
  aiRateBuckets.set(key, timestamps);
  return true;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'noor-ai' });
  });

  app.get('/api/state', (_req, res) => {
    try {
      const preferences = getPreferences();
      const bookmarks = getBookmarks();
      const favorites = getFavorites();
      const readingProgress = getReadingProgress();
      const prayerLogs = getPrayerLogs();
      const tasbih = getTasbihItems();

      ensureConversation('conv-default', 'Noor AI Conversation');
      const conversations = listConversations();
      const activeConvId = conversations[0]?.id ?? 'conv-default';
      const storedMessages = getChatMessages(activeConvId);
      const chatMessages =
        storedMessages.length > 0
          ? storedMessages
          : [buildWelcomeAssistantMessage(activeConvId)];

      const quizAttempts = getQuizAttempts();
      const learningProgress = getLearningProgress();

      res.json({
        preferences,
        bookmarks,
        favorites,
        readingProgress,
        prayerLogs,
        tasbih,
        conversations,
        activeConversationId: activeConvId,
        chatMessages,
        quizAttempts,
        learningProgress,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load state',
      });
    }
  });

  app.put('/api/preferences', (req, res) => {
    try {
      const payload = req.body as UserPreferences;
      if (payload?.location) {
        validateCoordinates(payload.location);
      }
      const rawAdj = payload?.hijriAdjustment;
      const hijriAdjustment: -1 | 0 | 1 = rawAdj === -1 || rawAdj === 1 ? rawAdj : 0;
      const normalizedPayload: UserPreferences = {
        ...payload,
        hijriAdjustment,
        adhanSettings: normalizeAdhanSettings(
          payload?.adhanSettings,
          payload?.notifications
        ),
      };
      const updated = savePreferences(normalizedPayload);
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid preferences payload',
      });
    }
  });

  app.post('/api/bookmarks', (req, res) => {
    try {
      const body = req.body as Partial<BookmarkItem>;
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !title) {
        res.status(400).json({ error: 'Bookmark requires id, type, and title.' });
        return;
      }
      if (!ALLOWED_BOOKMARK_TYPES.has(body.type)) {
        res.status(400).json({ error: 'Invalid bookmark type.' });
        return;
      }
      const list = upsertBookmark({
        id,
        type: body.type,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) : '',
        arabic: typeof body.arabic === 'string' ? body.arabic.slice(0, 4000) : undefined,
        translation:
          typeof body.translation === 'string' ? body.translation.slice(0, 4000) : undefined,
        reference:
          typeof body.reference === 'string' ? body.reference.trim().slice(0, 240) : undefined,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim().slice(0, 64)
            : new Date().toISOString(),
      });
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save bookmark',
      });
    }
  });

  app.delete('/api/bookmarks/:id', (req, res) => {
    try {
      const list = deleteBookmark(req.params.id);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to remove bookmark',
      });
    }
  });

  app.post('/api/favorites', (req, res) => {
    try {
      const body = req.body as Partial<FavoriteItem>;
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !itemId || !title) {
        res.status(400).json({ error: 'Favorite requires id, type, itemId, and title.' });
        return;
      }
      if (!ALLOWED_FAVORITE_TYPES.has(body.type)) {
        res.status(400).json({ error: 'Invalid favorite type.' });
        return;
      }
      const list = upsertFavorite({
        id,
        type: body.type,
        itemId,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) : '',
        arabic: typeof body.arabic === 'string' ? body.arabic.slice(0, 4000) : undefined,
        translation:
          typeof body.translation === 'string' ? body.translation.slice(0, 4000) : undefined,
        reference:
          typeof body.reference === 'string' ? body.reference.trim().slice(0, 240) : undefined,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim().slice(0, 64)
            : new Date().toISOString(),
      });
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save favorite',
      });
    }
  });

  app.delete('/api/favorites/:id', (req, res) => {
    try {
      const list = deleteFavorite(req.params.id);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to remove favorite',
      });
    }
  });

  // Verified Dua & Hadith Reference Library Endpoints
  app.get('/api/duas', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    const items = VERIFIED_DUAS.filter((d) => {
      if (category && category !== 'All' && d.category !== category) return false;
      if (!qRaw) return true;
      return (
        d.title.toLowerCase().includes(qLower) ||
        d.titleBengali.includes(qRaw) ||
        d.titleArabic.includes(qRaw) ||
        d.english.toLowerCase().includes(qLower) ||
        d.bengali.includes(qRaw) ||
        d.transliteration.toLowerCase().includes(qLower) ||
        (d.transliterationBengali?.includes(qRaw) ?? false) ||
        d.source.toLowerCase().includes(qLower) ||
        d.reference.toLowerCase().includes(qLower) ||
        d.contextOfUse.toLowerCase().includes(qLower) ||
        d.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(d.arabic).includes(qNormAr))
      );
    });

    res.json({
      categories: DUA_CATEGORIES,
      totalCount: VERIFIED_DUAS.length,
      items,
      validation: validateDuaDataset(VERIFIED_DUAS, DUA_CATEGORIES),
    });
  });

  app.get('/api/hadiths', (req, res) => {
    const collection =
      typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    const items = VERIFIED_HADITHS.filter((h) => {
      if (collection && collection !== 'All' && h.collection !== collection) return false;
      if (category && category !== 'All' && h.category !== category) return false;
      if (!qRaw) return true;
      return (
        h.collection.toLowerCase().includes(qLower) ||
        h.book.toLowerCase().includes(qLower) ||
        h.chapter.toLowerCase().includes(qLower) ||
        h.hadithNumber.toLowerCase().includes(qLower) ||
        (h.crossReferences?.toLowerCase().includes(qLower) ?? false) ||
        h.category.toLowerCase().includes(qLower) ||
        h.narrator.toLowerCase().includes(qLower) ||
        h.english.toLowerCase().includes(qLower) ||
        h.bengali.includes(qRaw) ||
        h.note.toLowerCase().includes(qLower) ||
        h.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(h.arabic).includes(qNormAr))
      );
    });

    res.json({
      collections: HADITH_COLLECTIONS,
      categories: HADITH_CATEGORIES,
      totalCount: VERIFIED_HADITHS.length,
      items,
      validation: validateHadithDataset(
        VERIFIED_HADITHS,
        HADITH_CATEGORIES,
        HADITH_COLLECTIONS
      ),
    });
  });

  app.put('/api/reading-progress', (req, res) => {
    try {
      const raw = req.body as Partial<ReadingProgress>;
      const surahNumber = Number(raw?.surahNumber);
      const ayahNumber = Number(raw?.ayahNumber);
      const meta = Number.isInteger(surahNumber)
        ? SURAHS_META.find((s) => s.number === surahNumber)
        : undefined;
      if (!meta) {
        res.status(400).json({ error: 'Invalid Surah number (expected 1–114).' });
        return;
      }
      if (!Number.isInteger(ayahNumber) || ayahNumber < 1 || ayahNumber > meta.ayahCount) {
        res.status(400).json({
          error: `Invalid Ayah number for Surah ${meta.nameEnglish} (expected 1–${meta.ayahCount}).`,
        });
        return;
      }
      const sanitized: ReadingProgress = {
        surahNumber: meta.number,
        ayahNumber,
        surahNameEnglish:
          typeof raw?.surahNameEnglish === 'string' && raw.surahNameEnglish.trim()
            ? raw.surahNameEnglish.trim().slice(0, 80)
            : meta.nameEnglish,
        surahNameArabic:
          typeof raw?.surahNameArabic === 'string' && raw.surahNameArabic.trim()
            ? raw.surahNameArabic.trim().slice(0, 80)
            : meta.nameArabic,
        updatedAt:
          typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
            ? raw.updatedAt.trim().slice(0, 64)
            : new Date().toISOString(),
      };
      const saved = saveReadingProgress(sanitized);
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save reading progress',
      });
    }
  });

  app.put('/api/prayer-logs', (req, res) => {
    try {
      const raw = req.body as Partial<PrayerLogDay>;
      if (!raw?.dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)) {
        res.status(400).json({ error: 'Invalid dateKey format (expected YYYY-MM-DD).' });
        return;
      }
      const sanitized: PrayerLogDay = {
        dateKey: raw.dateKey,
        fajr: Boolean(raw.fajr),
        dhuhr: Boolean(raw.dhuhr),
        asr: Boolean(raw.asr),
        maghrib: Boolean(raw.maghrib),
        isha: Boolean(raw.isha),
      };
      const logs = savePrayerLogDay(sanitized);
      res.json(logs);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save prayer log',
      });
    }
  });

  app.put('/api/tasbih', (req, res) => {
    try {
      if (!Array.isArray(req.body)) {
        res.status(400).json({ error: 'Tasbih payload must be an array.' });
        return;
      }
      const seenIds = new Set<string>();
      const sanitized: TasbihItem[] = [];
      for (const raw of req.body as Partial<TasbihItem>[]) {
        if (!raw || typeof raw.id !== 'string' || !raw.id.trim() || typeof raw.label !== 'string' || !raw.label.trim()) {
          continue;
        }
        const id = raw.id.trim();
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        sanitized.push({
          ...raw,
          id,
          label: raw.label.trim().slice(0, 120),
          arabic: typeof raw.arabic === 'string' ? raw.arabic.trim().slice(0, 300) : id,
          bengali: typeof raw.bengali === 'string' ? raw.bengali.trim().slice(0, 200) : '',
          meaning: typeof raw.meaning === 'string' ? raw.meaning.trim().slice(0, 300) : '',
          count: Math.max(0, Math.min(1_000_000, Math.floor(Number(raw.count) || 0))),
          target: Math.max(1, Math.min(1_000_000, Math.floor(Number(raw.target) || 33))),
          totalLifetime: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.totalLifetime) || 0))),
          sessionsCompleted: Math.max(0, Math.floor(Number(raw.sessionsCompleted) || 0)),
        });
      }
      const items = saveTasbihItems(sanitized);
      res.json(items);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save tasbih state',
      });
    }
  });

  app.put('/api/learning-progress', (req, res) => {
    try {
      const payload = req.body as LearningProgressState;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Learning progress payload must be an object.' });
        return;
      }
      const saved = saveLearningProgress(payload);
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save learning progress',
      });
    }
  });

  app.post('/api/quiz/attempts', (req, res) => {
    try {
      const raw = req.body as Partial<QuizAttempt>;
      const total = Math.floor(Number(raw?.total));
      if (!Number.isFinite(total) || total < 1 || total > 500) {
        res.status(400).json({ error: 'Quiz attempt total must be between 1 and 500.' });
        return;
      }
      const rawScore = Math.floor(Number(raw?.score) || 0);
      const score = Math.max(0, Math.min(total, rawScore));
      const rawCorrect =
        raw?.correctCount !== undefined ? Math.floor(Number(raw.correctCount)) : score;
      const correctCount = Math.max(0, Math.min(total, Number.isFinite(rawCorrect) ? rawCorrect : score));
      const rawIncorrect =
        raw?.incorrectCount !== undefined
          ? Math.floor(Number(raw.incorrectCount))
          : total - correctCount;
      const incorrectCount = Math.max(
        0,
        Math.min(total - correctCount, Number.isFinite(rawIncorrect) ? rawIncorrect : total - correctCount)
      );

      const sanitized: QuizAttempt = {
        id:
          typeof raw?.id === 'string' && raw.id.trim()
            ? raw.id.trim().slice(0, 80)
            : `quiz-${Date.now()}`,
        category:
          typeof raw?.category === 'string' && raw.category.trim()
            ? raw.category.trim().slice(0, 80)
            : 'General',
        categoryId: raw?.categoryId,
        topicId:
          typeof raw?.topicId === 'string' && raw.topicId.trim()
            ? raw.topicId.trim().slice(0, 80)
            : undefined,
        topicTitle:
          typeof raw?.topicTitle === 'string' && raw.topicTitle.trim()
            ? raw.topicTitle.trim().slice(0, 140)
            : undefined,
        difficulty:
          typeof raw?.difficulty === 'string' && raw.difficulty.trim()
            ? raw.difficulty.trim().slice(0, 40)
            : 'All',
        score,
        total,
        correctCount,
        incorrectCount,
        isAiGenerated: Boolean(raw?.isAiGenerated),
        createdAt:
          typeof raw?.createdAt === 'string' && raw.createdAt.trim()
            ? raw.createdAt.trim()
            : new Date().toISOString(),
      };

      const list = saveQuizAttempt(sanitized);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to record quiz attempt',
      });
    }
  });

  // Prayer Times & Qibla via Adhan
  app.post('/api/prayers', (req, res) => {
    try {
      const prefs = getPreferences();
      const location = req.body?.location ?? prefs.location;
      const method = req.body?.method ?? prefs.calculationMethod;
      const madhab = req.body?.madhab ?? prefs.madhab;
      const date =
        typeof req.body?.dateIso === 'string' && req.body.dateIso
          ? new Date(req.body.dateIso)
          : undefined;
      const result = calculatePrayerTimes({ location, method, madhab, date });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to calculate prayer times',
      });
    }
  });

  // Verified Quran Endpoints
  app.get('/api/quran/surahs', (_req, res) => {
    res.json(SURAHS_META);
  });

  app.get('/api/quran/surah/:id', async (req, res) => {
    const num = Number(req.params.id);
    if (!Number.isInteger(num) || num < 1 || num > 114) {
      res.status(400).json({ error: 'Invalid Surah number. Expected an integer from 1 to 114.' });
      return;
    }
    try {
      const detail = await getSurahDetail(num);
      res.json(detail);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to fetch verified Surah text',
      });
    }
  });

  app.get('/api/quran/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length > 160) {
        res.status(400).json({ error: 'Search query must be 160 characters or fewer.' });
        return;
      }
      const results = await searchQuranVerses(q);
      res.json(results);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Search failed',
      });
    }
  });

  // Knowledge Source Registry Endpoint
  app.get('/api/ai/sources', (_req, res) => {
    res.json(listKnowledgeSources());
  });

  // Conversation Management Endpoints
  app.get('/api/ai/conversations', (_req, res) => {
    res.json(listConversations());
  });

  app.post('/api/ai/conversations', (req, res) => {
    try {
      const id = `conv-${Date.now()}`;
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const title = rawTitle ? rawTitle.slice(0, 80) : 'New Islamic Inquiry';
      const conv = ensureConversation(id, title);
      const messages = [buildWelcomeAssistantMessage(id)];
      res.json({
        conversation: conv,
        conversations: listConversations(),
        messages,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create conversation.',
      });
    }
  });

  app.get('/api/ai/conversations/:id/messages', (req, res) => {
    try {
      const convId = String(req.params.id || '').trim().slice(0, 100);
      if (!convId) {
        res.status(400).json({ error: 'Conversation id is required.' });
        return;
      }
      const stored = getChatMessages(convId);
      res.json(stored.length > 0 ? stored : [buildWelcomeAssistantMessage(convId)]);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load conversation messages.',
      });
    }
  });

  app.delete('/api/ai/conversations/:id', (req, res) => {
    try {
      const convId = String(req.params.id || '').trim().slice(0, 100);
      if (!convId) {
        res.status(400).json({ error: 'Conversation id is required.' });
        return;
      }
      let remaining = deleteConversation(convId);
      if (remaining.length === 0) {
        ensureConversation('conv-default', 'Noor AI Conversation');
        remaining = listConversations();
      }
      const nextConvId = remaining[0].id;
      const stored = getChatMessages(nextConvId);
      res.json({
        conversations: remaining,
        activeConversationId: nextConvId,
        messages: stored.length > 0 ? stored : [buildWelcomeAssistantMessage(nextConvId)],
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to delete conversation.',
      });
    }
  });

  // Islamic AI Knowledge Engine (RAG + Gemini + Citation Validation)
  app.post('/api/ai/ask', async (req, res) => {
    if (!checkAiRateLimit(req, res)) return;

    try {
      const rawQuestion = req.body?.question;
      if (typeof rawQuestion !== 'string') {
        res.status(400).json({ error: 'Question must be a text string.' });
        return;
      }
      const question = rawQuestion.trim();
      if (!question) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }
      if (question.length > 1500) {
        res.status(400).json({ error: 'Question is too long (maximum 1,500 characters).' });
        return;
      }

      const language = (['en', 'bn', 'ar', 'auto'].includes(req.body?.language)
        ? req.body.language
        : 'auto') as 'en' | 'bn' | 'ar' | 'auto';
      const conversationId =
        typeof req.body?.conversationId === 'string' && req.body.conversationId.trim()
          ? req.body.conversationId.trim()
          : 'conv-default';

      ensureConversation(conversationId);
      const serverHistory = getChatMessages(conversationId)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const prefs = getPreferences();
      const pipeline = await askIslamicAssistant({
        question,
        language,
        history: serverHistory,
        preferredMadhab: prefs.madhab,
      });

      updateConversationTitleIfDefault(conversationId, question);

      const now = Date.now();
      const userMsg: AIChatMessage = {
        id: `u-${now}`,
        conversationId,
        role: 'user',
        content: question,
        language: pipeline.retrieval.detectedLanguage,
        createdAt: new Date(now).toISOString(),
      };

      const assistantMsg: AIChatMessage = {
        id: `a-${now + 1}`,
        conversationId,
        role: 'assistant',
        content: pipeline.validated.answer,
        explanation: pipeline.validated.explanation,
        language: pipeline.retrieval.detectedLanguage,
        intent: pipeline.retrieval.intent,
        quranReferences: pipeline.validated.quranReferences,
        hadithReferences: pipeline.validated.hadithReferences,
        madhabNotes: pipeline.validated.madhabNotes,
        sourcesUsed: pipeline.validated.sourcesUsed,
        scholarlyDisclaimer: pipeline.validated.scholarlyDisclaimer,
        suggestedFollowUps: pipeline.validated.suggestedFollowUps,
        createdAt: new Date(now + 1).toISOString(),
      };

      const messages = appendChatMessages([userMsg, assistantMsg], conversationId);
      const conversations = listConversations();

      res.json({
        userMsg,
        assistantMsg,
        messages,
        conversations,
        activeConversationId: conversationId,
      });
    } catch (err) {
      const rawMessage =
        err instanceof Error ? err.message : 'Islamic AI assistant encountered an error.';
      const isUnavailable =
        rawMessage.includes('GEMINI_API_KEY') ||
        /503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|timed out/i.test(rawMessage);
      const status = isUnavailable ? 503 : 500;
      const friendlyMessage = isUnavailable
        ? rawMessage.includes('GEMINI_API_KEY')
          ? 'Islamic AI service is not configured on the server.'
          : 'Noor AI language service is experiencing temporary high demand. Please retry in a moment.'
        : 'Islamic AI assistant encountered an unexpected error. Please try again.';
      res.status(status).json({ error: friendlyMessage });
    }
  });

  app.delete('/api/ai/history', (req, res) => {
    const convId =
      typeof req.query.conversationId === 'string' && req.query.conversationId.trim()
        ? req.query.conversationId.trim().slice(0, 100)
        : 'conv-default';
    clearChatMessages(convId);
    res.json([buildWelcomeAssistantMessage(convId)]);
  });

  // AI-Assisted Islamic Quiz Generator (Gemini)
  app.post('/api/ai/quiz', async (req, res) => {
    if (!checkAiRateLimit(req, res)) return;
    try {
      const rawCategory = req.body?.category ?? 'Basic Islamic Knowledge';
      const rawDifficulty = req.body?.difficulty ?? 'Beginner';
      const rawLanguage = req.body?.language ?? 'en';

      if (typeof rawCategory !== 'string' || !ALLOWED_QUIZ_CATEGORIES.has(rawCategory as QuizCategory)) {
        res.status(400).json({ error: 'Invalid quiz category.' });
        return;
      }
      if (
        typeof rawDifficulty !== 'string' ||
        !ALLOWED_QUIZ_DIFFICULTIES.has(rawDifficulty as QuizDifficulty)
      ) {
        res.status(400).json({ error: 'Invalid quiz difficulty.' });
        return;
      }
      if (typeof rawLanguage !== 'string' || !ALLOWED_QUIZ_LANGUAGES.has(rawLanguage as 'en' | 'bn' | 'ar')) {
        res.status(400).json({ error: 'Invalid quiz language.' });
        return;
      }

      const questions = await generateIslamicQuiz({
        category: rawCategory as QuizCategory,
        difficulty: rawDifficulty as QuizDifficulty,
        language: rawLanguage as 'en' | 'bn' | 'ar',
      });
      res.json({ questions });
    } catch (err) {
      const rawMessage =
        err instanceof Error ? err.message : 'Unable to generate AI quiz questions.';
      const isUnavailable =
        rawMessage.includes('GEMINI_API_KEY') ||
        /503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|timed out/i.test(rawMessage);
      res.status(isUnavailable ? 503 : 500).json({
        error: isUnavailable
          ? rawMessage.includes('GEMINI_API_KEY')
            ? 'AI quiz generator is not configured on the server.'
            : 'Noor AI language service is experiencing temporary high demand. Please retry in a moment.'
          : 'Unable to generate AI quiz questions right now. Please try again.',
      });
    }
  });

  // Frontend middleware / static serving
  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const disableClientWsPlugin: Plugin = {
      name: 'noor-disable-vite-client-ws',
      enforce: 'post',
      transform(code, id) {
        const cleanId = id.split('?')[0];
        if (
          disableHmr &&
          cleanId.endsWith('/vite/dist/client/client.mjs') &&
          code.includes('transport.connect(createHMRHandler(handleMessage));')
        ) {
          return code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* Vite HMR WebSocket disabled via DISABLE_HMR=true */'
          );
        }
        return null;
      },
    };

    const vite = await createViteServer({
      plugins: disableHmr ? [disableClientWsPlugin] : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Noor AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
