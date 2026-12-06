import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  Info,
  Layers,
  PlayCircle,
  Scale,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { LEARNING_CATEGORIES, LEARNING_TOPICS } from '../../data/islamicLearning';
import type {
  AppLanguage,
  LearningCategoryId,
  LearningDifficulty,
  LearningTopic,
} from '../../types/noor';
import {
  applyTopicVisit,
  computeLearningStats,
  getLocalizedCategory,
  getLocalizedTopic,
  toggleTopicCompletion,
} from '../../utils/learningEngine';
import { EmptyState, SurfaceCard } from '../ui/CommonUI';

interface LearningHubViewProps {
  onLaunchQuiz: (opts: {
    categoryId?: LearningCategoryId | 'all';
    topicId?: string;
    difficulty?: LearningDifficulty | 'All';
  }) => void;
}

const UI_COPY: Record<
  AppLanguage,
  {
    overallProgress: string;
    completedOf: string;
    continueLearning: string;
    startRecommended: string;
    resumeLesson: string;
    allCategories: string;
    allLevels: string;
    beginner: string;
    intermediate: string;
    advanced: string;
    completed: string;
    inProgress: string;
    notStarted: string;
    readLesson: string;
    quizTopic: string;
    backToTopics: string;
    markComplete: string;
    markedCompleted: string;
    sectionLabel: string;
    prevSection: string;
    nextSection: string;
    keyTakeaways: string;
    primarySources: string;
    scholarlyNote: string;
    minRead: string;
    noTopicsMatch: string;
    noTopicsDesc: string;
    resetFilters: string;
    quizCategory: string;
  }
> = {
  en: {
    overallProgress: 'Curriculum Progress',
    completedOf: 'topics completed',
    continueLearning: 'Continue Learning',
    startRecommended: 'Recommended Starting Lesson',
    resumeLesson: 'Resume Lesson',
    allCategories: 'All 9 Subjects',
    allLevels: 'All Levels',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    completed: 'Completed',
    inProgress: 'In Progress',
    notStarted: 'Not Started',
    readLesson: 'Open Lesson',
    quizTopic: 'Quiz Topic',
    backToTopics: 'Back to All Topics',
    markComplete: 'Mark Lesson Complete',
    markedCompleted: 'Lesson Completed',
    sectionLabel: 'Section',
    prevSection: 'Previous Section',
    nextSection: 'Next Section',
    keyTakeaways: 'Key Verified Takeaways',
    primarySources: 'Primary Quran & Hadith Sources',
    scholarlyNote: 'Scholarly Differences & Context',
    minRead: 'min read',
    noTopicsMatch: 'No lessons match your current filter',
    noTopicsDesc: 'Reset category or difficulty filters to browse all 27 verified Islamic lessons.',
    resetFilters: 'Show All Lessons',
    quizCategory: 'Quiz Subject',
  },
  bn: {
    overallProgress: 'পাঠ্যক্রম অগ্রগতি',
    completedOf: 'টি পাঠ সম্পন্ন',
    continueLearning: 'শেখা চালিয়ে যান',
    startRecommended: 'প্রস্তাবিত প্রারম্ভিক পাঠ',
    resumeLesson: 'পাঠ শুরু করুন',
    allCategories: 'সকল ৯টি বিষয়',
    allLevels: 'সকল স্তর',
    beginner: 'প্রাথমিক',
    intermediate: 'মধ্যম',
    advanced: 'উচ্চতর',
    completed: 'সম্পন্ন',
    inProgress: 'চলমান',
    notStarted: 'শুরু হয়নি',
    readLesson: 'পাঠ পড়ুন',
    quizTopic: 'এই পাঠের কুইজ',
    backToTopics: 'সকল পাঠে ফিরুন',
    markComplete: 'পাঠ সম্পন্ন চিহ্নিত করুন',
    markedCompleted: 'পাঠ সম্পন্ন হয়েছে',
    sectionLabel: 'অংশ',
    prevSection: 'পূর্ববর্তী অংশ',
    nextSection: 'পরবর্তী অংশ',
    keyTakeaways: 'মূল যাচাইকৃত শিক্ষা',
    primarySources: 'প্রাথমিক কুরআন ও হাদীস সূত্র',
    scholarlyNote: 'আলেমদের মতভেদ ও প্রাসঙ্গিক ব্যাখ্যা',
    minRead: 'মিনিট পাঠ',
    noTopicsMatch: 'এই ফিল্টারে কোনো পাঠ পাওয়া যায়নি',
    noTopicsDesc: 'সকল ২৭টি যাচাইকৃত ইসলামিক পাঠ দেখতে ফিল্টার রিসেট করুন।',
    resetFilters: 'সকল পাঠ দেখুন',
    quizCategory: 'বিষয়ভিত্তিক কুইজ',
  },
  ar: {
    overallProgress: 'تقدم المنهج العلمي',
    completedOf: 'دروس مكتملة',
    continueLearning: 'متابعة التعلم',
    startRecommended: 'الدرس المقترح للبداية',
    resumeLesson: 'فتح الدرس',
    allCategories: 'جميع الأقسام التسعة',
    allLevels: 'جميع المستويات',
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    completed: 'مكتمل',
    inProgress: 'قيد التقدم',
    notStarted: 'لم يبدأ',
    readLesson: 'اقرأ الدرس',
    quizTopic: 'اختبار الدرس',
    backToTopics: 'العودة إلى الدروس',
    markComplete: 'تحديد الدرس كمكتمل',
    markedCompleted: 'الدرس مكتمل',
    sectionLabel: 'القسم',
    prevSection: 'القسم السابق',
    nextSection: 'القسم التالي',
    keyTakeaways: 'أهم الفوائد الموثقة',
    primarySources: 'المصادر الأساسية من القرآن والسنة',
    scholarlyNote: 'الاختلافات الفقهية والعلمية المعتبرة',
    minRead: 'دقائق للقراءة',
    noTopicsMatch: 'لا توجد دروس مطابقة للتصفية الحالية',
    noTopicsDesc: 'أعد ضبط القسم أو المستوى لاستعراض جميع الدروس السبعة والعشرين الموثقة.',
    resetFilters: 'عرض جميع الدروس',
    quizCategory: 'اختبار القسم',
  },
};

