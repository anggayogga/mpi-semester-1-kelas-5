import {
  EvaluationAttempt,
  MateriBreakdown,
  Question,
  QuestionScoreDetail,
  StudentAnswerValue,
  StudentRecord,
  SubjectId,
} from '../types/mpi';

export { getDefaultSubjectEnrollment } from '../data/officialStudents';

export const KKM_SCORE = 75;

export const SUBJECT_ORDER: SubjectId[] = [
  'pendidikan-pancasila',
  'bahasa-indonesia',
  'matematika',
  'ipas',
  'bahasa-inggris',
  'seni-budaya',
  'pjok',
  'pai',
  'pak',
  'bahasa-jawa',
  'kka',
];

export function scoreSingleQuestion(
  question: Question,
  answer: StudentAnswerValue | undefined
): QuestionScoreDetail {
  const base = {
    questionId: question.id,
    number: question.number,
    type: question.type,
    materi: question.materi,
    indikator: question.indikator,
    maxPoints: 1,
  };

  if (answer === undefined || answer === null) {
    return { ...base, earnedPoints: 0, status: 'kosong' };
  }

  if (question.type === 'PG') {
    if (typeof answer !== 'number') {
      return { ...base, earnedPoints: 0, status: 'kosong' };
    }
    const isRight = answer === question.correctIndex;
    return {
      ...base,
      earnedPoints: isRight ? 1 : 0,
      status: isRight ? 'benar' : 'salah',
    };
  }

  if (question.type === 'PGK_MCMA') {
    if (!Array.isArray(answer) || answer.length === 0) {
      return { ...base, earnedPoints: 0, status: 'kosong' };
    }
    const correctIndices = question.correctIndices ?? [];
    if (correctIndices.length === 0) {
      return { ...base, earnedPoints: 0, status: 'salah' };
    }
    const correctSet = new Set(correctIndices);
    const uniqueSelected = Array.from(new Set(answer));
    const truePositives = uniqueSelected.filter((idx) => correctSet.has(idx)).length;
    const falsePositives = uniqueSelected.filter((idx) => !correctSet.has(idx)).length;

    if (truePositives === correctIndices.length && falsePositives === 0) {
      return { ...base, earnedPoints: 1, status: 'benar' };
    }

    // Partial credit: penalize wrong selections (-0.5) so guessing all options never yields full marks
    const raw = Math.max(0, (truePositives - falsePositives * 0.5) / correctIndices.length);
    const rounded = Number(Math.min(0.95, raw).toFixed(2));
    return {
      ...base,
      earnedPoints: rounded,
      status: rounded > 0 ? 'sebagian' : 'salah',
    };
  }

  // PGK_KATEGORI
  const rows = question.categoryRows ?? [];
  if (typeof answer !== 'object' || Array.isArray(answer) || rows.length === 0) {
    return { ...base, earnedPoints: 0, status: 'kosong' };
  }

  const answeredKeys = Object.keys(answer);
  if (answeredKeys.length === 0) {
    return { ...base, earnedPoints: 0, status: 'kosong' };
  }

  let correctRowCount = 0;
  rows.forEach((row, idx) => {
    if (answer[idx] === row.correctCategory) {
      correctRowCount += 1;
    }
  });

  const ratio = Number((correctRowCount / rows.length).toFixed(2));
  return {
    ...base,
    earnedPoints: ratio,
    status: ratio === 1 ? 'benar' : ratio > 0 ? 'sebagian' : 'salah',
  };
}

