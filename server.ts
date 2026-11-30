import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  appendChatMessages,
  clearChatMessages,
  deleteBookmark,
  deleteConversation,
  ensureConversation,
  getBookmarks,
  getChatMessages,
  getPrayerLogs,
  getPreferences,
  getQuizAttempts,
  getReadingProgress,
  getTasbihItems,
  listConversations,
  savePrayerLogDay,
  savePreferences,
  saveQuizAttempt,
  saveReadingProgress,
  saveTasbihItems,
  updateConversationTitleIfDefault,
  upsertBookmark,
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
import { SURAHS_META } from './src/data/surahs.ts';
import type {
  AIChatMessage,
  BookmarkItem,
  PrayerLogDay,
  QuizAttempt,
  QuizCategory,
  QuizDifficulty,
  ReadingProgress,
  TasbihItem,
  UserPreferences,
} from './src/types/noor.ts';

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
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'noor-ai' });
  });

  app.get('/api/state', (_req, res) => {
    try {
      const preferences = getPreferences();
      const bookmarks = getBookmarks();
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

      res.json({
        preferences,
        bookmarks,
        readingProgress,
        prayerLogs,
        tasbih,
        conversations,
        activeConversationId: activeConvId,
        chatMessages,
        quizAttempts,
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
      const normalizedPayload: UserPreferences = {
        ...payload,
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
      const list = upsertBookmark(req.body as BookmarkItem);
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

  app.put('/api/reading-progress', (req, res) => {
    try {
      const saved = saveReadingProgress(req.body as ReadingProgress);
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
      const items = saveTasbihItems(req.body as TasbihItem[]);
      res.json(items);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save tasbih state',
      });
    }
  });

  app.post('/api/quiz/attempts', (req, res) => {
    try {
      const list = saveQuizAttempt(req.body as QuizAttempt);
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
    try {
      const num = Number(req.params.id);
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
      const q = String(req.query.q ?? '');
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
    const id = `conv-${Date.now()}`;
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : 'New Islamic Inquiry';
    const conv = ensureConversation(id, title);
    const messages = [buildWelcomeAssistantMessage(id)];
    res.json({
      conversation: conv,
      conversations: listConversations(),
      messages,
    });
  });

  app.get('/api/ai/conversations/:id/messages', (req, res) => {
    const convId = String(req.params.id || 'conv-default');
    const stored = getChatMessages(convId);
    res.json(stored.length > 0 ? stored : [buildWelcomeAssistantMessage(convId)]);
  });

  app.delete('/api/ai/conversations/:id', (req, res) => {
    const convId = String(req.params.id || 'conv-default');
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
        /503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(rawMessage);
      const status = isUnavailable ? 503 : 500;
      const friendlyMessage = /503|UNAVAILABLE|high demand/i.test(rawMessage)
        ? 'Noor AI language service is experiencing temporary high demand. Please retry in a moment.'
        : rawMessage;
      res.status(status).json({ error: friendlyMessage });
    }
  });

  app.delete('/api/ai/history', (req, res) => {
    const convId =
      typeof req.query.conversationId === 'string' && req.query.conversationId.trim()
        ? req.query.conversationId.trim()
        : 'conv-default';
    clearChatMessages(convId);
    res.json([buildWelcomeAssistantMessage(convId)]);
  });

  // AI-Assisted Islamic Quiz Generator (Gemini)
  app.post('/api/ai/quiz', async (req, res) => {
    if (!checkAiRateLimit(req, res)) return;
    try {
      const category = (req.body?.category ?? 'Basic Islamic Knowledge') as QuizCategory;
      const difficulty = (req.body?.difficulty ?? 'Beginner') as QuizDifficulty;
      const language = (req.body?.language ?? 'en') as 'en' | 'bn' | 'ar';
      const questions = await generateIslamicQuiz({
        category,
        difficulty,
        language,
      });
      res.json({ questions });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Unable to generate AI quiz questions.',
      });
    }
  });

  // Frontend middleware / static serving
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Noor AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
