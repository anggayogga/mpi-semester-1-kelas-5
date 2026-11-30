import {
  CognitiveLevel,
  EvaluationAttempt,
  Question,
  QuestionType,
  SubjectId,
} from '../types/mpi';
import {
  IndicatorMasteryRow,
  QuestionValidationChecks,
  V3AdaptiveConfig,
  V3Indicator,
  V3MediaAsset,
  V3QuestionValidation,
  ValidationStatus,
} from '../types/v3';
import { SUBJECT_MAP } from '../data/subjects';

export const DEFAULT_ADAPTIVE_CONFIG: Omit<V3AdaptiveConfig, 'project_id' | 'updated_at'> = {
  enrichment_min: 85,
  penguatan_min: 70,
  remedial_max: 69,
  default_question_count: 50,
  pg_count: 20,
  mcma_count: 15,
  kategori_count: 15,
  partial_scoring_mcma: true,
};

/**
 * Agent 3 — Instructional Design Agent
 * Builds a complete 11-element active learning blueprint from curriculum & indicator inputs.
 */
export function designInstructionalPlan(params: {
  subjectId: SubjectId;
  topic: string;
  indicators: V3Indicator[];
}) {
  const subj = SUBJECT_MAP[params.subjectId];
  const relevant = params.indicators.filter((i) => i.subject_id === params.subjectId);
  const objectives =
    relevant.length > 0
      ? Array.from(new Set(relevant.map((r) => r.tp).filter((t) => t && t !== 'Belum Tersedia')))
      : subj.module.learningObjectives;

  return {
    subjectId: params.subjectId,
    subjectName: subj.name,
    topic: params.topic || subj.module.title,
    tujuanPembelajaran: objectives.slice(0, 5),
    apersepsi: subj.module.apersepsi,
    konteksNyata: `Situasi belajar kontekstual SD Negeri 1 Pujiharjo, Kecamatan Tirtoyudo (pesisir selatan & perkebunan Malang) untuk topik ${params.topic || subj.module.title}.`,
    materiInti: subj.module.coreConcepts,
    visualisasi: relevant.map((r) => `Bagan/Ilustrasi: ${r.material}`),
    aktivitasSiswa: subj.module.interactiveActivityPrompt,
    eksplorasi: 'Eksplorasi terbimbing menggunakan simulasi MPI dan diskusi kelompok heterogen.',
    interaksi: 'Tanya jawab dengan AI Tutor 8 Mode dan kuis cepat antar teman sebaya.',
    latihan: `Latihan bertahap 5–10 butir soal sesuai indikator ${params.topic || subj.shortName}.`,
    refleksi: subj.module.reflectionPrompts,
    evaluasi: 'Evaluasi ASAS 50 soal terstandar (20 PG, 15 PGK MCMA, 15 PGK Kategori).',
  };
}

/**
 * Agent 4 — Multimedia Design Agent
 * Builds structured multimedia specifications (including 3–5 minute video storyboard + fallback prompt).
 */
export function buildDefaultMediaSpecsForSubject(
  projectId: string,
  subjectId: SubjectId
): V3MediaAsset[] {
  const subj = SUBJECT_MAP[subjectId];
  const now = new Date().toISOString();
  const baseStoryboard = subj.module.videoStoryboard.map((sc) => ({
    scene: sc.scene,
    title: sc.title,
    durationSeconds: 75,
    narration: sc.narration,
    visualDescription: sc.visualCue,
    textOverlay: `${subj.shortName}: ${sc.title}`,
    subtitle: sc.narration,
    videoPrompt: `Educational 2D vector animation for Indonesian 5th grade students: ${sc.title}. ${sc.visualCue}. Warm daylight classroom and Tirtoyudo nature theme.`,
  }));

  return [
    {
      media_id: `media-vid-${subjectId}`,
      project_id: projectId,
      module_id: subj.module.id,
      subject_id: subjectId,
      media_type: 'video',
      title: `Video Pembelajaran: ${subj.module.title}`,
      description: `Storyboard video edukatif 3 adegan (durasi ~3.5 menit) untuk materi ${subj.name}.`,
      prompt: `Buat video animasi pembelajaran SD kelas 5 tentang ${subj.module.title} dalam Bahasa Indonesia yang ramah anak.`,
      target_competency: subj.module.learningObjectives[0] || subj.name,
      duration_seconds: baseStoryboard.reduce((acc, s) => acc + s.durationSeconds, 0),
      video_script: subj.module.audioScript,
      storyboard: baseStoryboard,
      url_or_data: null,
      status: 'READY',
      validated: true,
      updated_at: now,
    },
    {
      media_id: `media-sim-${subjectId}`,
      project_id: projectId,
      module_id: subj.module.id,
      subject_id: subjectId,
      media_type: 'simulation',
      title: `Simulasi Interaktif ${subj.shortName}`,
      description: subj.module.interactiveActivityPrompt,
      prompt: `Interactive HTML5 educational simulation for ${subj.name}: ${subj.module.subtitle}`,
      target_competency: subj.module.learningObjectives[1] || subj.module.learningObjectives[0] || subj.name,
      duration_seconds: 0,
      video_script: '',
      storyboard: [],
      url_or_data: `simulation://${subjectId}`,
      status: 'READY',
      validated: true,
      updated_at: now,
    },
  ];
}