export function evaluateAttempt(
  params: {
    id: string;
    studentId: string;
    subjectId: SubjectId;
    questions: Question[];
    answers: Record<string, StudentAnswerValue>;
    durationSeconds: number;
    isRemedial?: boolean;
  }
): EvaluationAttempt {
  const details = params.questions.map((q) => scoreSingleQuestion(q, params.answers[q.id]));

  const totalMax = details.reduce((sum, d) => sum + d.maxPoints, 0);
  const totalEarned = details.reduce((sum, d) => sum + d.earnedPoints, 0);
  const score = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

  let correctCount = 0;
  let partialCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const materiMap = new Map<string, { earned: number; max: number; count: number }>();

  for (const d of details) {
    if (d.status === 'benar') correctCount += 1;
    else if (d.status === 'sebagian') partialCount += 1;
    else if (d.status === 'salah') wrongCount += 1;
    else unansweredCount += 1;

    const current = materiMap.get(d.materi) ?? { earned: 0, max: 0, count: 0 };
    current.earned += d.earnedPoints;
    current.max += d.maxPoints;
    current.count += 1;
    materiMap.set(d.materi, current);
  }

  const materiBreakdown: MateriBreakdown[] = Array.from(materiMap.entries()).map(
    ([materi, stats]) => ({
      materi,
      earned: Number(stats.earned.toFixed(2)),
      max: stats.max,
      percentage: stats.max > 0 ? Math.round((stats.earned / stats.max) * 100) : 0,
      questionCount: stats.count,
    })
  );

  return {
    id: params.id,
    studentId: params.studentId,
    subjectId: params.subjectId,
    submittedAt: new Date().toISOString(),
    durationSeconds: params.durationSeconds,
    answers: params.answers,
    score,
    correctCount,
    partialCount,
    wrongCount,
    unansweredCount,
    totalQuestions: params.questions.length,
    details,
    materiBreakdown,
    isRemedial: params.isRemedial,
  };
}

export function getRemedialAnalysis(attempt: EvaluationAttempt) {
  const weakTopics = attempt.materiBreakdown.filter((m) => m.percentage < KKM_SCORE);
  const masteredTopics = attempt.materiBreakdown.filter((m) => m.percentage >= KKM_SCORE);
  const needsRemedial = attempt.score < KKM_SCORE || weakTopics.length > 0;

  const recommendedQuestionIds = attempt.details
    .filter((d) => d.status !== 'benar')
    .slice(0, 10)
    .map((d) => d.questionId);

  return {
    needsRemedial,
    headline:
      attempt.score < KKM_SCORE
        ? 'Kamu perlu belajar kembali materi ini.'
        : weakTopics.length > 0
          ? 'Bagus! Namun ada beberapa materi yang perlu diperkuat.'
          : 'Hebat! Kamu siap mencoba tantangan berikutnya.',
    weakTopics,
    masteredTopics,
    recommendedQuestionIds,
  };
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, xp);
  const level = Math.floor(safeXp / 250) + 1;
  const currentLevelXp = safeXp % 250;
  const nextLevelXp = 250;
  const progressPercent = Math.round((currentLevelXp / nextLevelXp) * 100);
  return { level, currentLevelXp, nextLevelXp, progressPercent };
}

export interface StudentGradeRow {
  studentId: string;
  nis: string | null;
  nisn: string | null;
  name: string;
  kelas: string;
  scores: Partial<Record<SubjectId, number>>;
  average: number | null;
  needsRemedialCount: number;
}

export function buildClassGradebook(
  students: StudentRecord[],
  attempts: EvaluationAttempt[]
): StudentGradeRow[] {
  return students.map((student) => {
    const scores: Partial<Record<SubjectId, number>> = {};
    for (const subjectId of SUBJECT_ORDER) {
      const subjectAttempts = attempts
        .filter((a) => a.studentId === student.id && a.subjectId === subjectId)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
      if (subjectAttempts.length > 0) {
        // Use best score or latest? Latest attempt reflects current mastery after remedial
        scores[subjectId] = subjectAttempts[0].score;
      }
    }
    const values = Object.values(scores).filter((v): v is number => typeof v === 'number');
    const average =
      values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
    const needsRemedialCount = values.filter((v) => v < KKM_SCORE).length;

    return {
      studentId: student.id,
      nis: student.nis,
      nisn: student.nisn,
      name: student.name,
      kelas: student.kelas,
      scores,
      average,
      needsRemedialCount,
    };
  });
}