function getDifficultyLabel(difficulty: LearningDifficulty, lang: AppLanguage): string {
  const t = UI_COPY[lang];
  if (difficulty === 'Beginner') return t.beginner;
  if (difficulty === 'Intermediate') return t.intermediate;
  return t.advanced;
}

export function LearningHubView({ onLaunchQuiz }: LearningHubViewProps) {
  const { preferences, learningProgress, updateLearningProgress, quizAttempts } = useNoor();
  const lang = preferences.language;
  const copy = UI_COPY[lang];
  const isRtl = lang === 'ar';

  const [selectedCategory, setSelectedCategory] = useState<LearningCategoryId | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<LearningDifficulty | 'All'>('All');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [sectionIndex, setSectionIndex] = useState(0);

  const stats = useMemo(
    () => computeLearningStats(LEARNING_TOPICS, learningProgress, quizAttempts),
    [learningProgress, quizAttempts]
  );

  const activeTopic: LearningTopic | null = useMemo(
    () => LEARNING_TOPICS.find((t) => t.id === activeTopicId) ?? null,
    [activeTopicId]
  );

  const continueTopic: LearningTopic = useMemo(() => {
    if (learningProgress.lastTopicId) {
      const found = LEARNING_TOPICS.find((t) => t.id === learningProgress.lastTopicId);
      if (found) return found;
    }
    const firstIncomplete = LEARNING_TOPICS.find(
      (t) => !learningProgress.completedTopicIds.includes(t.id)
    );
    return firstIncomplete ?? LEARNING_TOPICS[0];
  }, [learningProgress.lastTopicId, learningProgress.completedTopicIds]);

  const filteredTopics = useMemo(() => {
    return LEARNING_TOPICS.filter((t) => {
      if (selectedCategory !== 'all' && t.categoryId !== selectedCategory) return false;
      if (selectedDifficulty !== 'All' && t.difficulty !== selectedDifficulty) return false;
      return true;
    });
  }, [selectedCategory, selectedDifficulty]);

  const openTopicReader = (topic: LearningTopic) => {
    const existing = learningProgress.topicProgress[topic.id];
    const startIdx = existing
      ? Math.max(0, Math.min(topic.sections.length - 1, existing.lastSectionIndex))
      : 0;
    setActiveTopicId(topic.id);
    setSectionIndex(startIdx);
    void updateLearningProgress((prev) => applyTopicVisit(prev, topic, startIdx));
  };

  useEffect(() => {
    if (!activeTopic) return;
    if (sectionIndex >= activeTopic.sections.length) {
      setSectionIndex(0);
    }
  }, [activeTopic, sectionIndex]);

  const handleSelectSection = (nextIdx: number) => {
    if (!activeTopic) return;
    const clamped = Math.max(0, Math.min(activeTopic.sections.length - 1, nextIdx));
    setSectionIndex(clamped);
    void updateLearningProgress((prev) => applyTopicVisit(prev, activeTopic, clamped));
  };

  // ==================== TOPIC READER VIEW ====================
  if (activeTopic) {
    const localized = getLocalizedTopic(activeTopic, lang);
    const categoryMeta = LEARNING_CATEGORIES.find((c) => c.id === activeTopic.categoryId);
    const categoryLoc = categoryMeta
      ? getLocalizedCategory(categoryMeta, lang)
      : { title: activeTopic.categoryId, subtitle: '' };
    const isCompleted = learningProgress.completedTopicIds.includes(activeTopic.id);
    const currentSection = localized.sections[sectionIndex] ?? localized.sections[0];

    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTopicId(null)}
            className="min-h-[44px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-blue-500 inline-flex items-center gap-2 cursor-pointer"
          >
            {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            <span>{copy.backToTopics}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void updateLearningProgress((prev) =>
                  toggleTopicCompletion(prev, activeTopic)
                )
              }
              className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                isCompleted
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                  : 'border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-blue-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isCompleted ? copy.markedCompleted : copy.markComplete}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onLaunchQuiz({
                  categoryId: activeTopic.categoryId,
                  topicId: activeTopic.id,
                  difficulty: activeTopic.difficulty,
                })
              }
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
              <span>{copy.quizTopic}</span>
            </button>
          </div>
        </div>

        <SurfaceCard accent="royal" className="p-4 sm:p-7 space-y-6">
          <div className="space-y-2 pb-5 border-b border-sky-200/70 dark:border-sky-400/15">
            <p className="text-xs font-semibold text-blue-700 dark:text-sky-300 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{categoryLoc.title}</span>
              <span aria-hidden="true">·</span>
              <span>{getDifficultyLabel(activeTopic.difficulty, lang)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {activeTopic.estimatedMinutes} {copy.minRead}
              </span>
            </p>
            <h2
              className={`font-display text-2xl sm:text-3xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
              }`}
            >
              {localized.title}
            </h2>
            <p
              className={`text-sm leading-relaxed text-[#496584] dark:text-[#98B4D4] ${
                lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
              }`}
            >
              {localized.summary}
            </p>
          </div>

          {/* Section Stepper */}
          {localized.sections.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {localized.sections.map((sec, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectSection(idx)}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      idx === sectionIndex
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                        : 'bg-sky-50/75 dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
                    }`}
                  >
                    <span className="font-mono-num">{idx + 1}.</span> {sec.heading}
                  </button>
                ))}
              </div>
              <span className="font-mono-num text-xs text-[#5C7896] dark:text-[#86A4C4]">
                {copy.sectionLabel} {sectionIndex + 1} / {localized.sections.length}
              </span>
            </div>
          )}

          {/* Active Section Content */}
          {currentSection && (
            <div className="space-y-4">
              <h3
                className={`text-lg font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                  lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                }`}
              >
                {currentSection.heading}
              </h3>
              <p
                className={`text-sm sm:text-[15px] leading-relaxed text-[#1A3554] dark:text-[#DCEBFA] ${
                  lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                }`}
              >
                {currentSection.body}
              </p>

              {currentSection.arabicQuote && (
                <div className="rounded-2xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#09152B] p-4 sm:p-5 space-y-2">
                  <p
                    dir="rtl"
                    className="font-arabic text-xl sm:text-2xl leading-loose text-right text-[#0C1E38] dark:text-[#F0F7FF]"
                  >
                    {currentSection.arabicQuote}
                  </p>
                  {currentSection.quoteSource && (
                    <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                      {currentSection.quoteSource}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Section Navigation Controls */}
          {localized.sections.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={sectionIndex === 0}
                onClick={() => handleSelectSection(sectionIndex - 1)}
                className="min-h-[44px] px-4 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                <span>{copy.prevSection}</span>
              </button>
              <button
                type="button"
                disabled={sectionIndex >= localized.sections.length - 1}
                onClick={() => handleSelectSection(sectionIndex + 1)}
                className="min-h-[44px] px-4 rounded-xl bg-sky-100/80 dark:bg-sky-950/45 text-blue-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <span>{copy.nextSection}</span>
                {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>
          )}

          {/* Key Takeaways */}
          <div className="pt-5 border-t border-sky-200/70 dark:border-sky-400/15 space-y-2.5">
            <h4 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.keyTakeaways}
            </h4>
            <ul className="space-y-2">
              {localized.keyTakeaways.map((point, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-2.5 text-sm text-[#1A3554] dark:text-[#DCEBFA] ${
                    lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Scholarly Difference of Opinion */}
          {localized.scholarlyDifferenceNote && (
            <div className="rounded-2xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5" />
                <span>{copy.scholarlyNote}</span>
              </p>
              <p
                className={`text-xs sm:text-sm leading-relaxed text-amber-950/90 dark:text-amber-100/90 ${
                  lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                }`}
              >
                {localized.scholarlyDifferenceNote}
              </p>
            </div>
          )}

          {/* Primary Sources */}
          <div className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 space-y-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4] inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5" />
              <span>{copy.primarySources}</span>
            </p>
            <p className="text-xs font-medium text-blue-700 dark:text-sky-300 leading-relaxed">
              {activeTopic.primarySources.join(' · ')}
            </p>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  // ==================== CURRICULUM OVERVIEW VIEW ====================
  const continueLocalized = getLocalizedTopic(continueTopic, lang);
  const continueMeta = LEARNING_CATEGORIES.find((c) => c.id === continueTopic.categoryId);
  const continueCategoryTitle = continueMeta
    ? getLocalizedCategory(continueMeta, lang).title
    : continueTopic.categoryId;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Progress & Continue Learning Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SurfaceCard accent="royal" className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                {copy.overallProgress}
              </p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {stats.completedTopicsCount} / {stats.totalTopics}
                <span className="ml-2 text-xs font-normal text-[#496584] dark:text-[#98B4D4]">
                  {copy.completedOf}
                </span>
              </p>
            </div>
            <span className="font-mono-num text-lg font-bold text-indigo-700 dark:text-sky-300">
              {stats.completionPct}%
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-sky-100/80 dark:bg-[#09152B] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 transition-all"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>
        </SurfaceCard>

        <SurfaceCard accent="royal" className="lg:col-span-7 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-indigo-700 dark:text-sky-300 inline-flex items-center gap-1.5">
              <PlayCircle className="h-3.5 w-3.5" />
              <span>
                {learningProgress.lastTopicId ? copy.continueLearning : copy.startRecommended}
              </span>
            </p>
            <h3
              className={`font-display text-lg font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate ${
                lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
              }`}
            >
              {continueLocalized.title}
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              {continueCategoryTitle} · {getDifficultyLabel(continueTopic.difficulty, lang)} ·{' '}
              <span className="font-mono-num">
                {continueTopic.estimatedMinutes} {copy.minRead}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => openTopicReader(continueTopic)}
            className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-sm font-semibold shrink-0 cursor-pointer"
          >
            {copy.resumeLesson}
          </button>
        </SurfaceCard>
      </div>

      {/* Category Grid (All 9 Categories + All Filter) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 self-start cursor-pointer transition-all ${
              selectedCategory === 'all'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                : 'border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF]'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{copy.allCategories}</span>
            <span className="font-mono-num opacity-85">({LEARNING_TOPICS.length})</span>
          </button>

          {/* Difficulty Filter */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15">
            {(
              [
                { id: 'All', label: copy.allLevels },
                { id: 'Beginner', label: copy.beginner },
                { id: 'Intermediate', label: copy.intermediate },
                { id: 'Advanced', label: copy.advanced },
              ] as const
            ).map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setSelectedDifficulty(lvl.id)}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  selectedDifficulty === lvl.id
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4]'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {LEARNING_CATEGORIES.map((cat) => {
            const loc = getLocalizedCategory(cat, lang);
            const catStat = stats.categoryStats[cat.id] ?? { total: 3, completed: 0, percentage: 0 };
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(active ? 'all' : cat.id)}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-blue-500 dark:border-sky-400 bg-sky-50/90 dark:bg-sky-950/35 shadow-sm'
                    : 'border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] hover:border-blue-400 dark:hover:border-sky-400'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3
                    className={`text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                      lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                    }`}
                  >
                    {loc.title}
                  </h3>
                  <span className="font-mono-num text-xs font-semibold text-blue-700 dark:text-sky-300 shrink-0">
                    {catStat.completed}/{catStat.total}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs text-[#496584] dark:text-[#98B4D4] line-clamp-2 ${
                    lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                  }`}
                >
                  {loc.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtered Topic Cards */}
      {filteredTopics.length === 0 ? (
        <EmptyState
          title={copy.noTopicsMatch}
          description={copy.noTopicsDesc}
          action={
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedDifficulty('All');
              }}
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
            >
              {copy.resetFilters}
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {selectedCategory !== 'all' && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                {
                  getLocalizedCategory(
                    LEARNING_CATEGORIES.find((c) => c.id === selectedCategory)!,
                    lang
                  ).title
                }
              </span>
              <button
                type="button"
                onClick={() =>
                  onLaunchQuiz({
                    categoryId: selectedCategory,
                    difficulty: selectedDifficulty,
                  })
                }
                className="min-h-[38px] px-3.5 rounded-xl border border-blue-400/60 dark:border-sky-400/30 text-xs font-semibold text-blue-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{copy.quizCategory}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTopics.map((topic) => {
              const loc = getLocalizedTopic(topic, lang);
              const catMeta = LEARNING_CATEGORIES.find((c) => c.id === topic.categoryId);
              const catTitle = catMeta
                ? getLocalizedCategory(catMeta, lang).title
                : topic.categoryId;
              const prog = learningProgress.topicProgress[topic.id];
              const isCompleted = learningProgress.completedTopicIds.includes(topic.id);
              const isInProgress = !isCompleted && prog?.status === 'in_progress';

              return (
                <SurfaceCard
                  key={topic.id}
                  accent="royal"
                  className="p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#496584] dark:text-[#98B4D4]">
                        {catTitle} · {getDifficultyLabel(topic.difficulty, lang)} ·{' '}
                        <span className="font-mono-num">
                          {topic.estimatedMinutes} {copy.minRead}
                        </span>
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          isCompleted
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : isInProgress
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-[#5C7896] dark:text-[#86A4C4]'
                        }`}
                      >
                        {isCompleted
                          ? copy.completed
                          : isInProgress
                            ? copy.inProgress
                            : copy.notStarted}
                      </span>
                    </div>

                    <h3
                      className={`font-display text-lg font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                        lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                      }`}
                    >
                      {loc.title}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed text-[#496584] dark:text-[#98B4D4] ${
                        lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                      }`}
                    >
                      {loc.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-sky-200/65 dark:border-sky-400/15 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openTopicReader(topic)}
                      className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{copy.readLesson}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onLaunchQuiz({
                          categoryId: topic.categoryId,
                          topicId: topic.id,
                          difficulty: topic.difficulty,
                        })
                      }
                      className="min-h-[42px] px-3.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] hover:border-blue-400 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>{copy.quizTopic}</span>
                    </button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
