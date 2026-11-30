import React, { useEffect, useMemo, useState } from 'react';
import {
  AssignmentRecord,
  AttendanceRecord,
  AuthSession,
  EnrichmentPlan,
  EvaluationAttempt,
  RemedialPlan,
  StudentGroup,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECT_MAP } from '../../data/subjects';
import {
  buildClassGradebook,
  getDefaultSubjectEnrollment,
  KKM_SCORE,
  SUBJECT_ORDER,
} from '../../utils/scoring';
import {
  fetchAssignmentsApi,
  fetchAttendanceApi,
  fetchEnrichmentPlansApi,
  fetchGroupsApi,
  fetchRemedialPlansApi,
} from '../../services/api';
import { StudentAvatar } from '../visuals/StudentAvatar';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';

interface WaliKelasDashboardViewProps {
  students: StudentRecord[];
  attempts: EvaluationAttempt[];
  session: AuthSession | null;
  onNavigateTab: (
    tab:
      | 'siswa'
      | 'kelas'
      | 'mapel'
      | 'kelompok'
      | 'remedial'
      | 'refleksi'
      | 'jadwal'
      | 'lms'
      | 'ai'
      | 'guru'
  ) => void;
  onOpenStudentProfile: (studentId: string) => void;
}

export const WaliKelasDashboardView: React.FC<WaliKelasDashboardViewProps> = ({
  students,
  attempts,
  session,
  onNavigateTab,
  onOpenStudentProfile,
}) => {
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [remedials, setRemedials] = useState<RemedialPlan[]>([]);
  const [enrichments, setEnrichments] = useState<EnrichmentPlan[]>([]);
  const [filterReligion, setFilterReligion] = useState<'ALL' | 'Islam' | 'Kristen'>('ALL');

  useEffect(() => {
    Promise.all([
      fetchAttendanceApi('2026-11-29'),
      fetchAssignmentsApi(),
      fetchGroupsApi(),
      fetchRemedialPlansApi(),
      fetchEnrichmentPlansApi(),
    ]).then(([att, asg, grp, rem, enr]) => {
      setAttendance(att);
      setAssignments(asg.assignments);
      setGroups(grp);
      setRemedials(rem);
      setEnrichments(enr);
    });
  }, [students.length]);

  const gradebook = useMemo(
    () => buildClassGradebook(students, attempts),
    [students, attempts]
  );

  const needsVerification = useMemo(
    () => students.filter((s) => s.verification_status !== 'VERIFIED' || !s.nis),
    [students]
  );

  const islamCount = students.filter((s) => s.religion === 'Islam').length;
  const kristenCount = students.filter((s) => s.religion === 'Kristen').length;
  const withPhotoCount = students.filter((s) => Boolean(s.profile_photo)).length;
  const presentCount = attendance.filter((a) => a.status === 'Hadir').length;

  const filteredStudents = useMemo(() => {
    if (filterReligion === 'ALL') return students;
    return students.filter((s) => s.religion === filterReligion);
  }, [students, filterReligion]);

  const workflowSteps = [
    {
      step: '01',
      title: 'Master Data 25 Siswa & Foto',
      detail: `${students.length} siswa aktif · ${withPhotoCount} foto diunggah · ${needsVerification.length} perlu verifikasi NIS`,
      tab: 'siswa' as const,
      ready: students.length === 25,
    },
    {
      step: '02',
      title: '11 Mata Pelajaran & Pemisahan PAI/PAK',
      detail: `${islamCount} Islam (PAI) · ${kristenCount} Kristen (PAK) · 550 soal aktif`,
      tab: 'mapel' as const,
      ready: islamCount > 0 && kristenCount > 0,
    },
    {
      step: '03',
      title: 'Presensi & Penugasan LMS',
      detail: `${presentCount}/${students.length} hadir · ${assignments.length} tugas LMS aktif`,
      tab: 'lms' as const,
      ready: assignments.length > 0,
    },
    {
      step: '04',
      title: 'Pembentukan Kelompok Belajar',
      detail: `${groups.length} kelompok tercatat untuk proyek & diskusi`,
      tab: 'kelompok' as const,
      ready: groups.length > 0,
    },
    {
      step: '05',
      title: 'Program Remedial & Pengayaan',
      detail: `${remedials.length} rencana remedial · ${enrichments.length} rencana pengayaan`,
      tab: 'remedial' as const,
      ready: remedials.length > 0 || enrichments.length > 0,
    },
    {
      step: '06',
      title: 'Refleksi & Catatan Wali Kelas',
      detail: 'Dokumentasi faktual non-diagnostik & tindak lanjut orang tua',
      tab: 'refleksi' as const,
      ready: true,
    },
    {
      step: '07',
      title: 'Jadwal & Kalender Pendidikan',
      detail: 'Jadwal Senin–Sabtu & agenda ASAS 2026/2027',
      tab: 'jadwal' as const,
      ready: true,
    },
    {
      step: '08',
      title: 'AI Teacher Studio & Perangkat Ajar',
      detail: 'Generator Modul Ajar, LKPD, Soal & Analisis Kelas',
      tab: 'ai' as const,
      ready: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-sky-700">
              Pusat Komando Wali Kelas V · SD Negeri 1 Pujiharjo
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Dashboard Wali Kelas & Matriks Ketercapaian 11 Mapel
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Pemantauan terpadu 25 siswa resmi, validasi NIS/NISN, distribusi PAI vs PAK, presensi,
              kelompok belajar, remedial, dan pengayaan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('siswa')}
              className="whitespace-nowrap shrink-0 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              Kelola 25 Siswa
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('guru')}
              className="whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Rekap Nilai & Ekspor
            </button>
          </div>
        </div>

        {/* 4 Clean KPI Blocks */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Users className="h-4 w-4 text-sky-600" /> Populasi Kelas V
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {students.length} Siswa
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {islamCount} Islam (PAI) · {kristenCount} Kristen (PAK)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ShieldAlert className="h-4 w-4 text-amber-600" /> Status Verifikasi Data
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-amber-700">
              {needsVerification.length} Perlu Cek
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {needsVerification.map((n) => n.full_name.split(' ')[0]).join(', ') || 'Semua terverifikasi'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <CalendarCheck className="h-4 w-4 text-emerald-600" /> Presensi & Tugas
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
              {presentCount}/{students.length} Hadir
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {assignments.length} tugas LMS · {groups.length} kelompok
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Sparkles className="h-4 w-4 text-sky-600" /> Tindak Lanjut Belajar
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {remedials.length} / {enrichments.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              Remedial aktif / Pengayaan aktif
            </div>
          </div>
        </div>
      </section>

      {/* Verification Alert Strip if missing NIS */}
      {needsVerification.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h2 className="text-sm font-bold text-amber-950">
                  Verifikasi Data Siswa Belum Lengkap ({needsVerification.length} Siswa)
                </h2>
                <p className="mt-0.5 text-xs text-amber-900">
                  Data tidak boleh dikarang: {needsVerification.map((s) => `${s.full_name} (NIS ${s.nis ?? 'belum tersedia'})`).join(', ')}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenStudentProfile(needsVerification[0].student_id)}
              className="whitespace-nowrap shrink-0 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800"
            >
              Verifikasi Profil
            </button>
          </div>
        </section>
      )}

      {/* Automated Workflow Navigator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">Alur Kerja Otomatis Wali Kelas V</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {workflowSteps.map((w) => (
            <button
              key={w.step}
              type="button"
              onClick={() => onNavigateTab(w.tab)}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition hover:border-sky-300 hover:bg-sky-50/40"
            >
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-sky-700">{w.step}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> {w.ready ? 'Aktif' : 'Siap Diisi'}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-slate-900">{w.title}</div>
                <p className="mt-1 text-xs text-slate-600">{w.detail}</p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sky-700">
                Buka Modul <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 25-Student Attainment Matrix across 11 Subjects */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Matriks Ketercapaian 25 Siswa (11 Mata Pelajaran)
            </h2>
            <p className="text-xs text-slate-500">
              Nilai mata pelajaran agama otomatis mengikuti agama terdaftar (PAI untuk Islam, PAK untuk Kristen).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'ALL', label: `Semua (${students.length})` },
                { id: 'Islam', label: `Islam / PAI (${islamCount})` },
                { id: 'Kristen', label: `Kristen / PAK (${kristenCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterReligion(opt.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterReligion === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="p-2.5">No</th>
                <th className="p-2.5">Nama Siswa</th>
                <th className="p-2.5">Agama</th>
                {SUBJECT_ORDER.map((sid) => (
                  <th key={sid} className="p-2.5 text-center whitespace-nowrap">
                    {SUBJECT_MAP[sid].shortName}
                  </th>
                ))}
                <th className="p-2.5 text-center">Rata-rata</th>
                <th className="p-2.5 text-right">Profil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((st, idx) => {
                const row = gradebook.find((g) => g.studentId === st.student_id);
                return (
                  <tr key={st.student_id} className="hover:bg-slate-50/70">
                    <td className="tabular-nums p-2.5 text-slate-500">
                      {st.student_number ?? idx + 1}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        <StudentAvatar
                          avatarId={st.avatarId}
                          photoUrl={st.profile_photo}
                          name={st.full_name}
                          size={28}
                        />
                        <span className="font-semibold text-slate-900 whitespace-nowrap">
                          {st.full_name}
                        </span>
                      </div>
                    </td>
                    <td className="p-2.5 text-slate-600 whitespace-nowrap">
                      {st.religion ?? '-'}
                    </td>
                    {SUBJECT_ORDER.map((sid: SubjectId) => {
                      const enrolled = getDefaultSubjectEnrollment(st.religion, sid);
                      if (!enrolled) {
                        return (
                          <td key={sid} className="p-2.5 text-center text-slate-300">
                            ·
                          </td>
                        );
                      }
                      const score = row?.scores[sid];
                      return (
                        <td
                          key={sid}
                          className={`tabular-nums p-2.5 text-center font-semibold ${
                            score === undefined
                              ? 'text-slate-400'
                              : score >= KKM_SCORE
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {score ?? '-'}
                        </td>
                      );
                    })}
                    <td className="tabular-nums p-2.5 text-center font-bold text-sky-800">
                      {row?.average ?? '-'}
                    </td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenStudentProfile(st.student_id)}
                        className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-50"
                      >
                        13 Tab
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!session && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <ClipboardCheck className="h-3.5 w-3.5" /> Untuk mengubah data siswa atau menyetujui rencana remedial, masuk sebagai Guru Kelas pada tab terkait.
          </p>
        )}
      </section>
    </div>
  );
};
