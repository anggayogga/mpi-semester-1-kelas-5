import { EvaluationAttempt, StudentRecord, SubjectId } from '../types/mpi';
import { SUBJECT_MAP } from '../data/subjects';
import {
  LearningPathNodeStatus,
  MasteryTierV4,
  V4LearningPath,
  V4LearningPathNode,
  V4LearningPathThresholds,
} from '../types/v4';

export const DEFAULT_LEARNING_PATH_THRESHOLDS: V4LearningPathThresholds = {
  mastered_min: 90,
  strong_min: 80,
  developing_min: 70,
};

export function classifyMasteryTierV4(
  score: number,
  thresholds: V4LearningPathThresholds = DEFAULT_LEARNING_PATH_THRESHOLDS
): {
  tier: MasteryTierV4;
  label: string;
  guidance: string;
} {
  if (score >= thresholds.mastered_min) {
    return {
      tier: 'MASTERED',
      label: `Mastered (${thresholds.mastered_min}–100)`,
      guidance: 'Lanjutkan ke tantangan HOTS, proyek kolaboratif, atau tutor sebaya.',
    };
  }
  if (score >= thresholds.strong_min) {
    return {
      tier: 'STRONG',
      label: `Strong (${thresholds.strong_min}–${thresholds.mastered_min - 1})`,
      guidance: 'Perkuat indikator tersisa dan selesaikan proyek pengayaan mini.',
    };
  }
  if (score >= thresholds.developing_min) {
    return {
      tier: 'DEVELOPING',
      label: `Developing (${thresholds.developing_min}–${thresholds.strong_min - 1})`,
      guidance: 'Ulangi video/simulasi interaktif dan latihan 5–10 soal terarah.',
    };
  }
  return {
    tier: 'NEEDS_SUPPORT',
    label: `Needs Support (< ${thresholds.developing_min})`,
    guidance:
      'Ulangi materi inti dengan Sahabat Belajar AI (mode Explain/Hint), tonton contoh nyata, dan ikuti remedial.',
  };
}

