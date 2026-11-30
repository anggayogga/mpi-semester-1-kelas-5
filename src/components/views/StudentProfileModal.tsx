import React, { useEffect, useState } from 'react';
import { AuthSession, StudentLearningProfile, SubjectId } from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import {
  fetchStudentProfile,
  fetchStudentSensitiveNik,
  StudentFullProfileResponse,
  updateLearningProfileApi,
  uploadStudentPhotoApi,
} from '../../services/api';
import {
  calculateLevelFromXp,
  getDefaultSubjectEnrollment,
  KKM_SCORE,
} from '../../utils/scoring';
import { validatePhotoDataUrl } from '../../utils/photoMatcher';
import { StudentAvatar } from '../visuals/StudentAvatar';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  FolderKanban,
  History,
  Layers,
  LayoutGrid,
  MessageSquare,
  Printer,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface StudentProfileModalProps {
  studentId: string;
  session: AuthSession | null;
  onClose: () => void;
  onEditStudent?: (studentId: string) => void;
  onPhotoUpdated?: () => Promise<void>;
}

type ProfileTabId =
  | 'overview'
  | 'data'
  | 'learning'
  | 'assignment'
  | 'assessment'
  | 'grades'
  | 'portfolio'
  | 'reflection'
  | 'groups'
  | 'remedial'
  | 'enrichment'
  | 'notes'
  | 'history';

