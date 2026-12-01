import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { LEARNING_CATEGORIES, LEARNING_TOPICS } from '../src/data/islamicLearning';
import { CURATED_QUIZ_QUESTIONS } from '../src/data/quizQuestions';
import type { LearningCategoryId, LearningProgressState } from '../src/types/noor';
import {
  applyTopicVisit,
  computeLearningStats,
  createDefaultLearningProgress,
  evaluateQuizAnswers,
  normalizeLearningProgress,
  selectQuizQuestions,
  toggleTopicCompletion,
} from '../src/utils/learningEngine';

const REQUIRED_CATEGORIES: LearningCategoryId[] = [
  'aqeedah',
  'salah',
  'quran',
  'hadith',
  'seerah',
  'manners',
  'ramadan',
  'zakat_hajj',
  'history',
];

async function runUnitTests() {
  console.log('1. Testing Islamic Learning Hub curriculum integrity (9 categories, 27 topics)...');
  assert.equal(LEARNING_CATEGORIES.length, 9);
  for (const catId of REQUIRED_CATEGORIES) {
    assert.ok(
      LEARNING_CATEGORIES.some((c) => c.id === catId),
      `Missing required category ${catId}`
    );
  }
  for (const cat of LEARNING_CATEGORIES) {
    assert.ok(cat.titleEn.trim() && cat.titleBn.trim() && cat.titleAr.trim());
    assert.ok(cat.subtitleEn.trim() && cat.subtitleBn.trim() && cat.subtitleAr.trim());
  }

  assert.equal(LEARNING_TOPICS.length, 27);
  const topicIds = new Set<string>();
  for (const catId of REQUIRED_CATEGORIES) {
    const catTopics = LEARNING_TOPICS.filter((t) => t.categoryId === catId);
    assert.equal(catTopics.length, 3, `Category ${catId} should have 3 topics`);
    const levels = new Set(catTopics.map((t) => t.difficulty));
    assert.ok(levels.has('Beginner'), `${catId} missing Beginner topic`);
    assert.ok(levels.has('Intermediate'), `${catId} missing Intermediate topic`);
    assert.ok(levels.has('Advanced'), `${catId} missing Advanced topic`);
  }

  for (const topic of LEARNING_TOPICS) {
    assert.ok(!topicIds.has(topic.id), `Duplicate topic ID: ${topic.id}`);
    topicIds.add(topic.id);
    assert.ok(topic.titleEn.trim() && topic.titleBn.trim() && topic.titleAr.trim());
    assert.ok(topic.summaryEn.trim() && topic.summaryBn.trim() && topic.summaryAr.trim());
    assert.ok(topic.sections.length >= 1, `Topic ${topic.id} must have >=1 section`);
    assert.ok(topic.primarySources.length >= 1, `Topic ${topic.id} must cite primarySources`);
    for (const sec of topic.sections) {
      assert.ok(sec.headingEn.trim() && sec.headingBn.trim() && sec.headingAr.trim());
      assert.ok(sec.bodyEn.trim() && sec.bodyBn.trim() && sec.bodyAr.trim());
    }
  }

  const topicsWithScholarlyNotes = LEARNING_TOPICS.filter(
    (t) => Boolean(t.scholarlyDifferenceNoteEn && t.scholarlyDifferenceNoteBn && t.scholarlyDifferenceNoteAr)
  );
  assert.ok(
    topicsWithScholarlyNotes.length >= 4,
    'Topics must document scholarly differences where relevant across EN/BN/AR'
  );
  console.log('   ✓ 9 categories, 27 trilingual topics, primary sources & scholarly notes verified');

  console.log('2. Testing Verified Quiz Dataset (45 questions: MCQ + True/False, EN/BN/AR)...');
  assert.ok(CURATED_QUIZ_QUESTIONS.length >= 45);
  const qIds = new Set<string>();
  let mcqCount = 0;
  let booleanCount = 0;

  for (const q of CURATED_QUIZ_QUESTIONS) {
    assert.ok(!qIds.has(q.id), `Duplicate question ID: ${q.id}`);
    qIds.add(q.id);
    assert.notEqual(q.isAiGenerated, true, `Question ${q.id} must never be unvalidated AI content`);
    assert.ok(q.categoryId && REQUIRED_CATEGORIES.includes(q.categoryId), `Invalid categoryId on ${q.id}`);
    assert.ok(q.topicId && topicIds.has(q.topicId), `Invalid topicId ${q.topicId} on ${q.id}`);
    assert.ok(q.sourceReference.trim().length > 0, `Missing sourceReference on ${q.id}`);
    assert.ok(q.question.trim() && q.questionBn?.trim() && q.questionAr?.trim(), `Missing localized question on ${q.id}`);
    assert.ok(q.explanation.trim() && q.explanationBn?.trim() && q.explanationAr?.trim(), `Missing localized explanation on ${q.id}`);

    const qType = q.type ?? 'mcq';
    if (qType === 'boolean') {
      booleanCount += 1;
      assert.equal(q.options.length, 2, `True/False question ${q.id} must have 2 options`);
    } else {
      mcqCount += 1;
      assert.equal(q.options.length, 4, `MCQ question ${q.id} must have 4 options`);
    }
    assert.equal(q.optionsBn?.length, q.options.length, `BN option length mismatch on ${q.id}`);
    assert.equal(q.optionsAr?.length, q.options.length, `AR option length mismatch on ${q.id}`);
    assert.ok(
      Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length,
      `Out-of-bounds correctIndex on ${q.id}`
    );
  }
  assert.ok(mcqCount >= 25, `Expected >= 25 MCQ questions, got ${mcqCount}`);
  assert.ok(booleanCount >= 10, `Expected >= 10 True/False questions, got ${booleanCount}`);
  console.log(`   ✓ ${CURATED_QUIZ_QUESTIONS.length} verified questions (${mcqCount} MCQ, ${booleanCount} True/False) verified`);

  console.log('3. Testing Quiz Selection, Navigation Idempotency & Score Calculation...');
  const booleanSet = selectQuizQuestions({
    questions: CURATED_QUIZ_QUESTIONS,
    questionType: 'boolean',
    randomize: false,
    limit: 5,
  });
  assert.equal(booleanSet.selected.length, 5);
  assert.ok(booleanSet.selected.every((q) => q.type === 'boolean'));

  const aqeedahBeg = selectQuizQuestions({
    questions: CURATED_QUIZ_QUESTIONS,
    categoryId: 'aqeedah',
    difficulty: 'Beginner',
    randomize: true,
    limit: 10,
  });
  assert.ok(aqeedahBeg.selected.length >= 2);
  assert.ok(aqeedahBeg.selected.every((q) => q.categoryId === 'aqeedah'));

  // Test score calculation & Back/Next navigation idempotency
  const sampleQs = CURATED_QUIZ_QUESTIONS.slice(0, 4);
  const wrongIdxFor = (correctIdx: number, len: number) => (correctIdx + 1) % len;
  const answersMap: Record<string, number> = {
    [sampleQs[0].id]: sampleQs[0].correctIndex, // right
    [sampleQs[1].id]: wrongIdxFor(sampleQs[1].correctIndex, sampleQs[1].options.length), // wrong
    [sampleQs[2].id]: sampleQs[2].correctIndex, // right
    // sampleQs[3] intentionally unanswered
  };

  const evalPass1 = evaluateQuizAnswers(sampleQs, answersMap);
  const evalPass2 = evaluateQuizAnswers(sampleQs, answersMap); // re-evaluating after navigating back/forward
  assert.deepEqual(evalPass1, evalPass2, 'Re-evaluating answers on navigation must never double-count');
  assert.equal(evalPass1.score, 2);
  assert.equal(evalPass1.correctCount, 2);
  assert.equal(evalPass1.incorrectCount, 1);
  assert.equal(evalPass1.unansweredCount, 1);
  assert.equal(evalPass1.total, 4);
  assert.equal(evalPass1.percentage, 50);
  console.log('   ✓ Selection filters, True/False mode, and idempotent scoring verified');

  console.log('4. Testing Learning Progress state transitions & normalization...');
  let prog = createDefaultLearningProgress();
  const sampleTopic = LEARNING_TOPICS[0];
  prog = applyTopicVisit(prog, sampleTopic, 0);
  assert.equal(prog.lastTopicId, sampleTopic.id);
  assert.equal(prog.topicProgress[sampleTopic.id]?.status, 'in_progress');
  assert.equal(prog.completedTopicIds.length, 0);

  prog = toggleTopicCompletion(prog, sampleTopic, true);
  assert.ok(prog.completedTopicIds.includes(sampleTopic.id));
  assert.equal(prog.topicProgress[sampleTopic.id]?.status, 'completed');

  const stats = computeLearningStats(LEARNING_TOPICS, prog, [
    {
      id: 'att-1',
      category: 'Aqeedah',
      difficulty: 'Beginner',
      score: 4,
      total: 5,
      isAiGenerated: false,
      createdAt: new Date().toISOString(),
    },
  ]);
  assert.equal(stats.completedTopicsCount, 1);
  assert.equal(stats.quizzesCompleted, 1);
  assert.equal(stats.averageQuizAccuracyPct, 80);

  const normalizedOutOfBounds = normalizeLearningProgress({
    completedTopicIds: ['aqeedah-six-pillars'],
    topicProgress: {
      'aqeedah-six-pillars': {
        topicId: 'aqeedah-six-pillars',
        status: 'in_progress',
        lastSectionIndex: 99,
        totalSections: 2,
        lastVisitedAt: new Date().toISOString(),
      },
    },
    updatedAt: new Date().toISOString(),
  });
  assert.equal(normalizedOutOfBounds.topicProgress['aqeedah-six-pillars'].status, 'completed');
  assert.equal(normalizedOutOfBounds.topicProgress['aqeedah-six-pillars'].lastSectionIndex, 1);
  console.log('   ✓ Topic visit, completion toggle, normalization & stats verified');
}