export function buildIndividualLearningPath(params: {
  student: StudentRecord;
  subjectId: SubjectId;
  projectId: string;
  attempts: EvaluationAttempt[];
  thresholds?: V4LearningPathThresholds;
  diagnosticScore?: number | null;
}): V4LearningPath {
  const thresholds = params.thresholds ?? DEFAULT_LEARNING_PATH_THRESHOLDS;
  const subj = SUBJECT_MAP[params.subjectId];
  const lpId = `lp-${params.student.student_id}-${params.subjectId}`;

  const subjectAttempts = params.attempts
    .filter((a) => a.studentId === params.student.student_id && a.subjectId === params.subjectId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const latestScore =
    subjectAttempts[0]?.score ??
    (typeof params.diagnosticScore === 'number' ? params.diagnosticScore : 0);

  const stepsDone = params.student.progress.completedModuleSteps[params.subjectId] ?? [];
  const practiceCount = params.student.progress.practiceCounts[params.subjectId] ?? 0;
  const subjectCompleted = params.student.progress.completedSubjects.includes(params.subjectId);
  const tierInfo = classifyMasteryTierV4(latestScore, thresholds);

  const hasDiagnostic =
    typeof params.diagnosticScore === 'number' || subjectAttempts.length > 0 || stepsDone.length > 0;
  const learningDone = stepsDone.length >= 3 || subjectCompleted;
  const practiceDone = practiceCount >= 3;
  const quizDone = subjectAttempts.length > 0;
  const mastered = latestScore >= thresholds.mastered_min;
  const developingOrStrong = latestScore >= thresholds.developing_min;

  const nodeStatus = (
    done: boolean,
    inProgress: boolean,
    prevDone: boolean,
    isMastered = false
  ): LearningPathNodeStatus => {
    if (isMastered) return 'MASTERED';
    if (done) return 'COMPLETED';
    if (inProgress) return 'IN_PROGRESS';
    if (prevDone) return 'AVAILABLE';
    return 'LOCKED';
  };

  const weakMateri =
    subjectAttempts[0]?.materiBreakdown
      .filter((m) => m.percentage < thresholds.developing_min)
      .map((m) => m.materi)
      .slice(0, 2) ?? [];

  const nodes: V4LearningPathNode[] = [
    {
      node_id: `${lpId}-start`,
      learning_path_id: lpId,
      order_index: 1,
      kind: 'START',
      module_id: `mod-${params.subjectId}`,
      subject_id: params.subjectId,
      title: `1. Mulai Jalur ${subj.shortName}`,
      description: `Orientasi tujuan pembelajaran & kesiapan belajar ${subj.name}.`,
      status: 'COMPLETED',
      mastery_score: 100,
      recommended_action: 'Buka diagnostik awal untuk memetakan kebutuhan belajarmu.',
    },
    {
      node_id: `${lpId}-diagnostic`,
      learning_path_id: lpId,
      order_index: 2,
      kind: 'DIAGNOSTIC',
      module_id: `diag-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '2. Diagnostik Awal',
      description: 'Pre-test singkat untuk menentukan materi prioritas siswa.',
      status: nodeStatus(hasDiagnostic, false, true),
      mastery_score: typeof params.diagnosticScore === 'number' ? params.diagnosticScore : hasDiagnostic ? 80 : 0,
      recommended_action: hasDiagnostic
        ? 'Profil awal sudah terekam. Lanjutkan ke materi terarah.'
        : 'Kerjakan Pre-Test 1-5 soal di Smart Assessment atau Materi MPI.',
    },
    {
      node_id: `${lpId}-learning`,
      learning_path_id: lpId,
      order_index: 3,
      kind: 'LEARNING',
      module_id: `learn-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '3. Eksplorasi Materi & Media',
      description:
        weakMateri.length > 0
          ? `Fokus pengulangan: ${weakMateri.join(', ')}`
          : `Pelajari konsep inti, audio, video storyboard, dan simulasi ${subj.shortName}.`,
      status: nodeStatus(learningDone, stepsDone.length > 0 && !learningDone, hasDiagnostic),
      mastery_score: Math.min(100, Math.round((stepsDone.length / 6) * 100)),
      recommended_action:
        weakMateri.length > 0
          ? `Ulangi materi "${weakMateri[0]}" bersama Sahabat Belajar AI.`
          : 'Selesaikan minimal 3 tahap di Materi MPI.',
    },
    {
      node_id: `${lpId}-practice`,
      learning_path_id: lpId,
      order_index: 4,
      kind: 'PRACTICE',
      module_id: `prac-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '4. Latihan Terbimbing',
      description: `Latihan bertahap dengan petunjuk AI Tutor (${practiceCount} kali berlatih).`,
      status: nodeStatus(practiceDone, practiceCount > 0 && !practiceDone, learningDone || hasDiagnostic),
      mastery_score: Math.min(100, practiceCount * 25),
      recommended_action: 'Selesaikan minimal 3 soal latihan atau sesi Quiz Me dengan Sahabat Belajar AI.',
    },
    {
      node_id: `${lpId}-quiz`,
      learning_path_id: lpId,
      order_index: 5,
      kind: 'QUIZ',
      module_id: `quiz-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '5. Evaluasi & Smart Assessment',
      description: 'Ukur penguasaan indikator kisi-kisi secara menyeluruh.',
      status: nodeStatus(quizDone && developingOrStrong, quizDone && !developingOrStrong, practiceDone || learningDone),
      mastery_score: latestScore,
      recommended_action: quizDone
        ? latestScore < thresholds.developing_min
          ? `Skor ${latestScore} (< ${thresholds.developing_min}): jalankan Mode Remedial terarah.`
          : `Skor ${latestScore} telah tuntas!`
        : 'Ikuti Evaluasi ASAS atau Smart Assessment.',
    },
    {
      node_id: `${lpId}-mastery`,
      learning_path_id: lpId,
      order_index: 6,
      kind: 'MASTERY',
      module_id: `mast-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '6. Cek Ketuntasan Indikator',
      description: `Status saat ini: ${tierInfo.label}`,
      status: nodeStatus(developingOrStrong, quizDone && !developingOrStrong, quizDone, mastered),
      mastery_score: latestScore,
      recommended_action: tierInfo.guidance,
    },
    {
      node_id: `${lpId}-challenge`,
      learning_path_id: lpId,
      order_index: 7,
      kind: 'CHALLENGE',
      module_id: `chal-${params.subjectId}`,
      subject_id: params.subjectId,
      title: '7. Tantangan Pengayaan & Proyek',
      description: 'Proyek kreatif Tirtoyudo & tantangan HOTS lintas konsep.',
      status: nodeStatus(false, mastered, developingOrStrong, mastered),
      mastery_score: mastered ? 100 : developingOrStrong ? 50 : 0,
      recommended_action: developingOrStrong
        ? 'Ikuti tantangan Pengayaan HOTS atau Proyek PjBL bersama kelompokmu.'
        : `Tuntaskan ketuntasan minimal ${thresholds.developing_min} untuk membuka tantangan pengayaan.`,
    },
  ];

  return {
    learning_path_id: lpId,
    student_id: params.student.student_id,
    project_id: params.projectId,
    subject_id: params.subjectId,
    status: tierInfo.tier,
    average_score: latestScore,
    thresholds,
    nodes,
    updated_at: new Date().toISOString(),
  };
}
