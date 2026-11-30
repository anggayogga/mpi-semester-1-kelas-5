import React, { useMemo, useState } from 'react';
import {
  AuthSession,
  CognitiveLevel,
  EvaluationAttempt,
  LearningModuleSection,
  Question,
  QuestionType,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { V3AdaptiveConfig } from '../../types/v3';
import { ActiveTab } from './HomeView';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getQuestionsBySubject, getSubjectTopics } from '../../data/questions';
import {
  buildClassAnalytics,
  buildClassGradebook,
  generateGradebookCsv,
  KKM_SCORE,
  SUBJECT_ORDER,
} from '../../utils/scoring';
import {
  requestAiLearningAnalysis,
  requestAiMaterial,
  requestAiQuestion,
  StudentMutationPayload,
} from '../../services/api';
import { updateAdaptiveConfigV3Api } from '../../services/v3Api';
import { StudentAvatar } from '../visuals/StudentAvatar';
import { TeacherAuthGate } from './TeacherAuthGate';
import {
  Bot,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Unlock,
  UserPlus,
} from 'lucide-react';

interface TeacherDashboardViewProps {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  customQuestions: Question[];
  customMaterials: Partial<Record<SubjectId, Partial<LearningModuleSection>>>;
  session: AuthSession | null;
  projectId?: string;
  adaptiveConfig?: V3AdaptiveConfig | null;
  onAdaptiveConfigUpdated?: (cfg: V3AdaptiveConfig) => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  onAuthenticated: (session: AuthSession) => void;
  onLogout: () => void;
  onOpenStudentManagement: () => void;
  onAddStudent: (student: StudentMutationPayload) => Promise<void>;
  onUpdateStudent: (id: string, patch: Partial<StudentMutationPayload>) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onAddCustomQuestion: (question: Question) => void;
  onDeleteCustomQuestion: (questionId: string) => void;
  onUpdateCustomMaterial: (subjectId: SubjectId, patch: Partial<LearningModuleSection>) => void;
  onResetDemo: () => Promise<void>;
}

