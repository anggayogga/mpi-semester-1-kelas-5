import { CognitiveLevel, Question, StudentAnswerValue, SubjectId } from '../types/mpi';
import { SUBJECT_MAP } from '../data/subjects';
import {
  SmartQuestionItem,
  SmartQuestionType,
  V4SmartAssessmentConfig,
} from '../types/v4';
import { scoreSingleQuestion } from '../utils/scoring';

const LEVEL_ORDER: Array<'L1' | 'L2' | 'L3' | 'L4'> = ['L1', 'L2', 'L3', 'L4'];

export function stepCognitiveLevel(
  current: 'L1' | 'L2' | 'L3' | 'L4',
  isCorrect: boolean
): { nextLevel: 'L1' | 'L2' | 'L3' | 'L4'; ruleTrace: string } {
  const idx = LEVEL_ORDER.indexOf(current);
  if (isCorrect) {
    const nextIdx = Math.min(LEVEL_ORDER.length - 1, idx + 1);
    const nextLevel = LEVEL_ORDER[nextIdx];
    return {
      nextLevel,
      ruleTrace:
        nextLevel === current
          ? `Jawaban benar pada level tertinggi (${current}); pertahankan tantangan ${nextLevel} dan pilih indikator lanjutan.`
          : `Aturan Adaptif: jawaban benar pada ${current} -> tingkat kesulitan naik ke ${nextLevel}.`,
    };
  }
  const nextIdx = Math.max(0, idx - 1);
  const nextLevel = LEVEL_ORDER[nextIdx];
  return {
    nextLevel,
    ruleTrace:
      nextLevel === current
        ? `Aturan Adaptif: jawaban belum tepat pada ${current}; berikan soal penguatan ${nextLevel} disertai petunjuk.`
        : `Aturan Adaptif: jawaban belum tepat pada ${current} -> tingkat kesulitan turun ke ${nextLevel} untuk penguatan.`,
  };
}

export function buildInteractiveQuestionSupplement(
  subjectId: SubjectId,
  baseQuestions: Question[]
): SmartQuestionItem[] {
  const subj = SUBJECT_MAP[subjectId];
  const sampleConcept = subj.module.coreConcepts[0];
  const sampleConcept2 = subj.module.coreConcepts[1] ?? sampleConcept;
  const firstIndikator = baseQuestions[0]?.indikator ?? `Memahami konsep utama ${subj.shortName}`;

  const interactiveItems: SmartQuestionItem[] = [
    {
      id: `smart-${subjectId}-matching-1`,
      subjectId,
      number: 901,
      type: 'MATCHING',
      materi: sampleConcept?.heading ?? subj.shortName,
      tp: subj.module.learningObjectives[0] ?? `Menguasai materi ${subj.shortName}`,
      levelKognitif: 'L2',
      indikator: firstIndikator,
      prompt: `Pasangkan istilah atau konsep pada ${subj.name} berikut dengan penjelasan yang paling tepat:`,
      hint: 'Baca kata kunci pada setiap konsep inti di modul sebelum memasangkan.',
      explanation: `Pembahasan: ${sampleConcept?.summary ?? ''} (${subj.name}).`,
      matchingPairs: [
        {
          left: sampleConcept?.heading ?? `${subj.shortName} Konsep 1`,
          right: sampleConcept?.keyPoints[0] ?? `Poin inti ${subj.shortName}`,
        },
        {
          left: sampleConcept2?.heading ?? `${subj.shortName} Konsep 2`,
          right: sampleConcept2?.keyPoints[0] ?? `Penerapan ${subj.shortName}`,
        },
        {
          left: 'Konteks Tirtoyudo',
          right: sampleConcept?.localContext ?? 'Penerapan sehari-hari di lingkungan sekolah & desa',
        },
      ],
    },
    {
      id: `smart-${subjectId}-drag-1`,
      subjectId,
      number: 902,
      type: 'DRAG_DROP',
      materi: sampleConcept?.heading ?? subj.shortName,
      tp: subj.module.learningObjectives[1] ?? subj.module.learningObjectives[0] ?? subj.shortName,
      levelKognitif: 'L2',
      indikator: firstIndikator,
      prompt: `Susun urutan langkah belajar ${subj.shortName} dari tahap awal hingga penerapan yang benar:`,
      hint: 'Mulailah dari mengenali konsep dasar sebelum menyimpulkan.',
      explanation: 'Urutan belajar yang runtut membantu memahami konsep secara utuh.',
      dragOrderItems: [
        `Mengamati contoh kontekstual ${subj.shortName}`,
        `Memahami konsep inti: ${sampleConcept?.heading ?? subj.shortName}`,
        `Menerapkan pada soal latihan dan refleksi`,
      ],
    },
    {
      id: `smart-${subjectId}-short-1`,
      subjectId,
      number: 903,
      type: 'SHORT_ANSWER',
      materi: sampleConcept?.heading ?? subj.shortName,
      tp: subj.module.learningObjectives[0] ?? subj.shortName,
      levelKognitif: 'L1',
      indikator: firstIndikator,
      prompt: `Tuliskan satu kata kunci utama yang sedang dipelajari pada topik "${sampleConcept?.heading ?? subj.shortName}" (${subj.shortName}):`,
      hint: `Perhatikan kata kunci pada judul topik "${sampleConcept?.heading ?? subj.shortName}".`,
      explanation: `Kata kunci terkait topik ini mencakup: ${sampleConcept?.heading ?? subj.shortName}.`,
      acceptedAnswers: [
        subj.shortName.toLowerCase(),
        ...(sampleConcept?.heading.toLowerCase().split(/\s+/).filter((w) => w.length >= 4) ?? []),
      ],
    },
    {
      id: `smart-${subjectId}-numeric-1`,
      subjectId,
      number: 904,
      type: 'NUMERIC',
      materi: 'Penalaran Numerik & Ketuntasan',
      tp: `Menghitung batas ketuntasan belajar ${subj.shortName}`,
      levelKognitif: 'L2',
      indikator: 'Menghitung nilai minimal ketuntasan KKM Kelas V SDN 1 Pujiharjo',
      prompt: `Jika KKM mata pelajaran ${subj.shortName} di SD Negeri 1 Pujiharjo adalah 75 dan nilai Anisa 82, berapakah selisih nilai Anisa di atas KKM? (Isi angka saja)`,
      hint: 'Hitung 82 dikurangi 75.',
      explanation: 'Selisih nilai di atas KKM adalah 82 - 75 = 7 poin.',
      numericAnswer: 7,
      numericTolerance: 0,
    },
    {
      id: `smart-${subjectId}-essay-1`,
      subjectId,
      number: 905,
      type: 'ESSAY',
      materi: sampleConcept?.heading ?? subj.shortName,
      tp: subj.module.learningObjectives[0] ?? subj.shortName,
      levelKognitif: 'L3',
      indikator: firstIndikator,
      prompt: `Jelaskan dengan bahasamu sendiri bagaimana materi "${sampleConcept?.heading ?? subj.shortName}" bermanfaat dalam kehidupan sehari-hari di lingkunganmu!`,
      hint: 'Sebutkan contoh nyata yang pernah kamu lihat di rumah atau di sekolah.',
      explanation: `Jawaban dinilai berdasarkan kelengkapan konsep (${sampleConcept?.heading ?? subj.shortName}) dan contoh nyata.`,
      rubricKeywords: [
        subj.shortName.toLowerCase(),
        'sekolah',
        'rumah',
        'contoh',
        'manfaat',
        ...(sampleConcept?.heading.toLowerCase().split(/\s+/).filter((w) => w.length >= 4) ?? []),
      ],
    },
  ];

  return interactiveItems;
}

