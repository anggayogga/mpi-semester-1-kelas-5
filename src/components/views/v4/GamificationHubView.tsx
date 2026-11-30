import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord } from '../../../types/mpi';
import {
  checkinStreakV4Api,
  fetchGamificationV4Api,
  unlockRewardV4Api,
  updateGamificationConfigV4Api,
  V4GamificationOverview,
} from '../../../services/v4Api';
import { Award, Flame, Gift, Settings, Trophy } from 'lucide-react';

interface GamificationHubViewProps {
  session: AuthSession | null;
  student: StudentRecord;
  onRefreshState?: () => Promise<void>;
}

export const GamificationHubView: React.FC<GamificationHubViewProps> = ({
  session,
  student,
  onRefreshState,
}) => {
  const [data, setData] = useState<V4GamificationOverview | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadData = useCallback(async () => {
    try {
      const res = await fetchGamificationV4Api(student.student_id);
      setData(res);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat gamifikasi.' });
    }
  }, [student.student_id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCheckin = async () => {
    setNotice(null);
    try {
      const res = await checkinStreakV4Api(student.student_id);
      await loadData();
      if (onRefreshState) await onRefreshState();
      setNotice({
        type: 'ok',
        text: res.awardedBonus
          ? `${res.streak.supportive_message} (+Bonus XP harian!)`
          : res.streak.supportive_message,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal check-in.' });
    }
  };

  const handleUnlockReward = async (rewardId: string) => {
    setNotice(null);
    try {
      const res = await unlockRewardV4Api(rewardId, student.student_id);
      await loadData();
      if (onRefreshState) await onRefreshState();
      setNotice({
        type: 'ok',
        text: `Hadiah koleksi berhasil dibuka! Sisa XP kamu: ${res.remainingXp}.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menukar XP.' });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setNotice(null);
    try {
      await updateGamificationConfigV4Api(session?.token, data.config);
      await loadData();
      setNotice({ type: 'ok', text: 'Aturan XP & papan peringkat diperbarui.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan aturan XP.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Gamifikasi Edukatif V4 — XP, Lencana, Streak & Koleksi
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Apresiasi usaha belajar <strong>{student.full_name}</strong> secara sehat tanpa unsur uang atau undian acak.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCheckin()}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
        >
          <Flame className="h-4 w-4" />
          Catat Konsistensi Hari Ini
        </button>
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

      {data && (
        <>
          {/* Level & Streak Overview */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                    Level {data.level.level} · {data.level.title}
                  </p>
                  <h3 className="text-2xl font-bold tabular-nums text-slate-900">{data.xp} XP</h3>
                </div>
                <Trophy className="h-8 w-8 text-amber-500" />
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-sky-600"
                  style={{ width: `${data.level.progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 tabular-nums">
                Progres menuju level berikutnya: {data.level.progressPercent}% (Target {data.level.nextMinXp} XP)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <div className="flex items-center gap-2 text-amber-700">
                <Flame className="h-5 w-5" />
                <h3 className="text-base font-bold">Streak Belajar: {data.streak.streak_count} Hari</h3>
              </div>
              <p className="text-xs text-slate-600">{data.streak.supportive_message}</p>
            </div>
          </div>

          {/* Dynamic Badges */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-sky-600" />
              <h3 className="text-base font-bold text-slate-900">
                Lencana Pencapaian Dinamis ({data.badges.filter((b) => b.earned).length}/{data.badges.length})
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {data.badges.map((b) => (
                <div
                  key={b.badge_id}
                  className={`rounded-xl border p-3 ${
                    b.earned ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200 bg-slate-50 opacity-75'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{b.name}</p>
                  <p className="mt-1 text-[11px] text-slate-600">{b.description}</p>
                  <p className="mt-2 text-[11px] font-bold text-emerald-700">
                    {b.earned ? 'Diraih' : 'Belum Diraih'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Educational Reward Catalog */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Galeri Hadiah Edukatif (Tukar XP Belajar)
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.rewards.map((r) => (
                <div key={r.reward_id} className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                      {({
                        AVATAR: 'Avatar Belajar',
                        THEME: 'Tema Studio',
                        STICKER: 'Stiker Apresiasi',
                        COLLECTIBLE: 'Koleksi Nusantara',
                        ACTIVITY_UNLOCK: 'Tantangan Ekstra',
                      } as Record<string, string>)[r.category] ?? r.category}
                    </p>
                    <h4 className="mt-0.5 text-sm font-bold text-slate-900">{r.title}</h4>
                    <p className="mt-1 text-xs text-slate-600">{r.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs font-bold tabular-nums text-slate-800">{r.xp_cost} XP</span>
                    {r.unlocked ? (
                      <span className="text-xs font-bold text-emerald-700">Sudah Dibuka</span>
                    ) : (
                      <button
                        type="button"
                        disabled={data.xp < r.xp_cost}
                        onClick={() => void handleUnlockReward(r.reward_id)}
                        className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
                      >
                        Buka Koleksi
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Optional Class Leaderboard & Teacher Config */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">Papan Apresiasi Kelas V</h3>
              {!data.config.leaderboard_enabled ? (
                <p className="text-xs text-slate-500">
                  Papan peringkat sedang dinonaktifkan oleh guru untuk menjaga kenyamanan belajar.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  <table className="min-w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 pr-2">Siswa</th>
                        <th className="py-2 pr-2">Level</th>
                        <th className="py-2 text-right">XP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.leaderboard.slice(0, 10).map((row, idx) => (
                        <tr key={row.student_id}>
                          <td className="py-2 pr-2 font-bold tabular-nums">{idx + 1}</td>
                          <td className="py-2 pr-2 font-semibold text-slate-800">{row.full_name}</td>
                          <td className="py-2 pr-2 text-slate-600">{row.level_title}</td>
                          <td className="py-2 text-right font-bold tabular-nums text-sky-700">{row.xp}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-slate-700" />
                <h3 className="text-base font-bold text-slate-900">Aturan XP & Leaderboard (Guru)</h3>
              </div>
              <form onSubmit={handleSaveConfig} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-semibold text-slate-700">XP Materi</span>
                    <input
                      type="number"
                      disabled={!isTeacherOrAdmin}
                      value={data.config.xp_per_material}
                      onChange={(e) =>
                        setData({
                          ...data,
                          config: { ...data.config, xp_per_material: Number(e.target.value) },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700">XP Kuis / Smart Eval</span>
                    <input
                      type="number"
                      disabled={!isTeacherOrAdmin}
                      value={data.config.xp_per_quiz}
                      onChange={(e) =>
                        setData({
                          ...data,
                          config: { ...data.config, xp_per_quiz: Number(e.target.value) },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700">XP Tugas</span>
                    <input
                      type="number"
                      disabled={!isTeacherOrAdmin}
                      value={data.config.xp_per_assignment}
                      onChange={(e) =>
                        setData({
                          ...data,
                          config: { ...data.config, xp_per_assignment: Number(e.target.value) },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-slate-700">XP Proyek PjBL</span>
                    <input
                      type="number"
                      disabled={!isTeacherOrAdmin}
                      value={data.config.xp_per_project}
                      onChange={(e) =>
                        setData({
                          ...data,
                          config: { ...data.config, xp_per_project: Number(e.target.value) },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    disabled={!isTeacherOrAdmin}
                    checked={data.config.leaderboard_enabled}
                    onChange={(e) =>
                      setData({
                        ...data,
                        config: { ...data.config, leaderboard_enabled: e.target.checked },
                      })
                    }
                  />
                  Aktifkan Papan Peringkat Kelas
                </label>
                {isTeacherOrAdmin && (
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800"
                  >
                    Simpan Konfigurasi XP
                  </button>
                )}
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