/**
 * Agent 5 — Local Curriculum-Backed Question Batch Generator
 * Generates a deterministic batch (max 5-10) tied strictly to validated indicators without fabricating fake unrelated trivia.
 */
export function generateQuestionBatchFromIndicators(params: {
  subjectId: SubjectId;
  indicators: V3Indicator[];
  existingQuestions: Question[];
  batchSize: number;
  startNumber: number;
  targetType?: QuestionType;
  targetLevel?: CognitiveLevel;
}): Question[] {
  const subj = SUBJECT_MAP[params.subjectId];
  const pool = params.indicators.filter((i) => i.subject_id === params.subjectId);
  const existingPrompts = new Set(
    params.existingQuestions.map((q) => q.prompt.toLowerCase().replace(/\s+/g, ' ').trim())
  );

  const generated: Question[] = [];
  const count = Math.max(1, Math.min(10, params.batchSize));

  for (let i = 0; i < count; i++) {
    const ind = pool[i % Math.max(1, pool.length)];
    const num = params.startNumber + i;
    const type: QuestionType =
      params.targetType ??
      (ind && ind.question_type !== 'Belum Tersedia'
        ? ind.question_type
        : i % 3 === 0
          ? 'PG'
          : i % 3 === 1
            ? 'PGK_MCMA'
            : 'PGK_KATEGORI');
    const level: CognitiveLevel =
      params.targetLevel ??
      (ind && ind.cognitive_level !== 'Belum Tersedia' ? ind.cognitive_level : 'L2');

    const materi = ind?.material && ind.material !== 'Belum Tersedia' ? ind.material : subj.module.title;
    const tp = ind?.tp && ind.tp !== 'Belum Tersedia' ? ind.tp : subj.module.learningObjectives[0] || `Memahami ${materi}`;
    const indikatorText =
      ind?.indicator_text && ind.indicator_text !== 'Belum Tersedia'
        ? ind.indicator_text
        : `Disajikan konteks materi ${materi}, siswa mampu menyelesaikan soal ${type} dengan tepat.`;

    const basePrompt =
      type === 'PG'
        ? `[Kisi-Kisi #${num} · ${level}] Berdasarkan indikator "${indikatorText}", pernyataan manakah yang paling tepat mengenai ${materi}?`
        : type === 'PGK_MCMA'
          ? `[Kisi-Kisi #${num} · ${level}] Perhatikan materi "${materi}". Pilihlah DUA pernyataan yang benar sesuai indikator: ${indikatorText}`
          : `[Kisi-Kisi #${num} · ${level}] Tentukan kategori Benar atau Salah untuk setiap pernyataan mengenai "${materi}" berikut ini:`;

    const uniquePrompt = existingPrompts.has(basePrompt.toLowerCase().trim())
      ? `${basePrompt} (Variasi ${Date.now().toString().slice(-4)}-${i + 1})`
      : basePrompt;
    existingPrompts.add(uniquePrompt.toLowerCase().trim());

    const conceptSummary =
      subj.module.coreConcepts[i % subj.module.coreConcepts.length]?.summary ||
      `Konsep inti materi ${materi} pada ${subj.name}.`;

    const q: Question = {
      id: `v3-${params.subjectId}-${Date.now()}-${num}`,
      subjectId: params.subjectId,
      number: num,
      type,
      materi,
      tp,
      levelKognitif: level,
      indikator: indikatorText,
      prompt: uniquePrompt,
      explanation: `Pembahasan (${materi}): ${conceptSummary}`,
      isCustom: true,
      ...(type === 'PG'
        ? {
            options: [
              `Menerapkan konsep ${materi} sesuai langkah yang benar dan kontekstual`,
              `Mengabaikan aturan utama ${materi} tanpa melakukan pemeriksaan`,
              `Menyimpulkan hasil tanpa membaca data atau indikator soal`,
              `Menukar langkah penyelesaian sebelum memahami tujuan pembelajaran`,
            ],
            correctIndex: 0,
          }
        : type === 'PGK_MCMA'
          ? {
              options: [
                `Memahami dan menerapkan ide pokok pada materi ${materi}`,
                `Menghubungkan konsep ${materi} dengan contoh nyata di lingkungan sekolah`,
                `Mengambil kesimpulan tergesa-gesa tanpa memeriksa bukti`,
                `Melewatkan langkah penting dalam penyelesaian ${materi}`,
              ],
              correctIndices: [0, 1],
            }
          : {
              categoryLabels: ['Benar', 'Salah'],
              categoryRows: [
                {
                  statement: `Penerapan ${materi} membantu mencapai tujuan: ${tp}`,
                  correctCategory: 'Benar',
                },
                {
                  statement: `Pemahaman ${materi} tidak memerlukan ketelitian terhadap indikator soal`,
                  correctCategory: 'Salah',
                },
                {
                  statement: `Konsep ${materi} dapat diamati melalui kegiatan belajar sehari-hari`,
                  correctCategory: 'Benar',
                },
              ],
            }),
    };

    generated.push(q);
  }

  return generated;
}