export function buildSmartQuestionPool(
  subjectId: SubjectId,
  bankQuestions: Question[],
  config: Partial<V4SmartAssessmentConfig>
): SmartQuestionItem[] {
  const baseItems: SmartQuestionItem[] = bankQuestions.map((q) => ({
    id: q.id,
    subjectId: q.subjectId,
    number: q.number,
    type: q.type,
    materi: q.materi,
    tp: q.tp,
    levelKognitif: q.levelKognitif,
    indikator: q.indikator,
    prompt: q.prompt,
    hint: `Fokus pada indikator: ${q.indikator}`,
    explanation: q.explanation,
    options: q.options,
    correctIndex: q.correctIndex,
    correctIndices: q.correctIndices,
    categoryLabels: q.categoryLabels,
    categoryRows: q.categoryRows,
  }));

  const interactive = buildInteractiveQuestionSupplement(subjectId, bankQuestions);
  const combined = [...interactive, ...baseItems];

  const filterText = config.indicator_filter?.trim().toLowerCase();
  if (filterText) {
    const filtered = combined.filter(
      (q) =>
        q.indikator.toLowerCase().includes(filterText) ||
        q.materi.toLowerCase().includes(filterText)
    );
    if (filtered.length > 0) return filtered;
  }
  return combined;
}

export function selectNextAdaptiveQuestion(params: {
  pool: SmartQuestionItem[];
  answeredIds: Set<string>;
  targetLevel: 'L1' | 'L2' | 'L3' | 'L4';
  preferredType?: SmartQuestionType;
}): SmartQuestionItem | null {
  const remaining = params.pool.filter((q) => !params.answeredIds.has(q.id));
  if (remaining.length === 0) return null;

  if (params.preferredType) {
    const byTypeAndLevel = remaining.find(
      (q) => q.type === params.preferredType && q.levelKognitif === params.targetLevel
    );
    if (byTypeAndLevel) return byTypeAndLevel;
  }

  const exactLevel = remaining.find((q) => q.levelKognitif === params.targetLevel);
  if (exactLevel) return exactLevel;

  const targetIdx = LEVEL_ORDER.indexOf(params.targetLevel);
  const sortedByProximity = [...remaining].sort((a, b) => {
    const da = Math.abs(LEVEL_ORDER.indexOf(a.levelKognitif) - targetIdx);
    const db = Math.abs(LEVEL_ORDER.indexOf(b.levelKognitif) - targetIdx);
    return da - db;
  });

  return sortedByProximity[0] ?? null;
}

