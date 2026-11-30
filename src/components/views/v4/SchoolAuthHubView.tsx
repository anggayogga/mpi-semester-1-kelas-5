import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord } from '../../../types/mpi';
import {
  V4ClassRecord,
  V4ExtendedRole,
  V4PasswordResetRequest,
  V4School,
  V4UserAccount,
} from '../../../types/v4';
import {
  changePasswordV4Api,
  claimInitialPasswordV4Api,
  createUserV4Api,
  fetchAuthDirectoryV4Api,
  fetchSchoolHubV4Api,
  fetchUsersV4Api,
  loginV4Api,
  requestForgotPasswordV4Api,
  resetUserPasswordV4Api,
  updateSchoolHubV4Api,
  updateUserV4Api,
  V4DirectoryUser,
  V4SchoolHierarchy,
} from '../../../services/v4Api';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';

interface SchoolAuthHubViewProps {
  session: AuthSession | null;
  activeStudent: StudentRecord;
  students: StudentRecord[];
  onSessionChange: (next: AuthSession | null) => void;
  onSelectStudent: (studentId: string) => void;
}

export const SchoolAuthHubView: React.FC<SchoolAuthHubViewProps> = ({
  session,
  activeStudent,
  students,
  onSessionChange,
  onSelectStudent,
}) => {
  const [school, setSchool] = useState<V4School | null>(null);
  const [hierarchy, setHierarchy] = useState<V4SchoolHierarchy | null>(null);
  const [classes, setClasses] = useState<V4ClassRecord[]>([]);
  const [directory, setDirectory] = useState<V4DirectoryUser[]>([]);
  const [users, setUsers] = useState<V4UserAccount[]>([]);
  const [resets, setResets] = useState<V4PasswordResetRequest[]>([]);

  const [loginMode, setLoginMode] = useState<'credentials' | 'claim' | 'forgot' | 'student'>('credentials');
  const [emailInput, setEmailInput] = useState('admin@sdn1pujiharjo.sch.id');
  const [passwordInput, setPasswordInput] = useState('');
  const [claimPasswordInput, setClaimPasswordInput] = useState('');
  const [selectedQuickStudentId, setSelectedQuickStudentId] = useState(activeStudent.student_id);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    role: 'teacher' as V4ExtendedRole,
    password: '',
  });
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const isStaff =
    session?.role === 'admin' || session?.role === 'teacher' || session?.role === 'principal';
  const isAdmin = session?.role === 'admin';
  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadData = useCallback(async () => {
    try {
      const [hub, dir] = await Promise.all([fetchSchoolHubV4Api(), fetchAuthDirectoryV4Api()]);
      setSchool(hub.school);
      setHierarchy(hub.hierarchy);
      setClasses(hub.classes);
      setDirectory(dir.directory);

      if (session?.token && isStaff) {
        const uRes = await fetchUsersV4Api(session.token);
        setUsers(uRes.users);
        setResets(uRes.passwordResets);
      } else {
        setUsers([]);
        setResets([]);
      }
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memuat School Hub.',
      });
    }
  }, [session?.token, isStaff]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      if (loginMode === 'student') {
        const res = await loginV4Api({ mode: 'student_quick', studentId: selectedQuickStudentId });
        onSessionChange(res.session);
        onSelectStudent(selectedQuickStudentId);
        setNotice({ type: 'ok', text: `Masuk sebagai siswa ${res.session.actorName}.` });
      } else if (loginMode === 'claim') {
        const res = await claimInitialPasswordV4Api({
          email: emailInput,
          newPassword: claimPasswordInput,
        });
        onSessionChange(res.session);
        setClaimPasswordInput('');
        setNotice({
          type: 'ok',
          text: `Kata sandi awal aktif dan masuk sebagai ${res.session.actorName} (${res.session.role}).`,
        });
      } else if (loginMode === 'forgot') {
        const res = await requestForgotPasswordV4Api(emailInput);
        setNotice({ type: 'ok', text: res.message });
      } else {
        const res = await loginV4Api({
          mode: 'credentials',
          email: emailInput,
          password: passwordInput,
        });
        onSessionChange(res.session);
        setPasswordInput('');
        if (res.session.linkedStudentId) {
          onSelectStudent(res.session.linkedStudentId);
        }
        setNotice({
          type: 'ok',
          text: `Berhasil masuk sebagai ${res.session.actorName} (${res.session.role}).`,
        });
      }
    } catch (err) {
      const e2 = err as Error & { code?: string };
      if (e2.code === 'PASSWORD_NOT_CLAIMED') {
        setLoginMode('claim');
      }
      setNotice({ type: 'err', text: e2.message });
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await changePasswordV4Api(session?.token, currentPass, newPass);
      setCurrentPass('');
      setNewPass('');
      setNotice({ type: 'ok', text: res.message });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah kata sandi.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await createUserV4Api(session?.token, newUserForm);
      setUsers(res.users);
      setNewUserForm({ name: '', email: '', role: 'teacher', password: '' });
      setNotice({ type: 'ok', text: `Akun ${res.user.name} (${res.user.role}) berhasil dibuat.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat akun.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleUserStatus = async (u: V4UserAccount) => {
    setNotice(null);
    try {
      const res = await updateUserV4Api(session?.token, u.user_id, {
        status: u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
      });
      setUsers(res.users);
      setNotice({
        type: 'ok',
        text: `Status akun ${u.name} diperbarui menjadi ${res.user.status}.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mengubah status akun.' });
    }
  };

  const handleAdminResetPassword = async (userId: string) => {
    setNotice(null);
    try {
      const res = await resetUserPasswordV4Api(session?.token, userId, resetPasswordValue);
      setUsers(res.users);
      setResets(res.passwordResets);
      setResetTargetId(null);
      setResetPasswordValue('');
      setNotice({ type: 'ok', text: 'Kata sandi pengguna berhasil direset oleh Administrator.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal mereset kata sandi.' });
    }
  };

  const handleSaveSchoolSettings = async (patch: Partial<V4School>) => {
    if (!school) return;
    setNotice(null);
    try {
      const res = await updateSchoolHubV4Api(session?.token, patch);
      setSchool(res.school);
      setNotice({ type: 'ok', text: 'Pengaturan School Learning Hub berhasil disimpan.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sekolah.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            School Learning Hub & Autentikasi Multi-Peran V4
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola akun sekolah, hak akses berbasis peran (Admin, Kepala Sekolah, Guru, Siswa, Orang Tua), dan struktur akademik SD Negeri 1 Pujiharjo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Hierarchy Summary */}
      {hierarchy && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-slate-900">
            <Building2 className="h-5 w-5 text-sky-600" />
            <h3 className="text-base font-bold">
              Hierarki Akademik: {hierarchy.schoolName} ({hierarchy.academicYear} · Semester {hierarchy.semester})
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {[
              { label: 'Tingkat / Kelas', value: `${hierarchy.gradesCount} / ${hierarchy.classesCount}` },
              { label: 'Mata Pelajaran', value: hierarchy.subjectsCount },
              { label: 'Siswa Aktif', value: hierarchy.studentsCount },
              { label: 'Guru & Kepsek', value: hierarchy.teachersCount },
              { label: 'Sajian MPI Studio', value: hierarchy.mpiModulesCount },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Alur Sistem: Sekolah → Tahun Ajaran {hierarchy.academicYear} → Tingkat Kelas → {hierarchy.classesCount} Kelas → {hierarchy.subjectsCount} Mapel → {hierarchy.projectsCount} Proyek → Modul MPI → Aktivitas ({hierarchy.activitiesCount}) → Asesmen ({hierarchy.assessmentsCount}) → Analitik.
          </p>
        </section>
      )}

      {/* Auth Section + Active Session */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">Portal Masuk Akun V4</h3>
            </div>
            {session && (
              <button
                type="button"
                onClick={() => onSessionChange(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar Sesi
              </button>
            )}
          </div>

          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            Sesi Aktif Saat Ini:{' '}
            <strong className="text-slate-900">
              {session ? `${session.actorName} (${session.role.toUpperCase()})` : `Siswa: ${activeStudent.full_name} (Mode Belajar)`}
            </strong>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(
              [
                ['credentials', 'Masuk Email'],
                ['claim', 'Aktivasi Sandi Awal'],
                ['student', 'Pilih Siswa'],
                ['forgot', 'Lupa Kata Sandi'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLoginMode(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  loginMode === id
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            {loginMode === 'student' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih Siswa Resmi Kelas V (25 Siswa)
                </label>
                <select
                  value={selectedQuickStudentId}
                  onChange={(e) => setSelectedQuickStudentId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.student_number ?? '-'}. {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Sekolah</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@sdn1pujiharjo.sch.id"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                  <span>Akun cepat:</span>
                  {[
                    ['admin@sdn1pujiharjo.sch.id', 'Admin'],
                    ['guru.kelas5@sdn1pujiharjo.sch.id', 'Guru Kelas V'],
                    ['kepsek@sdn1pujiharjo.sch.id', 'Kepala Sekolah'],
                  ].map(([em, lbl]) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmailInput(em)}
                      className="underline hover:text-sky-700"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loginMode === 'credentials' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan kata sandi akun"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            )}

            {loginMode === 'claim' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Buat Kata Sandi Awal (Minimal 6 karakter, hanya untuk akun yang belum pernah diatur)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={claimPasswordInput}
                  onChange={(e) => setClaimPasswordInput(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              {loginMode === 'claim'
                ? 'Aktifkan Kata Sandi & Masuk'
                : loginMode === 'forgot'
                  ? 'Ajukan Reset Kata Sandi'
                  : loginMode === 'student'
                    ? 'Masuk Mode Siswa'
                    : 'Masuk Akun'}
            </button>
          </form>

          {session?.userId && (
            <form onSubmit={handleChangePassword} className="mt-5 border-t border-slate-200 pt-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-800">Ubah Kata Sandi Akun Saya</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder="Sandi saat ini"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Sandi baru (min 6)"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Simpan Kata Sandi Baru
              </button>
            </form>
          )}
        </section>

        {/* School Settings Panel */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">Pengaturan Kebijakan Sekolah</h3>
          </div>
          {school ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tahun Ajaran Aktif</label>
                  <input
                    type="text"
                    disabled={!isTeacherOrAdmin}
                    value={school.active_academic_year}
                    onChange={(e) =>
                      setSchool({ ...school, active_academic_year: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Semester Aktif</label>
                  <select
                    disabled={!isTeacherOrAdmin}
                    value={school.active_semester}
                    onChange={(e) =>
                      setSchool({
                        ...school,
                        active_semester: e.target.value as 'Ganjil' | 'Genap',
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                <label className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Izinkan komentar siswa di Classroom Feed</span>
                  <input
                    type="checkbox"
                    disabled={!isTeacherOrAdmin}
                    checked={school.settings.allow_student_comments}
                    onChange={(e) =>
                      setSchool({
                        ...school,
                        settings: { ...school.settings, allow_student_comments: e.target.checked },
                      })
                    }
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">Tampilkan Papan Peringkat Kelas</span>
                  <input
                    type="checkbox"
                    disabled={!isTeacherOrAdmin}
                    checked={school.settings.leaderboard_enabled}
                    onChange={(e) =>
                      setSchool({
                        ...school,
                        settings: { ...school.settings, leaderboard_enabled: e.target.checked },
                      })
                    }
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">AI Tutor boleh beri pengetahuan umum berlabel jika di luar dokumen</span>
                  <input
                    type="checkbox"
                    disabled={!isTeacherOrAdmin}
                    checked={school.settings.ai_tutor_allow_general_knowledge}
                    onChange={(e) =>
                      setSchool({
                        ...school,
                        settings: {
                          ...school.settings,
                          ai_tutor_allow_general_knowledge: e.target.checked,
                        },
                      })
                    }
                  />
                </label>
              </div>

              {isTeacherOrAdmin ? (
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSchoolSettings({
                      active_academic_year: school.active_academic_year,
                      active_semester: school.active_semester,
                      settings: school.settings,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Simpan Pengaturan Sekolah
                </button>
              ) : (
                <p className="text-xs text-slate-500">
                  Masuk sebagai Guru atau Administrator untuk mengubah kebijakan sekolah.
                </p>
              )}

              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-700">Daftar Kelas Terdaftar ({classes.length})</p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                  {classes.map((c) => (
                    <li key={c.class_id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-semibold text-slate-800">{c.name} (Tingkat {c.grade})</span>
                      <span className="tabular-nums">{c.student_ids.length} siswa · {c.teacher_name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Memuat data sekolah...</p>
          )}
        </section>
      </div>

      {/* Directory & Admin User Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-600" />
            <h3 className="text-base font-bold text-slate-900">
              {isAdmin ? 'Manajemen Akun Pengguna (Administrator)' : `Direktori Akun Terdaftar (${directory.length})`}
            </h3>
          </div>
          {!isAdmin && (
            <span className="text-xs text-slate-500">
              Masuk sebagai Administrator untuk menambah, menonaktifkan, atau mereset akun.
            </span>
          )}
        </div>

        {isAdmin && (
          <form onSubmit={handleCreateUser} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-5">
            <input
              type="text"
              required
              placeholder="Nama lengkap"
              value={newUserForm.name}
              onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              placeholder="Email akun"
              value={newUserForm.email}
              onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <select
              value={newUserForm.role}
              onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as V4ExtendedRole })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="teacher">Guru</option>
              <option value="principal">Kepala Sekolah</option>
              <option value="admin">Administrator</option>
              <option value="parent">Orang Tua</option>
              <option value="student">Siswa</option>
            </select>
            <input
              type="password"
              placeholder="Sandi awal (opsional)"
              value={newUserForm.password}
              onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Tambah Akun
            </button>
          </form>
        )}

        {isStaff && resets.some((r) => r.status === 'PENDING') && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-bold">Permintaan Reset Kata Sandi Menunggu Tindakan Admin:</p>
            <ul className="mt-1 space-y-1">
              {resets
                .filter((r) => r.status === 'PENDING')
                .map((r) => (
                  <li key={r.request_id}>
                    {r.user_name} ({r.email}) — {new Date(r.requested_at).toLocaleString('id-ID')}
                  </li>
                ))}
            </ul>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Nama</th>
                {isStaff && <th className="py-2 pr-3 font-semibold">Email</th>}
                <th className="py-2 pr-3 font-semibold">Peran</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Kata Sandi</th>
                {isAdmin && <th className="py-2 font-semibold">Aksi Admin</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(isStaff ? users : directory).map((u) => (
                <tr key={u.user_id} className="hover:bg-slate-50">
                  <td className="py-2 pr-3 font-semibold text-slate-800">{u.name}</td>
                  {isStaff && (
                    <td className="py-2 pr-3 text-slate-600">
                      {'email' in u ? String((u as V4UserAccount).email) : '-'}
                    </td>
                  )}
                  <td className="py-2 pr-3 uppercase text-slate-700">{u.role}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`font-semibold ${
                        u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-600">
                    {u.has_password ? 'Sudah Diatur' : 'Belum Diatur'}
                  </td>
                  {isAdmin && (
                    <td className="py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleUserStatus(u as V4UserAccount)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {u.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        {resetTargetId === u.user_id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="password"
                              minLength={6}
                              value={resetPasswordValue}
                              onChange={(e) => setResetPasswordValue(e.target.value)}
                              placeholder="Sandi baru"
                              className="w-24 rounded border border-slate-300 px-2 py-0.5 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAdminResetPassword(u.user_id)}
                              className="rounded bg-sky-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(u.user_id);
                              setResetPasswordValue('');
                            }}
                            className="rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            Reset Sandi
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
