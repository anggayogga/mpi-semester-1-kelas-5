import React, { useEffect, useMemo, useState } from 'react';
import {
  AuthSession,
  EvaluationAttempt,
  StudentRecord,
  StudentSubjectEnrollment,
  SubjectCurriculum,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { getQuestionsBySubject } from '../../data/questions';
import {
  buildSubjectDashboardSummary,
  getDefaultSubjectEnrollment,
  KKM_SCORE,
} from '../../utils/scoring';
import {
  fetchEnrollmentsApi,
  fetchSubjectCurriculumsApi,
  updateEnrollmentApi,
  updateSubjectCurriculumApi,
} from '../../services/api';
import { TeacherAuthGate } from './TeacherAuthGate';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Gamepad2,
  Play,
  Save,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

interface SubjectCenterViewProps {
  activeStudent: StudentRecord;
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  roleMode: 'siswa' | 'guru';
  session: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onSelectSubjectAndGo: (
    subjectId: SubjectId,
    targetTab: 'materi' | 'permainan' | 'latihan' | 'evaluasi'
  ) => void;
}

export const SubjectCenterView: React.FC<SubjectCenterViewProps> = ({
  activeStudent,
  students,
  attempts,
  roleMode,
  session,
  onAuthenticated,
  onSelectSubjectAndGo,
}) => {
  const [curriculums, setCurriculums] = useState<SubjectCurriculum[]>([]);
  const [enrollments, setEnrollments] = useState<StudentSubjectEnrollment[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('bahasa-indonesia');
  const [editingCurriculum, setEditingCurriculum] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const [cpDraft, setCpDraft] = useState('');
  const [tpDraft, setTpDraft] = useState('');
  const [atpDraft, setAtpDraft] = useState('');
  const [modulDraft, setModulDraft] = useState('');
  const [bukuSiswaDraft, setBukuSiswaDraft] = useState('');
  const [bukuGuruDraft, setBukuGuruDraft] = useState('');
  const [kktpDraft, setKktpDraft] = useState('');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadData = async () => {
    setLoading(true);
    const [curList, enrList] = await Promise.all([
      fetchSubjectCurriculumsApi(),
      fetchEnrollmentsApi(),
    ]);
    setCurriculums(curList);
    setEnrollments(enrList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [students.length]);

  const isEnrolledForStudent = (student: StudentRecord, subjectId: SubjectId): boolean => {
    const row = enrollments.find(
      (e) => e.student_id === student.student_id && e.subject_id === subjectId
    );
    if (row) return row.enrolled;
    return getDefaultSubjectEnrollment(student.religion, subjectId);
  };

  const visibleSubjects = useMemo(() => {
    if (roleMode === 'guru' || isTeacherOrAdmin) return SUBJECTS;
    return SUBJECTS.filter((s) => isEnrolledForStudent(activeStudent, s.id));
  }, [roleMode, isTeacherOrAdmin, activeStudent, enrollments]);

  useEffect(() => {
    if (!visibleSubjects.some((s) => s.id === selectedSubjectId) && visibleSubjects[0]) {
      setSelectedSubjectId(visibleSubjects[0].id);
    }
  }, [visibleSubjects, selectedSubjectId]);

  const selectedSubject = SUBJECT_MAP[selectedSubjectId] ?? SUBJECTS[0];
  const selectedCurriculum = curriculums.find((c) => c.subject_id === selectedSubjectId);
  const subjectSummary = useMemo(
    () => buildSubjectDashboardSummary(selectedSubjectId, students, attempts),
    [selectedSubjectId, students, attempts]
  );
  const selectedEnrolledCount = useMemo(
    () => students.filter((st) => isEnrolledForStudent(st, selectedSubjectId)).length,
    [students, selectedSubjectId, enrollments]
  );

  const questionCount = useMemo(
    () => getQuestionsBySubject(selectedSubjectId).length,
    [selectedSubjectId]
  );

  const openEditCurriculum = () => {
    if (!isTeacherOrAdmin) {
      setShowAuthModal(true);
      return;
    }
    setCpDraft(selectedCurriculum?.cp ?? '');
    setTpDraft((selectedCurriculum?.tp ?? []).join('\n'));
    setAtpDraft((selectedCurriculum?.atp ?? []).join('\n'));
    setModulDraft(selectedCurriculum?.modul_ajar ?? '');
    setBukuSiswaDraft(selectedCurriculum?.buku_siswa ?? '');
    setBukuGuruDraft(selectedCurriculum?.buku_guru ?? '');
    setKktpDraft(selectedCurriculum?.kktp ?? `Nilai >= ${KKM_SCORE}`);
    setEditingCurriculum(true);
  };

  const handleSaveCurriculum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token) return;
    const res = await updateSubjectCurriculumApi(
      selectedSubjectId,
      {
        cp: cpDraft.trim(),
        tp: tpDraft
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        atp: atpDraft
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        modul_ajar: modulDraft.trim(),
        buku_siswa: bukuSiswaDraft.trim(),
        buku_guru: bukuGuruDraft.trim(),
        kktp: kktpDraft.trim(),
      },
      session.token
    );
    if (res.error) {
      setNotice(res.error);
      return;
    }
    if (res.curriculums) {
      setCurriculums(res.curriculums);
    }
    setEditingCurriculum(false);
    setNotice(`Perangkat ajar ${selectedSubject.name} berhasil disimpan.`);
  };

  const handleToggleReligionOverride = async (
    student: StudentRecord,
    subjectId: SubjectId,
    nextEnrolled: boolean
  ) => {
    if (!session?.token) {
      setShowAuthModal(true);
      return;
    }
    const res = await updateEnrollmentApi(
      {
        student_id: student.student_id,
        subject_id: subjectId,
        enrolled: nextEnrolled,
      },
      session.token
    );
    if (res.error) {
      setNotice(res.error);
      return;
    }
    if (res.enrollments) {
      setEnrollments(res.enrollments);
      setNotice(`Status mapel ${SUBJECT_MAP[subjectId].shortName} untuk ${student.full_name} diperbarui.`);
    }
  };

  const isReligionSubject = selectedSubjectId === 'pai' || selectedSubjectId === 'pak';
  const selectedReligionScope =
    selectedSubjectId === 'pai' ? 'Islam' : selectedSubjectId === 'pak' ? 'Kristen' : null;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Pusat Mata Pelajaran Kelas V · Fase C Kurikulum Merdeka 2026/2027
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {roleMode === 'guru' || isTeacherOrAdmin
                ? '11 Mata Pelajaran & Perangkat Ajar Kurikulum'
                : `${visibleSubjects.length} Mata Pelajaran Aktif untuk ${activeStudent.full_name.split(' ')[0]}`}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {roleMode === 'guru' || isTeacherOrAdmin
                ? 'Kelola CP, TP, ATP, Modul Ajar, KKTP, serta pemisahan wajib Pendidikan Agama Islam (12 siswa) dan Pendidikan Agama Kristen (13 siswa).'
                : `Menampilkan mata pelajaran sesuai agama terdaftar (${activeStudent.religion ?? 'Belum diisi'}) serta akses materi interaktif, game, latihan, dan evaluasi ASAS.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>{visibleSubjects.length} Mapel Ditampilkan</span>
            <span aria-hidden="true">·</span>
            <span>550 Butir Soal ASAS</span>
            <span aria-hidden="true">·</span>
            <span>KKM {KKM_SCORE}</span>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-emerald-700 hover:text-emerald-950"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 11-Subject Grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleSubjects.map((subj) => {
            const active = subj.id === selectedSubjectId;
            const summary = buildSubjectDashboardSummary(subj.id, students, attempts);
            const enrolledCount = students.filter((st) => isEnrolledForStudent(st, subj.id)).length;
            const totalSteps = 6;
            const completedSteps = Math.min(
              totalSteps,
              activeStudent.progress.completedModuleSteps[subj.id]?.length ?? 0
            );
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => {
                  setSelectedSubjectId(subj.id);
                  setEditingCurriculum(false);
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-sky-600 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-sky-800">{subj.shortName}</span>
                  <span className="tabular-nums">{enrolledCount} siswa</span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">{subj.name}</div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>
                    Modul {completedSteps}/{totalSteps}
                  </span>
                  <span>
                    Rata-rata: {summary.testedStudentCount > 0 ? summary.averageScore : '-'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Subject Workspace */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-sky-700">{selectedSubject.shortName}</span>
              <span aria-hidden="true">·</span>
              <span>Fase C Kelas V</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{questionCount} Soal ASAS</span>
              {selectedReligionScope && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-800">
                    Khusus Agama {selectedReligionScope}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{selectedSubject.name}</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">{selectedSubject.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectSubjectAndGo(selectedSubjectId, 'materi')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <BookOpen className="h-3.5 w-3.5" /> Buka Materi
            </button>
            <button
              type="button"
              onClick={() => onSelectSubjectAndGo(selectedSubjectId, 'permainan')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Gamepad2 className="h-3.5 w-3.5" /> Game
            </button>
            <button
              type="button"
              onClick={() => onSelectSubjectAndGo(selectedSubjectId, 'latihan')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Play className="h-3.5 w-3.5" /> Latihan
            </button>
            <button
              type="button"
              onClick={() => onSelectSubjectAndGo(selectedSubjectId, 'evaluasi')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <ClipboardList className="h-3.5 w-3.5" /> Evaluasi ASAS
            </button>
          </div>
        </div>

        {/* Subject KPI Row */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-500">Peserta Terdaftar</div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {selectedEnrolledCount} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {selectedReligionScope
                ? `Terpisah otomatis (${selectedReligionScope})`
                : 'Seluruh rombel Kelas V'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-500">Rata-rata Nilai ASAS</div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-sky-700">
              {subjectSummary.testedStudentCount > 0 ? subjectSummary.averageScore : '-'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {subjectSummary.testedStudentCount} siswa sudah diuji
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-500">Tuntas KKM (≥ {KKM_SCORE})</div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
              {subjectSummary.passedCount} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Siap pengayaan & proyek</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-500">Perlu Remedial (&lt; {KKM_SCORE})</div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-amber-700">
              {subjectSummary.remedialCount} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Terhubung ke Pusat Remedial</div>
          </div>
        </div>

        {/* Curriculum Package (CP / TP / ATP / Modul / Buku / KKTP) */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">
              Perangkat Kurikulum Merdeka ({selectedSubject.shortName})
            </h3>
            {!editingCurriculum && (
              <button
                type="button"
                onClick={openEditCurriculum}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit CP / TP / ATP (Guru)
              </button>
            )}
          </div>

          {loading ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-xs text-slate-500">
              Memuat perangkat kurikulum...
            </div>
          ) : editingCurriculum ? (
            <form onSubmit={handleSaveCurriculum} className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700 md:col-span-2">
                  Capaian Pembelajaran (CP)
                  <textarea
                    rows={2}
                    required
                    value={cpDraft}
                    onChange={(e) => setCpDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Tujuan Pembelajaran (TP — satu baris per TP)
                  <textarea
                    rows={4}
                    value={tpDraft}
                    onChange={(e) => setTpDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Alur Tujuan Pembelajaran (ATP — satu baris per langkah)
                  <textarea
                    rows={4}
                    value={atpDraft}
                    onChange={(e) => setAtpDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Modul Ajar / Strategi
                  <input
                    type="text"
                    value={modulDraft}
                    onChange={(e) => setModulDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  KKTP (Kriteria Ketercapaian Tujuan Pembelajaran)
                  <input
                    type="text"
                    value={kktpDraft}
                    onChange={(e) => setKktpDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Buku Siswa
                  <input
                    type="text"
                    value={bukuSiswaDraft}
                    onChange={(e) => setBukuSiswaDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Buku Guru
                  <input
                    type="text"
                    value={bukuGuruDraft}
                    onChange={(e) => setBukuGuruDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan Perangkat Kurikulum
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCurriculum(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-bold text-slate-500">Capaian Pembelajaran (CP)</div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">
                    {selectedCurriculum?.cp || selectedSubject.description}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-bold text-slate-500">Tujuan Pembelajaran (TP)</div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {(selectedCurriculum?.tp ?? []).map((item, idx) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong className="tabular-nums text-slate-900">TP {idx + 1}:</strong> {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-bold text-slate-500">Alur Tujuan Pembelajaran (ATP)</div>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-700">
                    {(selectedCurriculum?.atp ?? []).map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                  <div>
                    <span className="font-bold text-slate-500">Modul Ajar: </span>
                    <span className="text-slate-800">{selectedCurriculum?.modul_ajar || '-'}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Buku Siswa: </span>
                    <span className="text-slate-800">{selectedCurriculum?.buku_siswa || '-'}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">Buku Guru: </span>
                    <span className="text-slate-800">{selectedCurriculum?.buku_guru || '-'}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">KKTP: </span>
                    <span className="font-semibold text-emerald-800">
                      {selectedCurriculum?.kktp || `Tuntas minimal ${KKM_SCORE}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Strict PAI vs PAK Enrollment Matrix (Visible for Religion Subjects or Teacher Mode) */}
        {(isReligionSubject || isTeacherOrAdmin || roleMode === 'guru') && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-sky-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Peserta Terdaftar {selectedSubject.shortName} & Pemisahan PAI vs PAK
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                12 Islam (PAI) · 13 Kristen (PAK) — perubahan manual hanya oleh Guru/Admin
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {students.map((st) => {
                const enrolled = isEnrolledForStudent(st, selectedSubjectId);
                return (
                  <div
                    key={st.student_id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      enrolled
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-slate-50/50 text-slate-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">
                        <span className="tabular-nums text-slate-500 mr-1.5">
                          #{st.student_number ?? '-'}
                        </span>
                        {st.full_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Agama: {st.religion ?? 'Belum diisi'}
                      </div>
                    </div>
                    {isTeacherOrAdmin ? (
                      <button
                        type="button"
                        onClick={() => handleToggleReligionOverride(st, selectedSubjectId, !enrolled)}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          enrolled
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {enrolled ? 'Terdaftar' : 'Nonaktif'}
                      </button>
                    ) : (
                      <span className="whitespace-nowrap shrink-0 text-[11px] font-semibold">
                        {enrolled ? 'Aktif' : 'Tidak ikut'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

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
              aria-label="Tutup login guru"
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