const PROFILE_TABS: {
  id: ProfileTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: '1. Overview', icon: LayoutGrid },
  { id: 'data', label: '2. Data Siswa', icon: Shield },
  { id: 'learning', label: '3. Pembelajaran', icon: BookOpen },
  { id: 'assignment', label: '4. Tugas', icon: FileText },
  { id: 'assessment', label: '5. Asesmen', icon: ClipboardCheck },
  { id: 'grades', label: '6. Nilai', icon: Award },
  { id: 'portfolio', label: '7. Portofolio', icon: FolderKanban },
  { id: 'reflection', label: '8. Refleksi', icon: MessageSquare },
  { id: 'groups', label: '9. Kelompok Belajar', icon: Users },
  { id: 'remedial', label: '10. Remedial', icon: RefreshCw },
  { id: 'enrichment', label: '11. Pengayaan', icon: Sparkles },
  { id: 'notes', label: '12. Catatan Wali Kelas', icon: Layers },
  { id: 'history', label: '13. Riwayat Perkembangan', icon: History },
];

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  studentId,
  session,
  onClose,
  onEditStudent,
  onPhotoUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTabId>('overview');
  const [data, setData] = useState<StudentFullProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revealedNik, setRevealedNik] = useState<string | null>(null);
  const [nikError, setNikError] = useState('');
  const [nikLoading, setNikLoading] = useState(false);

  // Learning Profile editor state
  const [lpDraft, setLpDraft] = useState<Partial<StudentLearningProfile>>({});
  const [lpNotice, setLpNotice] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await fetchStudentProfile(studentId, session?.token ?? null);
      setData(res);
      if (res.learningProfile) {
        setLpDraft(res.learningProfile);
      }
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat profil siswa.');
      setLoading(false);
    }
  };

  useEffect(() => {
    setRevealedNik(null);
    setNikError('');
    setLpNotice('');
    setPhotoNotice('');
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId, session?.token]);

  const handleRevealNik = async () => {
    if (!session?.token) return;
    setNikLoading(true);
    setNikError('');
    const res = await fetchStudentSensitiveNik(studentId, session.token);
    setNikLoading(false);
    if (res.error) setNikError(res.error);
    else setRevealedNik(res.nik || 'Belum tersedia');
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session?.token) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const check = validatePhotoDataUrl(dataUrl);
      if (!check.ok) {
        setPhotoNotice(check.error || 'Format foto tidak valid.');
        return;
      }
      const res = await uploadStudentPhotoApi(studentId, dataUrl, session.token!);
      if (res.error) setPhotoNotice(res.error);
      else {
        setPhotoNotice('Foto profil siswa berhasil diperbarui.');
        await loadProfile();
        if (onPhotoUpdated) await onPhotoUpdated();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLearningProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.token) return;
    const res = await updateLearningProfileApi(studentId, lpDraft, session.token);
    if (res.error) setLpNotice(res.error);
    else {
      setLpNotice('Profil belajar non-diagnostik tersimpan.');
      await loadProfile();
    }
  };

  const enrolledSubjects = data
    ? SUBJECTS.filter((s) => {
        const row = data.enrollments?.find((e) => e.subject_id === s.id);
        return row ? row.enrolled : getDefaultSubjectEnrollment(data.student.religion, s.id);
      })
    : SUBJECTS;

  const latestScoreBySubject: Partial<Record<SubjectId, number>> = {};
  if (data) {
    for (const att of data.attempts) {
      if (latestScoreBySubject[att.subjectId] === undefined) {
        latestScoreBySubject[att.subjectId] = att.score;
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Profil Lengkap Siswa 13 Tab"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
          {data ? (
            <div className="flex min-w-0 items-center gap-3">
              <StudentAvatar
                avatarId={data.student.avatarId}
                photoUrl={data.student.profile_photo}
                name={data.student.full_name}
                size={52}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-bold text-slate-900">
                    {data.student.full_name}
                  </h2>
                  <span
                    className={`text-[11px] font-bold ${
                      data.student.verification_status === 'VERIFIED'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    · {data.student.verification_status}
                  </span>
                </div>
                <div className="tabular-nums text-xs text-slate-600">
                  No. {data.student.student_number ?? '-'} · NIS:{' '}
                  {data.student.nis ?? 'Belum tersedia'} · NISN: {data.student.nisn ?? '-'} · Agama:{' '}
                  {data.student.religion ?? 'Belum diisi'} · {data.student.kelas}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm font-bold text-slate-700">Memuat Profil Siswa 13 Tab...</div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {isTeacherOrAdmin && data && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
                <Camera className="h-3.5 w-3.5" /> Unggah Foto
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoFile}
                  className="hidden"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak Profil
            </button>
            {data && onEditStudent && isTeacherOrAdmin && (
              <button
                type="button"
                onClick={() => onEditStudent(data.student.student_id)}
                className="whitespace-nowrap rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
              >
                Edit / Verifikasi
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup profil"
              className="rounded-xl bg-white p-2 text-slate-600 hover:bg-slate-200 border border-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {photoNotice && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs font-semibold text-emerald-900">
            {photoNotice}
          </div>
        )}

        {/* 13-Tab Navigation Bar */}
        <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-200 bg-white px-4 py-2.5">
          {PROFILE_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  active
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              Memuat 13 tab profil siswa...
            </div>
          ) : error || !data ? (
            <div className="rounded-xl bg-orange-50 p-4 text-xs font-bold text-orange-800">
              {error || 'Data tidak tersedia.'}
            </div>
          ) : (
            <>
              {/* 1. OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="text-xs font-semibold text-slate-500">Level & XP</div>
                      <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
                        Lv. {calculateLevelFromXp(data.student.progress.xp).level} ({data.student.progress.xp} XP)
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="text-xs font-semibold text-slate-500">Mapel Diikuti</div>
                      <div className="tabular-nums mt-1 text-2xl font-bold text-sky-700">
                        {data.student.progress.completedSubjects.length} / {enrolledSubjects.length} Tuntas
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {data.student.religion === 'Kristen' ? 'PAK (Kristen)' : 'PAI (Islam)'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="text-xs font-semibold text-slate-500">Game & Lencana</div>
                      <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-700">
                        {data.student.progress.completedGames.length}/{enrolledSubjects.length} ·{' '}
                        {data.student.progress.unlockedBadges.length} Lencana
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="text-xs font-semibold text-slate-500">Kelompok & Tindak Lanjut</div>
                      <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
                        {data.groups?.length ?? 0} Kelompok
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {data.remedialPlans?.length ?? 0} remedial · {data.enrichmentPlans?.length ?? 0} pengayaan
                      </div>
                    </div>
                  </div>

                  {/* Non-Diagnostic Learning Profile */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Profil Gaya Belajar, Minat & Dukungan (Non-Diagnostik)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Catatan strategi belajar positif tanpa label atau diagnosis medis/psikologis.
                        </p>
                      </div>
                      {lpNotice && <span className="text-xs font-semibold text-emerald-700">{lpNotice}</span>}
                    </div>

                    {isTeacherOrAdmin ? (
                      <form onSubmit={handleSaveLearningProfile} className="mt-3 grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-bold text-slate-700">
                          Preferensi Belajar (pisahkan dengan koma)
                          <input
                            type="text"
                            value={(lpDraft.learning_preferences ?? []).join(', ')}
                            onChange={(e) =>
                              setLpDraft({
                                ...lpDraft,
                                learning_preferences: e.target.value
                                  .split(',')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-normal"
                          />
                        </label>
                        <label className="text-xs font-bold text-slate-700">
                          Minat Utama (pisahkan dengan koma)
                          <input
                            type="text"
                            value={(lpDraft.interests ?? []).join(', ')}
                            onChange={(e) =>
                              setLpDraft({
                                ...lpDraft,
                                interests: e.target.value
                                  .split(',')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-normal"
                          />
                        </label>
                        <label className="text-xs font-bold text-slate-700">
                          Capaian Kompetensi
                          <input
                            type="text"
                            value={lpDraft.competency_progress ?? ''}
                            onChange={(e) =>
                              setLpDraft({ ...lpDraft, competency_progress: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-normal"
                          />
                        </label>
                        <label className="text-xs font-bold text-slate-700">
                          Target Belajar
                          <input
                            type="text"
                            value={lpDraft.learning_target ?? ''}
                            onChange={(e) =>
                              setLpDraft({ ...lpDraft, learning_target: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-normal"
                          />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">
                          Dukungan Belajar & Catatan Positif Guru
                          <input
                            type="text"
                            value={lpDraft.support_needs ?? ''}
                            onChange={(e) =>
                              setLpDraft({ ...lpDraft, support_needs: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-normal"
                          />
                        </label>
                        <div className="sm:col-span-2">
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white"
                          >
                            <Save className="h-3.5 w-3.5" /> Simpan Profil Belajar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <strong>Preferensi:</strong>{' '}
                          {data.learningProfile?.learning_preferences?.join(', ') || 'Visual & Praktik'}
                        </div>
                        <div>
                          <strong>Minat:</strong>{' '}
                          {data.learningProfile?.interests?.join(', ') || '-'}
                        </div>
                        <div>
                          <strong>Capaian Kompetensi:</strong>{' '}
                          {data.learningProfile?.competency_progress || '-'}
                        </div>
                        <div>
                          <strong>Target Belajar:</strong>{' '}
                          {data.learningProfile?.learning_target || '-'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. DATA SISWA & ORANG TUA */}
              {activeTab === 'data' && (
                <div className="space-y-4">
                  {data.student.missing_fields.length > 0 && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div>
                        <div className="font-bold">Data Memerlukan Verifikasi</div>
                        <p className="mt-0.5">
                          Kolom belum lengkap: {data.student.missing_fields.join(', ')}. Sumber resmi (
                          {data.student.data_source}) tidak mencantumkan kolom ini dan sistem tidak mengarangnya.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      ['ID Siswa', data.student.student_id],
                      ['Nama Lengkap', data.student.full_name],
                      ['NIS', data.student.nis ?? 'Belum tersedia'],
                      ['NISN', data.student.nisn ?? 'Belum tersedia'],
                      ['Jenis Kelamin', data.student.gender === 'L' ? 'Laki-laki (L)' : data.student.gender === 'P' ? 'Perempuan (P)' : 'Belum diisi'],
                      ['Tempat & Tanggal Lahir', `${data.student.birth_place ?? '-'}, ${data.student.birth_date ?? '-'}`],
                      ['Agama', data.student.religion ?? 'Belum tersedia'],
                      ['Kelas & Tahun Ajaran', `${data.student.kelas} (${data.student.academic_year})`],
                      ['Alamat', data.student.address ?? 'Belum tersedia pada PDF sumber'],
                    ].map(([label, val]) => (
                      <div key={label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[11px] font-semibold text-slate-500">{label}</div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900">{val}</div>
                      </div>
                    ))}
                  </div>

                  {/* Sensitive NIK Vault */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          <Shield className="h-4 w-4 text-sky-600" /> Data Sensitif NIK (Audit Log Aktif)
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          NIK tidak pernah diekspor atau dikirim ke AI.
                        </p>
                      </div>
                      {isTeacherOrAdmin ? (
                        revealedNik ? (
                          <span className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-bold">
                            {revealedNik}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={handleRevealNik}
                            disabled={nikLoading}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
                          >
                            <Eye className="h-3.5 w-3.5" /> {nikLoading ? 'Membuka...' : 'Lihat NIK'}
                          </button>
                        )
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">Hanya Guru / Admin</span>
                      )}
                    </div>
                    {nikError && <p className="mt-2 text-xs font-bold text-orange-700">{nikError}</p>}
                  </div>

                  {/* Parent Info */}
                  <div className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="font-bold text-slate-900">Orang Tua / Wali & Presensi</div>
                    {data.parent ? (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {data.parent.guardian_name} ({data.parent.relationship}) · Telp: {data.parent.phone || '-'}
                        </span>
                        {data.parent.verification_code && (
                          <span className="font-mono font-bold text-sky-800">
                            Kode Parent Hub: {data.parent.verification_code}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500">Belum ditautkan.</span>
                    )}
                    <div className="mt-2 text-slate-600">
                      Riwayat presensi tercatat: <strong className="tabular-nums">{data.attendance.length}</strong> hari.
                    </div>
                  </div>
                </div>
              )}

              {/* 3. PEMBELAJARAN (ENROLLED SUBJECTS ONLY) */}
              {activeTab === 'learning' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {enrolledSubjects.map((s) => {
                    const steps = data.student.progress.completedModuleSteps[s.id]?.length ?? 0;
                    const done = data.student.progress.completedSubjects.includes(s.id);
                    const practices = data.student.progress.practiceCounts[s.id] ?? 0;
                    return (
                      <div key={s.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">{s.name}</span>
                          <span className={`font-bold ${done ? 'text-emerald-700' : 'text-slate-600'}`}>
                            {done ? 'Tuntas' : `${steps}/6 Tahap`}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-sky-600"
                            style={{ width: `${Math.min(100, Math.round((steps / 6) * 100))}%` }}
                          />
                        </div>
                        <div className="mt-2 text-xs text-slate-600 tabular-nums">
                          Latihan dikerjakan: {practices} soal
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4. TUGAS */}
              {activeTab === 'assignment' && (
                <div className="space-y-3">
                  {data.assignments.map((asg) => {
                    const sub = data.submissions.find((s) => s.assignment_id === asg.assignment_id);
                    return (
                      <div key={asg.assignment_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-sky-700">{SUBJECT_MAP[asg.subject_id]?.shortName}</span>
                            <h4 className="text-sm font-bold text-slate-900">{asg.title}</h4>
                          </div>
                          <span className="font-bold text-slate-700">
                            {sub ? `${sub.status}${sub.score !== null ? ` · ${sub.score}` : ''}` : 'BELUM DIKUMPULKAN'}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{asg.description}</p>
                        {sub?.submission_text && (
                          <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-slate-800">
                            <strong>Jawaban:</strong> {sub.submission_text}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 5. ASESMEN */}
              {activeTab === 'assessment' && (
                <div className="space-y-2.5">
                  {data.attempts.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Belum ada riwayat evaluasi ASAS.
                    </div>
                  ) : (
                    data.attempts.map((att) => (
                      <div
                        key={att.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs"
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {SUBJECT_MAP[att.subjectId]?.name ?? att.subjectId}{' '}
                            {att.isRemedial ? '(Remedial)' : ''}
                          </div>
                          <div className="text-slate-500 tabular-nums">
                            {new Date(att.submittedAt).toLocaleDateString('id-ID')} · Benar{' '}
                            {att.correctCount}/{att.totalQuestions}
                          </div>
                        </div>
                        <div
                          className={`tabular-nums font-bold text-sm ${
                            att.score >= KKM_SCORE ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          Nilai {att.score}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 6. NILAI */}
              {activeTab === 'grades' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                      <tr>
                        <th className="p-3">Mata Pelajaran</th>
                        <th className="p-3 text-center">Nilai ASAS Terakhir</th>
                        <th className="p-3 text-center">KKM</th>
                        <th className="p-3 text-right">Status Ketuntasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {enrolledSubjects.map((s) => {
                        const score = latestScoreBySubject[s.id];
                        return (
                          <tr key={s.id}>
                            <td className="p-3 font-semibold text-slate-900">{s.name}</td>
                            <td className="tabular-nums p-3 text-center font-bold">
                              {score !== undefined ? score : '-'}
                            </td>
                            <td className="tabular-nums p-3 text-center text-slate-500">{KKM_SCORE}</td>
                            <td className="p-3 text-right font-bold">
                              {score === undefined ? (
                                <span className="text-slate-400">Belum Diuji</span>
                              ) : score >= KKM_SCORE ? (
                                <span className="text-emerald-700">Tuntas</span>
                              ) : (
                                <span className="text-amber-700">Perlu Remedial</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 7. PORTOFOLIO */}
              {activeTab === 'portfolio' && (
                <div className="space-y-3">
                  {data.portfolios.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Belum ada karya portofolio untuk siswa ini.
                    </div>
                  ) : (
                    data.portfolios.map((p) => (
                      <div key={p.portfolio_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex justify-between text-slate-500">
                          <span className="font-bold text-amber-800">
                            {p.category} · {SUBJECT_MAP[p.subject_id]?.shortName}
                          </span>
                          <span className="tabular-nums">{p.created_at.slice(0, 10)}</span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{p.title}</h4>
                        <p className="mt-1 text-slate-600">{p.description}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 8. REFLEKSI */}
              {activeTab === 'reflection' && (
                <div className="space-y-3">
                  {(data.reflectionEntries ?? []).map((r) => (
                    <div key={r.reflection_id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                      <div className="font-bold text-sky-800">
                        {r.subject_id ? SUBJECT_MAP[r.subject_id]?.name : 'Umum'} · {r.q_feeling || 'Refleksi'} ·{' '}
                        {r.created_at.slice(0, 10)}
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{r.q_learned || r.teacher_note}</p>
                    </div>
                  ))}
                  {enrolledSubjects.map((s) => {
                    const txt = data.student.progress.reflections[s.id];
                    if (!txt) return null;
                    return (
                      <div key={s.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                        <div className="font-bold text-slate-800">{s.name}</div>
                        <p className="mt-1 text-slate-600">{txt}</p>
                      </div>
                    );
                  })}
                  {(data.reflectionEntries?.length ?? 0) === 0 &&
                    enrolledSubjects.every((s) => !data.student.progress.reflections[s.id]) && (
                      <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                        Belum ada catatan refleksi belajar.
                      </div>
                    )}
                </div>
              )}

              {/* 9. KELOMPOK BELAJAR */}
              {activeTab === 'groups' && (
                <div className="space-y-3">
                  {(data.groups ?? []).length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Siswa ini belum tergabung dalam kelompok belajar.
                    </div>
                  ) : (
                    data.groups!.map((g) => (
                      <div key={g.group_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">{g.name}</span>
                          <span className="font-semibold text-sky-700">
                            Mode: {g.mode} · {g.approved ? 'Disetujui' : 'Draf'}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
                          {(g.members ?? []).map((m) => (
                            <span key={m.student_id}>
                              {m.student_name ?? m.student_id} ({m.role_in_group})
                            </span>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 10. REMEDIAL */}
              {activeTab === 'remedial' && (
                <div className="space-y-3">
                  {(data.remedialPlans ?? []).length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Belum ada program remedial untuk siswa ini.
                    </div>
                  ) : (
                    data.remedialPlans!.map((r) => (
                      <div key={r.plan_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex justify-between font-bold">
                          <span className="text-slate-900">
                            {SUBJECT_MAP[r.subject_id]?.name} · {r.weak_materi}
                          </span>
                          <span className={r.status === 'COMPLETED' ? 'text-emerald-700' : 'text-amber-700'}>
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600">{r.strategy}</p>
                        <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          Nilai Awal: {r.current_score} · Nilai Ulang: {r.follow_up_score ?? '-'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 11. PENGAYAAN */}
              {activeTab === 'enrichment' && (
                <div className="space-y-3">
                  {(data.enrichmentPlans ?? []).length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Belum ada rencana pengayaan khusus untuk siswa ini.
                    </div>
                  ) : (
                    data.enrichmentPlans!.map((e) => (
                      <div key={e.plan_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="font-bold text-slate-900">
                          {SUBJECT_MAP[e.subject_id]?.name} · {e.challenge_topic}
                        </div>
                        <p className="mt-1 text-slate-600">{e.activity_description}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 12. CATATAN WALI KELAS */}
              {activeTab === 'notes' && (
                <div className="space-y-3">
                  {(data.homeroomNotes ?? []).length === 0 ? (
                    <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                      Belum ada catatan wali kelas yang terlihat untuk peran Anda saat ini.
                    </div>
                  ) : (
                    data.homeroomNotes!.map((n) => (
                      <div key={n.note_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                          <span className="font-bold text-sky-700">{n.category}</span>
                          <span>{n.created_at.slice(0, 10)} · {n.visibility}</span>
                        </div>
                        <p className="mt-1 text-slate-800">{n.content}</p>
                        {n.follow_up && (
                          <p className="mt-1 font-semibold text-emerald-700">
                            Tindak lanjut: {n.follow_up}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 13. RIWAYAT PERKEMBANGAN */}
              {activeTab === 'history' && (
                <div className="space-y-2.5">
                  {data.activities.map((act) => (
                    <div key={act.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <div className="font-bold text-slate-900">{act.title}</div>
                      <div className="text-slate-600 tabular-nums">
                        {act.detail} · +{act.xpEarned} XP ·{' '}
                        {new Date(act.timestamp).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                  ))}
                  {data.history.map((log) => (
                    <div key={log.log_id} className="rounded-xl border border-slate-200 p-3 text-xs">
                      <div className="font-bold text-slate-800">
                        [{log.action}] {log.actor_name}
                      </div>
                      <div className="text-slate-600 tabular-nums">
                        {log.details} · {new Date(log.created_at).toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