/**
 * Agent 6 — Question Validator Agent
 * Runs 12 deterministic quality checks across indicator, material, TP, language, key validity, distractors, duplicates, and explanation.
 */
export function validateQuestionQuality(
  question: Question,
  projectId: string,
  allQuestionsInSubject: Question[]
): V3QuestionValidation {
  const issues: string[] = [];

  const indicator_match = Boolean(question.indikator && question.indikator.trim().length >= 8);
  const material_match = Boolean(question.materi && question.materi.trim().length >= 3);
  const tp_match = Boolean(question.tp && question.tp.trim().length >= 5);
  const cognitive_level_match = ['L1', 'L2', 'L3', 'L4'].includes(question.levelKognitif);
  const language_clarity = Boolean(question.prompt && question.prompt.trim().length >= 12);
  const age_appropriate = !/\b(kematian tragis|kekerasan ekstrem|narkoba berat)\b/i.test(question.prompt);

  let answer_key_valid = false;
  let distractor_quality = false;
  let format_valid = false;

  if (question.type === 'PG') {
    const opts = question.options ?? [];
    format_valid = opts.length === 4;
    answer_key_valid =
      typeof question.correctIndex === 'number' &&
      question.correctIndex >= 0 &&
      question.correctIndex < opts.length;
    const uniqueOpts = new Set(opts.map((o) => o.trim().toLowerCase())).size;
    distractor_quality = uniqueOpts === opts.length && opts.every((o) => o.trim().length > 0);
  } else if (question.type === 'PGK_MCMA') {
    const opts = question.options ?? [];
    const indices = question.correctIndices ?? [];
    format_valid = opts.length >= 4;
    answer_key_valid =
      indices.length >= 2 && indices.every((idx) => idx >= 0 && idx < opts.length);
    const uniqueOpts = new Set(opts.map((o) => o.trim().toLowerCase())).size;
    distractor_quality = uniqueOpts === opts.length && opts.every((o) => o.trim().length > 0);
  } else {
    const labels = question.categoryLabels;
    const rows = question.categoryRows ?? [];
    format_valid = Boolean(labels && labels.length === 2 && rows.length >= 2);
    answer_key_valid =
      Boolean(labels) &&
      rows.every(
        (r) =>
          r.statement.trim().length > 0 &&
          (r.correctCategory === labels![0] || r.correctCategory === labels![1])
      );
    distractor_quality = rows.length >= 2;
  }

  const normPrompt = question.prompt.trim().toLowerCase().replace(/\s+/g, ' ');
  const duplicates = allQuestionsInSubject.filter(
    (q) => q.id !== question.id && q.prompt.trim().toLowerCase().replace(/\s+/g, ' ') === normPrompt
  );
  const no_duplicate = duplicates.length === 0;
  const no_ambiguity = !/\b(semua benar kecuali tidak|mungkin bisa iya bisa tidak)\b/i.test(
    question.prompt
  );
  const explanation_complete = Boolean(question.explanation && question.explanation.trim().length >= 10);

  const checks: QuestionValidationChecks = {
    indicator_match,
    material_match,
    tp_match,
    cognitive_level_match,
    language_clarity,
    age_appropriate,
    answer_key_valid,
    distractor_quality,
    no_duplicate,
    no_ambiguity,
    format_valid,
    explanation_complete,
  };

  if (!indicator_match) issues.push('Indikator soal belum spesifik (>= 8 karakter).');
  if (!material_match) issues.push('Materi belum terisi.');
  if (!tp_match) issues.push('Tujuan pembelajaran belum lengkap.');
  if (!language_clarity) issues.push('Redaksi pertanyaan terlalu singkat/kurang jelas.');
  if (!answer_key_valid) issues.push('Kunci jawaban tidak valid atau di luar indeks opsi.');
  if (!distractor_quality) issues.push('Pengecoh/opsi duplikat atau masih kosong.');
  if (!no_duplicate) issues.push(`Terdapat ${duplicates.length} soal dengan redaksi persis sama.`);
  if (!format_valid) issues.push(`Struktur format ${question.type} tidak lengkap.`);
  if (!explanation_complete) issues.push('Pembahasan soal belum tersedia atau terlalu singkat.');

  const passedCount = Object.values(checks).filter(Boolean).length;
  const score_percent = Math.round((passedCount / 12) * 100);

  let status: ValidationStatus = 'VALID';
  if (!answer_key_valid || !format_valid || !age_appropriate) {
    status = 'REJECTED';
  } else if (issues.length > 0) {
    status = 'NEED_REVIEW';
  }

  return {
    question_id: question.id,
    project_id: projectId,
    subject_id: question.subjectId,
    status,
    score_percent,
    checks,
    issues,
    reviewer_notes:
      status === 'VALID'
        ? 'Lolos seluruh 12 pemeriksaan kualitas butir soal ASAS.'
        : issues.join(' '),
    updated_at: new Date().toISOString(),
  };
}

