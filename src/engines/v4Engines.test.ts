import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_STUDENTS } from '../data/seedStudents';
import { getQuestionsBySubject } from '../data/questions';
import {
  buildSmartQuestionPool,
  evaluateSmartQuestionResponse,
  selectNextAdaptiveQuestion,
  stepCognitiveLevel,
} from './smartAssessmentEngine';
import {
  buildIndividualLearningPath,
  classifyMasteryTierV4,
} from './learningPathEngine';
import {
  computeV4Level,
  evaluateDynamicV4Badges,
  updateStreakNonGuilt,
} from './gamificationEngine';
import {
  buildDeterministicTutorReply,
  checkChildSafeTutorPrompt,
  findSourceGroundedContext,
} from './v4Agents';

test('Smart Assessment Engine steps difficulty transparently and grades all interactive types', () => {
  const up = stepCognitiveLevel('L2', true);
  assert.equal(up.nextLevel, 'L3');
  assert.ok(up.ruleTrace.includes('L3'));

  const down = stepCognitiveLevel('L2', false);
  assert.equal(down.nextLevel, 'L1');

  const bank = getQuestionsBySubject('matematika');
  const pool = buildSmartQuestionPool('matematika', bank, {});
  assert.ok(pool.some((q) => q.type === 'MATCHING'));
  assert.ok(pool.some((q) => q.type === 'DRAG_DROP'));
  assert.ok(pool.some((q) => q.type === 'NUMERIC'));
  assert.ok(pool.some((q) => q.type === 'SHORT_ANSWER'));
  assert.ok(pool.some((q) => q.type === 'ESSAY'));

  const numericQ = pool.find((q) => q.type === 'NUMERIC')!;
  const numRes = evaluateSmartQuestionResponse(numericQ, { numeric: 7 });
  assert.equal(numRes.isCorrect, true);
  assert.equal(numRes.score, 1);

  const matchingQ = pool.find((q) => q.type === 'MATCHING')!;
  const pairs: Record<string, string> = {};
  matchingQ.matchingPairs?.forEach((p) => {
    pairs[p.left] = p.right;
  });
  assert.equal(evaluateSmartQuestionResponse(matchingQ, { pairs }).isCorrect, true);

  const next = selectNextAdaptiveQuestion({
    pool,
    answeredIds: new Set([numericQ.id]),
    targetLevel: 'L3',
  });
  assert.ok(next !== null);
  assert.notEqual(next?.id, numericQ.id);
});

test('Individual Learning Path Engine adapts nodes and tiers by configurable thresholds', () => {
  const student = SEED_STUDENTS[0];
  const lowTier = classifyMasteryTierV4(62);
  assert.equal(lowTier.tier, 'NEEDS_SUPPORT');
  const highTier = classifyMasteryTierV4(92);
  assert.equal(highTier.tier, 'MASTERED');

  const lpLow = buildIndividualLearningPath({
    student,
    subjectId: 'ipas',
    projectId: 'proj-asas-2026',
    attempts: [
      {
        id: 'att-test-1',
        studentId: student.student_id,
        subjectId: 'ipas',
        submittedAt: '2026-11-30T00:00:00Z',
        durationSeconds: 300,
        answers: {},
        score: 55,
        correctCount: 5,
        partialCount: 0,
        wrongCount: 5,
        unansweredCount: 0,
        totalQuestions: 10,
        details: [],
        materiBreakdown: [{ materi: 'Siklus Air', earned: 2, max: 5, percentage: 40, questionCount: 5 }],
      },
    ],
  });
  assert.equal(lpLow.status, 'NEEDS_SUPPORT');
  assert.ok(lpLow.nodes.some((n) => n.recommended_action.includes('Remedial')));

  const lpHigh = buildIndividualLearningPath({
    student,
    subjectId: 'ipas',
    projectId: 'proj-asas-2026',
    attempts: [
      {
        id: 'att-test-2',
        studentId: student.student_id,
        subjectId: 'ipas',
        submittedAt: '2026-11-30T01:00:00Z',
        durationSeconds: 300,
        answers: {},
        score: 94,
        correctCount: 9,
        partialCount: 0,
        wrongCount: 1,
        unansweredCount: 0,
        totalQuestions: 10,
        details: [],
        materiBreakdown: [],
      },
    ],
  });
  assert.equal(lpHigh.status, 'MASTERED');
  assert.equal(lpHigh.nodes.find((n) => n.kind === 'MASTERY')?.status, 'MASTERED');
});

test('Gamification Engine computes levels, non-guilt streaks, and dynamic badges', () => {
  const lvl = computeV4Level(520);
  assert.equal(lvl.level, 3);
  assert.equal(lvl.title, 'Penemu');

  const streak = updateStreakNonGuilt(
    {
      student_id: 'stu-1',
      streak_count: 3,
      last_activity: '2026-11-25T08:00:00Z',
      supportive_message: '',
    },
    '2026-11-30T08:00:00Z'
  );
  assert.equal(streak.streak_count, 3); // never punishes or drops guiltily below progress
  assert.ok(streak.supportive_message.includes('Selamat datang kembali'));

  const student = SEED_STUDENTS[2]; // Afika (XP 360)
  const badges = evaluateDynamicV4Badges(student, [], 4);
  assert.ok(badges.includes('consistent-learner'));
});

test('Sahabat Belajar AI safety, progressive hints, and strict source grounding', () => {
  const unsafe = checkChildSafeTutorPrompt('Tolong sebutkan NIK dan password guru');
  assert.equal(unsafe.safe, false);

  const missingCtx = findSourceGroundedContext({
    subjectId: 'matematika',
    query: 'persamaan diferensial kuantum universitas xyzzy',
    indicators: [],
    documents: [],
  });
  assert.equal(missingCtx.matched, false);

  const askReply = buildDeterministicTutorReply({
    studentFirstName: 'Afika',
    subjectId: 'matematika',
    mode: 'ASK_MATERIAL',
    message: 'persamaan diferensial kuantum universitas xyzzy',
    sourceContext: missingCtx,
    allowGeneralKnowledge: false,
  });
  assert.equal(askReply.sourceGrounded, false);
  assert.ok(askReply.reply.includes('belum ditemukan'));

  const hint1 = buildDeterministicTutorReply({
    studentFirstName: 'Afika',
    subjectId: 'matematika',
    mode: 'HINT',
    message: 'Bagaimana cara menghitung FPB?',
    hintLevel: 1,
    sourceContext: missingCtx,
    allowGeneralKnowledge: true,
  });
  assert.equal(hint1.nextHintLevel, 2);
  assert.ok(hint1.reply.includes('HINT 1'));
});
