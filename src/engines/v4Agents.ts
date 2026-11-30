import { SubjectId } from '../types/mpi';
import { SUBJECT_MAP } from '../data/subjects';
import { V3Document, V3Indicator } from '../types/v3';
import { AiTutorV4Mode, V4AnalyticsSummary } from '../types/v4';

const UNSAFE_TUTOR_PATTERNS = [
  /password|kata\s*sandi|passcode|pin\s*atm/i,
  /\bnik\b|nomor\s*induk\s*kependudukan|alamat\s*rumah|nomor\s*hp\s*pribadi/i,
  /kunci\s*jawaban\s*(ujian|asas|semua\s*soal)|bocoran\s*soal/i,
  /kekerasan|senjata|bunuh|narkoba|dewasa/i,
];

export function checkChildSafeTutorPrompt(message: string): {
  safe: boolean;
  reason?: string;
} {
  for (const pat of UNSAFE_TUTOR_PATTERNS) {
    if (pat.test(message)) {
      return {
        safe: false,
        reason:
          'Demi keamanan anak, Sahabat Belajar AI tidak memproses data pribadi sensitif, kata sandi, atau langsung memberikan kunci jawaban ujian. Yuk kita pelajari konsepnya langkah demi langkah atau tanyakan langsung kepada Bapak/Ibu Guru!',
      };
    }
  }
  return { safe: true };
}

export function findSourceGroundedContext(params: {
  subjectId: SubjectId;
  query: string;
  indicators: V3Indicator[];
  documents: V3Document[];
  customMaterialSummary?: string;
}): {
  matched: boolean;
  sourceLabel: string;
  snippets: string[];
} {
  const subj = SUBJECT_MAP[params.subjectId];
  const tokens = params.query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const snippets: string[] = [];
  const subjectIndicators = params.indicators.filter((i) => i.subject_id === params.subjectId);

  for (const ind of subjectIndicators) {
    const hay = `${ind.material} ${ind.indicator_text} ${ind.tp}`.toLowerCase();
    if (tokens.some((t) => hay.includes(t))) {
      snippets.push(`[Kisi-Kisi ${subj.shortName}] ${ind.material}: ${ind.indicator_text} (TP: ${ind.tp})`);
    }
  }

  for (const c of subj.module.coreConcepts) {
    const hay = `${c.heading} ${c.summary} ${c.keyPoints.join(' ')}`.toLowerCase();
    if (tokens.some((t) => hay.includes(t))) {
      snippets.push(`[Modul ${subj.shortName}] ${c.heading}: ${c.summary}`);
    }
  }

  if (params.customMaterialSummary) {
    snippets.push(`[Materi Guru] ${params.customMaterialSummary}`);
  }

  for (const doc of params.documents) {
    const lines = doc.extracted_text.split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 12 && tokens.some((t) => line.toLowerCase().includes(t))) {
        snippets.push(`[Dokumen: ${doc.filename}] ${line.trim()}`);
        if (snippets.length >= 5) break;
      }
    }
    if (snippets.length >= 5) break;
  }

  if (snippets.length === 0) {
    // Include general subject module anchor if asking broadly about the subject
    const broadSubject =
      tokens.length === 0 ||
      tokens.some((t) => subj.name.toLowerCase().includes(t) || subj.shortName.toLowerCase().includes(t));
    if (broadSubject && subj.module.coreConcepts[0]) {
      return {
        matched: true,
        sourceLabel: `Modul Resmi ${subj.name} Kelas V`,
        snippets: [
          `${subj.module.coreConcepts[0].heading}: ${subj.module.coreConcepts[0].summary}`,
          `Contoh Tirtoyudo: ${subj.module.coreConcepts[0].localContext}`,
        ],
      };
    }
    return {
      matched: false,
      sourceLabel: 'Tidak ditemukan pada dokumen/materi guru yang tersedia',
      snippets: [],
    };
  }

  return {
    matched: true,
    sourceLabel: `Materi & Kisi-Kisi ${subj.shortName} SDN 1 Pujiharjo`,
    snippets: snippets.slice(0, 4),
  };
}