type TeacherTab = 'rekap' | 'siswa' | 'konten' | 'ai' | 'konfig';

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  students,
  attempts,
  customQuestions,
  customMaterials,
  session,
  projectId = 'proj-asas-2026',
  adaptiveConfig,
  onAdaptiveConfigUpdated,
  onNavigateTab,
  onAuthenticated,
  onLogout,
  onOpenStudentManagement,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onAddCustomQuestion,
  onDeleteCustomQuestion,
  onUpdateCustomMaterial,
  onResetDemo,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherTab>('rekap');
  const isUnlocked = session?.role === 'teacher' || session?.role === 'admin';
  const [cfgDraft, setCfgDraft] = useState({
    enrichment_min: adaptiveConfig?.enrichment_min ?? 85,
    penguatan_min: adaptiveConfig?.penguatan_min ?? 70,
    remedial_max: adaptiveConfig?.remedial_max ?? 69,
    default_question_count: adaptiveConfig?.default_question_count ?? 50,
    pg_count: adaptiveConfig?.pg_count ?? 20,
    mcma_count: adaptiveConfig?.mcma_count ?? 15,
    kategori_count: adaptiveConfig?.kategori_count ?? 15,
    partial_scoring_mcma: adaptiveConfig?.partial_scoring_mcma ?? true,
  });
  const [cfgSavedMsg, setCfgSavedMsg] = useState('');

  // Student CRUD state
  const [newName, setNewName] = useState('');
  const [newNisn, setNewNisn] = useState('');
  const [newKelas, setNewKelas] = useState('V');
  const [newAvatar, setNewAvatar] = useState<StudentRecord['avatarId']>('bima');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Content Manager state
  const [contentSubject, setContentSubject] = useState<SubjectId>('bahasa-indonesia');
  const [qType, setQType] = useState<QuestionType>('PG');
  const [qMateri, setQMateri] = useState('');
  const [qIndikator, setQIndikator] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [importJsonText, setImportJsonText] = useState('');
  const [contentNotice, setContentNotice] = useState('');
  const [materialSummaryInput, setMaterialSummaryInput] = useState('');

  // AI Studio state
  const [aiSubject, setAiSubject] = useState<SubjectId>('ipas');
  const [aiTopic, setAiTopic] = useState('');
  const [aiType, setAiType] = useState<QuestionType>('PG');
  const [aiLevel, setAiLevel] = useState<CognitiveLevel>('L2');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPreviewQuestion, setAiPreviewQuestion] = useState<Question | null>(null);
  const [aiMaterialConcept, setAiMaterialConcept] =
    useState<LearningModuleSection['coreConcepts'][number] | null>(null);
  const [aiClassAnalysis, setAiClassAnalysis] = useState<{
    summary: string;
    remedialSteps: string[];
    enrichmentSteps: string[];
  } | null>(null);

  const gradebook = useMemo(
    () => buildClassGradebook(students, attempts),
    [students, attempts]
  );
  const analytics = useMemo(
    () => buildClassAnalytics(gradebook, attempts),
    [gradebook, attempts]
  );

  const remedialList = gradebook.filter((r) => r.needsRemedialCount > 0 || (r.average !== null && r.average < KKM_SCORE));
  const enrichmentList = gradebook.filter((r) => r.average !== null && r.average >= KKM_SCORE && r.needsRemedialCount === 0);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateGradebookCsv(gradebook);
    downloadFile('rekap-nilai-kelas5-sdn1-pujiharjo.csv', csv, 'text/csv;charset=utf-8;');
  };

  const handleExportExcel = () => {
    const rowsHtml = gradebook
      .map(
        (r, i) =>
          `<tr><td>${i + 1}</td><td>${r.nisn}</td><td>${r.name}</td><td>${r.kelas}</td>${SUBJECT_ORDER.map(
            (s) => `<td>${r.scores[s] ?? '-'}</td>`
          ).join('')}<td>${r.average ?? '-'}</td></tr>`
      )
      .join('');
    const html = `<table><thead><tr><th>No</th><th>NISN</th><th>Nama Siswa</th><th>Kelas</th>${SUBJECT_ORDER.map(
      (s) => `<th>${SUBJECT_MAP[s].shortName}</th>`
    ).join('')}<th>Rata-rata</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    downloadFile('rekap-nilai-kelas5-sdn1-pujiharjo.xls', html, 'application/vnd.ms-excel');
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (editingId) {
      await onUpdateStudent(editingId, {
        full_name: newName.trim(),
        nisn: newNisn.trim() || null,
        avatarId: newAvatar,
      });
      setEditingId(null);
    } else {
      await onAddStudent({
        full_name: newName.trim(),
        nisn: newNisn.trim() || null,
        avatarId: newAvatar,
      });
    }
    setNewName('');
    setNewNisn('');
  };

  const handleAddManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qPrompt.trim() || !qMateri.trim()) return;
    const existingCount = getQuestionsBySubject(contentSubject, customQuestions).length;
    const base: Question = {
      id: `custom-${contentSubject}-${Date.now()}`,
      subjectId: contentSubject,
      number: existingCount + 1,
      type: qType,
      materi: qMateri.trim(),
      tp: `Memahami ${qMateri.trim()}`,
      levelKognitif: 'L2',
      indikator: qIndikator.trim() || `Siswa mampu menyelesaikan soal ${qMateri.trim()}`,
      prompt: qPrompt.trim(),
      explanation: qExplanation.trim() || 'Pembahasan disusun oleh guru kelas.',
      isCustom: true,
    };

    if (qType === 'PG') {
      base.options = [qOptA || 'Opsi A', qOptB || 'Opsi B', qOptC || 'Opsi C', qOptD || 'Opsi D'];
      base.correctIndex = qCorrectIdx;
    } else if (qType === 'PGK_MCMA') {
      base.options = [qOptA || 'Opsi 1', qOptB || 'Opsi 2', qOptC || 'Opsi 3', qOptD || 'Opsi 4'];
      base.correctIndices = [0, 1];
    } else {
      base.categoryLabels = ['Benar', 'Salah'];
      base.categoryRows = [
        { statement: qOptA || 'Pernyataan 1 (Benar)', correctCategory: 'Benar' },
        { statement: qOptB || 'Pernyataan 2 (Salah)', correctCategory: 'Salah' },
      ];
    }

    onAddCustomQuestion(base);
    setQPrompt('');
    setQExplanation('');
    setContentNotice('Soal baru berhasil ditambahkan ke Bank Soal!');
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importJsonText);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      let added = 0;
      for (const item of list) {
        if (item && item.prompt && item.materi) {
          onAddCustomQuestion({
            ...item,
            id: `import-${Date.now()}-${added}`,
            subjectId: item.subjectId || contentSubject,
            number: getQuestionsBySubject(item.subjectId || contentSubject, customQuestions).length + 1 + added,
            isCustom: true,
          });
          added += 1;
        }
      }
      setContentNotice(`Berhasil mengimpor ${added} soal.`);
      setImportJsonText('');
    } catch {
      setContentNotice('Format JSON tidak valid. Pastikan berupa objek atau array soal.');
    }
  };

  const runAiQuestion = async () => {
    setAiLoading(true);
    setAiError('');
    const topics = getSubjectTopics(aiSubject, customQuestions);
    const chosenTopic = aiTopic || topics[0] || SUBJECT_MAP[aiSubject].name;
    const res = await requestAiQuestion(
      {
        subjectId: aiSubject,
        subjectName: SUBJECT_MAP[aiSubject].name,
        materi: chosenTopic,
        tp: `Menguasai kompetensi ${chosenTopic}`,
        levelKognitif: aiLevel,
        indikator: `Disajikan stimulus ${chosenTopic}, murid dapat menentukan jawaban yang tepat.`,
        type: aiType,
      },
      session?.token ?? null
    );
    setAiLoading(false);
    if (res.error) {
      setAiError(res.error);
      return;
    }
    if (res.question) {
      setAiPreviewQuestion(res.question);
    }
  };

  const runLocalTemplateQuestion = () => {
    const topics = getSubjectTopics(aiSubject, customQuestions);
    const chosenTopic = aiTopic || topics[0] || SUBJECT_MAP[aiSubject].name;
    const num = getQuestionsBySubject(aiSubject, customQuestions).length + 1;
    const draft: Question = {
      id: `local-agent-${aiSubject}-${Date.now()}`,
      subjectId: aiSubject,
      number: num,
      type: aiType,
      materi: chosenTopic,
      tp: `Menguasai materi ${chosenTopic}`,
      levelKognitif: aiLevel,
      indikator: `Disajikan konteks kehidupan sehari-hari SD Negeri 1 Pujiharjo tentang ${chosenTopic}, murid mampu menyelesaikannya.`,
      prompt: `[Draft Kurikulum Lokal] Pada materi "${chosenTopic}" (${SUBJECT_MAP[aiSubject].name}), manakah penerapan paling tepat dalam kehidupan sehari-hari di sekolah?`,
      explanation: `Materi ${chosenTopic} menekankan pemahaman konsep dan penerapannya secara bertanggung jawab.`,
      isCustom: true,
      ...(aiType === 'PG'
        ? {
            options: [
              `Menerapkan konsep ${chosenTopic} secara runtut dan tepat`,
              'Mengabaikan langkah dasar tanpa memeriksa hasil',
              'Menghafal tanpa memahami konteks permasalahan',
              'Menunda pengerjaan hingga waktu habis',
            ],
            correctIndex: 0,
          }
        : aiType === 'PGK_MCMA'
          ? {
              options: [
                `Memahami definisi utama ${chosenTopic}`,
                `Menghubungkan ${chosenTopic} dengan contoh nyata`,
                'Mengabaikan petunjuk soal',
                'Menyalin jawaban tanpa membaca',
              ],
              correctIndices: [0, 1],
            }
          : {
              categoryLabels: ['Benar', 'Salah'],
              categoryRows: [
                { statement: `Konsep ${chosenTopic} dipelajari di Kelas V SDN 1 Pujiharjo.`, correctCategory: 'Benar' },
                { statement: `Materi ${chosenTopic} tidak memiliki kaitan dengan kehidupan sehari-hari.`, correctCategory: 'Salah' },
              ],
            }),
    };
    setAiError('');
    setAiPreviewQuestion(draft);
  };

  const runAiMaterial = async () => {
    setAiLoading(true);
    setAiError('');
    const topics = getSubjectTopics(aiSubject, customQuestions);
    const chosenTopic = aiTopic || topics[0] || SUBJECT_MAP[aiSubject].name;
    const res = await requestAiMaterial(
      {
        subjectName: SUBJECT_MAP[aiSubject].name,
        topic: chosenTopic,
        objective: `Membantu siswa kelas V memahami ${chosenTopic}`,
      },
      session?.token ?? null
    );
    setAiLoading(false);
    if (res.error) setAiError(res.error);
    else if (res.concept) setAiMaterialConcept(res.concept);
  };

  const runAiAnalysis = async () => {
    setAiLoading(true);
    setAiError('');
    const res = await requestAiLearningAnalysis(
      {
        classAverage: analytics.classAverage,
        masteryRate: analytics.masteryRate,
        weakestTopics: analytics.weakestCompetencies.map((w) => `${w.materi} (${w.percentage}%)`),
        remedialStudents: remedialList.map((r) => r.name),
      },
      session?.token ?? null
    );
    setAiLoading(false);
    if (res.error) setAiError(res.error);
    else if (res.analysis) setAiClassAnalysis(res.analysis);
  };

  if (!isUnlocked) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const subjectQuestions = getQuestionsBySubject(contentSubject, customQuestions);

  return (
    <div className="space-y-6">
      {/* Header & Teacher Sub-Nav */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Dashboard Guru Kelas V · SD Negeri 1 Pujiharjo
            </div>
            <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
              Manajemen Pembelajaran, Nilai ASAS & AI Agent
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600"
            >
              <Unlock className="h-3.5 w-3.5" /> Kunci
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              { id: 'rekap', label: '1. Rekap Nilai & Analitik' },
              { id: 'siswa', label: '2. Data Siswa & Remedial' },
              { id: 'konten', label: '3. Bank Soal & Materi' },
              { id: 'ai', label: '4. AI Agent Studio' },
              { id: 'konfig', label: '5. Konfigurasi ASAS & Adaptif' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                activeTab === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: REKAP & ANALITIK */}
      {activeTab === 'rekap' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Rata-rata Kelas</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-sky-700">
                {analytics.classAverage}
              </div>
              <div className="text-xs text-slate-500">Dari {students.length} siswa aktif</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Nilai Tertinggi</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-emerald-700">
                {analytics.highestScore}
              </div>
              <div className="text-xs text-slate-500">Skor puncak ujian ASAS</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Nilai Terendah</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-orange-600">
                {analytics.lowestScore}
              </div>
              <div className="text-xs text-slate-500">Batas KKM: {KKM_SCORE}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Ketuntasan Kelas</div>
              <div className="tabular-nums mt-1 text-3xl font-extrabold text-slate-900">
                {analytics.masteryRate}%
              </div>
              <div className="text-xs text-slate-500">Ujian mencapai KKM 75</div>
            </div>
          </div>

          {/* Distribusi Nilai & Analisis Indikator */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-6">
              <h3 className="text-base font-extrabold text-slate-900">Distribusi Nilai Evaluasi</h3>
              <div className="mt-4 space-y-3">
                {analytics.distribution.map((d) => {
                  const total = Math.max(1, attempts.length);
                  const pct = Math.round((d.count / total) * 100);
                  return (
                    <div key={d.label}>
                      <div className="flex justify-between text-xs font-bold text-slate-700">
                        <span>{d.label}</span>
                        <span className="tabular-nums">{d.count} ujian ({pct}%)</span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-sky-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-6">
              <h3 className="text-base font-extrabold text-slate-900">
                Kompetensi yang Perlu Penguatan Kelas
              </h3>
              <div className="mt-4 space-y-2.5">
                {analytics.weakestCompetencies.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada data analisis per indikator.</p>
                ) : (
                  analytics.weakestCompetencies.map((c) => (
                    <div
                      key={`${c.subjectId}-${c.materi}`}
                      className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{c.materi}</div>
                        <div className="text-slate-500">{SUBJECT_MAP[c.subjectId].shortName}</div>
                      </div>
                      <span
                        className={`tabular-nums font-extrabold ${
                          c.percentage >= KKM_SCORE ? 'text-emerald-700' : 'text-orange-700'
                        }`}
                      >
                        {c.percentage}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Tabel Rekap 11 Mata Pelajaran */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h3 className="text-lg font-extrabold text-slate-900">Rekap Nilai 11 Mata Pelajaran</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                  <tr>
                    <th className="p-3">No</th>
                    <th className="p-3">Nama Siswa</th>
                    <th className="p-3">Kelas</th>
                    {SUBJECT_ORDER.map((sid) => (
                      <th key={sid} className="p-3 text-center">
                        {SUBJECT_MAP[sid].shortName}
                      </th>
                    ))}
                    <th className="p-3 text-center">Rata-rata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradebook.map((row, idx) => (
                    <tr key={row.studentId}>
                      <td className="tabular-nums p-3 font-semibold text-slate-500">{idx + 1}</td>
                      <td className="p-3 font-bold text-slate-900">{row.name}</td>
                      <td className="p-3 text-slate-600">{row.kelas}</td>
                      {SUBJECT_ORDER.map((sid) => {
                        const val = row.scores[sid];
                        return (
                          <td
                            key={sid}
                            className={`tabular-nums p-3 text-center font-bold ${
                              val === undefined
                                ? 'text-slate-300'
                                : val >= KKM_SCORE
                                  ? 'text-emerald-700'
                                  : 'text-orange-700'
                            }`}
                          >
                            {val ?? '-'}
                          </td>
                        );
                      })}
                      <td className="tabular-nums p-3 text-center font-extrabold text-sky-800">
                        {row.average ?? '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SISWA CRUD & REMEDIAL */}
      {activeTab === 'siswa' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleStudentSubmit}
              className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-4"
            >
              <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <UserPlus className="h-5 w-5 text-sky-600" />
                <span>{editingId ? 'Ubah Data Siswa' : 'Tambah Siswa Baru'}</span>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Nama Lengkap Siswa
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Contoh: Bagas Pratama"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  NISN
                  <input
                    type="text"
                    required
                    value={newNisn}
                    onChange={(e) => setNewNisn(e.target.value)}
                    placeholder="0154829999"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-bold text-slate-700">
                    Kelas
                    <input
                      type="text"
                      value={newKelas}
                      onChange={(e) => setNewKelas(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Avatar
                    <select
                      value={newAvatar}
                      onChange={(e) => setNewAvatar(e.target.value as StudentRecord['avatarId'])}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                    >
                      <option value="bima">Bima</option>
                      <option value="sari">Sari</option>
                      <option value="dimas">Dimas</option>
                      <option value="nadia">Nadia</option>
                    </select>
                  </label>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
                  >
                    {editingId ? 'Simpan Perubahan' : 'Tambahkan Siswa'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setNewName('');
                        setNewNisn('');
                      }}
                      className="rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>
            </form>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Daftar Siswa Kelas V ({students.length} Siswa)
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenStudentManagement}
                    className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
                  >
                    Buka Student Management →
                  </button>
                  <button
                    type="button"
                    onClick={onResetDemo}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Pulihkan 25 Data Resmi
                  </button>
                </div>
              </div>
              <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {students.map((st) => (
                  <div
                    key={st.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <StudentAvatar
                        avatarId={st.avatarId}
                        photoUrl={st.profile_photo}
                        name={st.full_name}
                        size={40}
                      />
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {st.full_name}
                          {st.verification_status !== 'VERIFIED' && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              {st.verification_status}
                            </span>
                          )}
                        </div>
                        <div className="tabular-nums text-xs text-slate-600">
                          NIS: {st.nis ?? 'Belum tersedia'} · NISN: {st.nisn ?? '-'} · {st.kelas} ·{' '}
                          {st.progress.xp} XP
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(st.id);
                          setNewName(st.full_name);
                          setNewNisn(st.nisn ?? '');
                          setNewKelas(st.kelas);
                          setNewAvatar(st.avatarId);
                        }}
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-50"
                      >
                        Ubah
                      </button>
                      {students.length > 1 && (
                        confirmDeleteId === st.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteStudent(st.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Konfirmasi Arsip
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(st.id)}
                            aria-label={`Arsipkan ${st.full_name}`}
                            className="rounded-lg bg-white p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-extrabold text-orange-700">Rekomendasi Remedial (&lt; 75)</h3>
              <div className="mt-3 space-y-2">
                {remedialList.length === 0 ? (
                  <p className="text-xs text-slate-500">Semua siswa yang sudah ujian mencapai KKM.</p>
                ) : (
                  remedialList.map((r) => (
                    <div key={r.studentId} className="flex justify-between rounded-xl bg-orange-50 p-3 text-xs font-bold">
                      <span className="text-slate-900">{r.name}</span>
                      <span className="tabular-nums text-orange-700">Rata-rata: {r.average ?? '-'}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6">
              <h3 className="text-base font-extrabold text-emerald-700">Rekomendasi Pengayaan (&ge; 75)</h3>
              <div className="mt-3 space-y-2">
                {enrichmentList.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada siswa pada kategori pengayaan.</p>
                ) : (
                  enrichmentList.map((r) => (
                    <div key={r.studentId} className="flex justify-between rounded-xl bg-emerald-50 p-3 text-xs font-bold">
                      <span className="text-slate-900">{r.name}</span>
                      <span className="tabular-nums text-emerald-700">Rata-rata: {r.average}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BANK SOAL & MATERI */}
      {activeTab === 'konten' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Pengelola Materi & Bank Soal ({subjectQuestions.length} Soal)
                </h3>
                <p className="text-xs text-slate-600">
                  Tambah soal baru, impor JSON, edit apersepsi modul, atau ekspor bank soal per mata pelajaran.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUBJECTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setContentSubject(s.id);
                      setContentNotice('');
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                      contentSubject === s.id ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {s.shortName}
                  </button>
                ))}
              </div>
            </div>

            {contentNotice && (
              <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                {contentNotice}
              </div>
            )}

            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleAddManualQuestion} className="space-y-3 rounded-2xl bg-slate-50 p-5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Plus className="h-4 w-4 text-sky-600" /> Tambah Soal Baru ({SUBJECT_MAP[contentSubject].shortName})
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={qType}
                    onChange={(e) => setQType(e.target.value as QuestionType)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="PG">Pilihan Ganda (PG)</option>
                    <option value="PGK_MCMA">PGK MCMA</option>
                    <option value="PGK_KATEGORI">PGK Kategori</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={qMateri}
                    onChange={(e) => setQMateri(e.target.value)}
                    placeholder="Materi (mis. Siklus Air)"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={qIndikator}
                  onChange={(e) => setQIndikator(e.target.value)}
                  placeholder="Indikator kisi-kisi"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Teks pertanyaan lengkap..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={qOptA}
                    onChange={(e) => setQOptA(e.target.value)}
                    placeholder={qType === 'PGK_KATEGORI' ? 'Pernyataan 1 (Benar)' : 'Opsi A'}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={qOptB}
                    onChange={(e) => setQOptB(e.target.value)}
                    placeholder={qType === 'PGK_KATEGORI' ? 'Pernyataan 2 (Salah)' : 'Opsi B'}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  {qType !== 'PGK_KATEGORI' && (
                    <>
                      <input
                        type="text"
                        value={qOptC}
                        onChange={(e) => setQOptC(e.target.value)}
                        placeholder="Opsi C"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={qOptD}
                        onChange={(e) => setQOptD(e.target.value)}
                        placeholder="Opsi D"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </>
                  )}
                </div>
                {qType === 'PG' && (
                  <select
                    value={qCorrectIdx}
                    onChange={(e) => setQCorrectIdx(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value={0}>Jawaban Benar: Opsi A</option>
                    <option value={1}>Jawaban Benar: Opsi B</option>
                    <option value={2}>Jawaban Benar: Opsi C</option>
                    <option value={3}>Jawaban Benar: Opsi D</option>
                  </select>
                )}
                <input
                  type="text"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Pembahasan jawaban..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
                >
                  Simpan ke Bank Soal
                </button>
              </form>

              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-50 p-5">
                  <div className="text-sm font-extrabold text-slate-900">
                    Edit Catatan Apersepsi Modul ({SUBJECT_MAP[contentSubject].shortName})
                  </div>
                  <textarea
                    rows={3}
                    value={
                      materialSummaryInput ||
                      customMaterials[contentSubject]?.apersepsi ||
                      SUBJECT_MAP[contentSubject].module.apersepsi
                    }
                    onChange={(e) => setMaterialSummaryInput(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!materialSummaryInput.trim()) return;
                      onUpdateCustomMaterial(contentSubject, { apersepsi: materialSummaryInput.trim() });
                      setContentNotice('Apersepsi modul berhasil diperbarui!');
                    }}
                    className="mt-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    Simpan Materi Modul
                  </button>
                </div>

                <div className="rounded-2xl bg-slate-50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900">Impor / Ekspor JSON Soal</span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(
                          `bank-soal-${contentSubject}.json`,
                          JSON.stringify(subjectQuestions, null, 2),
                          'application/json'
                        )
                      }
                      className="text-xs font-bold text-sky-700 underline"
                    >
                      Ekspor JSON ({subjectQuestions.length})
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={importJsonText}
                    onChange={(e) => setImportJsonText(e.target.value)}
                    placeholder='Tempel JSON soal, mis. {"materi":"...","type":"PG","prompt":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}'
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleImportJson}
                    className="mt-2 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white"
                  >
                    Impor Soal JSON
                  </button>
                </div>
              </div>
            </div>

            {customQuestions.filter((q) => q.subjectId === contentSubject).length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-extrabold uppercase text-slate-500">
                  Soal Tambahan Guru ({customQuestions.filter((q) => q.subjectId === contentSubject).length})
                </h4>
                <div className="mt-2 space-y-2">
                  {customQuestions
                    .filter((q) => q.subjectId === contentSubject)
                    .map((cq) => (
                      <div key={cq.id} className="flex items-center justify-between rounded-xl bg-sky-50 p-3 text-xs">
                        <div>
                          <span className="font-bold text-slate-900">No. {cq.number} · {cq.materi}: </span>
                          <span className="text-slate-700">{cq.prompt}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomQuestion(cq.id)}
                          className="ml-2 text-red-600 font-bold"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AI AGENT STUDIO */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2.5">
              <Bot className="h-6 w-6 text-sky-600" />
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Workflow 6 AI Agent Pembelajaran & Evaluasi
                </h3>
                <p className="text-xs text-slate-600">
                  Terintegrasi dengan server-side Gemini API untuk menyusun materi pengayaan, butir soal kisi-kisi, dan analisis remedial kelas.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                '1. Kurikulum',
                '2. Materi',
                '3. Pembuat Soal',
                '4. Validator Soal',
                '5. Game Edukatif',
                '6. Analisis Hasil',
              ].map((agent) => (
                <div key={agent} className="rounded-xl bg-sky-50 p-3 text-center text-xs font-extrabold text-sky-900">
                  {agent}
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-4">
              <label className="text-xs font-bold text-slate-700">
                Mata Pelajaran
                <select
                  value={aiSubject}
                  onChange={(e) => {
                    setAiSubject(e.target.value as SubjectId);
                    setAiTopic('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Topik Kisi-Kisi
                <select
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  {getSubjectTopics(aiSubject, customQuestions).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Bentuk Soal
                <select
                  value={aiType}
                  onChange={(e) => setAiType(e.target.value as QuestionType)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="PG">PG (Pilihan Ganda)</option>
                  <option value="PGK_MCMA">PGK MCMA</option>
                  <option value="PGK_KATEGORI">PGK Kategori</option>
                </select>
              </label>

              <label className="text-xs font-bold text-slate-700">
                Level Kognitif
                <select
                  value={aiLevel}
                  onChange={(e) => setAiLevel(e.target.value as CognitiveLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="L1">L1 (Pemahaman)</option>
                  <option value="L2">L2 (Penerapan)</option>
                  <option value="L3">L3 (Penalaran)</option>
                  <option value="L4">L4 (Analisis)</option>
                </select>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={aiLoading}
                onClick={runAiQuestion}
                className="rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {aiLoading ? 'Memproses...' : 'Agent 3+4: Buat Soal via Gemini AI'}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={runAiMaterial}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Agent 2: Buat Pengayaan Materi
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={runAiAnalysis}
                className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Agent 6: Analisis Kelas & Remedial
              </button>
              <button
                type="button"
                onClick={runLocalTemplateQuestion}
                className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                Generator Kurikulum Lokal (Offline)
              </button>
            </div>

            {aiError && (
              <div className="mt-4 rounded-xl bg-orange-50 p-3.5 text-xs font-bold text-orange-800">
                {aiError}
              </div>
            )}

            {aiPreviewQuestion && (
              <div className="mt-5 rounded-2xl bg-slate-50 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-sky-700">
                    Pratinjau Soal Tervalidasi ({aiPreviewQuestion.type})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onAddCustomQuestion(aiPreviewQuestion);
                      setAiPreviewQuestion(null);
                      setContentNotice('Soal hasil AI berhasil disimpan ke Bank Soal!');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Masukkan ke Bank Soal
                  </button>
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900">{aiPreviewQuestion.prompt}</p>
                {aiPreviewQuestion.options && (
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {aiPreviewQuestion.options.map((o, idx) => (
                      <li key={o}>
                        {String.fromCharCode(65 + idx)}. {o}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-slate-600">
                  <strong>Pembahasan:</strong> {aiPreviewQuestion.explanation}
                </p>
              </div>
            )}

            {aiMaterialConcept && (
              <div className="mt-5 rounded-2xl bg-emerald-50 p-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-emerald-950">{aiMaterialConcept.heading}</h4>
                  <button
                    type="button"
                    onClick={() => {
                      const current =
                        customMaterials[aiSubject]?.coreConcepts ?? SUBJECT_MAP[aiSubject].module.coreConcepts;
                      onUpdateCustomMaterial(aiSubject, {
                        coreConcepts: [...current, aiMaterialConcept],
                      });
                      setAiMaterialConcept(null);
                    }}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Tambahkan ke Modul
                  </button>
                </div>
                <p className="mt-2 text-xs text-emerald-900">{aiMaterialConcept.summary}</p>
              </div>
            )}

            {aiClassAnalysis && (
              <div className="mt-5 rounded-2xl bg-amber-50 p-5 text-xs text-slate-800">
                <div className="font-extrabold text-amber-900">Rekomendasi Agent Evaluasi Kelas</div>
                <p className="mt-1">{aiClassAnalysis.summary}</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div>
                    <div className="font-bold text-orange-800">Langkah Remedial:</div>
                    <ul className="mt-1 list-disc pl-4 space-y-1">
                      {aiClassAnalysis.remedialSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-bold text-emerald-800">Langkah Pengayaan:</div>
                    <ul className="mt-1 list-disc pl-4 space-y-1">
                      {aiClassAnalysis.enrichmentSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: KONFIGURASI ASAS & ADAPTIF V3 */}
      {activeTab === 'konfig' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-extrabold text-slate-900">
              Konfigurasi Ambang Adaptif & Distribusi Soal ASAS
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Mengatur batas Pengayaan, Penguatan, Remedial, serta komposisi default 50 soal evaluasi.
            </p>
            {cfgSavedMsg && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                {cfgSavedMsg}
              </div>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-bold text-slate-700">
                Minimal Pengayaan
                <input
                  type="number"
                  min={70}
                  max={100}
                  value={cfgDraft.enrichment_min}
                  onChange={(e) =>
                    setCfgDraft((c) => ({ ...c, enrichment_min: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Minimal Penguatan
                <input
                  type="number"
                  min={50}
                  max={90}
                  value={cfgDraft.penguatan_min}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setCfgDraft((c) => ({ ...c, penguatan_min: v, remedial_max: Math.max(0, v - 1) }));
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Maksimal Remedial
                <input
                  type="number"
                  value={cfgDraft.remedial_max}
                  readOnly
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                />
              </label>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              <label className="text-xs font-bold text-slate-700">
                Total Soal
                <input
                  type="number"
                  min={10}
                  max={60}
                  value={cfgDraft.default_question_count}
                  onChange={(e) =>
                    setCfgDraft((c) => ({ ...c, default_question_count: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Jumlah PG
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={cfgDraft.pg_count}
                  onChange={(e) => setCfgDraft((c) => ({ ...c, pg_count: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Jumlah MCMA
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={cfgDraft.mcma_count}
                  onChange={(e) =>
                    setCfgDraft((c) => ({ ...c, mcma_count: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
              <label className="text-xs font-bold text-slate-700">
                Jumlah Kategori
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={cfgDraft.kategori_count}
                  onChange={(e) =>
                    setCfgDraft((c) => ({ ...c, kategori_count: Number(e.target.value) }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </label>
            </div>

            <label className="mt-4 flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={cfgDraft.partial_scoring_mcma}
                onChange={(e) =>
                  setCfgDraft((c) => ({ ...c, partial_scoring_mcma: e.target.checked }))
                }
              />
              Aktifkan skor parsial pada soal PGK MCMA
            </label>

            <button
              type="button"
              onClick={async () => {
                const res = await updateAdaptiveConfigV3Api(
                  projectId,
                  cfgDraft,
                  session?.token ?? null
                );
                if (res.config) {
                  onAdaptiveConfigUpdated?.(res.config);
                  setCfgSavedMsg('Konfigurasi adaptif & distribusi evaluasi disimpan ke SQLite.');
                }
              }}
              className="mt-4 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
            >
              Simpan Konfigurasi V3
            </button>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <h3 className="text-base font-extrabold text-slate-900">Akses Cepat Studio AI V3</h3>
            <p className="mt-1 text-xs text-slate-600">
              Buka modul produksi kisi-kisi, workflow visual, validator soal, dan ekspor offline.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {(
                [
                  { id: 'v3-proyek', label: 'Manajemen Proyek' },
                  { id: 'v3-dokumen', label: 'Dokumen Sumber' },
                  { id: 'v3-mapping', label: 'Mapping Kurikulum' },
                  { id: 'v3-multimedia', label: 'Multimedia & Video' },
                  { id: 'v3-validator', label: 'Validator 12-Poin' },
                  { id: 'v3-orchestrator', label: 'Orchestrator & AI' },
                  { id: 'v3-workflow', label: 'Workflow Visual' },
                  { id: 'v3-ekspor', label: 'Pusat Ekspor ZIP/HTML' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateTab?.(item.id)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-sky-300 hover:bg-sky-50"
                >
                  {item.label} →
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