export function buildClassAnalytics(gradebook: StudentGradeRow[], attempts: EvaluationAttempt[]) {
  const allAverages = gradebook
    .map((r) => r.average)
    .filter((v): v is number => typeof v === 'number');

  const classAverage =
    allAverages.length > 0
      ? Math.round(allAverages.reduce((a, b) => a + b, 0) / allAverages.length)
      : 0;

  const allScores = attempts.map((a) => a.score);
  const highestScore = allScores.length > 0 ? Math.max(...allScores) : 0;
  const lowestScore = allScores.length > 0 ? Math.min(...allScores) : 0;
  const passingCount = allScores.filter((s) => s >= KKM_SCORE).length;
  const masteryRate = allScores.length > 0 ? Math.round((passingCount / allScores.length) * 100) : 0;

  const distribution = [
    { label: '90–100 (Sangat Baik)', count: allScores.filter((s) => s >= 90).length },
    { label: '75–89 (Tuntas)', count: allScores.filter((s) => s >= 75 && s < 90).length },
    { label: '60–74 (Perlu Bimbingan)', count: allScores.filter((s) => s >= 60 && s < 75).length },
    { label: '< 60 (Remedial)', count: allScores.filter((s) => s < 60).length },
  ];

  // Aggregate materi competence across all attempts
  const materiStats = new Map<string, { earned: number; max: number; subjectId: SubjectId }>();
  for (const att of attempts) {
    for (const m of att.materiBreakdown) {
      const key = `${att.subjectId}::${m.materi}`;
      const prev = materiStats.get(key) ?? { earned: 0, max: 0, subjectId: att.subjectId };
      prev.earned += m.earned;
      prev.max += m.max;
      materiStats.set(key, prev);
    }
  }

  const competencyRank = Array.from(materiStats.entries())
    .map(([key, stats]) => ({
      subjectId: stats.subjectId,
      materi: key.split('::')[1],
      percentage: stats.max > 0 ? Math.round((stats.earned / stats.max) * 100) : 0,
    }))
    .sort((a, b) => b.percentage - a.percentage);

  return {
    classAverage,
    highestScore,
    lowestScore,
    masteryRate,
    distribution,
    strongestCompetencies: competencyRank.slice(0, 5),
    weakestCompetencies: [...competencyRank].reverse().slice(0, 5),
  };
}

export function generateGradebookCsv(gradebook: StudentGradeRow[]): string {
  const headers = [
    'No',
    'NISN',
    'Nama Siswa',
    'Kelas',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'IPAS',
    'Bahasa Inggris',
    'Seni Budaya',
    'PJOK',
    'PAI',
    'PAK',
    'Bahasa Jawa',
    'KKA',
    'Rata-rata',
  ];
  const rows = gradebook.map((row, index) => [
    String(index + 1),
    row.nisn ?? '-',
    `"${row.name.replace(/"/g, '""')}"`,
    row.kelas,
    ...SUBJECT_ORDER.map((sid) => (row.scores[sid] !== undefined ? String(row.scores[sid]) : '-')),
    row.average !== null ? String(row.average) : '-',
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function buildSubjectDashboardSummary(
  subjectId: SubjectId,
  students: StudentRecord[],
  attempts: EvaluationAttempt[]
) {
  const subjectAttempts = attempts
    .filter((a) => a.subjectId === subjectId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const latestByStudent = new Map<string, EvaluationAttempt>();
  for (const att of subjectAttempts) {
    if (!latestByStudent.has(att.studentId)) {
      latestByStudent.set(att.studentId, att);
    }
  }

  const latestScores = Array.from(latestByStudent.values()).map((a) => a.score);
  const averageScore =
    latestScores.length > 0
      ? Math.round(latestScores.reduce((acc, v) => acc + v, 0) / latestScores.length)
      : 0;
  const passedStudents = Array.from(latestByStudent.values()).filter((a) => a.score >= KKM_SCORE);
  const remedialStudents = Array.from(latestByStudent.values()).filter((a) => a.score < KKM_SCORE);

  const topicMap = new Map<string, { earned: number; max: number }>();
  for (const att of latestByStudent.values()) {
    for (const m of att.materiBreakdown) {
      const prev = topicMap.get(m.materi) ?? { earned: 0, max: 0 };
      prev.earned += m.earned;
      prev.max += m.max;
      topicMap.set(m.materi, prev);
    }
  }

  const topicPercentages = Array.from(topicMap.entries()).map(([materi, val]) => ({
    materi,
    percentage: val.max > 0 ? Math.round((val.earned / val.max) * 100) : 0,
  }));

  const completedModuleCount = students.filter((s) =>
    s.progress.completedSubjects.includes(subjectId)
  ).length;

  return {
    testedStudentCount: latestByStudent.size,
    attemptCount: subjectAttempts.length,
    averageScore,
    passedCount: passedStudents.length,
    remedialCount: remedialStudents.length,
    remedialStudentIds: remedialStudents.map((a) => a.studentId),
    enrichmentStudentIds: passedStudents.map((a) => a.studentId),
    masteredCompetencies: topicPercentages.filter((t) => t.percentage >= KKM_SCORE),
    unmasteredCompetencies: topicPercentages.filter((t) => t.percentage < KKM_SCORE),
    completedModuleCount,
  };
}
