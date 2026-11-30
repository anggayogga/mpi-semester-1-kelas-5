import React from 'react';
import {
  ActivityEntry,
  EvaluationAttempt,
  StudentRecord,
  SubjectId,
} from '../../types/mpi';
import { SUBJECTS, SUBJECT_MAP } from '../../data/subjects';
import { BADGE_DEFINITIONS } from '../../data/seedStudents';
import {
  calculateLevelFromXp,
  getDefaultSubjectEnrollment,
  KKM_SCORE,
} from '../../utils/scoring';
import { StudentAvatar } from '../visuals/StudentAvatar';
import {
  Award,
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Gamepad2,
  PlayCircle,
  Sparkles,
} from 'lucide-react';

export type ActiveTab =
  | 'beranda'
  | 'mapel'
  | 'materi'
  | 'permainan'
  | 'latihan'
  | 'evaluasi'
  | 'lms'
  | 'hasil'
  | 'siswa'
  | 'kelas'
  | 'kelompok'
  | 'remedial'
  | 'refleksi'
  | 'jadwal'
  | 'walikelas'
  | 'ai'
  | 'guru'
  | 'v3-proyek'
  | 'v3-dokumen'
  | 'v3-mapping'
  | 'v3-multimedia'
  | 'v3-validator'
  | 'v3-orchestrator'
  | 'v3-workflow'
  | 'v3-ekspor'
  | 'v4-school-auth'
  | 'v4-classroom'
  | 'v4-tutor'
  | 'v4-guru-ai'
  | 'v4-smart-eval'
  | 'v4-learning-path'
  | 'v4-gamification'
  | 'v4-mpi-studio'
  | 'v4-analytics';

