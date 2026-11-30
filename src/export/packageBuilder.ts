import { Question, SubjectId } from '../types/mpi';
import {
  IndicatorMasteryRow,
  V3Indicator,
  V3MediaAsset,
  V3Project,
} from '../types/v3';
import { SUBJECT_MAP } from '../data/subjects';

export interface H5PCapabilityStatus {
  supported: false;
  status: 'FEATURE_UNAVAILABLE';
  reason: string;
  availableAlternatives: string[];
}

export const H5P_CAPABILITY_STATUS: H5PCapabilityStatus = {
  supported: false,
  status: 'FEATURE_UNAVAILABLE',
  reason:
    'Paket H5P resmi membutuhkan H5P core runtime libraries (H5P.Question, H5P.MultiChoice, JoubelUI) dan dependensi versi terdaftar agar dapat diimpor ke Moodle/WordPress secara sah. Platform ini tidak pernah memalsukan ekstensi .zip menjadi .h5p.',
  availableAlternatives: [
    'Interactive Standalone HTML5 MPI Package (.html)',
    'Full Portable MPI Archive (.zip berisi index.html, project.json, questions.json, indicators.csv)',
    'Project JSON & Bank Soal JSON',
    'Excel (.xls), CSV, dan Laporan Cetak PDF',
  ],
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds a complete, runnable standalone HTML5 Interactive MPI file for a subject.
 */
export function buildStandaloneHtmlMpi(params: {
  project: V3Project;
  subjectId: SubjectId;
  questions: Question[];
  indicators: V3Indicator[];
  mediaAssets: V3MediaAsset[];
}): string {
  const subj = SUBJECT_MAP[params.subjectId];
  const subjectQuestions = params.questions.filter((q) => q.subjectId === params.subjectId).slice(0, 15);
  const subjectIndicators = params.indicators.filter((i) => i.subject_id === params.subjectId);
  const subjectMedia = params.mediaAssets.filter((m) => m.subject_id === params.subjectId);

  const quizPayload = JSON.stringify(
    subjectQuestions.map((q) => ({
      number: q.number,
      type: q.type,
      materi: q.materi,
      prompt: q.prompt,
      options: q.options ?? [],
      correctIndex: q.correctIndex ?? 0,
      explanation: q.explanation,
    }))
  );

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MPI ${escapeHtml(subj.name)} — ${escapeHtml(params.project.title)}</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px;line-height:1.6}
    .wrap{max-width:920px;margin:0 auto}
    .card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin-bottom:18px}
    .badge{display:inline-block;background:#e0f2fe;color:#0369a1;font-weight:700;font-size:12px;padding:4px 10px;border-radius:8px}
    h1{margin:8px 0 4px;font-size:24px}
    h2{font-size:18px;margin:0 0 10px}
    .btn{background:#0284c7;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer}
    .btn:hover{background:#0369a1}
    .opt{display:block;width:100%;text-align:left;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin:6px 0;cursor:pointer}
    .opt.active{border-color:#0284c7;background:#e0f2fe;font-weight:700}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{border:1px solid #e2e8f0;padding:8px;text-align:left}
    th{background:#f1f5f9}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <span class="badge">${escapeHtml(params.project.school)} · Kelas ${escapeHtml(params.project.grade)} · ${escapeHtml(params.project.academic_year)}</span>
      <h1>${escapeHtml(subj.name)}: ${escapeHtml(subj.module.title)}</h1>
      <p>${escapeHtml(subj.module.apersepsi)}</p>
    </div>

    <div class="card">
      <h2>Tujuan Pembelajaran</h2>
      <ul>
        ${subj.module.learningObjectives.map((tp) => `<li>${escapeHtml(tp)}</li>`).join('')}
      </ul>
    </div>

    <div class="card">
      <h2>Materi Inti & Konteks Tirtoyudo</h2>
      ${subj.module.coreConcepts
        .map(
          (c) =>
            `<div style="margin-bottom:12px"><strong>${escapeHtml(c.heading)}</strong><p style="margin:4px 0">${escapeHtml(c.summary)}</p><small style="color:#475569">Konteks Lokal: ${escapeHtml(c.localContext)}</small></div>`
        )
        .join('')}
    </div>

    <div class="card">
      <h2>Kisi-Kisi & Multimedia Terhubung (${subjectIndicators.length} Indikator · ${subjectMedia.length} Media)</h2>
      <table>
        <thead><tr><th>Materi</th><th>Indikator</th><th>Level</th><th>Bentuk</th></tr></thead>
        <tbody>
          ${
            subjectIndicators.length > 0
              ? subjectIndicators
                  .map(
                    (i) =>
                      `<tr><td>${escapeHtml(i.material)}</td><td>${escapeHtml(i.indicator_text)}</td><td>${escapeHtml(i.cognitive_level)}</td><td>${escapeHtml(i.question_type)}</td></tr>`
                  )
                  .join('')
              : `<tr><td colspan="4">Menggunakan modul kurikulum dasar ${escapeHtml(subj.name)}</td></tr>`
          }
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>Kuis Interaktif Mandiri (${subjectQuestions.length} Soal)</h2>
      <div id="quiz-box"></div>
      <button class="btn" onclick="gradeQuiz()">Periksa Skor Kuis</button>
      <div id="quiz-result" style="margin-top:12px;font-weight:700"></div>
    </div>
  </div>
  <script>
    const QUESTIONS = ${quizPayload.replace(/</g, '\\u003c')};
    const chosen = {};
    const box = document.getElementById('quiz-box');
    QUESTIONS.forEach((q, qi) => {
      const div = document.createElement('div');
      div.style.marginBottom = '16px';
      const title = document.createElement('div');
      title.innerHTML = '<strong>No. ' + q.number + ' (' + q.type + ')</strong> — ' + q.prompt;
      div.appendChild(title);
      if (q.type === 'PG' && Array.isArray(q.options)) {
        q.options.forEach((opt, oi) => {
          const btn = document.createElement('button');
          btn.className = 'opt';
          btn.textContent = String.fromCharCode(65 + oi) + '. ' + opt;
          btn.onclick = () => {
            chosen[qi] = oi;
            Array.from(div.querySelectorAll('.opt')).forEach((b, bi) => b.classList.toggle('active', bi === oi));
          };
          div.appendChild(btn);
        });
      } else {
        const note = document.createElement('p');
        note.style.fontSize = '12px';
        note.style.color = '#64748b';
        note.textContent = 'Pembahasan: ' + q.explanation;
        div.appendChild(note);
      }
      box.appendChild(div);
    });
    function gradeQuiz() {
      const pgList = QUESTIONS.map((q, idx) => ({ q, idx })).filter(x => x.q.type === 'PG');
      let ok = 0;
      pgList.forEach(x => { if (chosen[x.idx] === x.q.correctIndex) ok++; });
      const pct = pgList.length ? Math.round((ok / pgList.length) * 100) : 100;
      document.getElementById('quiz-result').textContent = 'Skor Pilihan Ganda: ' + ok + '/' + pgList.length + ' (' + pct + '%)';
    }
  </script>
</body>
</html>`;
}

export function buildIndicatorReportCsv(rows: IndicatorMasteryRow[]): string {
  const headers = ['Mata Pelajaran', 'Indikator', 'Jumlah Soal', 'Benar', 'Salah', 'Mastery (%)'];
  const lines = rows.map((r) => [
    SUBJECT_MAP[r.subjectId]?.shortName || r.subjectId,
    `"${r.indikator.replace(/"/g, '""')}"`,
    String(r.totalQuestions),
    String(r.correctCount),
    String(r.wrongCount),
    String(r.masteryPercent),
  ]);
  return [headers.join(','), ...lines.map((l) => l.join(','))].join('\n');
}

// --- Pure CRC32 + PKZIP (STORE mode) Generator (zero external dependencies) ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files: Array<{ name: string; content: string | Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const fileCrc = crc32(dataBytes);

    // Local file header (30 bytes + nameLen)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // STORE (0)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, fileCrc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + nameLen)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, fileCrc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);
  return output;
}
