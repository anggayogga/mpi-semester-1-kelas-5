import React, { useEffect, useState } from 'react';
import { AuthSession, EvaluationAttempt, StudentRecord, SubjectId } from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import {
  assignStudentToClassApi,
  EnrichedClassRecord,
  fetchClassesApi,
  removeStudentFromClassApi,
  updateClassApi,
} from '../../services/api';
import { KKM_SCORE } from '../../utils/scoring';
import { TeacherAuthGate } from './TeacherAuthGate';
import { BookOpen, GraduationCap, Save, Users, X } from 'lucide-react';

interface ClassManagementViewProps {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onRefreshState: () => Promise<void>;
}

export const ClassManagementView: React.FC<ClassManagementViewProps> = ({
  students,
  attempts,
  session,
  onAuthenticated,
  onRefreshState,
}) => {
  const [classes, setClasses] = useState<EnrichedClassRecord[]>([]);
  const [homeroomInput, setHomeroomInput] = useState('');
  const [yearInput, setYearInput] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectId[]>([]);
  const [assignStudentId, setAssignStudentId] = useState('');
  const [notice, setNotice] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadClasses = async () => {
    const list = await fetchClassesApi();
    setClasses(list);
    if (list[0]) {
      setHomeroomInput(list[0].homeroom_teacher);
      setYearInput(list[0].academic_year);
      setSelectedSubjects(list[0].subjects);
    }
  };

  useEffect(() => {
    loadClasses();
  }, [students.length]);

  const activeClass = classes[0];
  const classMembers = students.filter((s) => s.class_id === activeClass?.class_id);
  const unassignedStudents = students.filter((s) => !s.class_id);

  const maleCount = classMembers.filter((s) => s.gender === 'L').length;
  const femaleCount = classMembers.filter((s) => s.gender === 'P').length;
  const verifiedCount = classMembers.filter((s) => s.verification_status === 'VERIFIED').length;

  const classScores = attempts.filter((a) =>
    classMembers.some((m) => m.student_id === a.studentId)
  );
  const avgScore =
    classScores.length > 0
      ? Math.round(classScores.reduce((acc, a) => acc + a.score, 0) / classScores.length)
      : 0;

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTeacherOrAdmin || !session?.token || !activeClass) {
      setShowAuthModal(true);
      return;
    }
    const res = await updateClassApi(
      activeClass.class_id,
      {
        homeroom_teacher: homeroomInput,
        academic_year: yearInput,
        subjects: selectedSubjects,
      },
      session.token
    );
    if (res.error) setNotice(res.error);
    else {
      setNotice('Pengaturan kelas & mata pelajaran berhasil diperbarui.');
      await loadClasses();
    }
  };

  const handleAssignStudent = async () => {
    if (!assignStudentId || !activeClass) return;
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    await assignStudentToClassApi(activeClass.class_id, assignStudentId, session.token);
    setAssignStudentId('');
    await onRefreshState();
    await loadClasses();
  };

  const handleRemoveFromClass = async (sid: string) => {
    if (!activeClass) return;
    if (!isTeacherOrAdmin || !session?.token) {
      setShowAuthModal(true);
      return;
    }
    await removeStudentFromClassApi(activeClass.class_id, sid, session.token);
    await onRefreshState();
    await loadClasses();
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Manajemen Rombel · {activeClass?.school_name || 'SD Negeri 1 Pujiharjo'}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
              {activeClass?.class_name || 'Kelas V'} · Tahun Ajaran{' '}
              {activeClass?.academic_year || '2026/2027'}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Wali Kelas: <strong>{activeClass?.homeroom_teacher || 'Wali Kelas V'}</strong> ·{' '}
              {classMembers.length} Siswa Terdaftar · {selectedSubjects.length} Mata Pelajaran Aktif
            </p>
          </div>
          {!isTeacherOrAdmin && (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700"
            >
              Masuk Mode Guru untuk Edit Kelas
            </button>
          )}
        </div>

        {notice && (
          <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        )}

        {/* Real DB Class Analytics */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-sky-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-800">
              <Users className="h-4 w-4" /> Jumlah Siswa Kelas V
            </div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {classMembers.length} Siswa
            </div>
            <div className="text-[11px] text-slate-600">
              {maleCount} Laki-laki · {femaleCount} Perempuan
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50 p-4">
            <div className="text-xs font-bold text-emerald-800">Kesiapan Data Master</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {verifiedCount} / {classMembers.length}
            </div>
            <div className="text-[11px] text-slate-600">Siswa berstatus VERIFIED</div>
          </div>

          <div className="rounded-2xl bg-amber-50 p-4">
            <div className="text-xs font-bold text-amber-800">Rata-rata Evaluasi ASAS</div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {avgScore}
            </div>
            <div className="text-[11px] text-slate-600">KKM Sekolah: {KKM_SCORE}</div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <BookOpen className="h-4 w-4 text-sky-600" /> Mata Pelajaran
            </div>
            <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {selectedSubjects.length} Mapel
            </div>
            <div className="text-[11px] text-slate-600">Kurikulum Merdeka 2026/2027</div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Class Configuration */}
        <form
          onSubmit={handleSaveClass}
          className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-sky-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Pengaturan Kelas & Mata Pelajaran
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              Wali Kelas V
              <input
                type="text"
                value={homeroomInput}
                onChange={(e) => setHomeroomInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700">
              Tahun Pelajaran
              <input
                type="text"
                value={yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              />
            </label>

            <div>
              <span className="block text-xs font-bold text-slate-700">
                Mata Pelajaran Diampu
              </span>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                {SUBJECTS.map((subj) => {
                  const checked = selectedSubjects.includes(subj.id);
                  return (
                    <label
                      key={subj.id}
                      className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked)
                            setSelectedSubjects([...selectedSubjects, subj.id]);
                          else
                            setSelectedSubjects(selectedSubjects.filter((id) => id !== subj.id));
                        }}
                      />
                      {subj.name}
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
            >
              <Save className="h-3.5 w-3.5" /> Simpan Pengaturan Kelas
            </button>
          </div>
        </form>

        {/* Class Student Assignment */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-slate-900">
              Anggota Kelas V ({classMembers.length} Siswa)
            </h2>
            {unassignedStudents.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={assignStudentId}
                  onChange={(e) => setAssignStudentId(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold"
                >
                  <option value="">Pilih siswa belum masuk kelas...</option>
                  {unassignedStudents.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAssignStudent}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Masukkan
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 max-h-[440px] space-y-2 overflow-y-auto pr-1">
            {classMembers.map((m) => (
              <div
                key={m.student_id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="tabular-nums font-bold text-slate-500 mr-2">
                    #{m.student_number ?? '-'}
                  </span>
                  <span className="font-extrabold text-slate-900">{m.full_name}</span>
                  <span className="ml-2 text-slate-500">
                    ({m.gender ?? '-'} · NIS {m.nis ?? 'Belum ada'})
                  </span>
                </div>
                {classMembers.length > 1 && isTeacherOrAdmin && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFromClass(m.student_id)}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Lepas
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-2xl bg-sky-50 p-3.5 text-xs text-sky-900">
            <strong>Keterkaitan Modul MPI:</strong> {selectedSubjects.map((s) => SUBJECT_MAP[s]?.shortName).join(' · ')}
          </div>
        </div>
      </div>

      {showAuthModal && !isTeacherOrAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="absolute right-4 top-4 z-10 rounded-lg bg-slate-100 p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            <TeacherAuthGate
              session={session}
              onAuthenticated={(sess) => {
                onAuthenticated(sess);
                setShowAuthModal(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
