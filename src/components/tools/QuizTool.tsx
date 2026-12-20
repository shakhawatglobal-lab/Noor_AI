import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Scale,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { LEARNING_CATEGORIES, LEARNING_TOPICS } from '../../data/islamicLearning';
import { CURATED_QUIZ_QUESTIONS } from '../../data/quizQuestions';
import type {
  AppLanguage,
  LearningCategoryId,
  LearningDifficulty,
  QuizQuestion,
  QuizQuestionType,
} from '../../types/noor';
import {
  computeLearningStats,
  evaluateQuizAnswers,
  getLocalizedCategory,
  getLocalizedQuizQuestion,
  getLocalizedTopic,
  selectQuizQuestions,
} from '../../utils/learningEngine';
import { EmptyState, FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';
import { LearningHubView } from './LearningHubView';

type HubTab = 'learn' | 'quiz' | 'progress';

const UI_COPY: Record<
  AppLanguage,
  {
    hubTitle: string;
    hubSubtitle: string;
    tabLearn: string;
    tabQuiz: string;
    tabProgress: string;
    subjectCategory: string;
    allSubjects: string;
    specificTopic: string;
    allTopicsInSubject: string;
    difficulty: string;
    allLevels: string;
    beginner: string;
    intermediate: string;
    advanced: string;
    questionFormat: string;
    allFormats: string;
    mcqOnly: string;
    booleanOnly: string;
    questionCount: string;
    allQuestions: string;
    randomizeLabel: string;
    startQuiz: string;
    matchingCountLabel: string;
    broadenedNote: string;
    verifiedSourceLabel: string;
    questionWord: string;
    answeredWord: string;
    scoreWord: string;
    prevQuestion: string;
    nextQuestion: string;
    finishQuiz: string;
    backToSetup: string;
    sourceLabel: string;
    scholarlyNote: string;
    correctFeedback: string;
    incorrectFeedback: string;
    completedTitle: string;
    savedNote: string;
    correctLabel: string;
    incorrectLabel: string;
    unansweredLabel: string;
    accuracyLabel: string;
    retrySameSet: string;
    newRandomQuiz: string;
    returnToHub: string;
    reviewAnswers: string;
    yourAnswer: string;
    correctAnswer: string;
    notAnswered: string;
    topicsDone: string;
    lessonsActive: string;
    quizzesDone: string;
    avgScore: string;
    categoryBreakdown: string;
    recentHistory: string;
    noHistory: string;
    noHistoryDesc: string;
    studyBtn: string;
    quizBtn: string;
    trueFalseBadge: string;
    mcqBadge: string;
  }
> = {
  en: {
    hubTitle: 'Islamic Learning & Knowledge Hub',
    hubSubtitle:
      'Structured Quran & Hadith curriculum across 9 subjects with source-verified quizzes and persistent progress',
    tabLearn: 'Learning Hub',
    tabQuiz: 'Interactive Quiz',
    tabProgress: 'Progress & History',
    subjectCategory: 'Subject Category',
    allSubjects: 'All 9 Subjects (Mixed)',
    specificTopic: 'Lesson Focus (Optional)',
    allTopicsInSubject: 'All Lessons in Selected Subject',
    difficulty: 'Difficulty Level',
    allLevels: 'All Levels',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    questionFormat: 'Question Type',
    allFormats: 'MCQ + True / False',
    mcqOnly: 'Multiple Choice',
    booleanOnly: 'True / False',
    questionCount: 'Questions Per Quiz',
    allQuestions: 'All',
    randomizeLabel: 'Randomize question order',
    startQuiz: 'Start Verified Quiz',
    matchingCountLabel: 'verified questions available for this selection',
    broadenedNote:
      'Exact difficulty filter had no matches for this lesson, so verified questions from adjacent levels in the same subject are included.',
    verifiedSourceLabel: 'Verified Quran & Hadith Bank',
    questionWord: 'Question',
    answeredWord: 'Answered',
    scoreWord: 'Score',
    prevQuestion: 'Previous',
    nextQuestion: 'Next Question',
    finishQuiz: 'Finish & View Summary',
    backToSetup: 'Exit to Quiz Setup',
    sourceLabel: 'Primary Source',
    scholarlyNote: 'Scholarly Context & Differences',
    correctFeedback: 'Correct answer',
    incorrectFeedback: 'Incorrect answer',
    completedTitle: 'Quiz Completed',
    savedNote: 'Your score and breakdown have been saved to your local SQLite history.',
    correctLabel: 'Correct',
    incorrectLabel: 'Incorrect',
    unansweredLabel: 'Unanswered',
    accuracyLabel: 'Accuracy',
    retrySameSet: 'Retry Same Questions',
    newRandomQuiz: 'New Randomized Quiz',
    returnToHub: 'Browse Learning Hub',
    reviewAnswers: 'Question-by-Question Review',
    yourAnswer: 'Your answer',
    correctAnswer: 'Correct answer',
    notAnswered: 'Not answered',
    topicsDone: 'Lessons Completed',
    lessonsActive: 'Lessons In Progress',
    quizzesDone: 'Quizzes Completed',
    avgScore: 'Average Quiz Accuracy',
    categoryBreakdown: 'Progress Across All 9 Islamic Subjects',
    recentHistory: 'Quiz Attempt History',
    noHistory: 'No quiz attempts recorded yet',
    noHistoryDesc: 'Complete any verified quiz to track your accuracy and category mastery.',
    studyBtn: 'Study',
    quizBtn: 'Quiz',
    trueFalseBadge: 'True / False',
    mcqBadge: 'Multiple Choice',
  },
  bn: {
    hubTitle: 'ইসলামিক শিক্ষা ও কুইজ কেন্দ্র',
    hubSubtitle:
      'কুরআন ও হাদীস-ভিত্তিক ৯টি বিষয়ের পাঠ্যক্রম, যাচাইকৃত কুইজ এবং স্থায়ী অগ্রগতি সংরক্ষণ',
    tabLearn: 'শিক্ষা কেন্দ্র',
    tabQuiz: 'ইন্টারেক্টিভ কুইজ',
    tabProgress: 'অগ্রগতি ও ইতিহাস',
    subjectCategory: 'বিষয় নির্বাচন',
    allSubjects: 'সকল ৯টি বিষয় (মিশ্র)',
    specificTopic: 'নির্দিষ্ট পাঠ (ঐচ্ছিক)',
    allTopicsInSubject: 'নির্বাচিত বিষয়ের সকল পাঠ',
    difficulty: 'কঠিনতার স্তর',
    allLevels: 'সকল স্তর',
    beginner: 'প্রাথমিক',
    intermediate: 'মধ্যম',
    advanced: 'উচ্চতর',
    questionFormat: 'প্রশ্নের ধরন',
    allFormats: 'বহুনির্বাচনী ও সত্য/মিথ্যা',
    mcqOnly: 'বহুনির্বাচনী (MCQ)',
    booleanOnly: 'সত্য / মিথ্যা',
    questionCount: 'প্রশ্ন সংখ্যা',
    allQuestions: 'সবগুলো',
    randomizeLabel: 'প্রশ্নের ক্রম এলোমেলো (Randomize) করুন',
    startQuiz: 'যাচাইকৃত কুইজ শুরু করুন',
    matchingCountLabel: 'টি যাচাইকৃত প্রশ্ন এই নির্বাচনে পাওয়া গেছে',
    broadenedNote:
      'নির্বাচিত স্তরে সরাসরি প্রশ্ন না থাকায় একই বিষয়ের অন্যান্য স্তরের যাচাইকৃত প্রশ্ন অন্তর্ভুক্ত করা হয়েছে।',
    verifiedSourceLabel: 'যাচাইকৃত কুরআন ও হাদীস প্রশ্নভান্ডার',
    questionWord: 'প্রশ্ন',
    answeredWord: 'উত্তর দেওয়া',
    scoreWord: 'স্কোর',
    prevQuestion: 'পূর্ববর্তী',
    nextQuestion: 'পরবর্তী প্রশ্ন',
    finishQuiz: 'সমাপ্ত করুন ও ফলাফল দেখুন',
    backToSetup: 'কুইজ সেটআপে ফিরুন',
    sourceLabel: 'মূল সূত্র',
    scholarlyNote: 'আলেমদের মতভেদ ও প্রাসঙ্গিক টীকা',
    correctFeedback: 'সঠিক উত্তর',
    incorrectFeedback: 'ভুল উত্তর',
    completedTitle: 'কুইজ সম্পন্ন হয়েছে',
    savedNote: 'আপনার ফলাফল ও বিশ্লেষণ লোকাল ডাটাবেসে সংরক্ষিত হয়েছে।',
    correctLabel: 'সঠিক',
    incorrectLabel: 'ভুল',
    unansweredLabel: 'অনুত্তরিত',
    accuracyLabel: 'নির্ভুলতা',
    retrySameSet: 'একই প্রশ্নে আবার চেষ্টা করুন',
    newRandomQuiz: 'নতুন এলোমেলো কুইজ',
    returnToHub: 'শিক্ষা কেন্দ্রে ফিরুন',
    reviewAnswers: 'প্রশ্নভিত্তিক পূর্ণ পর্যালোচনা',
    yourAnswer: 'আপনার উত্তর',
    correctAnswer: 'সঠিক উত্তর',
    notAnswered: 'উত্তর দেওয়া হয়নি',
    topicsDone: 'সম্পন্ন পাঠ',
    lessonsActive: 'চলমান পাঠ',
    quizzesDone: 'সম্পন্ন কুইজ',
    avgScore: 'গড় কুইজ নির্ভুলতা',
    categoryBreakdown: '৯টি ইসলামিক বিষয়ের অগ্রগতি',
    recentHistory: 'কুইজের ইতিহাস',
    noHistory: 'এখনো কোনো কুইজের রেকর্ড নেই',
    noHistoryDesc: 'আপনার অগ্রগতি ও দক্ষতা দেখতে যেকোনো যাচাইকৃত কুইজে অংশ নিন।',
    studyBtn: 'পাঠ পড়ুন',
    quizBtn: 'কুইজ',
    trueFalseBadge: 'সত্য / মিথ্যা',
    mcqBadge: 'বহুনির্বাচনী',
  },
  ar: {
    hubTitle: 'مركز التعلم والمعرفة الإسلامية',
    hubSubtitle:
      'منهج علمي موثق في ٩ علوم إسلامية مع اختبارات معتمدة بالمصادر وحفظ مستمر للتقدم',
    tabLearn: 'مركز التعلم',
    tabQuiz: 'الاختبار التفاعلي',
    tabProgress: 'التقدم والسجل',
    subjectCategory: 'القسم العلمي',
    allSubjects: 'جميع الأقسام التسعة (متنوع)',
    specificTopic: 'درس محدد (اختياري)',
    allTopicsInSubject: 'جميع دروس القسم المختار',
    difficulty: 'مستوى الصعوبة',
    allLevels: 'جميع المستويات',
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    questionFormat: 'نوع الأسئلة',
    allFormats: 'اختيار من متعدد + صح/خطأ',
    mcqOnly: 'اختيار من متعدد',
    booleanOnly: 'صح أو خطأ',
    questionCount: 'عدد الأسئلة',
    allQuestions: 'الكل',
    randomizeLabel: 'ترتيب الأسئلة عشوائياً',
    startQuiz: 'ابدأ الاختبار الموثق',
    matchingCountLabel: 'سؤالاً موثقاً متاحاً لهذا الاختيار',
    broadenedNote:
      'تم توسيع الاختيار ليشمل أسئلة موثقة من مستويات مجاورة في نفس القسم.',
    verifiedSourceLabel: 'بنك أسئلة موثق من القرآن والسنة',
    questionWord: 'السؤال',
    answeredWord: 'المجاب عنه',
    scoreWord: 'النتيجة',
    prevQuestion: 'السابق',
    nextQuestion: 'السؤال التالي',
    finishQuiz: 'إنهاء وعرض النتيجة',
    backToSetup: 'العودة لإعداد الاختبار',
    sourceLabel: 'المصدر الموثق',
    scholarlyNote: 'السياق العلمي والاختلاف المعتبر',
    correctFeedback: 'إجابة صحيحة',
    incorrectFeedback: 'إجابة غير صحيحة',
    completedTitle: 'تم إكمال الاختبار',
    savedNote: 'تم حفظ نتيجتك وتفاصيل الإجابات في السجل المحلي.',
    correctLabel: 'صحيحة',
    incorrectLabel: 'خاطئة',
    unansweredLabel: 'غير مجاب',
    accuracyLabel: 'نسبة الدقة',
    retrySameSet: 'إعادة نفس الأسئلة',
    newRandomQuiz: 'اختبار عشوائي جديد',
    returnToHub: 'تصفح مركز التعلم',
    reviewAnswers: 'مراجعة الأسئلة والإجابات',
    yourAnswer: 'إجابتك',
    correctAnswer: 'الإجابة الصحيحة',
    notAnswered: 'لم يُجب عنه',
    topicsDone: 'الدروس المكتملة',
    lessonsActive: 'دروس قيد الدراسة',
    quizzesDone: 'الاختبارات المكتملة',
    avgScore: 'متوسط الدقة في الاختبارات',
    categoryBreakdown: 'التقدم في الأقسام العلمية التسعة',
    recentHistory: 'سجل الاختبارات السابقة',
    noHistory: 'لا توجد محاولات اختبار مسجلة بعد',
    noHistoryDesc: 'أكمل أي اختبار موثق لمتابعة دقتك وتقدمك العلمي.',
    studyBtn: 'دراسة',
    quizBtn: 'اختبار',
    trueFalseBadge: 'صح / خطأ',
    mcqBadge: 'اختيار من متعدد',
  },
};

function getDifficultyLabel(level: string, lang: AppLanguage): string {
  const t = UI_COPY[lang];
  if (level === 'Beginner') return t.beginner;
  if (level === 'Intermediate') return t.intermediate;
  if (level === 'Advanced') return t.advanced;
  return t.allLevels;
}

export function QuizTool() {
  const {
    preferences,
    quizAttempts,
    recordQuizAttempt,
    learningProgress,
  } = useNoor();
  const lang = preferences.language;
  const copy = UI_COPY[lang];
  const isRtl = lang === 'ar';

  const [activeTab, setActiveTab] = useState<HubTab>('learn');

  // Quiz setup state
  const [categoryId, setCategoryId] = useState<LearningCategoryId | 'all'>('all');
  const [topicId, setTopicId] = useState<string>('');
  const [difficulty, setDifficulty] = useState<LearningDifficulty | 'All'>('All');
  const [questionType, setQuestionType] = useState<QuizQuestionType | 'all'>('all');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [randomizeOrder, setRandomizeOrder] = useState<boolean>(true);

  // Active quiz session state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [usedBroadenedPool, setUsedBroadenedPool] = useState(false);
  const attemptRecordedRef = useRef(false);

  const topicsForSelectedCategory = useMemo(() => {
    if (categoryId === 'all') return [];
    return LEARNING_TOPICS.filter((t) => t.categoryId === categoryId);
  }, [categoryId]);

  const previewSelection = useMemo(
    () =>
      selectQuizQuestions({
        questions: CURATED_QUIZ_QUESTIONS,
        categoryId,
        topicId: topicId || undefined,
        difficulty,
        questionType,
        randomize: false,
        limit: 0,
      }),
    [categoryId, topicId, difficulty, questionType]
  );

  const evaluation = useMemo(
    () => evaluateQuizAnswers(questions, answersByQuestionId),
    [questions, answersByQuestionId]
  );

  const stats = useMemo(
    () => computeLearningStats(LEARNING_TOPICS, learningProgress, quizAttempts),
    [learningProgress, quizAttempts]
  );

  const startQuiz = (opts?: {
    overrideCategoryId?: LearningCategoryId | 'all';
    overrideTopicId?: string;
    overrideDifficulty?: LearningDifficulty | 'All';
    overrideType?: QuizQuestionType | 'all';
  }) => {
    const nextCat = opts?.overrideCategoryId ?? categoryId;
    const nextTopic = opts?.overrideTopicId !== undefined ? opts.overrideTopicId : topicId;
    const nextDiff = opts?.overrideDifficulty ?? difficulty;
    const nextType = opts?.overrideType ?? questionType;

    const { selected, usedFallbackPool } = selectQuizQuestions({
      questions: CURATED_QUIZ_QUESTIONS,
      categoryId: nextCat,
      topicId: nextTopic || undefined,
      difficulty: nextDiff,
      questionType: nextType,
      randomize: randomizeOrder,
      limit: questionCount,
    });

    setQuestions(selected);
    setCurrentIndex(0);
    setAnswersByQuestionId({});
    setFinished(false);
    setUsedBroadenedPool(usedFallbackPool);
    attemptRecordedRef.current = false;
  };

  const launchQuizFromHub = (opts: {
    categoryId?: LearningCategoryId | 'all';
    topicId?: string;
    difficulty?: LearningDifficulty | 'All';
  }) => {
    const nextCat = opts.categoryId ?? 'all';
    const nextTopic = opts.topicId ?? '';
    const nextDiff = opts.difficulty ?? 'All';
    setCategoryId(nextCat);
    setTopicId(nextTopic);
    setDifficulty(nextDiff);
    setQuestionType('all');
    setActiveTab('quiz');
    startQuiz({
      overrideCategoryId: nextCat,
      overrideTopicId: nextTopic,
      overrideDifficulty: nextDiff,
      overrideType: 'all',
    });
  };

  const retrySameQuestions = () => {
    setAnswersByQuestionId({});
    setCurrentIndex(0);
    setFinished(false);
    attemptRecordedRef.current = false;
  };

  const resetQuizSession = () => {
    setQuestions([]);
    setAnswersByQuestionId({});
    setCurrentIndex(0);
    setFinished(false);
    setUsedBroadenedPool(false);
    attemptRecordedRef.current = false;
  };

  const handleSelectAnswer = (questionId: string, optionIdx: number) => {
    setAnswersByQuestionId((prev) => {
      if (prev[questionId] !== undefined) return prev;
      return { ...prev, [questionId]: optionIdx };
    });
  };

  const handleFinishQuiz = () => {
    setFinished(true);
    if (attemptRecordedRef.current || questions.length === 0) return;
    attemptRecordedRef.current = true;

    const summary = evaluateQuizAnswers(questions, answersByQuestionId);
    const catMeta =
      categoryId !== 'all'
        ? LEARNING_CATEGORIES.find((c) => c.id === categoryId)
        : undefined;
    const topicMeta = topicId ? LEARNING_TOPICS.find((t) => t.id === topicId) : undefined;

    void recordQuizAttempt({
      id: `quiz-${Date.now()}`,
      category: catMeta ? catMeta.titleEn : 'All Islamic Subjects',
      categoryId,
      topicId: topicId || undefined,
      topicTitle: topicMeta ? topicMeta.titleEn : undefined,
      difficulty,
      score: summary.score,
      total: summary.total,
      correctCount: summary.correctCount,
      incorrectCount: summary.incorrectCount,
      isAiGenerated: false,
      createdAt: new Date().toISOString(),
    });
  };

  const currentQ = questions[currentIndex];

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      <FeatureHeroBanner
        accent="turquoise"
        compact
        arabicTitle="مركز التعلم والاختبارات"
        title={copy.hubTitle}
        subtitle={copy.hubSubtitle}
        icon={<HelpCircle className="h-5 w-5" />}
      />

      {/* Top Segmented Navigation Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-sky-100/75 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20">
        {(
          [
            { id: 'learn', label: copy.tabLearn, icon: BookOpen },
            { id: 'quiz', label: copy.tabQuiz, icon: HelpCircle },
            { id: 'progress', label: copy.tabProgress, icon: BarChart3 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-sm leading-tight font-semibold inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-center cursor-pointer transition-all ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: STRUCTURED ISLAMIC LEARNING HUB */}
      {activeTab === 'learn' && <LearningHubView onLaunchQuiz={launchQuizFromHub} />}

      {/* TAB 2: INTERACTIVE VERIFIED QUIZ SYSTEM */}
      {activeTab === 'quiz' && (
        <div className="space-y-6">
          {/* Setup Card */}
          {questions.length === 0 && (
            <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                <span className="font-semibold text-blue-700 dark:text-sky-300">
                  {copy.verifiedSourceLabel}
                </span>
                <span className="font-mono-num">
                  {previewSelection.selected.length} {copy.matchingCountLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                    {copy.subjectCategory}
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      const nextCat = e.target.value as LearningCategoryId | 'all';
                      setCategoryId(nextCat);
                      setTopicId('');
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
                  >
                    <option value="all">{copy.allSubjects}</option>
                    {LEARNING_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getLocalizedCategory(c, lang).title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                    {copy.specificTopic}
                  </label>
                  <select
                    value={topicId}
                    disabled={categoryId === 'all'}
                    onChange={(e) => setTopicId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF] disabled:opacity-50"
                  >
                    <option value="">{copy.allTopicsInSubject}</option>
                    {topicsForSelectedCategory.map((t) => (
                      <option key={t.id} value={t.id}>
                        {getLocalizedTopic(t, lang).title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                    {copy.difficulty}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B]">
                    {(
                      [
                        { id: 'All', label: copy.allLevels },
                        { id: 'Beginner', label: copy.beginner },
                        { id: 'Intermediate', label: copy.intermediate },
                        { id: 'Advanced', label: copy.advanced },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          difficulty === d.id
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                            : 'text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                    {copy.questionFormat}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B]">
                    {(
                      [
                        { id: 'all', label: copy.allFormats },
                        { id: 'mcq', label: copy.mcqOnly },
                        { id: 'boolean', label: copy.booleanOnly },
                      ] as const
                    ).map((ft) => (
                      <button
                        key={ft.id}
                        type="button"
                        onClick={() => setQuestionType(ft.id)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          questionType === ft.id
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                            : 'text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {ft.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-sky-200/70 dark:border-sky-400/15">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                      {copy.questionCount}:
                    </span>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B]">
                      {[5, 10, 0].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setQuestionCount(cnt)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold font-mono-num cursor-pointer transition-all ${
                            questionCount === cnt
                              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                              : 'text-[#496584] dark:text-[#98B4D4]'
                          }`}
                        >
                          {cnt === 0 ? copy.allQuestions : cnt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRandomizeOrder((v) => !v)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                      randomizeOrder
                        ? 'border-blue-500 dark:border-sky-400 bg-sky-50/90 dark:bg-sky-950/40 text-blue-700 dark:text-sky-300'
                        : 'border-sky-200/80 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>{copy.randomizeLabel}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={previewSelection.selected.length === 0}
                  onClick={() => startQuiz()}
                  className="noor-btn-3d min-h-[44px] px-5 rounded-xl text-white text-sm font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {copy.startQuiz}
                </button>
              </div>
            </SurfaceCard>
          )}

          {/* Active Question Card */}
          {questions.length > 0 && !finished && currentQ && (() => {
            const locQ = getLocalizedQuizQuestion(currentQ, lang);
            const selectedIdx = answersByQuestionId[currentQ.id];
            const isAnswered = selectedIdx !== undefined;
            const catMeta = currentQ.categoryId
              ? LEARNING_CATEGORIES.find((c) => c.id === currentQ.categoryId)
              : undefined;
            const catLabel = catMeta
              ? getLocalizedCategory(catMeta, lang).title
              : currentQ.category;
            const answeredCount = evaluation.correctCount + evaluation.incorrectCount;

            return (
              <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                  <span>
                    {catLabel} · {getDifficultyLabel(currentQ.difficulty, lang)} ·{' '}
                    {(currentQ.type ?? 'mcq') === 'boolean'
                      ? copy.trueFalseBadge
                      : copy.mcqBadge}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {copy.questionWord} {currentIndex + 1}/{questions.length} ·{' '}
                      {copy.answeredWord} {answeredCount}/{questions.length} ·{' '}
                      {copy.scoreWord} {evaluation.score}
                    </span>
                    <button
                      type="button"
                      onClick={resetQuizSession}
                      className="text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                    >
                      {copy.backToSetup}
                    </button>
                  </div>
                </div>

                {usedBroadenedPool && (
                  <p className="text-xs text-amber-800 dark:text-amber-200 rounded-xl border border-amber-300/60 dark:border-amber-700/40 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2">
                    {copy.broadenedNote}
                  </p>
                )}

                {/* Question Step Indicators */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {questions.map((q, idx) => {
                    const ans = answersByQuestionId[q.id];
                    const hasAns = ans !== undefined;
                    const wasRight = hasAns && ans === q.correctIndex;
                    const isCurrent = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        aria-label={`${copy.questionWord} ${idx + 1}`}
                        className={`min-h-[36px] min-w-[36px] px-2 rounded-lg font-mono-num text-xs font-semibold border cursor-pointer transition-all ${
                          isCurrent
                            ? 'border-transparent bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                            : hasAns
                              ? wasRight
                                ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-200'
                                : 'border-rose-400/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200'
                              : 'border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <h3
                  className={`font-display text-lg sm:text-xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                    lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                  }`}
                >
                  {locQ.question}
                </h3>

                <div
                  className={`grid gap-2.5 ${
                    (currentQ.type ?? 'mcq') === 'boolean'
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  {locQ.options.map((opt, idx) => {
                    const isCorrect = idx === currentQ.correctIndex;
                    const isChosen = idx === selectedIdx;

                    let style =
                      'border-sky-200/80 dark:border-sky-400/20 hover:border-blue-500 dark:hover:border-sky-400 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF]';
                    if (isAnswered) {
                      if (isCorrect) {
                        style =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-900 dark:text-emerald-200';
                      } else if (isChosen) {
                        style =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                      } else {
                        style = 'border-sky-200/60 dark:border-sky-400/15 opacity-60 text-[#496584] dark:text-[#98B4D4]';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectAnswer(currentQ.id, idx)}
                        className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-start text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                        } ${style}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && isCorrect && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        )}
                        {isAnswered && isChosen && !isCorrect && (
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Immediate Answer Feedback, Explanation, Source & Scholarly Note */}
                {isAnswered && (
                  <div className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 space-y-3">
                    <p
                      className={`text-xs font-semibold ${
                        selectedIdx === currentQ.correctIndex
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {selectedIdx === currentQ.correctIndex
                        ? copy.correctFeedback
                        : copy.incorrectFeedback}
                    </p>
                    <p
                      className={`text-sm leading-relaxed text-[#1A3554] dark:text-[#DCEBFA] ${
                        lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                      }`}
                    >
                      {locQ.explanation}
                    </p>
                    <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                      {copy.sourceLabel}: {currentQ.sourceReference}
                    </p>
                    {locQ.scholarlyDifferenceNote && (
                      <div className="rounded-xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-1">
                        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                          <Scale className="h-3.5 w-3.5" />
                          <span>{copy.scholarlyNote}</span>
                        </p>
                        <p
                          className={`text-xs leading-relaxed text-amber-950/90 dark:text-amber-100/90 ${
                            lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                          }`}
                        >
                          {locQ.scholarlyDifferenceNote}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Navigation Controls */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[44px] px-4 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  >
                    {isRtl ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronLeft className="h-4 w-4" />
                    )}
                    <span>{copy.prevQuestion}</span>
                  </button>

                  {currentIndex + 1 < questions.length ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                      }
                      className="noor-btn-3d min-h-[44px] px-5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{copy.nextQuestion}</span>
                      {isRtl ? (
                        <ChevronLeft className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinishQuiz}
                      className="noor-btn-3d min-h-[44px] px-5 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      {copy.finishQuiz}
                    </button>
                  )}
                </div>
              </SurfaceCard>
            );
          })()}

          {/* Quiz Completion Summary & Full Review */}
          {questions.length > 0 && finished && (
            <div className="space-y-6">
              <SurfaceCard accent="royal" className="p-4 sm:p-8 text-center space-y-5">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/25 flex items-center justify-center">
                  <Award className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-2xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                    {copy.completedTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#496584] dark:text-[#98B4D4]">
                    {copy.savedNote}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-left">
                  <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#09152B] p-3.5">
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                      {copy.accuracyLabel}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-blue-700 dark:text-sky-300">
                      {evaluation.score}/{evaluation.total} ({evaluation.percentage}%)
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/20 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5">
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                      {copy.correctLabel}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-emerald-700 dark:text-emerald-300">
                      {evaluation.correctCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200/80 dark:border-rose-400/20 bg-rose-50/70 dark:bg-rose-950/25 p-3.5">
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                      {copy.incorrectLabel}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-rose-600 dark:text-rose-300">
                      {evaluation.incorrectCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#09152B] p-3.5">
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                      {copy.unansweredLabel}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xl font-bold text-[#496584] dark:text-[#98B4D4]">
                      {evaluation.unansweredCount}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={retrySameQuestions}
                    className="min-h-[44px] px-4 rounded-xl border border-blue-400/60 dark:border-sky-400/30 text-blue-700 dark:text-sky-300 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{copy.retrySameSet}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startQuiz()}
                    className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Shuffle className="h-4 w-4" />
                    <span>{copy.newRandomQuiz}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetQuizSession}
                    className="min-h-[44px] px-4 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-sm font-medium text-[#496584] dark:text-[#98B4D4] cursor-pointer"
                  >
                    {copy.backToSetup}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('learn')}
                    className="min-h-[44px] px-4 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-sm font-medium text-[#496584] dark:text-[#98B4D4] cursor-pointer"
                  >
                    {copy.returnToHub}
                  </button>
                </div>
              </SurfaceCard>

              {/* Question-by-Question Review */}
              <SurfaceCard accent="royal" className="p-5 sm:p-6 space-y-4">
                <h4 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {copy.reviewAnswers}
                </h4>
                <div className="divide-y divide-sky-200/65 dark:divide-sky-400/15">
                  {questions.map((q, idx) => {
                    const res = evaluation.results[idx];
                    const locQ = getLocalizedQuizQuestion(q, lang);
                    const userChoiceLabel =
                      res?.chosenIndex !== null && res?.chosenIndex !== undefined
                        ? locQ.options[res.chosenIndex]
                        : copy.notAnswered;
                    const rightChoiceLabel = locQ.options[q.correctIndex];
                    return (
                      <div key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] ${
                              lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                            }`}
                          >
                            <span className="font-mono-num mr-1.5">{idx + 1}.</span>
                            {locQ.question}
                          </p>
                          {res?.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                          {copy.yourAnswer}:{' '}
                          <span
                            className={`font-medium ${
                              res?.isCorrect
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {userChoiceLabel}
                          </span>
                          {!res?.isCorrect && (
                            <>
                              {' · '}
                              {copy.correctAnswer}:{' '}
                              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                                {rightChoiceLabel}
                              </span>
                            </>
                          )}
                        </p>
                        <p
                          className={`text-xs leading-relaxed text-[#1A3554] dark:text-[#DCEBFA] ${
                            lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                          }`}
                        >
                          {locQ.explanation}
                        </p>
                        <p className="text-[11px] font-semibold text-blue-700 dark:text-sky-300">
                          {copy.sourceLabel}: {q.sourceReference}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </SurfaceCard>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROGRESS & QUIZ HISTORY */}
      {activeTab === 'progress' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard accent="royal" className="p-5">
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">{copy.topicsDone}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {stats.completedTopicsCount}/{stats.totalTopics}
              </p>
            </SurfaceCard>
            <SurfaceCard accent="sky" className="p-5">
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">{copy.lessonsActive}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {stats.inProgressTopicsCount}
              </p>
            </SurfaceCard>
            <SurfaceCard accent="violet" className="p-5">
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">{copy.quizzesDone}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {stats.quizzesCompleted}
              </p>
            </SurfaceCard>
            <SurfaceCard accent="emerald" className="p-5">
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">{copy.avgScore}</p>
              <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-300">
                {stats.averageQuizAccuracyPct}%
              </p>
            </SurfaceCard>
          </div>

          <SurfaceCard accent="royal" className="p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.categoryBreakdown}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {LEARNING_CATEGORIES.map((cat) => {
                const loc = getLocalizedCategory(cat, lang);
                const cStat = stats.categoryStats[cat.id] ?? {
                  total: 3,
                  completed: 0,
                  percentage: 0,
                };
                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-sky-200/75 dark:border-sky-400/20 bg-sky-50/45 dark:bg-[#09152B] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate ${
                          lang === 'bn' ? 'font-bengali' : isRtl ? 'font-arabic' : ''
                        }`}
                      >
                        {loc.title}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-blue-700 dark:text-sky-300 shrink-0">
                        {cStat.completed}/{cStat.total}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-sky-100 dark:bg-sky-950/60 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                        style={{ width: `${cStat.percentage}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('learn')}
                        className="min-h-[36px] flex-1 rounded-lg border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                      >
                        {copy.studyBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          launchQuizFromHub({ categoryId: cat.id, difficulty: 'All' })
                        }
                        className="min-h-[36px] flex-1 rounded-lg bg-sky-100/80 dark:bg-sky-950/45 text-xs font-semibold text-blue-700 dark:text-sky-300 cursor-pointer"
                      >
                        {copy.quizBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>

          <SurfaceCard accent="royal" className="p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.recentHistory}
            </h3>
            {quizAttempts.length === 0 ? (
              <EmptyState title={copy.noHistory} description={copy.noHistoryDesc} />
            ) : (
              <div className="divide-y divide-sky-200/65 dark:divide-sky-400/15">
                {quizAttempts.slice(0, 20).map((a) => {
                  const pct = a.total > 0 ? Math.round((a.score / a.total) * 100) : 0;
                  const catMeta = a.categoryId
                    ? LEARNING_CATEGORIES.find((c) => c.id === a.categoryId)
                    : undefined;
                  const displayCategory = catMeta
                    ? getLocalizedCategory(catMeta, lang).title
                    : a.category;
                  return (
                    <div
                      key={a.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-medium text-[#0C1E38] dark:text-[#F0F7FF]">
                          {displayCategory}
                          {a.topicTitle ? ` · ${a.topicTitle}` : ''} ·{' '}
                          {getDifficultyLabel(a.difficulty, lang)}
                        </p>
                        <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                          {new Date(a.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-semibold text-blue-700 dark:text-sky-300 shrink-0">
                        {a.score}/{a.total} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