async function runApiPersistenceTests() {
  console.log('5. Testing Live Express + SQLite persistence endpoints (port 3000)...');
  const baseUrl = 'http://127.0.0.1:3000';
  const initialRes = await fetch(`${baseUrl}/api/state`);
  assert.equal(initialRes.status, 200);
  const initialState = (await initialRes.json()) as {
    learningProgress: LearningProgressState;
  };
  const originalLearningProgress = initialState.learningProgress;
  const testAttemptId = `phase7-test-attempt-${Date.now()}`;

  try {
    // 1) Save learning progress
    const updatedProgress = toggleTopicCompletion(
      applyTopicVisit(originalLearningProgress, LEARNING_TOPICS[0], 1),
      LEARNING_TOPICS[0],
      true
    );
    const putRes = await fetch(`${baseUrl}/api/learning-progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedProgress),
    });
    assert.equal(putRes.status, 200);
    const savedProgress = (await putRes.json()) as LearningProgressState;
    assert.ok(savedProgress.completedTopicIds.includes(LEARNING_TOPICS[0].id));

    // Re-read from /api/state to confirm SQLite persistence
    const verifyRes = await fetch(`${baseUrl}/api/state`);
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as {
      learningProgress: LearningProgressState;
    };
    assert.ok(verifyJson.learningProgress.completedTopicIds.includes(LEARNING_TOPICS[0].id));

    // 2) Quiz attempt validation & clamping
    const badAttemptRes = await fetch(`${baseUrl}/api/quiz/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'invalid-zero-total',
        category: 'Aqeedah',
        difficulty: 'Beginner',
        score: 1,
        total: 0,
        isAiGenerated: false,
        createdAt: new Date().toISOString(),
      }),
    });
    assert.equal(badAttemptRes.status, 400, 'Zero total quiz attempt must be rejected');

    const attemptRes = await fetch(`${baseUrl}/api/quiz/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testAttemptId,
        category: 'Aqeedah (Creed)',
        categoryId: 'aqeedah',
        difficulty: 'Beginner',
        score: 99, // intentionally above total to test server-side clamping
        total: 5,
        isAiGenerated: false,
        createdAt: new Date().toISOString(),
      }),
    });
    assert.equal(attemptRes.status, 200);
    const attempts = (await attemptRes.json()) as Array<{
      id: string;
      score: number;
      total: number;
    }>;
    const savedAttempt = attempts.find((a) => a.id === testAttemptId);
    assert.ok(savedAttempt, 'Recorded quiz attempt must be persisted and returned');
    assert.equal(savedAttempt.score, 5, 'Server must clamp score <= total');
    assert.equal(savedAttempt.total, 5);

    console.log('   ✓ Express/SQLite learning progress & quiz attempt persistence verified');
  } finally {
    // Restore original learningProgress & remove synthetic test attempt row
    await fetch(`${baseUrl}/api/learning-progress`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(originalLearningProgress),
    });
    const dbPath = path.resolve(process.cwd(), 'data', 'noor.db');
    const db = new DatabaseSync(dbPath);
    db.prepare('DELETE FROM quiz_attempts WHERE id = ?').run(testAttemptId);
    db.close();
  }
}

(async () => {
  await runUnitTests();
  await runApiPersistenceTests();
  console.log('\nALL PHASE 7 VERIFICATION CHECKS PASSED.');
})();