interface HomeViewProps {
  student: StudentRecord;
  allStudents: StudentRecord[];
  attempts: EvaluationAttempt[];
  activities: ActivityEntry[];
  onSwitchStudent: (studentId: string) => void;
  onNavigate: (tab: ActiveTab, subjectId?: SubjectId) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  student,
  allStudents,
  attempts,
  activities,
  onSwitchStudent,
  onNavigate,
}) => {
  const enrolledSubjects = SUBJECTS.filter((s) =>
    getDefaultSubjectEnrollment(student.religion, s.id)
  );
  const levelInfo = calculateLevelFromXp(student.progress.xp);
  const studentAttempts = attempts
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const latestScore = studentAttempts.length > 0 ? studentAttempts[0].score : null;
  const recentActivities = activities.filter((a) => a.studentId === student.id).slice(0, 4);

  const totalSubjectsDone = student.progress.completedSubjects.filter((sid) =>
    enrolledSubjects.some((es) => es.id === sid)
  ).length;
  const overallPercent = Math.round(
    (totalSubjectsDone / Math.max(1, enrolledSubjects.length)) * 100
  );

  const nextSubject =
    enrolledSubjects.find((s) => !student.progress.completedSubjects.includes(s.id)) ??
    enrolledSubjects[0] ??
    SUBJECTS[0];

  const accentClasses: Record<'sky' | 'emerald' | 'amber' | 'orange', string> = {
    sky: 'text-sky-700',
    emerald: 'text-emerald-700',
    amber: 'text-amber-800',
    orange: 'text-amber-700',
  };

  return (
    <div className="space-y-6">
      {/* Hero Sambutan & Profil Siswa */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
            <StudentAvatar
              avatarId={student.avatarId}
              photoUrl={student.profile_photo}
              name={student.full_name}
              size={68}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-sky-700">
                SD Negeri 1 Pujiharjo · {student.kelas} · Semester Ganjil 2026/2027 ·{' '}
                {student.religion === 'Kristen' ? 'Pendidikan Agama Kristen' : 'Pendidikan Agama Islam'}
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                Halo, {student.name}!
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Belajar Interaktif, Berpikir Kritis, Berkarya, dan Berprestasi dari Kecamatan Tirtoyudo.
              </p>

              <div className="mt-3 flex flex-col gap-2 text-xs font-semibold text-slate-600 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <label className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <span className="shrink-0">Ganti Akun Siswa:</span>
                  <select
                    value={student.id}
                    onChange={(e) => onSwitchStudent(e.target.value)}
                    aria-label="Pilih profil siswa"
                    className="w-full max-w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-sky-500 focus:outline-none sm:w-auto"
                  >
                    {allStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_number ? `${s.student_number}. ` : ''}
                        {s.full_name} ({s.religion ?? '-'})
                      </option>
                    ))}
                  </select>
                </label>
                <span className="hidden text-slate-300 sm:inline">·</span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Flame className="h-4 w-4 shrink-0" /> {student.progress.streakDays} Hari Berturut-turut
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={() => onNavigate('materi', nextSubject.id)}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-sky-700"
            >
              <PlayCircle className="h-4 w-4" />
              Lanjutkan Belajar: {nextSubject.shortName}
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('evaluasi', nextSubject.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <ClipboardCheck className="h-3.5 w-3.5" /> Evaluasi ASAS
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                AI Tutor
              </button>
              <button
                type="button"
                onClick={() => onNavigate('mapel')}
                className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                11 Mata Pelajaran
              </button>
            </div>
          </div>
        </div>

        {/* XP & Progress Strip */}
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-sky-50/50 p-4 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-xs font-bold text-sky-800">
              <span>Level {levelInfo.level}</span>
              <span className="tabular-nums">{student.progress.xp} XP</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <div className="mt-1.5 text-[11px] font-medium text-slate-600 tabular-nums">
              {levelInfo.currentLevelXp}/250 XP menuju Lv. {levelInfo.level + 1}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <BookOpen className="h-4 w-4 text-sky-600" /> Mapel Tuntas
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {totalSubjectsDone} / {enrolledSubjects.length}
            </div>
            <div className="text-xs text-slate-500">{overallPercent}% modul selesai</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Gamepad2 className="h-4 w-4 text-emerald-600" /> Permainan
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {student.progress.completedGames.length} / {enrolledSubjects.length}
            </div>
            <div className="text-xs text-slate-500">Misi edukatif selesai</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ClipboardCheck className="h-4 w-4 text-amber-600" /> Evaluasi ASAS
            </div>
            <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
              {studentAttempts.length} Kali
            </div>
            <div className="text-xs text-slate-500">Ujian telah dikerjakan</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Sparkles className="h-4 w-4 text-amber-600" /> Skor Terakhir
            </div>
            <div
              className={`tabular-nums mt-1 text-2xl font-bold ${
                latestScore === null
                  ? 'text-slate-400'
                  : latestScore >= KKM_SCORE
                    ? 'text-emerald-700'
                    : 'text-amber-700'
              }`}
            >
              {latestScore !== null ? latestScore : '-'}
            </div>
            <div className="text-xs text-slate-500">
              {latestScore === null
                ? 'Belum ada ujian'
                : latestScore >= KKM_SCORE
                  ? 'Sudah Tuntas KKM 75'
                  : 'Perlu Penguatan'}
            </div>
          </div>
        </div>
      </section>

      {/* Mata Pelajaran Aktif untuk Siswa (Strict PAI vs PAK Separation) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {enrolledSubjects.length} Mata Pelajaran Aktif ({student.religion === 'Kristen' ? 'PAK' : 'PAI'})
            </h2>
            <p className="text-xs text-slate-600">
              Bagian dari 11 Mata Pelajaran Kelas V (550 soal ASAS). Mapel agama otomatis disesuaikan dengan data resmi siswa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('mapel')}
            className="text-xs font-bold text-sky-700 hover:underline"
          >
            Lihat Pusat 11 Mapel →
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {enrolledSubjects.map((subj) => {
            const stepsDone = student.progress.completedModuleSteps[subj.id]?.length ?? 0;
            const subjectScore = studentAttempts.find((a) => a.subjectId === subj.id)?.score;
            const isComplete = student.progress.completedSubjects.includes(subj.id);

            return (
              <div
                key={subj.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-sky-300"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className={accentClasses[subj.accentColor]}>{subj.shortName}</span>
                    <span className="tabular-nums text-slate-500">
                      {subjectScore !== undefined ? `Nilai: ${subjectScore}` : '50 Soal ASAS'}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{subj.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{subj.description}</p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>{isComplete ? 'Modul Selesai' : `Progres: ${stepsDone}/6 tahap`}</span>
                    <span className="tabular-nums">
                      {Math.min(100, Math.round((stepsDone / 6) * 100))}%
                    </span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('materi', subj.id)}
                      className="flex-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
                    >
                      Belajar
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('evaluasi', subj.id)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-amber-50"
                    >
                      Ujian
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-sky-50/50 p-4">
            <div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-sky-800">Arena Aktif</span>
                <span className="tabular-nums text-sky-800">550 Soal Siap</span>
              </div>
              <h3 className="mt-2 text-sm font-bold text-slate-900">
                Permainan & Latihan Cepat
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Uji pemahaman lewat 11 game interaktif dan latihan per indikator kisi-kisi.
              </p>
            </div>
            <div className="mt-4 flex gap-2 border-t border-sky-100 pt-3">
              <button
                type="button"
                onClick={() => onNavigate('permainan')}
                className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Main Game
              </button>
              <button
                type="button"
                onClick={() => onNavigate('latihan')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-amber-50"
              >
                Latihan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lencana Pencapaian & Aktivitas Terbaru */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold text-slate-900">Lencana Pencapaian</h2>
            </div>
            <span className="tabular-nums text-xs font-bold text-slate-600">
              {student.progress.unlockedBadges.length} / {BADGE_DEFINITIONS.length} Terbuka
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {BADGE_DEFINITIONS.map((badge) => {
              const unlocked = student.progress.unlockedBadges.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-3.5 ${
                    unlocked
                      ? 'border-amber-200 bg-amber-50/70 text-slate-900'
                      : 'border-slate-100 bg-slate-50 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Award
                      className={`h-4 w-4 shrink-0 ${unlocked ? 'text-amber-600' : 'text-slate-300'}`}
                    />
                    <span className="text-xs font-bold">{badge.name}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug">{badge.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">Aktivitas Belajar Terbaru</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hasil')}
              className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline"
            >
              Hasil Belajar <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentActivities.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                Belum ada aktivitas tercatat. Yuk mulai pelajari salah satu mata pelajaran!
              </div>
            ) : (
              recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                >
                  <div>
                    <div className="text-[11px] font-bold text-sky-700">
                      {SUBJECT_MAP[act.subjectId]?.shortName ?? act.subjectId} · {act.type}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">{act.title}</div>
                    <div className="text-xs text-slate-600">{act.detail}</div>
                  </div>
                  <span className="tabular-nums shrink-0 text-xs font-bold text-emerald-700">
                    +{act.xpEarned} XP
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
