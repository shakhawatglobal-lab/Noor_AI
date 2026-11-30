import React, { useState } from 'react';
import { Award, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { CURATED_QUIZ_QUESTIONS } from '../../data/quizQuestions';
import { api } from '../../services/api';
import type {
  QuizCategory,
  QuizDifficulty,
  QuizQuestion,
} from '../../types/noor';
import { ErrorState, LoadingState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

const CATEGORIES: QuizCategory[] = [
  'Islamic History',
  'Quran',
  'Hadith',
  'Seerah',
  'Basic Islamic Knowledge',
];

const DIFFICULTIES: QuizDifficulty[] = ['Beginner', 'Intermediate', 'Scholar'];

export function QuizTool() {
  const { preferences, quizAttempts, recordQuizAttempt } = useNoor();
  const [category, setCategory] = useState<QuizCategory>('Quran');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Beginner');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const startCuratedQuiz = () => {
    setAiError(null);
    const matching = CURATED_QUIZ_QUESTIONS.filter(
      (q) => q.category === category && q.difficulty === difficulty
    );
    const fallbackCategory = CURATED_QUIZ_QUESTIONS.filter(
      (q) => q.category === category
    );
    const pool =
      matching.length >= 2
        ? matching
        : fallbackCategory.length >= 2
          ? fallbackCategory
          : CURATED_QUIZ_QUESTIONS.slice(0, 5);

    setQuestions(pool);
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
  };

  const startAiQuiz = async () => {
    setAiError(null);
    setLoadingAi(true);
    try {
      const res = await api.generateQuiz({
        category,
        difficulty,
        language: preferences.language,
      });
      setQuestions(res.questions);
      setCurrentIndex(0);
      setSelectedOption(null);
      setScore(0);
      setFinished(false);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI-assisted quiz right now.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSelectAnswer = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const currentQ = questions[currentIndex];
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    const next = currentIndex + 1;
    if (next >= questions.length) {
      setFinished(true);
      void recordQuizAttempt({
        id: `quiz-${Date.now()}`,
        category,
        difficulty,
        score,
        total: questions.length,
        isAiGenerated: Boolean(questions[0]?.isAiGenerated),
        createdAt: new Date().toISOString(),
      });
    } else {
      setCurrentIndex(next);
      setSelectedOption(null);
    }
  };

  const currentQ = questions[currentIndex];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Islamic Knowledge Quiz"
        subtitle="Curated verified questions and AI-assisted study sets with source citations"
      />

      {/* Setup Card */}
      <SurfaceCard className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
              Topic Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as QuizCategory)}
              className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
              Difficulty Level
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] min-h-[44px]">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-lg text-xs font-medium cursor-pointer ${
                    difficulty === d
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={startCuratedQuiz}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D4A38] hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
          >
            Start Verified Quiz
          </button>

          <button
            type="button"
            onClick={() => void startAiQuiz()}
            disabled={loadingAi}
            className="min-h-[44px] px-4 rounded-xl border border-[#0D4A38] dark:border-emerald-500 text-[#0D4A38] dark:text-emerald-300 hover:bg-[#EEF3EF] dark:hover:bg-[#173026] text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>Generate AI-Assisted Quiz (5 Questions)</span>
          </button>
        </div>
      </SurfaceCard>

      {loadingAi && <LoadingState message="Generating source-cited quiz via Gemini..." />}
      {aiError && <ErrorState message={aiError} onRetry={() => void startAiQuiz()} />}

      {/* Active Quiz Card */}
      {!loadingAi && questions.length > 0 && !finished && currentQ && (
        <SurfaceCard className="p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#4F635B] dark:text-[#9CB3A8]">
            <span>
              {currentQ.category} · {currentQ.difficulty}
              {currentQ.isAiGenerated ? ' · AI-Assisted' : ' · Verified Bank'}
            </span>
            <span className="font-mono-num font-semibold">
              Question {currentIndex + 1} / {questions.length} · Score {score}
            </span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            {currentQ.question}
          </h3>

          <div className="space-y-2.5">
            {currentQ.options.map((opt, idx) => {
              const answered = selectedOption !== null;
              const isCorrect = idx === currentQ.correctIndex;
              const isChosen = idx === selectedOption;

              let style =
                'border-[#DCE2DC] dark:border-[#1D352B] hover:border-[#0D4A38] dark:hover:border-emerald-500 bg-white dark:bg-[#0B1914]';
              if (answered) {
                if (isCorrect) {
                  style =
                    'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200';
                } else if (isChosen) {
                  style =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                } else {
                  style = 'border-[#E4E8E3] dark:border-[#1D352B] opacity-60';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectAnswer(idx)}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer ${style}`}
                >
                  <span>{opt}</span>
                  {answered && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                  {answered && isChosen && !isCorrect && (
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <div className="pt-4 border-t border-[#E4E8E3] dark:border-[#1D352B] space-y-3">
              <p className="text-sm text-[#243B32] dark:text-[#D1DFD8]">
                {currentQ.explanation}
              </p>
              <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
                Source: {currentQ.sourceReference}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-5 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-sm font-medium cursor-pointer"
              >
                {currentIndex + 1 >= questions.length
                  ? 'Finish Quiz'
                  : 'Next Question'}
              </button>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* Result Card */}
      {finished && (
        <SurfaceCard className="p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300 flex items-center justify-center">
            <Award className="h-6 w-6" />
          </div>
          <h3 className="font-display text-2xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            Quiz Completed
          </h3>
          <p className="font-mono-num text-3xl font-bold text-[#0D4A38] dark:text-emerald-300">
            {score} / {questions.length}
          </p>
          <p className="text-sm text-[#4F635B] dark:text-[#9CB3A8]">
            Your result has been saved to your profile history.
          </p>
          <button
            type="button"
            onClick={startCuratedQuiz}
            className="min-h-[44px] px-5 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-sm font-medium cursor-pointer"
          >
            Play Again
          </button>
        </SurfaceCard>
      )}

      {/* Past Attempts */}
      {quizAttempts.length > 0 && (
        <SurfaceCard className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            Recent Quiz History
          </h3>
          <div className="divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
            {quizAttempts.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="py-2.5 flex items-center justify-between text-xs"
              >
                <span className="text-[#243B32] dark:text-[#D1DFD8]">
                  {a.category} · {a.difficulty}
                  {a.isAiGenerated ? ' · AI' : ''}
                </span>
                <span className="font-mono-num font-semibold text-[#0D4A38] dark:text-emerald-300">
                  {a.score}/{a.total}
                </span>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