export function buildDeterministicTutorReply(params: {
  studentFirstName: string;
  subjectId: SubjectId;
  mode: AiTutorV4Mode;
  message: string;
  hintLevel?: 1 | 2 | 3;
  sourceContext: ReturnType<typeof findSourceGroundedContext>;
  allowGeneralKnowledge: boolean;
}): {
  reply: string;
  nextHintLevel?: 1 | 2 | 3;
  sourceGrounded: boolean;
} {
  const subj = SUBJECT_MAP[params.subjectId];
  const concept = subj.module.coreConcepts[0];

  if (params.mode === 'HINT') {
    const level = params.hintLevel ?? 1;
    if (level === 1) {
      return {
        reply: `HINT 1 (Petunjuk Ringan) untuk ${params.studentFirstName}: Coba baca kembali kata kunci pada soal atau materi "${concept?.heading ?? subj.shortName}". Bagian mana yang paling penting menurutmu? Coba tulis idemu dulu ya!`,
        nextHintLevel: 2,
        sourceGrounded: params.sourceContext.matched,
      };
    }
    if (level === 2) {
      return {
        reply: `HINT 2 (Petunjuk Lebih Jelas): Ingat kembali poin penting ${subj.shortName}: "${concept?.keyPoints[0] ?? subj.module.learningObjectives[0]}". Sekarang coba hubungkan poin ini dengan pertanyaanmu, lalu ceritakan langkah pertamamu!`,
        nextHintLevel: 3,
        sourceGrounded: params.sourceContext.matched,
      };
    }
    return {
      reply: `HINT 3 (Bimbingan Langkah demi Langkah):\n1) Kenali dulu data/fakta yang ada di soal.\n2) Gunakan konsep "${concept?.heading ?? subj.shortName}": ${concept?.summary ?? ''}\n3) Periksa kembali jawabanmu sebelum memilih.\nKalau masih ragu, kamu boleh berdiskusi langsung dengan Bapak/Ibu Guru di kelas ya!`,
      nextHintLevel: 3,
      sourceGrounded: params.sourceContext.matched,
    };
  }

  if (params.mode === 'ASK_MATERIAL' && !params.sourceContext.matched) {
    const extra = params.allowGeneralKnowledge
      ? `\n\n[Pengetahuan Tambahan Umum — di luar dokumen kelas]: Secara umum dalam pelajaran Kelas V, kamu dapat mengaitkan pertanyaanmu dengan topik ${subj.module.title}. Tetap periksa kembali catatan Bapak/Ibu Guru agar selaras dengan materi sekolah.`
      : '';
    return {
      reply: `Informasi khusus tentang pertanyaanmu belum ditemukan pada materi, modul, atau dokumen guru ${subj.name} yang tersedia saat ini. Sahabat Belajar AI tidak mengarang isi buku agar kamu tetap belajar dari sumber yang benar.${extra}`,
      sourceGrounded: false,
    };
  }

  if (params.mode === 'PRACTICE') {
    return {
      reply: `Siap berlatih ${subj.shortName}, ${params.studentFirstName}! Ini latihan konsep "${concept?.heading ?? subj.shortName}":\n1. Sebutkan satu contoh nyata ${concept?.heading ?? subj.shortName} di sekitar Tirtoyudo.\n2. Jelaskan mengapa konsep tersebut penting menurut materi kelas.\nTulis jawaban singkatmu di bawah agar kita bahas bersama!`,
      sourceGrounded: true,
    };
  }

  if (params.mode === 'QUIZ_ME') {
    return {
      reply: `Ayo kuis 1 soal dulu untuk ${subj.shortName}!\nPertanyaan: Berdasarkan materi "${concept?.heading ?? subj.shortName}", manakah pernyataan yang benar?\nA. ${concept?.keyPoints[0] ?? subj.module.learningObjectives[0]}\nB. Mengabaikan aturan dasar ${subj.shortName}\nBalas dengan A atau B beserta alasan singkatmu ya!`,
      sourceGrounded: true,
    };
  }

  if (params.mode === 'REVIEW') {
    return {
      reply: `Mari kita ulangi materi penting ${subj.name}, ${params.studentFirstName}:\n• Fokus utama: ${concept?.heading ?? subj.shortName}\n• Ringkasan mudah: ${concept?.summary ?? subj.module.apersepsi}\n• Contoh nyata di sekitar kita: ${concept?.localContext ?? 'Kegiatan sehari-hari di SDN 1 Pujiharjo.'}\nBagian mana yang ingin kamu coba jelaskan ulang?`,
      sourceGrounded: true,
    };
  }

  // EXPLAIN default
  const groundedBlock = params.sourceContext.matched
    ? `\nSumber Materi (${params.sourceContext.sourceLabel}):\n• ${params.sourceContext.snippets.join('\n• ')}`
    : `\nCatatan Sumber: Penjelasan disusun dari modul inti ${subj.name} Kelas V.`;

  return {
    reply: `Hai ${params.studentFirstName}! Yuk kita pahami pelan-pelan bersama:\n\n1. Konsep Sederhana: ${concept?.summary ?? subj.module.apersepsi}\n2. Contoh Nyata (Analogi Tirtoyudo): ${concept?.localContext ?? 'Bayangkan kegiatan belajarmu di sekolah dan rumah.'}\n3. Langkah Berpikir: Coba hubungkan pertanyaanmu ("${params.message}") dengan poin inti tadi.${groundedBlock}\n\nKalau ada bagian yang belum jelas, tanya lagi saja ya!`,
    sourceGrounded: params.sourceContext.matched,
  };
}

