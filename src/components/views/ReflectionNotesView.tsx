import React, { useEffect, useState } from 'react';
import {
  AuthSession,
  HomeroomNote,
  HomeroomVisibility,
  ReflectionRecord,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import {
  createReflectionApi,
  deleteHomeroomNoteApi,
  deleteReflectionApi,
  fetchHomeroomNotesApi,
  fetchReflectionsApi,
  upsertHomeroomNoteApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import { BookHeart, FileText, Lock, Plus, Trash2 } from 'lucide-react';

interface ReflectionNotesViewProps {
  activeStudent: StudentRecord;
  students: StudentRecord[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onRefreshState: () => Promise<void>;
}

export const ReflectionNotesView: React.FC<ReflectionNotesViewProps> = ({
  activeStudent,
  students,
  session,
  onAuthenticated,
  onRefreshState,
}) => {
  const [subTab, setSubTab] = useState<'refleksi' | 'catatan'>('refleksi');
  const [reflections, setReflections] = useState<ReflectionRecord[]>([]);
  const [notes, setNotes] = useState<HomeroomNote[]>([]);
  const [notice, setNotice] = useState('');

  // 6-part Student/Teacher Reflection form
  const [refSubject, setRefSubject] = useState<SubjectId>('bahasa-indonesia');
  const [refMood, setRefMood] = useState('Senang & Semangat');
  const [refLearned, setRefLearned] = useState('');
  const [refEasy, setRefEasy] = useState('');
  const [refHard, setRefHard] = useState('');
  const [refQuestion, setRefQuestion] = useState('');
  const [refNextStep, setRefNextStep] = useState('');

  // Homeroom Note form (non-diagnostic factual observation)
  const [noteStudentId, setNoteStudentId] = useState(activeStudent.student_id);
  const [noteCategory, setNoteCategory] = useState<HomeroomNote['category']>('Perkembangan');
  const [noteObs, setNoteObs] = useState('');
  const [noteAction, setNoteAction] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<HomeroomVisibility>('parent_visible');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  useEffect(() => {
    setNoteStudentId(activeStudent.student_id);
  }, [activeStudent.student_id]);

  const loadData = async () => {
    const [refList, noteList] = await Promise.all([
      fetchReflectionsApi(),
      fetchHomeroomNotesApi(undefined, session?.token ?? null),
    ]);
    setReflections(refList);
    setNotes(noteList);
  };

  useEffect(() => {
    loadData();
  }, [session?.token, session?.role]);

  const studentName = (id: string | null) =>
    (id ? students.find((s) => s.student_id === id)?.full_name : null) ?? 'Kelas V';

  const handleSubmitReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refLearned.trim()) return;
    const res = await createReflectionApi({
      author_role: isTeacherOrAdmin ? 'teacher' : 'student',
      student_id: activeStudent.student_id,
      subject_id: refSubject,
      q_learned: refLearned.trim(),
      q_understood: refEasy.trim(),
      q_confused: refHard.trim(),
      q_feeling: refMood,
      q_favorite: refQuestion.trim(),
      q_next_goal: refNextStep.trim(),
      teacher_note: '',
    });
    if (res.error) setNotice(res.error);
    else {
      setRefLearned('');
      setRefEasy('');
      setRefHard('');
      setRefQuestion('');
      setRefNextStep('');
      await loadData();
      await onRefreshState();
      setNotice('Refleksi belajar 6 bagian berhasil disimpan!');
    }
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token || !noteObs.trim()) return;
    const res = await upsertHomeroomNoteApi(
      {
        student_id: noteStudentId,
        category: noteCategory,
        visibility: noteVisibility,
        content: noteObs.trim(),
        follow_up: noteAction.trim(),
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      setNoteObs('');
      setNoteAction('');
      await loadData();
      setNotice('Catatan wali kelas tersimpan dengan kontrol visibilitas RBAC.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Pusat Refleksi Pembelajaran & Catatan Wali Kelas
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Refleksi 6 Bagian & Dokumentasi Faktual Guru
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Siswa merefleksikan proses belajarnya secara positif; wali kelas mencatat pengamatan
              faktual non-diagnostik dengan pengaturan akses guru/orang tua/siswa.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab('refleksi')}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
                subTab === 'refleksi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Refleksi Belajar ({reflections.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('catatan')}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
                subTab === 'catatan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Catatan Wali Kelas ({notes.length})
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Tutup
            </button>
          </div>
        )}
      </section>

      {subTab === 'refleksi' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitReflection}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <BookHeart className="h-4 w-4 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">
                Tulis Refleksi ({activeStudent.full_name.split(' ')[0]})
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-bold text-slate-700">
                Mata Pelajaran
                <select
                  value={refSubject}
                  onChange={(e) => setRefSubject(e.target.value as SubjectId)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold text-slate-700">
                1. Perasaan / Sikap
                <select
                  value={refMood}
                  onChange={(e) => setRefMood(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="Senang & Semangat">Senang & Semangat</option>
                  <option value="Cukup Paham">Cukup Paham</option>
                  <option value="Perlu Latihan Lagi">Perlu Latihan Lagi</option>
                  <option value="Ingin Bertanya ke Guru">Ingin Bertanya ke Guru</option>
                </select>
              </label>
            </div>

            <label className="block text-xs font-bold text-slate-700">
              2. Hal yang Saya Pelajari Hari Ini *
              <textarea
                rows={2}
                required
                value={refLearned}
                onChange={(e) => setRefLearned(e.target.value)}
                placeholder="Contoh: Saya belajar langkah siklus air dan penghematan air..."
                className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              3. Bagian yang Mudah Dipahami
              <input
                type="text"
                value={refEasy}
                onChange={(e) => setRefEasy(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              4. Bagian yang Masih Sulit
              <input
                type="text"
                value={refHard}
                onChange={(e) => setRefHard(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              5. Pertanyaan yang Ingin Ditanyakan
              <input
                type="text"
                value={refQuestion}
                onChange={(e) => setRefQuestion(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              6. Rencana Langkah Berikutnya
              <input
                type="text"
                value={refNextStep}
                onChange={(e) => setRefNextStep(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal"
              />
            </label>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" /> Simpan Refleksi (+15 XP)
            </button>
          </form>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-bold text-slate-900">
              Riwayat Refleksi Siswa & Guru ({reflections.length})
            </h2>
            {reflections.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">Belum ada catatan refleksi.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reflections.map((entry) => (
                  <div
                    key={entry.reflection_id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {studentName(entry.student_id)} ·{' '}
                          {entry.subject_id ? SUBJECT_MAP[entry.subject_id]?.shortName : 'Umum'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {entry.author_role === 'teacher' ? 'Refleksi Guru' : 'Refleksi Siswa'} ·{' '}
                          {entry.q_feeling || 'Refleksi'} · {entry.created_at.slice(0, 10)}
                        </div>
                      </div>
                      {isTeacherOrAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!session?.token) return;
                            await deleteReflectionApi(entry.reflection_id, session.token);
                            await loadData();
                          }}
                          aria-label="Hapus refleksi"
                          className="rounded-lg border border-slate-200 bg-white p-1 text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 font-medium text-slate-800">{entry.q_learned || entry.teacher_note}</p>
                    <div className="mt-2 grid gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
                      {entry.q_understood && <div>Mudah: {entry.q_understood}</div>}
                      {entry.q_confused && <div>Perlu Latihan: {entry.q_confused}</div>}
                      {entry.q_favorite && <div>Pertanyaan / Favorit: {entry.q_favorite}</div>}
                      {entry.q_next_goal && <div>Langkah Berikutnya: {entry.q_next_goal}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            {!isTeacherOrAdmin ? (
              <TeacherAuthGate
                title="Catatan Wali Kelas (Guru)"
                subtitle="Masuk sebagai Guru Kelas untuk menambah catatan faktual siswa dan mengatur visibilitas"
                session={session}
                onAuthenticated={onAuthenticated}
              />
            ) : (
              <form onSubmit={handleSubmitNote} className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-sky-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Tambah Catatan Faktual Wali Kelas
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500">
                  Tulis pengamatan perilaku belajar secara objektif dan faktual (hindari label atau
                  diagnosis medis/psikologis).
                </p>
                <label className="block text-xs font-bold text-slate-700">
                  Siswa
                  <select
                    value={noteStudentId}
                    onChange={(e) => setNoteStudentId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    {students.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Kategori
                    <select
                      value={noteCategory}
                      onChange={(e) => setNoteCategory(e.target.value as HomeroomNote['category'])}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="Perkembangan">Perkembangan</option>
                      <option value="Karakter">Karakter</option>
                      <option value="Sosial">Sosial</option>
                      <option value="Akademik">Akademik</option>
                      <option value="Pendampingan">Pendampingan</option>
                    </select>
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Visibilitas RBAC
                    <select
                      value={noteVisibility}
                      onChange={(e) => setNoteVisibility(e.target.value as HomeroomVisibility)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="teacher_only">Khusus Guru</option>
                      <option value="parent_visible">Terlihat Orang Tua</option>
                      <option value="student_visible">Terlihat Siswa & Ortu</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-700">
                  Pengamatan Faktual *
                  <textarea
                    rows={3}
                    required
                    value={noteObs}
                    onChange={(e) => setNoteObs(e.target.value)}
                    placeholder="Contoh: Aktif memimpin diskusi kelompok IPAS dan membantu teman merapikan alat..."
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Rencana Tindak Lanjut
                  <input
                    type="text"
                    value={noteAction}
                    onChange={(e) => setNoteAction(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Simpan Catatan Wali Kelas
                </button>
              </form>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Arsip Catatan Wali Kelas ({notes.length})
              </h2>
              {!isTeacherOrAdmin && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Lock className="h-3 w-3" /> Catatan khusus guru disembunyikan
                </span>
              )}
            </div>
            {notes.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                Belum ada catatan yang terlihat untuk peran Anda saat ini.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {notes.map((n) => (
                  <div
                    key={n.note_id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {studentName(n.student_id)} · {n.category}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {n.created_at.slice(0, 10)} · Akses: {n.visibility}
                        </div>
                      </div>
                      {isTeacherOrAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!session?.token) return;
                            await deleteHomeroomNoteApi(n.note_id, session.token);
                            await loadData();
                          }}
                          aria-label="Hapus catatan"
                          className="rounded-lg border border-slate-200 bg-white p-1 text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-slate-800">{n.content}</p>
                    {n.follow_up && (
                      <p className="mt-1 text-sky-800 font-semibold">
                        Tindak lanjut: {n.follow_up}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
