import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord, SubjectId } from '../../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  assignTeacherDraftV4Api,
  createAssignmentV4Api,
  fetchAssignmentsV4Api,
  fetchTeacherDraftsV4Api,
  generateAiSubmissionFeedbackV4Api,
  generateTeacherDraftV4Api,
  reviewSubmissionV4Api,
  submitAssignmentV4Api,
  updateTeacherDraftV4Api,
  V4AssignmentRow,
  V4SubmissionRow,
  V4TeacherDraft,
} from '../../../services/v4Api';
import {
  CheckCircle2,
  ClipboardEdit,
  Download,
  FileText,
  Send,
  Sparkles,
} from 'lucide-react';

interface GuruAiAssistantViewProps {
  session: AuthSession | null;
  activeStudent: StudentRecord;
  students: StudentRecord[];
}

export const GuruAiAssistantView: React.FC<GuruAiAssistantViewProps> = ({
  session,
  activeStudent,
  students,
}) => {
  const [drafts, setDrafts] = useState<V4TeacherDraft[]>([]);
  const [selectedDraft, setSelectedDraft] = useState<V4TeacherDraft | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const [form, setForm] = useState({
    subjectId: 'ipas' as SubjectId,
    classId: 'cls-5-2026',
    material: 'Rantai Makanan & Ekosistem Tirtoyudo',
    objective: 'Siswa mampu menguraikan peran produsen, konsumen, dan dekomposer.',
    indicator: 'Mengidentifikasi komponen ekosistem dan dampaknya terhadap keseimbangan alam',
    durationMinutes: 35,
    activityType: 'RPP & Aktivitas Interaktif',
    difficulty: 'Sedang (L2)',
  });

  // Enhanced Assignments V4
  const [assignments, setAssignments] = useState<V4AssignmentRow[]>([]);
  const [submissions, setSubmissions] = useState<V4SubmissionRow[]>([]);
  const [newAsg, setNewAsg] = useState({
    subject_id: 'bahasa-indonesia' as SubjectId,
    title: '',
    description: '',
    due_date: '2026-12-15',
    rubric: 'Ketepatan isi (50%), Kerapian kalimat (30%), Contoh kontekstual (20%)',
    submission_type: 'TEXT_OR_LINK',
  });
  const [submitTexts, setSubmitTexts] = useState<Record<string, string>>({});
  const [submitLinks, setSubmitLinks] = useState<Record<string, string>>({});
  const [reviewFeedbacks, setReviewFeedbacks] = useState<Record<string, string>>({});
  const [reviewScores, setReviewScores] = useState<Record<string, number>>({});

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadData = useCallback(async () => {
    try {
      const asgRes = await fetchAssignmentsV4Api();
      setAssignments(asgRes.assignments);
      setSubmissions(asgRes.submissions);
      if (isTeacherOrAdmin && session?.token) {
        const dRes = await fetchTeacherDraftsV4Api(session.token);
        setDrafts(dRes.drafts);
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat data tugas.' });
    }
  }, [isTeacherOrAdmin, session?.token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await generateTeacherDraftV4Api(session?.token, form);
      setDrafts(res.drafts);
      setSelectedDraft(res.draft);
      setEditTitle(res.draft.title);
      setEditContent(res.draft.content);
      setNotice({
        type: 'ok',
        text: `Draf berhasil dibuat (${res.aiEngine}). Silakan sunting sebelum ditugaskan ke kelas.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat draf.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedDraft) return;
    setNotice(null);
    try {
      const res = await updateTeacherDraftV4Api(session?.token, selectedDraft.draft_id, {
        title: editTitle,
        content: editContent,
      });
      setDrafts(res.drafts);
      setNotice({ type: 'ok', text: 'Perubahan draf disimpan.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan draf.' });
    }
  };

  const handleAssignDraft = async () => {
    if (!selectedDraft) return;
    setNotice(null);
    try {
      const res = await assignTeacherDraftV4Api(
        session?.token,
        selectedDraft.draft_id,
        form.classId,
        'MATERI'
      );
      setDrafts(res.drafts);
      setNotice({ type: 'ok', text: 'Draf berhasil dipublikasikan ke Classroom Feed Kelas V!' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mempublikasikan draf.' });
    }
  };

  const handleExportDraft = () => {
    if (!editContent) return;
    const blob = new Blob([`${editTitle}\n\n${editContent}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${editTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      await createAssignmentV4Api(session?.token, {
        class_id: 'cls-5-2026',
        ...newAsg,
      });
      setNewAsg({ ...newAsg, title: '', description: '' });
      await loadData();
      setNotice({ type: 'ok', text: 'Tugas V4 dengan rubrik berhasil dibuat.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat tugas.' });
    }
  };

  const handleSubmitStudentWork = async (assignmentId: string) => {
    const text = (submitTexts[assignmentId] || '').trim();
    if (!text) return;
    setNotice(null);
    try {
      const res = await submitAssignmentV4Api(assignmentId, {
        student_id: activeStudent.student_id,
        submission_text: text,
        attachment_link: submitLinks[assignmentId] || undefined,
      });
      await loadData();
      setNotice({
        type: 'ok',
        text: `Karya ${activeStudent.full_name} terkumpul (${res.v4_status}).`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengumpulkan tugas.' });
    }
  };

  const handleAiFeedbackDraft = async (sub: V4SubmissionRow, rubric: string) => {
    try {
      const res = await generateAiSubmissionFeedbackV4Api(session?.token, sub.submission_id, rubric);
      setReviewFeedbacks({ ...reviewFeedbacks, [sub.submission_id]: res.draftFeedback });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat draf umpan balik.' });
    }
  };

  const handleReviewSubmission = async (
    subId: string,
    status: 'REVIEWED' | 'RETURNED' | 'GRADED'
  ) => {
    try {
      await reviewSubmissionV4Api(session?.token, subId, {
        score: reviewScores[subId] ?? 85,
        feedback: reviewFeedbacks[subId] || 'Sudah ditinjau oleh guru.',
        v4_status: status,
      });
      await loadData();
      setNotice({ type: 'ok', text: `Penilaian diperbarui (${status}).` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan review.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-bold text-slate-900">
          Guru AI Assistant & Manajemen Tugas Terstruktur V4
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Rancang RPP, materi, LKPD, rubrik, atau kuis berbasis kisi-kisi, edit draf sebelum terbit, dan kelola pengumpulan tugas siswa.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Teacher Draft Generator */}
      <section className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleGenerateDraft} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">Studio Perencanaan Guru AI</h3>
          </div>

          {!isTeacherOrAdmin && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Masuk sebagai Guru atau Administrator di tab School Hub & Auth V4 untuk menyusun dan menyimpan draf Guru AI.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Mata Pelajaran</label>
              <select
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value as SubjectId })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Jenis Draf</label>
              <select
                value={form.activityType}
                onChange={(e) => setForm({ ...form, activityType: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="RPP & Aktivitas Interaktif">RPP & Aktivitas Interaktif</option>
                <option value="LKPD Kontekstual">LKPD Kontekstual</option>
                <option value="Ringkasan Materi Siswa">Ringkasan Materi Siswa</option>
                <option value="Paket Remedial">Paket Remedial</option>
                <option value="Paket Pengayaan HOTS">Paket Pengayaan HOTS</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            required
            placeholder="Topik Materi"
            value={form.material}
            onChange={(e) => setForm({ ...form, material: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Tujuan Pembelajaran"
            value={form.objective}
            onChange={(e) => setForm({ ...form, objective: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Indikator Kisi-Kisi"
            value={form.indicator}
            onChange={(e) => setForm({ ...form, indicator: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="number"
              min={10}
              max={120}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Dasar (L1)">Dasar (L1)</option>
              <option value="Sedang (L2)">Sedang (L2)</option>
              <option value="HOTS (L3)">HOTS (L3)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={!isTeacherOrAdmin || busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {busy ? 'Menyusun Draf...' : 'Buat Draf Guru AI'}
          </button>
        </form>

        {/* Draft Editor */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardEdit className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">Editor Draf & Publikasi</h3>
            </div>
            {drafts.length > 0 && (
              <select
                value={selectedDraft?.draft_id || ''}
                onChange={(e) => {
                  const found = drafts.find((d) => d.draft_id === e.target.value) || null;
                  setSelectedDraft(found);
                  if (found) {
                    setEditTitle(found.title);
                    setEditContent(found.content);
                  }
                }}
                className="max-w-[200px] rounded-lg border border-slate-300 px-2 py-1 text-xs"
              >
                <option value="">Pilih draf tersimpan...</option>
                {drafts.map((d) => (
                  <option key={d.draft_id} value={d.draft_id}>{d.title}</option>
                ))}
              </select>
            )}
          </div>

          <input
            type="text"
            placeholder="Judul draf..."
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
          />
          <textarea
            rows={10}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            placeholder="Hasil draf akan tampil di sini dan dapat Anda sunting sepenuhnya..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!selectedDraft}
              onClick={() => void handleSaveDraft()}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Simpan Edit
            </button>
            <button
              type="button"
              disabled={!editContent}
              onClick={handleExportDraft}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor .TXT
            </button>
            <button
              type="button"
              disabled={!selectedDraft || !isTeacherOrAdmin}
              onClick={() => void handleAssignDraft()}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Terbitkan ke Classroom Feed
            </button>
          </div>
        </div>
      </section>

      {/* Assignments V4 & Submissions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-sky-600" />
          <h3 className="text-base font-bold text-slate-900">
            Tugas Rubrik V4 & Umpan Balik Siswa ({assignments.length})
          </h3>
        </div>

        {isTeacherOrAdmin && (
          <form onSubmit={handleCreateAssignment} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
            <select
              value={newAsg.subject_id}
              onChange={(e) => setNewAsg({ ...newAsg, subject_id: e.target.value as SubjectId })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Judul tugas baru"
              value={newAsg.title}
              onChange={(e) => setNewAsg({ ...newAsg, title: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={newAsg.due_date}
              onChange={(e) => setNewAsg({ ...newAsg, due_date: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Instruksi singkat tugas"
              value={newAsg.description}
              onChange={(e) => setNewAsg({ ...newAsg, description: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Buat Tugas V4
            </button>
          </form>
        )}

        <div className="space-y-4">
          {assignments.map((asg) => {
            const asgSubs = submissions.filter((s) => s.assignment_id === asg.assignment_id);
            const mySub = asgSubs.find((s) => s.student_id === activeStudent.student_id);
            return (
              <div key={asg.assignment_id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{asg.title}</h4>
                    <p className="text-xs text-slate-600">
                      {SUBJECT_MAP[asg.subject_id]?.shortName} · Batas waktu: {asg.due_date} · Rubrik: {asg.rubric || 'Kualitas & ketepatan konsep'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    {asgSubs.length} pengumpulan
                  </span>
                </div>
                <p className="text-xs text-slate-700">{asg.description}</p>

                {/* Student submission form */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Kumpulkan Tugas sebagai {activeStudent.full_name}
                    {mySub ? ` (Status: ${mySub.v4_status}${mySub.score !== null ? ` · Nilai ${mySub.score}` : ''})` : ''}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Tulis jawaban atau ringkasan karya..."
                      value={submitTexts[asg.assignment_id] ?? mySub?.submission_text ?? ''}
                      onChange={(e) =>
                        setSubmitTexts({ ...submitTexts, [asg.assignment_id]: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Tautan/Nama file lampiran (opsional)"
                      value={submitLinks[asg.assignment_id] ?? ''}
                      onChange={(e) =>
                        setSubmitLinks({ ...submitLinks, [asg.assignment_id]: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSubmitStudentWork(asg.assignment_id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Kirim Tugas (+XP)
                  </button>
                </div>

                {/* Teacher review list */}
                {isTeacherOrAdmin && asgSubs.length > 0 && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <p className="text-xs font-bold text-slate-700">Daftar Penilaian Guru:</p>
                    {asgSubs.map((sub) => {
                      const st = students.find((x) => x.student_id === sub.student_id);
                      return (
                        <div key={sub.submission_id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {st?.full_name || sub.student_id} — {sub.v4_status}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleAiFeedbackDraft(sub, asg.rubric)}
                              className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700"
                            >
                              <Sparkles className="h-3 w-3" />
                              Draf Feedback AI
                            </button>
                          </div>
                          <p className="text-slate-700">{sub.submission_text}</p>
                          <div className="grid gap-2 sm:grid-cols-4">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={reviewScores[sub.submission_id] ?? sub.score ?? 85}
                              onChange={(e) =>
                                setReviewScores({
                                  ...reviewScores,
                                  [sub.submission_id]: Number(e.target.value),
                                })
                              }
                              className="rounded border border-slate-300 px-2 py-1"
                            />
                            <input
                              type="text"
                              placeholder="Umpan balik guru (dapat disunting)..."
                              value={reviewFeedbacks[sub.submission_id] ?? sub.feedback ?? ''}
                              onChange={(e) =>
                                setReviewFeedbacks({
                                  ...reviewFeedbacks,
                                  [sub.submission_id]: e.target.value,
                                })
                              }
                              className="rounded border border-slate-300 px-2 py-1 sm:col-span-2"
                            />
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.submission_id, 'REVIEWED')}
                                className="flex-1 rounded bg-emerald-600 px-2 py-1 font-semibold text-white"
                              >
                                Nilai
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.submission_id, 'RETURNED')}
                                className="rounded border border-amber-300 bg-amber-50 px-2 py-1 font-semibold text-amber-800"
                              >
                                Revisi
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
