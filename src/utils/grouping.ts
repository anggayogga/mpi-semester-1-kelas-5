import {
  EvaluationAttempt,
  GroupingMode,
  StudentLearningProfile,
  StudentRecord,
  SubjectId,
} from '../types/mpi';
import { KKM_SCORE } from './scoring';

export interface GroupingRequest {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  learningProfiles?: StudentLearningProfile[];
  mode: GroupingMode;
  subjectId?: SubjectId | null;
  groupSize?: number;
  groupCount?: number;
  cannotPair?: [string, string][];
  seed?: number;
  baseName?: string;
}

export interface GeneratedGroupDraft {
  name: string;
  mode: GroupingMode;
  rationale: string;
  suggested_activity: string;
  members: {
    student_id: string;
    student_name: string;
    role_in_group: string;
    score: number | null;
  }[];
}

function getStudentMetric(
  student: StudentRecord,
  attempts: EvaluationAttempt[],
  subjectId?: SubjectId | null
): { score: number | null; xp: number } {
  const relevant = attempts
    .filter((a) => a.studentId === student.student_id && (!subjectId || a.subjectId === subjectId))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  if (relevant.length > 0) {
    return { score: relevant[0].score, xp: student.progress.xp };
  }
  return { score: null, xp: student.progress.xp };
}

