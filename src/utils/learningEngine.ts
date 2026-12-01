import type {
  AppLanguage,
  LearningCategoryId,
  LearningCategoryMeta,
  LearningDifficulty,
  LearningProgressState,
  LearningTopic,
  QuizAttempt,
  QuizQuestion,
  QuizQuestionType,
} from '../types/noor';

export interface SelectQuizParams {
  questions: QuizQuestion[];
  categoryId?: LearningCategoryId | 'all';
  topicId?: string;
  difficulty?: LearningDifficulty | 'All';
  questionType?: QuizQuestionType | 'all';
  randomize?: boolean;
  limit?: number;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectQuizQuestions({
  questions,
  categoryId = 'all',
  topicId,
  difficulty = 'All',
  questionType = 'all',
  randomize = true,
  limit = 10,
}: SelectQuizParams): {
  selected: QuizQuestion[];
  exactMatchCount: number;
  usedFallbackPool: boolean;
} {
  let pool = questions.filter((q) => !q.isAiGenerated);

  if (topicId) {
    pool = pool.filter((q) => q.topicId === topicId);
  } else if (categoryId !== 'all') {
    pool = pool.filter((q) => q.categoryId === categoryId);
  }

  if (questionType !== 'all') {
    pool = pool.filter((q) => (q.type ?? 'mcq') === questionType);
  }

  let exactMatchCount = pool.length;
  let usedFallbackPool = false;

  if (difficulty !== 'All') {
    const byDifficulty = pool.filter((q) => q.difficulty === difficulty);
    exactMatchCount = byDifficulty.length;
    if (byDifficulty.length > 0) {
      pool = byDifficulty;
    } else if (pool.length > 0) {
      // Keep within chosen category/topic pool while honestly signaling broader difficulty fallback
      usedFallbackPool = true;
    }
  }

  const ordered = randomize ? shuffleArray(pool) : [...pool];
  const capped = limit > 0 ? ordered.slice(0, Math.min(limit, ordered.length)) : ordered;
  return {
    selected: capped,
    exactMatchCount,
    usedFallbackPool,
  };
}

export interface EvaluatedQuestionResult {
  questionId: string;
  chosenIndex: number | null;
  correctIndex: number;
  isAnswered: boolean;
  isCorrect: boolean;
}

export interface QuizEvaluationSummary {
  score: number;
  total: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  results: EvaluatedQuestionResult[];
}

export function evaluateQuizAnswers(
  questions: QuizQuestion[],
  answersByQuestionId: Record<string, number>
): QuizEvaluationSummary {
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const results: EvaluatedQuestionResult[] = questions.map((q) => {
    const rawChosen = answersByQuestionId[q.id];
    const hasValidChoice =
      typeof rawChosen === 'number' &&
      Number.isInteger(rawChosen) &&
      rawChosen >= 0 &&
      rawChosen < q.options.length;

    if (!hasValidChoice) {
      unansweredCount += 1;
      return {
        questionId: q.id,
        chosenIndex: null,
        correctIndex: q.correctIndex,
        isAnswered: false,
        isCorrect: false,
      };
    }

    const isCorrect = rawChosen === q.correctIndex;
    if (isCorrect) {
      correctCount += 1;
    } else {
      incorrectCount += 1;
    }

    return {
      questionId: q.id,
      chosenIndex: rawChosen,
      correctIndex: q.correctIndex,
      isAnswered: true,
      isCorrect,
    };
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  return {
    score: correctCount,
    total,
    correctCount,
    incorrectCount,
    unansweredCount,
    percentage,
    results,
  };
}

export function createDefaultLearningProgress(): LearningProgressState {
  return {
    completedTopicIds: [],
    topicProgress: {},
    lastTopicId: undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeLearningProgress(
  raw: Partial<LearningProgressState> | null | undefined
): LearningProgressState {
  if (!raw || typeof raw !== 'object') {
    return createDefaultLearningProgress();
  }

  const completedSet = new Set<string>(
    Array.isArray(raw.completedTopicIds)
      ? raw.completedTopicIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : []
  );

  const normalizedMap: LearningProgressState['topicProgress'] = {};
  if (raw.topicProgress && typeof raw.topicProgress === 'object') {
    for (const [key, rec] of Object.entries(raw.topicProgress)) {
      if (!rec || typeof rec !== 'object') continue;
      const topicId = typeof rec.topicId === 'string' && rec.topicId.trim() ? rec.topicId.trim() : key;
      const totalSections = Math.max(1, Math.floor(Number(rec.totalSections) || 1));
      const lastSectionIndex = Math.max(
        0,
        Math.min(totalSections - 1, Math.floor(Number(rec.lastSectionIndex) || 0))
      );
      const isComp = completedSet.has(topicId) || rec.status === 'completed';
      if (isComp) completedSet.add(topicId);

      normalizedMap[topicId] = {
        topicId,
        status: isComp
          ? 'completed'
          : rec.status === 'in_progress'
            ? 'in_progress'
            : 'not_started',
        lastSectionIndex,
        totalSections,
        lastVisitedAt:
          typeof rec.lastVisitedAt === 'string' && rec.lastVisitedAt
            ? rec.lastVisitedAt
            : new Date().toISOString(),
        completedAt: isComp
          ? typeof rec.completedAt === 'string' && rec.completedAt
            ? rec.completedAt
            : new Date().toISOString()
          : undefined,
      };
    }
  }

  for (const id of completedSet) {
    if (!normalizedMap[id]) {
      normalizedMap[id] = {
        topicId: id,
        status: 'completed',
        lastSectionIndex: 0,
        totalSections: 1,
        lastVisitedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
    }
  }

  return {
    completedTopicIds: Array.from(completedSet),
    topicProgress: normalizedMap,
    lastTopicId:
      typeof raw.lastTopicId === 'string' && raw.lastTopicId.trim()
        ? raw.lastTopicId.trim()
        : undefined,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

export function applyTopicVisit(
  prev: LearningProgressState,
  topic: LearningTopic,
  sectionIndex: number
): LearningProgressState {
  const now = new Date().toISOString();
  const safeTotal = Math.max(1, topic.sections.length);
  const safeIdx = Math.max(0, Math.min(safeTotal - 1, Math.floor(sectionIndex)));
  const existing = prev.topicProgress[topic.id];
  const isCompleted =
    prev.completedTopicIds.includes(topic.id) || existing?.status === 'completed';

  return {
    ...prev,
    lastTopicId: topic.id,
    updatedAt: now,
    topicProgress: {
      ...prev.topicProgress,
      [topic.id]: {
        topicId: topic.id,
        status: isCompleted ? 'completed' : 'in_progress',
        lastSectionIndex: safeIdx,
        totalSections: safeTotal,
        lastVisitedAt: now,
        completedAt: existing?.completedAt,
      },
    },
  };
}

export function toggleTopicCompletion(
  prev: LearningProgressState,
  topic: LearningTopic,
  forceCompleted?: boolean
): LearningProgressState {
  const now = new Date().toISOString();
  const currentlyCompleted = prev.completedTopicIds.includes(topic.id);
  const nextCompleted =
    typeof forceCompleted === 'boolean' ? forceCompleted : !currentlyCompleted;
  const safeTotal = Math.max(1, topic.sections.length);
  const existing = prev.topicProgress[topic.id];

  const completedTopicIds = nextCompleted
    ? Array.from(new Set([...prev.completedTopicIds, topic.id]))
    : prev.completedTopicIds.filter((id) => id !== topic.id);

  return {
    ...prev,
    completedTopicIds,
    lastTopicId: topic.id,
    updatedAt: now,
    topicProgress: {
      ...prev.topicProgress,
      [topic.id]: {
        topicId: topic.id,
        status: nextCompleted ? 'completed' : 'in_progress',
        lastSectionIndex: nextCompleted
          ? safeTotal - 1
          : (existing?.lastSectionIndex ?? 0),
        totalSections: safeTotal,
        lastVisitedAt: now,
        completedAt: nextCompleted ? now : undefined,
      },
    },
  };
}

export interface LearningStatsSummary {
  totalTopics: number;
  completedTopicsCount: number;
  inProgressTopicsCount: number;
  completionPct: number;
  quizzesCompleted: number;
  averageQuizAccuracyPct: number;
  categoryStats: Record<
    LearningCategoryId,
    { total: number; completed: number; percentage: number }
  >;
}

export function computeLearningStats(
  topics: LearningTopic[],
  progress: LearningProgressState,
  attempts: QuizAttempt[]
): LearningStatsSummary {
  const completedSet = new Set(progress.completedTopicIds);
  const categoryStats = {} as LearningStatsSummary['categoryStats'];

  for (const topic of topics) {
    if (!categoryStats[topic.categoryId]) {
      categoryStats[topic.categoryId] = { total: 0, completed: 0, percentage: 0 };
    }
    categoryStats[topic.categoryId].total += 1;
    if (completedSet.has(topic.id)) {
      categoryStats[topic.categoryId].completed += 1;
    }
  }

  for (const catKey of Object.keys(categoryStats) as LearningCategoryId[]) {
    const stat = categoryStats[catKey];
    stat.percentage =
      stat.total > 0 ? Math.round((stat.completed / stat.total) * 100) : 0;
  }

  const completedTopicsCount = topics.filter((t) => completedSet.has(t.id)).length;
  const inProgressTopicsCount = topics.filter(
    (t) =>
      !completedSet.has(t.id) &&
      progress.topicProgress[t.id]?.status === 'in_progress'
  ).length;
  const completionPct =
    topics.length > 0 ? Math.round((completedTopicsCount / topics.length) * 100) : 0;

  const validAttempts = attempts.filter((a) => a.total > 0);
  const averageQuizAccuracyPct =
    validAttempts.length > 0
      ? Math.round(
          validAttempts.reduce((acc, a) => acc + (a.score / a.total) * 100, 0) /
            validAttempts.length
        )
      : 0;

  return {
    totalTopics: topics.length,
    completedTopicsCount,
    inProgressTopicsCount,
    completionPct,
    quizzesCompleted: attempts.length,
    averageQuizAccuracyPct,
    categoryStats,
  };
}

export function getLocalizedCategory(
  meta: LearningCategoryMeta,
  language: AppLanguage
): { title: string; subtitle: string } {
  if (language === 'bn') return { title: meta.titleBn, subtitle: meta.subtitleBn };
  if (language === 'ar') return { title: meta.titleAr, subtitle: meta.subtitleAr };
  return { title: meta.titleEn, subtitle: meta.subtitleEn };
}

export function getLocalizedTopic(
  topic: LearningTopic,
  language: AppLanguage
): {
  title: string;
  summary: string;
  keyTakeaways: string[];
  scholarlyDifferenceNote?: string;
  sections: Array<{
    heading: string;
    body: string;
    arabicQuote?: string;
    quoteSource?: string;
  }>;
} {
  if (language === 'bn') {
    return {
      title: topic.titleBn,
      summary: topic.summaryBn,
      keyTakeaways: topic.keyTakeawaysBn,
      scholarlyDifferenceNote: topic.scholarlyDifferenceNoteBn,
      sections: topic.sections.map((s) => ({
        heading: s.headingBn,
        body: s.bodyBn,
        arabicQuote: s.arabicQuote,
        quoteSource: s.quoteSource,
      })),
    };
  }
  if (language === 'ar') {
    return {
      title: topic.titleAr,
      summary: topic.summaryAr,
      keyTakeaways: topic.keyTakeawaysAr,
      scholarlyDifferenceNote: topic.scholarlyDifferenceNoteAr,
      sections: topic.sections.map((s) => ({
        heading: s.headingAr,
        body: s.bodyAr,
        arabicQuote: s.arabicQuote,
        quoteSource: s.quoteSource,
      })),
    };
  }
  return {
    title: topic.titleEn,
    summary: topic.summaryEn,
    keyTakeaways: topic.keyTakeawaysEn,
    scholarlyDifferenceNote: topic.scholarlyDifferenceNoteEn,
    sections: topic.sections.map((s) => ({
      heading: s.headingEn,
      body: s.bodyEn,
      arabicQuote: s.arabicQuote,
      quoteSource: s.quoteSource,
    })),
  };
}

export function getLocalizedQuizQuestion(
  q: QuizQuestion,
  language: AppLanguage
): {
  question: string;
  options: string[];
  explanation: string;
  scholarlyDifferenceNote?: string;
} {
  if (language === 'bn') {
    return {
      question: q.questionBn || q.question,
      options: q.optionsBn && q.optionsBn.length === q.options.length ? q.optionsBn : q.options,
      explanation: q.explanationBn || q.explanation,
      scholarlyDifferenceNote: q.scholarlyDifferenceNoteBn || q.scholarlyDifferenceNote,
    };
  }
  if (language === 'ar') {
    return {
      question: q.questionAr || q.question,
      options: q.optionsAr && q.optionsAr.length === q.options.length ? q.optionsAr : q.options,
      explanation: q.explanationAr || q.explanation,
      scholarlyDifferenceNote: q.scholarlyDifferenceNoteAr || q.scholarlyDifferenceNote,
    };
  }
  return {
    question: q.question,
    options: q.options,
    explanation: q.explanation,
    scholarlyDifferenceNote: q.scholarlyDifferenceNote,
  };
}
