import React, { useEffect, useMemo, useState } from 'react';
import {
  AiArtifactType,
  AiRecommendationRecord,
  AiTutorMode,
  AuthSession,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getDefaultSubjectEnrollment } from '../../utils/scoring';
import {
  fetchAiRecommendationsApi,
  generateAiArtifactApi,
  requestAiTeacherAssistantApi,
  requestAiTutorApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import { Bot, FileText, Send, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

interface AiLearningHubViewProps {
  activeStudent: StudentRecord;
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
}

interface ChatItem {
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
}

const TUTOR_MODES: Array<{ id: AiTutorMode; label: string }> = [
  { id: 'belajar', label: 'Belajar Konsep' },
  { id: 'bertanya', label: 'Tanya Jawab' },
  { id: 'latihan', label: 'Latihan Terbimbing' },
  { id: 'kuis', label: 'Kuis Mini' },
  { id: 'tantangan', label: 'Tantangan HOTS' },
  { id: 'refleksi', label: 'Refleksi' },
  { id: 'remedial', label: 'Pendampingan Remedial' },
  { id: 'pengayaan', label: 'Pengayaan' },
];

const ARTIFACT_OPTIONS: Array<{ id: AiArtifactType; label: string }> = [
  { id: 'modul_ajar', label: 'Modul Ajar Kurikulum Merdeka' },
  { id: 'materi', label: 'Materi Ringkas Kontekstual' },
  { id: 'lkpd', label: 'LKPD Aktivitas Siswa' },
  { id: 'soal', label: 'Paket Soal Kisi-Kisi ASAS' },
  { id: 'rubrik', label: 'Rubrik Penilaian Kinerja' },
  { id: 'proyek', label: 'Panduan Proyek Kelompok' },
  { id: 'simulasi', label: 'Skenario Simulasi Kelas' },
  { id: 'asesmen', label: 'Instrumen Asesmen Formatif' },
  { id: 'analisis', label: 'Analisis Ketercapaian Kelas' },
  { id: 'refleksi', label: 'Pertanyaan Refleksi Terarah' },
  { id: 'rekomendasi', label: 'Rekomendasi Tindak Lanjut' },
];

const TEACHER_QUICK_COMMANDS = [
  'Tampilkan daftar siswa yang datanya belum terverifikasi atau belum memiliki NIS',
  'Siapa saja siswa yang belum mengumpulkan tugas LMS terbaru?',
  'Kelompokkan 25 siswa Kelas V menjadi kelompok remedial (< 75) dan pengayaan (>= 75)',
  'Analisis ketercapaian 11 mata pelajaran dan pemisahan 12 siswa PAI vs 13 siswa PAK',
  'Susun rencana belajar mingguan Kelas V SD Negeri 1 Pujiharjo',
];

export const AiLearningHubView: React.FC<AiLearningHubViewProps> = ({
  activeStudent,
  session,
  onAuthenticated,
}) => {
  const [tab, setTab] = useState<'tutor' | 'teacher' | 'generator'>('tutor');

  const enrolledSubjects = useMemo(
    () => SUBJECTS.filter((s) => getDefaultSubjectEnrollment(activeStudent.religion, s.id)),
    [activeStudent.religion]
  );

  // Student AI Tutor state
  const [tutorSubject, setTutorSubject] = useState<SubjectId>('matematika');
  const [tutorMode, setTutorMode] = useState<AiTutorMode>('belajar');
  const [tutorInput, setTutorInput] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState<ChatItem[]>([
    {
      role: 'assistant',
      text: `Halo ${activeStudent.full_name.split(' ')[0]}! Aku Kakak Tutor AI. Pilih mode belajar di atas dan tanyakan materi apa saja untuk persiapan ASAS Kelas V.`,
      meta: 'Privasi aktif: hanya membaca profil belajar non-sensitif milikmu.',
    },
  ]);

  // Teacher AI Assistant state
  const [teacherInput, setTeacherInput] = useState('');
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [teacherMessages, setTeacherMessages] = useState<ChatItem[]>([]);

  // Teacher Artifact Generator state
  const [artKind, setArtKind] = useState<AiArtifactType>('modul_ajar');
  const [artSubject, setArtSubject] = useState<SubjectId>('ipas');
  const [artTopic, setArtTopic] = useState('Siklus Air & Keseimbangan Ekosistem');
  const [artPrompt, setArtPrompt] = useState('');
  const [artLoading, setArtLoading] = useState(false);
  const [artResult, setArtResult] = useState<{ title: string; content: string; meta?: string } | null>(null);
  const [recommendations, setRecommendations] = useState<AiRecommendationRecord[]>([]);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  useEffect(() => {
    if (!enrolledSubjects.some((s) => s.id === tutorSubject) && enrolledSubjects[0]) {
      setTutorSubject(enrolledSubjects[0].id);
    }
  }, [enrolledSubjects, tutorSubject]);

  useEffect(() => {
    if (isTeacherOrAdmin && session?.token) {
      fetchAiRecommendationsApi(session.token).then(setRecommendations).catch(() => {});
    }
  }, [isTeacherOrAdmin, session?.token]);

  const handleSendTutor = async (promptText?: string) => {
    const msg = (promptText ?? tutorInput).trim();
    if (!msg || tutorLoading) return;
    setTutorMessages((prev) => [...prev, { role: 'user', text: `[${tutorMode}] ${msg}` }]);
    if (!promptText) setTutorInput('');
    setTutorLoading(true);
    const res = await requestAiTutorApi({
      studentId: activeStudent.student_id,
      subjectId: tutorSubject,
      mode: tutorMode,
      message: msg,
    });
    setTutorLoading(false);
    setTutorMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        text: res.error || res.reply || 'Maaf, belum ada jawaban.',
        meta: res.privacyGuard,
      },
    ]);
  };

  const handleSendTeacherQuery = async (cmdText?: string) => {
    const query = (cmdText ?? teacherInput).trim();
    if (!query || teacherLoading || !session?.token) return;
    setTeacherMessages((prev) => [...prev, { role: 'user', text: query }]);
    if (!cmdText) setTeacherInput('');
    setTeacherLoading(true);
    const res = await requestAiTeacherAssistantApi(query, session.token);
    setTeacherLoading(false);
    setTeacherMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        text: res.error || res.reply || 'Tidak ada respons.',
        meta: res.privacyGuard,
      },
    ]);
  };

  const handleGenerateArtifact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token || artLoading) return;
    setArtLoading(true);
    const topicVal = artTopic.trim() || SUBJECT_MAP[artSubject].name;
    const res = await generateAiArtifactApi(
      {
        artifactType: artKind,
        subjectId: artSubject,
        topic: topicVal,
        notes: artPrompt.trim(),
      },
      session.token
    );
    setArtLoading(false);
    if (res.error) {
      setArtResult({ title: 'Pemberitahuan', content: res.error });
    } else if (res.content) {
      setArtResult({
        title: `${artKind.toUpperCase()} — ${SUBJECT_MAP[artSubject].shortName}: ${topicVal}`,
        content: res.content,
        meta: `Mode: ${res.aiMode || 'kurikulum'} · NIK & data pribadi tidak dikirim ke AI.`,
      });
      if (res.recommendations) setRecommendations(res.recommendations);
      else fetchAiRecommendationsApi(session.token).then(setRecommendations).catch(() => {});
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              AI Learning Hub · 8 Mode Tutor Siswa & Generator Perangkat Ajar Guru
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              AI Tutor, Asisten Guru & Generator Perangkat Ajar
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Setiap kueri AI dilindungi Privacy Filter: NIK, alamat, dan data sensitif tidak pernah
              dikirim ke model AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('tutor')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold ${
                tab === 'tutor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Tutor (8 Mode)
            </button>
            <button
              type="button"
              onClick={() => setTab('teacher')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold ${
                tab === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Bot className="h-3.5 w-3.5" /> AI Asisten Guru
            </button>
            <button
              type="button"
              onClick={() => setTab('generator')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold ${
                tab === 'generator' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Generator Perangkat Ajar
            </button>
          </div>
        </div>
      </section>

      {/* TAB 1: STUDENT AI TUTOR (8 MODES) */}
      {tab === 'tutor' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <UserCheck className="h-4 w-4 text-sky-600" />
              Siswa Aktif: <strong className="text-slate-900">{activeStudent.full_name}</strong>
              <span className="text-slate-400">·</span>
              <span>{activeStudent.religion === 'Kristen' ? 'PAK' : 'PAI'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600">Mata Pelajaran:</span>
              <select
                value={tutorSubject}
                onChange={(e) => setTutorSubject(e.target.value as SubjectId)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold"
              >
                {enrolledSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 8 Scaffolding Modes */}
          <div>
            <div className="mb-2 text-xs font-bold text-slate-600">Pilih Mode Pendampingan AI:</div>
            <div className="flex flex-wrap gap-1.5">
              {TUTOR_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTutorMode(m.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    tutorMode === m.id
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              `Jelaskan materi utama ${SUBJECT_MAP[tutorSubject].shortName} dengan contoh sederhana`,
              `Beri 1 latihan singkat ${SUBJECT_MAP[tutorSubject].shortName} lalu tunggu jawabanku`,
              `Apa tips penguatan ${SUBJECT_MAP[tutorSubject].shortName} untuk persiapan ASAS?`,
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSendTutor(chip)}
                className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
            {tutorMessages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3.5 text-xs ${
                  m.role === 'user'
                    ? 'ml-auto max-w-xl bg-sky-600 text-white'
                    : 'mr-auto max-w-2xl border border-slate-200 bg-white text-slate-800'
                }`}
              >
                <div className="whitespace-pre-line leading-relaxed">{m.text}</div>
                {m.meta && (
                  <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" /> {m.meta}
                  </div>
                )}
              </div>
            ))}
            {tutorLoading && (
              <div className="text-xs font-semibold text-slate-500">
                Kakak Tutor AI ({tutorMode}) sedang menyiapkan jawaban...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendTutor();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={tutorInput}
              onChange={(e) => setTutorInput(e.target.value)}
              placeholder={`Tanyakan materi ${SUBJECT_MAP[tutorSubject].shortName} dalam mode ${tutorMode}...`}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={tutorLoading || !tutorInput.trim()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Kirim
            </button>
          </form>
        </section>
      )}

      {/* TAB 2: AI TEACHER ASSISTANT */}
      {tab === 'teacher' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="AI Teacher Assistant (Khusus Guru)"
              subtitle="Autentikasi diperlukan untuk menganalisis data 25 siswa dan 11 mata pelajaran"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Terhubung ke Master Database 25 Siswa · 11 Mapel · 12 PAI / 13 PAK · NIK tidak pernah
                dikirim ke AI.
              </div>

              <div className="flex flex-wrap gap-2">
                {TEACHER_QUICK_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleSendTeacherQuery(cmd)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
                {teacherMessages.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Pilih salah satu perintah cepat di atas atau ketik pertanyaan analisis kelas Anda.
                  </div>
                ) : (
                  teacherMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl p-3.5 text-xs ${
                        m.role === 'user'
                          ? 'ml-auto max-w-xl bg-slate-900 text-white'
                          : 'mr-auto max-w-3xl border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      <div className="whitespace-pre-line leading-relaxed">{m.text}</div>
                      {m.meta && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> {m.meta}
                        </div>
                      )}
                    </div>
                  ))
                )}
                {teacherLoading && (
                  <div className="text-xs font-semibold text-slate-500">
                    Menganalisis database resmi 25 siswa Kelas V...
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendTeacherQuery();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={teacherInput}
                  onChange={(e) => setTeacherInput(e.target.value)}
                  placeholder="Tulis perintah analisis untuk AI Teacher Assistant..."
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={teacherLoading || !teacherInput.trim()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> Analisis
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: TEACHER ARTIFACT GENERATOR + SAVED RECOMMENDATIONS */}
      {tab === 'generator' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Generator Perangkat Ajar AI (Khusus Guru)"
              subtitle="Buat Modul Ajar, LKPD, Soal ASAS, Rubrik, Proyek, dan Rekomendasi Kelas V"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={handleGenerateArtifact} className="space-y-3 lg:col-span-5">
                <h2 className="text-base font-bold text-slate-900">
                  Buat Perangkat Ajar & Asesmen (11 Jenis)
                </h2>
                <label className="block text-xs font-bold text-slate-700">
                  Jenis Perangkat Ajar
                  <select
                    value={artKind}
                    onChange={(e) => setArtKind(e.target.value as AiArtifactType)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {ARTIFACT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Mata Pelajaran (11 Mapel)
                  <select
                    value={artSubject}
                    onChange={(e) => setArtSubject(e.target.value as SubjectId)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Topik / Indikator Kisi-Kisi
                  <input
                    type="text"
                    required
                    value={artTopic}
                    onChange={(e) => setArtTopic(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Catatan Konteks Tambahan (Opsional)
                  <textarea
                    rows={3}
                    value={artPrompt}
                    onChange={(e) => setArtPrompt(e.target.value)}
                    placeholder="Contoh: Sertakan konteks lingkungan pertanian Tirtoyudo dan aktivitas kelompok..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                  />
                </label>

                <button
                  type="submit"
                  disabled={artLoading}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {artLoading ? 'Menyusun Perangkat...' : 'Susun & Simpan Rekomendasi AI'}
                </button>
              </form>

              <div className="space-y-4 lg:col-span-7">
                {artResult ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                    <h3 className="text-sm font-bold text-slate-900">{artResult.title}</h3>
                    <div className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                      {artResult.content}
                    </div>
                    {artResult.meta && (
                      <div className="mt-3 text-[11px] font-semibold text-emerald-700">
                        {artResult.meta}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    Pilih jenis perangkat ajar di samping untuk menghasilkan draf siap pakai
                    Kurikulum Merdeka Kelas V.
                  </div>
                )}

                {recommendations.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h3 className="text-xs font-bold text-slate-700">
                      Riwayat Perangkat & Rekomendasi AI Tersimpan ({recommendations.length})
                    </h3>
                    <div className="mt-2.5 max-h-52 space-y-2 overflow-y-auto">
                      {recommendations.slice(0, 6).map((rec) => (
                        <button
                          key={rec.rec_id}
                          type="button"
                          onClick={() =>
                            setArtResult({
                              title: rec.title,
                              content: rec.content,
                              meta: `Disimpan pada ${rec.created_at.slice(0, 10)}`,
                            })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-sky-50"
                        >
                          <div className="font-bold text-slate-900">{rec.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {rec.scope} · {rec.created_at.slice(0, 10)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