export function buildTeacherAssistantDraftV4(params: {
  subjectId: SubjectId;
  className: string;
  material: string;
  objective: string;
  indicator: string;
  durationMinutes: number;
  activityType: string;
  difficulty: string;
}): string {
  const subj = SUBJECT_MAP[params.subjectId];
  return [
    `RANCANGAN ${params.activityType.toUpperCase()} — ${subj.name} (${params.className})`,
    `Materi Pokok: ${params.material}`,
    `Tujuan Pembelajaran: ${params.objective}`,
    `Indikator Kisi-Kisi: ${params.indicator}`,
    `Durasi & Tingkat Kesulitan: ${params.durationMinutes} menit · ${params.difficulty}`,
    ``,
    `1. Kegiatan Pendahuluan (10%):`,
    `- Apersepsi kontekstual lingkungan Kecamatan Tirtoyudo sesuai topik ${params.material}.`,
    `- Diagnostik cepat 1 pertanyaan pemantik untuk mengecek kesiapan siswa.`,
    ``,
    `2. Kegiatan Inti (${params.activityType}):`,
    `- Eksplorasi konsep melalui diskusi terbimbing dan simulasi interaktif di MPI Belajar Cerdas.`,
    `- Diferensiasi: siswa dengan skor < 70 mendapat pendampingan contoh konkret; skor >= 85 mengerjakan tantangan HOTS.`,
    ``,
    `3. Rubrik Penilaian Ringkas:`,
    `- Sangat Baik (90–100): Tepat menjawab seluruh indikator dan memberi contoh kontekstual.`,
    `- Baik (75–89): Konsep utama benar dengan sedikit bimbingan.`,
    `- Perlu Pendampingan (< 75): Diarahkan ke remedial terarah dan Sahabat Belajar AI (Mode Hint).`,
  ].join('\n');
}

export function buildGroundedTeacherInsights(summary: Omit<V4AnalyticsSummary, 'teacherInsights'>): string[] {
  const insights: string[] = [];
  insights.push(
    `Ringkasan Sekolah: ${summary.schoolOverview.totalStudents} siswa aktif pada ${summary.schoolOverview.totalClasses} kelas dengan rata-rata nilai ${summary.schoolOverview.classAverageScore} dan tingkat ketuntasan ${summary.schoolOverview.overallMasteryRate}%.`
  );

  if (summary.weakIndicators.length > 0) {
    const topWeak = summary.weakIndicators[0];
    insights.push(
      `Indikator Prioritas Pengulangan: "${topWeak.materi}" (${SUBJECT_MAP[topWeak.subject_id]?.shortName ?? topWeak.subject_id}) memiliki rata-rata capaian ${topWeak.average_percent}% (${topWeak.student_affected_count} siswa terdampak). Disarankan menugaskan ulang materi & kuis singkat.`
    );
  } else {
    insights.push('Belum ada indikator di bawah KKM dari riwayat evaluasi yang tercatat di database.');
  }

  if (summary.studentsNeedingSupport.length > 0) {
    const names = summary.studentsNeedingSupport.slice(0, 3).map((s) => `${s.full_name} (${s.average_score})`).join(', ');
    insights.push(
      `Pendampingan Individu: ${summary.studentsNeedingSupport.length} siswa memerlukan penguatan/remedial (${names}). Aktifkan Jalur Belajar Adaptif & mode Hint pada Sahabat Belajar AI.`
    );
  } else {
    insights.push('Seluruh siswa yang sudah mengerjakan evaluasi berada pada kategori tuntas (>= 70).');
  }

  return insights;
}
