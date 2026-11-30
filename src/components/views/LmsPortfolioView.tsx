import React, { useEffect, useState } from 'react';
import {
  AssignmentKind,
  AssignmentRecord,
  AssignmentSubmission,
  AssignmentTargetType,
  AttendanceRecord,
  AuthSession,
  EvaluationAttempt,
  ParentLinkRecord,
  PortfolioCategory,
  PortfolioItem,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import {
  createAssignmentApi,
  createPortfolioApi,
  deletePortfolioApi,
  fetchAssignmentsApi,
  fetchAttendanceApi,
  fetchParentLinksApi,
  fetchPortfoliosApi,
  gradeSubmissionApi,
  saveAttendanceApi,
  submitAssignmentApi,
  verifyParentCodeApi,
} from '../../services/api';
import { KKM_SCORE } from '../../utils/scoring';
import { TeacherAuthGate } from './TeacherAuthGate';
import {
  BookCheck,
  CalendarCheck,
  CheckCircle2,
  FolderKanban,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';

interface LmsPortfolioViewProps {
  activeStudent: StudentRecord;
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onRefreshState: () => Promise<void>;
}

type LmsSubTab = 'assignments' | 'portfolio' | 'attendance' | 'parent';

export const LmsPortfolioView: React.FC<LmsPortfolioViewProps> = ({
  activeStudent,
  students,
  attempts,
  session,
  onAuthenticated,
  onRefreshState,
}) => {
  const [subTab, setSubTab] = useState<LmsSubTab>('assignments');
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [parentLinks, setParentLinks] = useState<ParentLinkRecord[]>([]);
  const [notice, setNotice] = useState('');

  // Student submission input
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>({});

  // Teacher create assignment form
  const [asgSubject, setAsgSubject] = useState<SubjectId>('bahasa-indonesia');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgKind, setAsgKind] = useState<AssignmentKind>('LMS_TASK');
  const [asgTargetType, setAsgTargetType] = useState<AssignmentTargetType>('CLASS');
  const [asgTargetStudents, setAsgTargetStudents] = useState<string[]>([]);
  const [asgDueDate, setAsgDueDate] = useState('2026-12-10');

  // Teacher grade draft
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({});

  // Portfolio form
  const [portStudentId, setPortStudentId] = useState(activeStudent.student_id);
  const [portSubject, setPortSubject] = useState<SubjectId>('bahasa-indonesia');
  const [portTitle, setPortTitle] = useState('');
  const [portCategory, setPortCategory] = useState<PortfolioCategory>('Karya');
  const [portDesc, setPortDesc] = useState('');
  const [portFilterStudent, setPortFilterStudent] = useState('');

  // Attendance state
  const [attDate, setAttDate] = useState('2026-11-29');
  const [attMap, setAttMap] = useState<Record<string, AttendanceRecord['status']>>({});

  // Parent Hub state
  const [parentCode, setParentCode] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [linkedChild, setLinkedChild] = useState<StudentRecord | null>(null);
  const [parentError, setParentError] = useState('');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  useEffect(() => {
    setPortStudentId(activeStudent.student_id);
  }, [activeStudent.student_id]);

  const loadLmsData = async () => {
    const [asgData, portData, attData] = await Promise.all([
      fetchAssignmentsApi(),
      fetchPortfoliosApi(),
      fetchAttendanceApi(attDate),
    ]);
    setAssignments(asgData.assignments);
    setSubmissions(asgData.submissions);
    setPortfolios(portData);
    setAttendance(attData);
    const nextMap: Record<string, AttendanceRecord['status']> = {};
    for (const s of students) {
      const found = attData.find((a) => a.student_id === s.student_id);
      nextMap[s.student_id] = found?.status ?? 'Hadir';
    }
    setAttMap(nextMap);
  };

  useEffect(() => {
    loadLmsData();
  }, [attDate, students.length]);

  useEffect(() => {
    if (isTeacherOrAdmin && session?.token) {
      fetchParentLinksApi(session.token).then((res) => {
        if (res.links) setParentLinks(res.links);
      });
    }
  }, [isTeacherOrAdmin, session?.token]);

  useEffect(() => {
    if (session?.role === 'parent' && session.linkedStudentId) {
      const child = students.find((s) => s.student_id === session.linkedStudentId) ?? null;
      setLinkedChild(child);
    }
  }, [session, students]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token || !asgTitle.trim()) return;
    const res = await createAssignmentApi(
      {
        class_id: 'kelas-5-2026',
        subject_id: asgSubject,
        title: asgTitle.trim(),
        description: asgDesc.trim(),
        target_type: asgTargetType,
        target_student_ids: asgTargetType === 'CLASS' ? [] : asgTargetStudents,
        due_date: asgDueDate,
        assignment_type: asgKind,
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      setAssignments(res.assignments || []);
      setAsgTitle('');
      setAsgDesc('');
      setNotice('Tugas baru berhasil dibagikan kepada siswa.');
    }
  };

  const handleStudentSubmit = async (assignmentId: string) => {
    const text = submissionDrafts[assignmentId]?.trim();
    if (!text) return;
    const res = await submitAssignmentApi(assignmentId, {
      student_id: activeStudent.student_id,
      submission_text: text,
    });
    if (res.error) setNotice(res.error);
    else if (res.submissions) {
      setSubmissions(res.submissions);
      setSubmissionDrafts((prev) => ({ ...prev, [assignmentId]: '' }));
      setNotice(`Jawaban tugas berhasil dikirim oleh ${activeStudent.full_name} (+15 XP)!`);
      await onRefreshState();
    }
  };

  const handleGradeSubmission = async (submissionId: string) => {
    if (!session?.token) return;
    const draft = gradeDrafts[submissionId];
    const score = Number(draft?.score ?? 85);
    const res = await gradeSubmissionApi(
      submissionId,
      { score, feedback: draft?.feedback || 'Bagus, terus tingkatkan!' },
      session.token
    );
    if (res.error) setNotice(res.error);
    else if (res.submissions) {
      setSubmissions(res.submissions);
      setNotice('Nilai tugas berhasil disimpan.');
    }
  };

  const handleCreatePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portTitle.trim()) return;
    const res = await createPortfolioApi({
      student_id: portStudentId,
      subject_id: portSubject,
      title: portTitle.trim(),
      category: portCategory,
      description: portDesc.trim(),
    });
    if (res.error) setNotice(res.error);
    else if (res.portfolios) {
      setPortfolios(res.portfolios);
      setPortTitle('');
      setPortDesc('');
      setNotice('Karya portofolio berhasil disimpan (+20 XP)!');
      await onRefreshState();
    }
  };

  const handleDeletePortfolio = async (id: string) => {
    if (!session?.token) return;
    const res = await deletePortfolioApi(id, session.token);
    if (res.portfolios) setPortfolios(res.portfolios);
  };

  const handleSaveAttendance = async () => {
    if (!session?.token) return;
    const records = students.map((s) => ({
      student_id: s.student_id,
      status: attMap[s.student_id] || 'Hadir',
    }));
    const res = await saveAttendanceApi(
      { date: attDate, class_id: 'kelas-5-2026', records },
      session.token
    );
    if (res.error) setNotice(res.error);
    else if (res.attendance) {
      setAttendance(res.attendance);
      setNotice(`Presensi tanggal ${attDate} untuk ${records.length} siswa tersimpan.`);
    }
  };

  const handleVerifyParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentError('');
    const res = await verifyParentCodeApi({
      verificationCode: parentCode.trim(),
      guardianName: guardianName.trim(),
    });
    if (res.error || !res.session || !res.student) {
      setParentError(res.error || 'Kode tidak valid.');
      return;
    }
    onAuthenticated(res.session);
    setLinkedChild(res.student);
    setNotice(`Terhubung ke akun orang tua ${res.student.full_name}.`);
  };

  const visibleAssignments = assignments.filter(
    (a) =>
      isTeacherOrAdmin ||
      a.target_type === 'CLASS' ||
      a.target_student_ids.includes(activeStudent.student_id)
  );

  const displayedPortfolios = portFilterStudent
    ? portfolios.filter((p) => p.student_id === portFilterStudent)
    : portfolios;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Learning Management System & Portofolio · Kelas V
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
              Tugas LMS, Portofolio Siswa, Presensi & Parent Hub
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Siswa aktif saat ini: <strong>{activeStudent.full_name}</strong> · Terhubung ke
              Master Database 25 Siswa.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              { id: 'assignments', label: '1. Tugas LMS & MPI', icon: BookCheck },
              { id: 'portfolio', label: '2. Portofolio Siswa', icon: FolderKanban },
              { id: 'attendance', label: '3. Presensi Harian', icon: CalendarCheck },
              { id: 'parent', label: '4. Parent Hub', icon: Users },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                  subTab === t.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {notice && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        )}
      </section>

      {/* TAB 1: ASSIGNMENTS */}
      {subTab === 'assignments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-base font-extrabold text-slate-900">
              Daftar Penugasan ({visibleAssignments.length})
            </h2>
            {visibleAssignments.map((asg) => {
              const mySub = submissions.find(
                (s) =>
                  s.assignment_id === asg.assignment_id &&
                  s.student_id === activeStudent.student_id
              );
              const asgSubs = submissions.filter((s) => s.assignment_id === asg.assignment_id);

              return (
                <div
                  key={asg.assignment_id}
                  className="rounded-3xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-800">
                      {SUBJECT_MAP[asg.subject_id]?.shortName} · {asg.assignment_type} ·{' '}
                      {asg.target_type}
                    </span>
                    <span className="tabular-nums text-[11px] font-bold text-slate-500">
                      Tenggat: {asg.due_date}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-extrabold text-slate-900">{asg.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{asg.description}</p>

                  {/* Active Student Submission */}
                  <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-800">
                        Status {activeStudent.full_name.split(' ')[0]}:
                      </span>
                      <span
                        className={
                          mySub?.status === 'GRADED'
                            ? 'text-emerald-700'
                            : mySub?.status === 'SUBMITTED'
                              ? 'text-sky-700'
                              : 'text-amber-700'
                        }
                      >
                        {mySub ? `${mySub.status}${mySub.score !== null ? ` (Nilai ${mySub.score})` : ''}` : 'BELUM DIKUMPULKAN'}
                      </span>
                    </div>

                    {mySub?.submission_text && (
                      <p className="mt-1.5 text-xs text-slate-700">
                        <strong>Jawaban tersimpan:</strong> {mySub.submission_text}
                      </p>
                    )}
                    {mySub?.feedback && (
                      <p className="mt-1 text-xs font-semibold text-emerald-700">
                        Umpan balik guru: {mySub.feedback}
                      </p>
                    )}

                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={submissionDrafts[asg.assignment_id] ?? ''}
                        onChange={(e) =>
                          setSubmissionDrafts((prev) => ({
                            ...prev,
                            [asg.assignment_id]: e.target.value,
                          }))
                        }
                        placeholder="Tulis jawaban tugas siswa..."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleStudentSubmit(asg.assignment_id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
                      >
                        <Send className="h-3.5 w-3.5" /> Kumpul
                      </button>
                    </div>
                  </div>

                  {/* Teacher Grading List */}
                  {isTeacherOrAdmin && asgSubs.length > 0 && (
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                      <div className="text-[11px] font-extrabold uppercase text-slate-500">
                        Penilaian Guru ({asgSubs.length} Pengumpulan)
                      </div>
                      {asgSubs.map((sub) => {
                        const stu = students.find((s) => s.student_id === sub.student_id);
                        return (
                          <div
                            key={sub.submission_id}
                            className="rounded-xl border border-slate-200 p-3 text-xs"
                          >
                            <div className="flex justify-between font-bold text-slate-900">
                              <span>{stu?.full_name || sub.student_id}</span>
                              <span>{sub.status}</span>
                            </div>
                            <p className="mt-1 text-slate-600">{sub.submission_text}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="Nilai (0-100)"
                                value={
                                  gradeDrafts[sub.submission_id]?.score ??
                                  (sub.score !== null ? String(sub.score) : '88')
                                }
                                onChange={(e) =>
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sub.submission_id]: {
                                      score: e.target.value,
                                      feedback: prev[sub.submission_id]?.feedback ?? sub.feedback ?? '',
                                    },
                                  }))
                                }
                                className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Catatan umpan balik guru..."
                                value={
                                  gradeDrafts[sub.submission_id]?.feedback ?? sub.feedback ?? ''
                                }
                                onChange={(e) =>
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sub.submission_id]: {
                                      score:
                                        prev[sub.submission_id]?.score ??
                                        (sub.score !== null ? String(sub.score) : '88'),
                                      feedback: e.target.value,
                                    },
                                  }))
                                }
                                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleGradeSubmission(sub.submission_id)}
                                className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                              >
                                Nilai
                              </button>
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

          <div className="lg:col-span-5">
            {!isTeacherOrAdmin ? (
              <TeacherAuthGate
                title="Buat Tugas & Nilai (Guru)"
                subtitle="Masuk sebagai guru untuk membuat tugas baru dan memberi nilai"
                session={session}
                onAuthenticated={onAuthenticated}
              />
            ) : (
              <form
                onSubmit={handleCreateAssignment}
                className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3"
              >
                <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Plus className="h-5 w-5 text-sky-600" /> Buat Tugas LMS / Modul MPI
                </div>
                <select
                  value={asgSubject}
                  onChange={(e) => setAsgSubject(e.target.value as SubjectId)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder="Judul tugas..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  value={asgDesc}
                  onChange={(e) => setAsgDesc(e.target.value)}
                  placeholder="Instruksi lengkap untuk siswa..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={asgKind}
                    onChange={(e) => setAsgKind(e.target.value as AssignmentKind)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    <option value="LMS_TASK">Tugas LMS</option>
                    <option value="MPI_MODULE">Modul MPI</option>
                  </select>
                  <select
                    value={asgTargetType}
                    onChange={(e) => setAsgTargetType(e.target.value as AssignmentTargetType)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    <option value="CLASS">Seluruh Kelas V</option>
                    <option value="GROUP">Kelompok Tertentu</option>
                    <option value="INDIVIDUAL">Individu Siswa</option>
                  </select>
                </div>

                {asgTargetType !== 'CLASS' && (
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 p-2.5 space-y-1">
                    {students.map((s) => (
                      <label key={s.student_id} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={asgTargetStudents.includes(s.student_id)}
                          onChange={(e) => {
                            if (e.target.checked)
                              setAsgTargetStudents([...asgTargetStudents, s.student_id]);
                            else
                              setAsgTargetStudents(
                                asgTargetStudents.filter((id) => id !== s.student_id)
                              );
                          }}
                        />
                        {s.full_name}
                      </label>
                    ))}
                  </div>
                )}

                <label className="block text-xs font-bold text-slate-700">
                  Tenggat Pengumpulan
                  <input
                    type="date"
                    value={asgDueDate}
                    onChange={(e) => setAsgDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
                >
                  Terbitkan Tugas
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PORTFOLIO */}
      {subTab === 'portfolio' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreatePortfolio}
            className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3 lg:col-span-4"
          >
            <h2 className="text-base font-extrabold text-slate-900">Tambah Karya Portofolio</h2>
            <select
              value={portStudentId}
              onChange={(e) => setPortStudentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            >
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={portSubject}
                onChange={(e) => setPortSubject(e.target.value as SubjectId)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              <select
                value={portCategory}
                onChange={(e) => setPortCategory(e.target.value as PortfolioCategory)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
              >
                <option value="Karya">Karya</option>
                <option value="Project">Project</option>
                <option value="Reflection">Reflection</option>
                <option value="Learning Evidence">Learning Evidence</option>
                <option value="Achievement">Achievement</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={portTitle}
              onChange={(e) => setPortTitle(e.target.value)}
              placeholder="Judul karya / proyek siswa..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={portDesc}
              onChange={(e) => setPortDesc(e.target.value)}
              placeholder="Deskripsi hasil belajar atau refleksi karya..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              Simpan ke Portofolio (+20 XP)
            </button>
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                Etalase Portofolio Kelas V ({displayedPortfolios.length})
              </h2>
              <select
                value={portFilterStudent}
                onChange={(e) => setPortFilterStudent(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold"
              >
                <option value="">Semua Siswa</option>
                {students.map((s) => (
                  <option key={s.student_id} value={s.student_id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {displayedPortfolios.map((p) => {
                const owner = students.find((s) => s.student_id === p.student_id);
                return (
                  <div
                    key={p.portfolio_id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900">
                          {p.category} · {SUBJECT_MAP[p.subject_id]?.shortName}
                        </span>
                        {isTeacherOrAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeletePortfolio(p.portfolio_id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-extrabold text-slate-900">{p.title}</h3>
                      <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                    </div>
                    <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] font-semibold text-slate-500">
                      Oleh: <strong className="text-slate-800">{owner?.full_name}</strong> ·{' '}
                      {p.created_at.slice(0, 10)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ATTENDANCE */}
      {subTab === 'attendance' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6">
          {!isTeacherOrAdmin ? (
            <TeacherAuthGate
              title="Presensi Harian Kelas V"
              subtitle="Masuk sebagai Guru untuk mencatat dan memperbarui kehadiran 25 siswa"
              session={session}
              onAuthenticated={onAuthenticated}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Presensi Harian 25 Siswa Kelas V
                  </h2>
                  <p className="text-xs text-slate-600">
                    Tercatat pada database: {attendance.length} entri untuk tanggal {attDate}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleSaveAttendance}
                    className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700"
                  >
                    Simpan Presensi
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {students.map((st) => (
                  <div
                    key={st.student_id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <span className="truncate font-bold text-slate-900">
                      {st.student_number}. {st.full_name}
                    </span>
                    <select
                      value={attMap[st.student_id] || 'Hadir'}
                      onChange={(e) =>
                        setAttMap((prev) => ({
                          ...prev,
                          [st.student_id]: e.target.value as AttendanceRecord['status'],
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold"
                    >
                      <option value="Hadir">Hadir</option>
                      <option value="Izin">Izin</option>
                      <option value="Sakit">Sakit</option>
                      <option value="Alpa">Alpa</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: PARENT HUB */}
      {subTab === 'parent' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleVerifyParent}
            className="rounded-3xl border border-slate-200 bg-white p-6 space-y-3 lg:col-span-5"
          >
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Portal Verifikasi Orang Tua / Wali
            </div>
            <p className="text-xs text-slate-600">
              Masukkan kode verifikasi dari Guru Kelas (contoh format: <code>PJH-K5-01</code>)
              untuk melihat perkembangan belajar, nilai, tugas, dan kehadiran putra/putri Anda
              secara aman tanpa menampilkan data siswa lain atau NIK.
            </p>
            <label className="block text-xs font-bold text-slate-700">
              Kode Verifikasi Orang Tua *
              <input
                type="text"
                required
                value={parentCode}
                onChange={(e) => setParentCode(e.target.value)}
                placeholder="PJH-K5-01"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-bold uppercase"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Nama Orang Tua / Wali (opsional)
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Nama wali murid"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </label>
            {parentError && <p className="text-xs font-bold text-orange-700">{parentError}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              Verifikasi & Lihat Progres Anak
            </button>

            {isTeacherOrAdmin && parentLinks.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-extrabold uppercase text-slate-500">
                  Daftar Kode Akses Wali Murid (Guru)
                </div>
                <div className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[11px]">
                  {parentLinks.map((pl) => (
                    <div key={pl.parent_id} className="flex justify-between rounded bg-slate-50 px-2 py-1">
                      <span className="truncate font-semibold">{pl.student_name}</span>
                      <span className="font-mono font-bold text-sky-800">{pl.verification_code}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7">
            {linkedChild ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />
                      Akun Orang Tua Terhubung (Terisolasi 1 Siswa)
                    </div>
                    <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                      {linkedChild.full_name}
                    </h2>
                    <p className="text-xs text-slate-600">
                      NIS: {linkedChild.nis ?? 'Belum tersedia'} · NISN: {linkedChild.nisn ?? '-'} ·{' '}
                      {linkedChild.kelas}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-sky-50 px-4 py-2 text-right">
                    <div className="text-[11px] font-bold text-sky-800">Total XP</div>
                    <div className="tabular-nums text-lg font-extrabold text-slate-900">
                      {linkedChild.progress.xp} XP
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase text-slate-500">
                    Hasil Evaluasi ASAS Anak
                  </h3>
                  <div className="mt-2 space-y-2">
                    {attempts.filter((a) => a.studentId === linkedChild.student_id).length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada riwayat evaluasi ASAS.</p>
                    ) : (
                      attempts
                        .filter((a) => a.studentId === linkedChild.student_id)
                        .map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span className="font-bold">{SUBJECT_MAP[a.subjectId]?.name}</span>
                            <span
                              className={`tabular-nums font-extrabold ${
                                a.score >= KKM_SCORE ? 'text-emerald-700' : 'text-orange-700'
                              }`}
                            >
                              Nilai {a.score}
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase text-slate-500">
                    Portofolio Anak
                  </h3>
                  <div className="mt-2 space-y-2">
                    {portfolios.filter((p) => p.student_id === linkedChild.student_id).length ===
                    0 ? (
                      <p className="text-xs text-slate-500">Belum ada item portofolio.</p>
                    ) : (
                      portfolios
                        .filter((p) => p.student_id === linkedChild.student_id)
                        .map((p) => (
                          <div key={p.portfolio_id} className="rounded-xl bg-slate-50 p-3 text-xs">
                            <div className="font-bold text-slate-900">{p.title}</div>
                            <div className="text-slate-600">{p.description}</div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                Masukkan kode verifikasi orang tua di samping untuk memantau perkembangan anak
                secara langsung.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