export type SmartResponsePayload =
  | StudentAnswerValue
  | { pairs: Record<string, string> }
  | { order: string[] }
  | { text: string }
  | { numeric: number | string };

export function evaluateSmartQuestionResponse(
  question: SmartQuestionItem,
  response: SmartResponsePayload | undefined
): { score: number; maxScore: number; isCorrect: boolean; feedback: string } {
  if (!response) {
    return {
      score: 0,
      maxScore: 1,
      isCorrect: false,
      feedback: `Belum dijawab. ${question.explanation}`,
    };
  }

  if (question.type === 'PG' || question.type === 'PGK_MCMA' || question.type === 'PGK_KATEGORI') {
    const baseQ: Question = {
      id: question.id,
      subjectId: question.subjectId,
      number: question.number,
      type: question.type,
      materi: question.materi,
      tp: question.tp,
      levelKognitif: question.levelKognitif as CognitiveLevel,
      indikator: question.indikator,
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correctIndex,
      correctIndices: question.correctIndices,
      categoryLabels: question.categoryLabels,
      categoryRows: question.categoryRows,
      explanation: question.explanation,
    };
    const detail = scoreSingleQuestion(baseQ, response as StudentAnswerValue);
    const pts = detail.earnedPoints;
    return {
      score: pts,
      maxScore: 1,
      isCorrect: pts >= 0.99,
      feedback: pts >= 0.99 ? `Tepat sekali! ${question.explanation}` : question.explanation,
    };
  }

  if (question.type === 'MATCHING' && question.matchingPairs) {
    const pairs = (response as { pairs?: Record<string, string> })?.pairs ?? {};
    let correct = 0;
    for (const pair of question.matchingPairs) {
      if ((pairs[pair.left] ?? '').trim() === pair.right.trim()) {
        correct += 1;
      }
    }
    const total = Math.max(1, question.matchingPairs.length);
    const ratio = Number((correct / total).toFixed(2));
    return {
      score: ratio,
      maxScore: 1,
      isCorrect: correct === total,
      feedback:
        correct === total
          ? `Semua ${total} pasangan tepat! ${question.explanation}`
          : `${correct} dari ${total} pasangan tepat. ${question.explanation}`,
    };
  }

  if (question.type === 'DRAG_DROP' && question.dragOrderItems) {
    const order = (response as { order?: string[] })?.order ?? [];
    let matches = 0;
    question.dragOrderItems.forEach((expected, idx) => {
      if (order[idx] === expected) matches += 1;
    });
    const total = Math.max(1, question.dragOrderItems.length);
    const ratio = Number((matches / total).toFixed(2));
    return {
      score: ratio,
      maxScore: 1,
      isCorrect: matches === total,
      feedback:
        matches === total
          ? `Urutan sempurna! ${question.explanation}`
          : `${matches} dari ${total} posisi tepat. ${question.explanation}`,
    };
  }

  if (question.type === 'NUMERIC' && typeof question.numericAnswer === 'number') {
    const raw = (response as { numeric?: number | string })?.numeric;
    const val = Number(raw);
    const tol = question.numericTolerance ?? 0;
    const ok = Number.isFinite(val) && Math.abs(val - question.numericAnswer) <= tol;
    return {
      score: ok ? 1 : 0,
      maxScore: 1,
      isCorrect: ok,
      feedback: ok
        ? `Perhitungan tepat (${question.numericAnswer})! ${question.explanation}`
        : `Jawaban yang benar adalah ${question.numericAnswer}. ${question.explanation}`,
    };
  }

  if (question.type === 'SHORT_ANSWER') {
    const txt = String((response as { text?: string })?.text ?? '')
      .trim()
      .toLowerCase();
    const accepted = question.acceptedAnswers ?? [];
    const ok = txt.length >= 2 && accepted.some((ans) => txt.includes(ans) || ans.includes(txt));
    return {
      score: ok ? 1 : 0,
      maxScore: 1,
      isCorrect: ok,
      feedback: ok ? `Jawaban diterima! ${question.explanation}` : question.explanation,
    };
  }

  // ESSAY (rubric keyword + substantive length check, editable/reviewable by teacher)
  const essayText = String((response as { text?: string })?.text ?? '')
    .trim()
    .toLowerCase();
  const keywords = question.rubricKeywords ?? [];
  const matched = keywords.filter((kw) => essayText.includes(kw)).length;
  const hasLength = essayText.split(/\s+/).filter(Boolean).length >= 5;
  const ratio = hasLength
    ? Math.min(1, Number((0.5 + (matched / Math.max(1, Math.min(3, keywords.length))) * 0.5).toFixed(2)))
    : essayText.length > 0
      ? 0.25
      : 0;
  return {
    score: ratio,
    maxScore: 1,
    isCorrect: ratio >= 0.75,
    feedback:
      ratio >= 0.75
        ? `Uraian baik dan relevan dengan konsep! ${question.explanation}`
        : `Coba lengkapi penjelasanmu dengan contoh nyata. ${question.explanation}`,
  };
}