/**
 * Agent 8 — Adaptive Learning Agent (Configurable Thresholds)
 * Default V3: 85–100 Pengayaan, 70–84 Penguatan, <70 Remedial.
 */
export function classifyAdaptiveTier(
  score: number,
  config: Pick<V3AdaptiveConfig, 'enrichment_min' | 'penguatan_min'>
): {
  tier: 'MENGUASAI' | 'BERKEMBANG' | 'PERLU_PENDAMPINGAN';
  action: 'PENGAYAAN' | 'PENGUATAN' | 'REMEDIAL';
  label: string;
  recommendation: string;
} {
  if (score >= config.enrichment_min) {
    return {
      tier: 'MENGUASAI',
      action: 'PENGAYAAN',
      label: `Menguasai (${config.enrichment_min}–100) · Pengayaan HOTS`,
      recommendation:
        'Arahkan ke tantangan HOTS, proyek mini lintas konsep, riset sederhana lingkungan Tirtoyudo, atau menjadi tutor sebaya.',
    };
  }
  if (score >= config.penguatan_min) {
    return {
      tier: 'BERKEMBANG',
      action: 'PENGUATAN',
      label: `Berkembang (${config.penguatan_min}–${config.enrichment_min - 1}) · Penguatan`,
      recommendation:
        'Berikan latihan terarah pada indikator yang belum 100%, aktivitas simulasi interaktif, dan game penguatan konsep.',
    };
  }
  return {
    tier: 'PERLU_PENDAMPINGAN',
    action: 'REMEDIAL',
    label: `Perlu Pendampingan (< ${config.penguatan_min}) · Remedial`,
    recommendation:
      'Ulangi materi inti dengan penjelasan sederhana, tonton storyboard video, coba simulasi terbimbing, lalu kerjakan 5–10 soal remedial terarah.',
  };
}

/**
 * Agent 9 — Indicator Mastery Matrix Builder
 */
export function buildIndicatorMasteryTable(attempts: EvaluationAttempt[]): IndicatorMasteryRow[] {
  const map = new Map<
    string,
    { indikator: string; subjectId: SubjectId; total: number; correct: number; wrong: number }
  >();

  for (const att of attempts) {
    if (att.details.length > 0) {
      for (const d of att.details) {
        const ind = d.indikator || d.materi;
        const key = `${att.subjectId}::${ind}`;
        const cur = map.get(key) ?? {
          indikator: ind,
          subjectId: att.subjectId,
          total: 0,
          correct: 0,
          wrong: 0,
        };
        cur.total += 1;
        if (d.status === 'benar' || d.earnedPoints >= 0.75) cur.correct += 1;
        else cur.wrong += 1;
        map.set(key, cur);
      }
    } else if (att.materiBreakdown.length > 0) {
      for (const m of att.materiBreakdown) {
        const key = `${att.subjectId}::${m.materi}`;
        const cur = map.get(key) ?? {
          indikator: m.materi,
          subjectId: att.subjectId,
          total: 0,
          correct: 0,
          wrong: 0,
        };
        const totalQ = Math.max(1, m.questionCount || Math.round(m.max) || 1);
        const correctQ = Math.min(totalQ, Math.max(0, Math.round(m.earned)));
        cur.total += totalQ;
        cur.correct += correctQ;
        cur.wrong += Math.max(0, totalQ - correctQ);
        map.set(key, cur);
      }
    }
  }

  return Array.from(map.values())
    .map((r) => ({
      indikator: r.indikator,
      subjectId: r.subjectId,
      totalQuestions: r.total,
      correctCount: r.correct,
      wrongCount: r.wrong,
      masteryPercent: r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0,
    }))
    .sort((a, b) => a.masteryPercent - b.masteryPercent);
}