function deterministicShuffle<T>(items: T[], seed = 2026): T[] {
  const arr = [...items];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function violatesExclusion(
  candidateId: string,
  currentIds: string[],
  exclusions: Map<string, Set<string>>
): boolean {
  const blocked = exclusions.get(candidateId);
  if (!blocked) return false;
  return currentIds.some((id) => blocked.has(id));
}

function assignRoles(
  members: { student_id: string; student_name: string; score: number | null }[],
  mode: GroupingMode
): GeneratedGroupDraft['members'] {
  const roles =
    mode === 'remedial'
      ? ['Peserta Utama', 'Pendamping Sebaya', 'Pencatat Langkah', 'Pembaca Soal', 'Penyampai Hasil']
      : mode === 'project'
        ? ['Ketua Tim', 'Desainer Karya', 'Pencari Informasi', 'Penyaji', 'Pencatat Progres']
        : ['Ketua Kelompok', 'Notulis', 'Penyaji', 'Pengamat', 'Anggota Aktif'];

  return members.map((m, idx) => ({
    ...m,
    role_in_group: roles[idx % roles.length],
  }));
}

export function generateSmartGroups(req: GroupingRequest): GeneratedGroupDraft[] {
  const students = req.students.filter((s) => s.enrollment_status === 'ACTIVE');
  if (students.length === 0) return [];

  const exclusions = new Map<string, Set<string>>();
  for (const [a, b] of req.cannotPair ?? []) {
    if (!a || !b || a === b) continue;
    if (!exclusions.has(a)) exclusions.set(a, new Set());
    if (!exclusions.has(b)) exclusions.set(b, new Set());
    exclusions.get(a)!.add(b);
    exclusions.get(b)!.add(a);
  }

  const targetCount = req.groupCount
    ? Math.max(1, Math.min(students.length, req.groupCount))
    : Math.max(1, Math.ceil(students.length / Math.max(2, req.groupSize ?? 4)));

  const withMetrics = students.map((s) => {
    const m = getStudentMetric(s, req.attempts, req.subjectId);
    const profile = req.learningProfiles?.find((p) => p.student_id === s.student_id);
    return {
      student: s,
      score: m.score,
      effectiveRank: m.score !== null ? m.score * 10 + Math.min(9, Math.floor(m.xp / 50)) : m.xp,
      interest: profile?.interests[0] || 'Umum',
    };
  });

  if (req.mode === 'remedial' || req.mode === 'enrichment') {
    const remedialPool = withMetrics.filter(
      (x) => x.score !== null && x.score < KKM_SCORE
    );
    const enrichmentPool = withMetrics.filter(
      (x) => x.score !== null && x.score >= KKM_SCORE
    );
    const pendingPool = withMetrics.filter((x) => x.score === null);

    const groups: GeneratedGroupDraft[] = [];
    if (req.mode === 'remedial') {
      const primary = remedialPool.length > 0 ? remedialPool : [...withMetrics].sort((a, b) => a.effectiveRank - b.effectiveRank).slice(0, Math.min(6, withMetrics.length));
      const size = Math.max(2, req.groupSize ?? 4);
      const count = Math.max(1, Math.ceil(primary.length / size));
      for (let i = 0; i < count; i++) {
        const chunk = primary.slice(i * size, (i + 1) * size);
        groups.push({
          name: `${req.baseName || 'Kelompok Remedial'} ${i + 1}`,
          mode: 'remedial',
          rationale:
            'Disusun khusus untuk pendampingan terarah pada kompetensi di bawah KKM 75.',
          suggested_activity:
            'Mengulas ulang materi inti bersama guru, mengerjakan 5 latihan bertahap, lalu mengulang asesmen mini.',
          members: assignRoles(
            chunk.map((c) => ({
              student_id: c.student.student_id,
              student_name: c.student.full_name,
              score: c.score,
            })),
            'remedial'
          ),
        });
      }
      if (pendingPool.length > 0 && groups.length > 0) {
        // Keep unassessed students in a diagnostic check group so no student is invisible
        groups.push({
          name: `${req.baseName || 'Kelompok Pemetaan Awal'}`,
          mode: 'remedial',
          rationale: 'Siswa belum memiliki skor evaluasi pada mata pelajaran ini sehingga perlu pemetaan awal.',
          suggested_activity: 'Kerjakan kuis diagnostik 10 soal untuk memetakan kebutuhan belajar.',
          members: assignRoles(
            pendingPool.slice(0, Math.max(4, size)).map((c) => ({
              student_id: c.student.student_id,
              student_name: c.student.full_name,
              score: c.score,
            })),
            'remedial'
          ),
        });
      }
      return groups;
    }

    const highPool = enrichmentPool.length > 0 ? enrichmentPool : [...withMetrics].sort((a, b) => b.effectiveRank - a.effectiveRank).slice(0, Math.min(8, withMetrics.length));
    const size = Math.max(2, req.groupSize ?? 4);
    const count = Math.max(1, Math.ceil(highPool.length / size));
    for (let i = 0; i < count; i++) {
      const chunk = highPool.slice(i * size, (i + 1) * size);
      groups.push({
        name: `${req.baseName || 'Kelompok Pengayaan'} ${i + 1}`,
        mode: 'enrichment',
        rationale: 'Siswa telah melampaui KKM 75 dan siap mengikuti tantangan HOTS & proyek.',
        suggested_activity:
          'Menyusun proyek mini kontekstual Tirtoyudo dan soal tantangan berpikir tingkat tinggi.',
        members: assignRoles(
          chunk.map((c) => ({
            student_id: c.student.student_id,
            student_name: c.student.full_name,
            score: c.score,
          })),
          'enrichment'
        ),
      });
    }
    return groups;
  }

  let ordered = [...withMetrics];
  if (req.mode === 'random') {
    ordered = deterministicShuffle(withMetrics, req.seed ?? 2026);
  } else if (req.mode === 'interest') {
    ordered.sort((a, b) => a.interest.localeCompare(b.interest) || a.student.full_name.localeCompare(b.student.full_name));
  } else if (req.mode === 'homogeneous' || req.mode === 'assessment' || req.mode === 'tp') {
    ordered.sort((a, b) => b.effectiveRank - a.effectiveRank);
  } else if (req.mode === 'heterogeneous' || req.mode === 'project' || req.mode === 'collaboration') {
    // Sort descending then serpentine distribute so each group has balanced high/mid/developing learners + gender mix
    ordered.sort(
      (a, b) =>
        b.effectiveRank - a.effectiveRank ||
        (a.student.gender || 'L').localeCompare(b.student.gender || 'L')
    );
  }

  const buckets: typeof withMetrics[] = Array.from({ length: targetCount }, () => []);

  if (req.mode === 'homogeneous' || req.mode === 'interest') {
    const perGroup = Math.ceil(ordered.length / targetCount);
    for (const item of ordered) {
      let placed = false;
      for (let g = 0; g < targetCount; g++) {
        if (
          buckets[g].length < perGroup &&
          !violatesExclusion(
            item.student.student_id,
            buckets[g].map((x) => x.student.student_id),
            exclusions
          )
        ) {
          buckets[g].push(item);
          placed = true;
          break;
        }
      }
      if (!placed) {
        const smallest = buckets.reduce((minIdx, arr, idx) =>
          arr.length < buckets[minIdx].length ? idx : minIdx, 0
        );
        buckets[smallest].push(item);
      }
    }
  } else {
    // Round-robin / serpentine distribution with exclusion check
    ordered.forEach((item, idx) => {
      const round = Math.floor(idx / targetCount);
      const baseIdx = idx % targetCount;
      const preferred =
        req.mode === 'heterogeneous' || req.mode === 'project' || req.mode === 'collaboration'
          ? round % 2 === 0
            ? baseIdx
            : targetCount - 1 - baseIdx
          : baseIdx;

      const candidateOrder = [
        preferred,
        ...Array.from({ length: targetCount }, (_, k) => k).filter((k) => k !== preferred),
      ];
      let chosen = preferred;
      for (const idxTry of candidateOrder) {
        if (
          !violatesExclusion(
            item.student.student_id,
            buckets[idxTry].map((x) => x.student.student_id),
            exclusions
          )
        ) {
          chosen = idxTry;
          break;
        }
      }
      buckets[chosen].push(item);
    });
  }

  const modeDescriptions: Record<GroupingMode, { rationale: string; activity: string }> = {
    random: {
      rationale: 'Dibagi secara acak untuk melatih adaptasi kerja sama lintas teman sekelas.',
      activity: 'Diskusi pemecahan masalah 15 menit dan presentasi singkat hasil kelompok.',
    },
    equal_size: {
      rationale: 'Jumlah anggota dibagi seimbang agar pembagian tugas adil.',
      activity: 'Mengerjakan LKPD kolaboratif dengan pembagian peran merata.',
    },
    heterogeneous: {
      rationale:
        'Campuran kemampuan akademik dan keragaman siswa agar saling membantu (tutor sebaya).',
      activity: 'Tutor sebaya: siswa yang sudah tuntas membantu teman memahami konsep inti.',
    },
    homogeneous: {
      rationale: 'Dikelompokkan berdasarkan tingkat capaian setara untuk penugasan berjenjang.',
      activity: 'Latihan berjenjang sesuai tingkat kesiapan belajar masing-masing kelompok.',
    },
    remedial: {
      rationale: 'Fokus pendampingan kompetensi yang belum mencapai KKM 75.',
      activity: 'Klinik belajar terbimbing dan latihan soal bertahap.',
    },
    enrichment: {
      rationale: 'Fokus pengayaan tantangan tingkat tinggi untuk siswa di atas KKM.',
      activity: 'Proyek kreatif dan soal tantangan HOTS.',
    },
    project: {
      rationale: 'Komposisi seimbang antara perencana, pelaksana karya, dan penyaji proyek.',
      activity: 'Menyelesaikan proyek kolaboratif Kelas V berbasis konteks Tirtoyudo.',
    },
    interest: {
      rationale: 'Disusun berdasarkan minat belajar siswa yang serupa.',
      activity: 'Eksplorasi topik sesuai minat bersama lalu berbagi ke kelas.',
    },
    collaboration: {
      rationale: 'Mendorong komunikasi aktif dan kerja tim seimbang.',
      activity: 'Permainan edukatif beregu dan refleksi kerja sama tim.',
    },
    assessment: {
      rationale: 'Disusun berdasarkan capaian nilai Evaluasi ASAS terkini.',
      activity: 'Pendalaman indikator soal ASAS yang memerlukan penguatan.',
    },
    tp: {
      rationale: 'Disusun berdasarkan ketercapaian Tujuan Pembelajaran (TP).',
      activity: 'Klinik Tujuan Pembelajaran secara terfokus per kelompok.',
    },
    manual: {
      rationale: 'Disusun dan disesuaikan langsung oleh guru kelas.',
      activity: 'Aktivitas kelas sesuai arahan guru.',
    },
  };

  const desc = modeDescriptions[req.mode];
  return buckets
    .filter((b) => b.length > 0)
    .map((bucket, idx) => ({
      name: `${req.baseName || 'Kelompok'} ${idx + 1}`,
      mode: req.mode,
      rationale: desc.rationale,
      suggested_activity: desc.activity,
      members: assignRoles(
        bucket.map((item) => ({
          student_id: item.student.student_id,
          student_name: item.student.full_name,
          score: item.score,
        })),
        req.mode
      ),
    }));
}
