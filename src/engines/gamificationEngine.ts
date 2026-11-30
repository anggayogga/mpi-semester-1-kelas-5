import { EvaluationAttempt, StudentRecord } from '../types/mpi';
import {
  V4BadgeDefinition,
  V4GamificationConfig,
  V4RewardItem,
  V4StreakRecord,
  V4XpTransaction,
} from '../types/v4';

export const DEFAULT_GAMIFICATION_CONFIG: V4GamificationConfig = {
  xp_per_material: 20,
  xp_per_quiz: 35,
  xp_per_assignment: 40,
  xp_per_game: 50,
  xp_per_project: 75,
  xp_daily_streak_bonus: 15,
  leaderboard_enabled: true,
  updated_at: '2026-11-30T00:00:00.000Z',
};

export const V4_LEVEL_TIERS = [
  { level: 1, name: 'Penjelajah', minXp: 0 },
  { level: 2, name: 'Pembelajar', minXp: 200 },
  { level: 3, name: 'Penemu', minXp: 450 },
  { level: 4, name: 'Pemikir', minXp: 800 },
  { level: 5, name: 'Master', minXp: 1200 },
  { level: 6, name: 'Inspira SDN 1 Pujiharjo', minXp: 1800 },
];

export function computeV4Level(xp: number): {
  level: number;
  title: string;
  currentMinXp: number;
  nextMinXp: number;
  progressPercent: number;
} {
  let current = V4_LEVEL_TIERS[0];
  let next = V4_LEVEL_TIERS[1];
  for (let i = 0; i < V4_LEVEL_TIERS.length; i++) {
    if (xp >= V4_LEVEL_TIERS[i].minXp) {
      current = V4_LEVEL_TIERS[i];
      next = V4_LEVEL_TIERS[i + 1] ?? {
        level: V4_LEVEL_TIERS[i].level + 1,
        name: 'Guru Muda',
        minXp: V4_LEVEL_TIERS[i].minXp + 600,
      };
    }
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPercent = Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return {
    level: current.level,
    title: current.name,
    currentMinXp: current.minXp,
    nextMinXp: next.minXp,
    progressPercent,
  };
}

export const V4_DEFAULT_BADGES: V4BadgeDefinition[] = [
  { badge_id: 'first-lesson', name: 'First Lesson', description: 'Menyelesaikan tahap pembelajaran interaktif pertama.', rule_key: 'module_steps', threshold: 1, icon_name: 'BookOpen' },
  { badge_id: 'quiz-master', name: 'Quiz Master', description: 'Meraih skor >= 85 pada kuis atau evaluasi.', rule_key: 'high_score', threshold: 85, icon_name: 'Award' },
  { badge_id: 'reading-star', name: 'Reading Star', description: 'Menuntaskan modul atau nilai tuntas Bahasa Indonesia.', rule_key: 'subject_bahasa-indonesia', threshold: 75, icon_name: 'Sparkles' },
  { badge_id: 'math-explorer', name: 'Math Explorer', description: 'Menuntaskan modul atau nilai tuntas Matematika.', rule_key: 'subject_matematika', threshold: 75, icon_name: 'Calculator' },
  { badge_id: 'science-explorer', name: 'Science Explorer', description: 'Menuntaskan modul atau nilai tuntas IPAS.', rule_key: 'subject_ipas', threshold: 75, icon_name: 'Compass' },
  { badge_id: 'creative-thinker', name: 'Creative Thinker', description: 'Menyelesaikan proyek atau refleksi pembelajaran.', rule_key: 'reflections', threshold: 1, icon_name: 'Lightbulb' },
  { badge_id: 'consistent-learner', name: 'Consistent Learner', description: 'Mencapai streak belajar minimal 3 hari.', rule_key: 'streak', threshold: 3, icon_name: 'Flame' },
  { badge_id: 'problem-solver', name: 'Problem Solver', description: 'Menuntaskan minimal 10 soal latihan atau tantangan.', rule_key: 'practice_total', threshold: 10, icon_name: 'Puzzle' },
  { badge_id: 'team-player', name: 'Team Player', description: 'Berpartisipasi aktif dalam tugas atau proyek kelompok.', rule_key: 'games', threshold: 1, icon_name: 'Users' },
  { badge_id: 'learning-champion', name: 'Learning Champion', description: 'Mengumpulkan minimal 500 XP pembelajaran.', rule_key: 'xp', threshold: 500, icon_name: 'Trophy' },
];

export const V4_REWARD_CATALOG: V4RewardItem[] = [
  { reward_id: 'rew-avatar-garuda', title: 'Bingkai Avatar Garuda Emas', category: 'AVATAR', xp_cost: 100, description: 'Bingkai profil spesial pelajar Pancasila Kelas V.', preview_code: 'garuda-gold' },
  { reward_id: 'rew-theme-tirtoyudo', title: 'Tema Pesisir Tirtoyudo', category: 'THEME', xp_cost: 150, description: 'Nuansa visual biru laut pantai selatan Malang.', preview_code: 'theme-ocean' },
  { reward_id: 'rew-sticker-bintang', title: 'Stiker Koleksi Bintang Kelas V', category: 'STICKER', xp_cost: 80, description: 'Stiker digital untuk dipajang di kartu profil belajar.', preview_code: 'sticker-star' },
  { reward_id: 'rew-collectible-komodo', title: 'Kartu Nusantara: Komodo & Kopi Malang', category: 'COLLECTIBLE', xp_cost: 200, description: 'Kartu koleksi edukatif keragaman alam Indonesia.', preview_code: 'card-nusantara' },
  { reward_id: 'rew-unlock-tantangan', title: 'Akses Paket Tantangan HOTS Ekstra', category: 'ACTIVITY_UNLOCK', xp_cost: 120, description: 'Membuka misi latihan HOTS tambahan lintas mapel.', preview_code: 'unlock-hots' },
];

export function evaluateDynamicV4Badges(
  student: StudentRecord,
  attempts: EvaluationAttempt[],
  streakCount: number,
  badges: V4BadgeDefinition[] = V4_DEFAULT_BADGES
): string[] {
  const earned = new Set<string>();
  const myAttempts = attempts.filter((a) => a.studentId === student.student_id);
  const totalSteps = Object.values(student.progress.completedModuleSteps).reduce(
    (sum, arr) => sum + arr.length,
    0
  );
  const totalPractices = Object.values(student.progress.practiceCounts).reduce(
    (sum, n) => sum + n,
    0
  );
  const totalReflections = Object.values(student.progress.reflections).filter(
    (r) => r.trim().length > 0
  ).length;
  const maxScore = myAttempts.reduce((m, a) => Math.max(m, a.score), 0);

  for (const b of badges) {
    if (b.rule_key === 'module_steps' && totalSteps >= b.threshold) earned.add(b.badge_id);
    if (b.rule_key === 'high_score' && maxScore >= b.threshold) earned.add(b.badge_id);
    if (b.rule_key === 'reflections' && totalReflections >= b.threshold) earned.add(b.badge_id);
    if (b.rule_key === 'streak' && Math.max(streakCount, student.progress.streakDays) >= b.threshold) {
      earned.add(b.badge_id);
    }
    if (b.rule_key === 'practice_total' && totalPractices >= b.threshold) earned.add(b.badge_id);
    if (b.rule_key === 'games' && student.progress.completedGames.length >= b.threshold) {
      earned.add(b.badge_id);
    }
    if (b.rule_key === 'xp' && student.progress.xp >= b.threshold) earned.add(b.badge_id);
    if (b.rule_key.startsWith('subject_')) {
      const sid = b.rule_key.replace('subject_', '');
      const doneMod = student.progress.completedSubjects.includes(sid as never);
      const passed = myAttempts.some((a) => a.subjectId === sid && a.score >= b.threshold);
      if (doneMod || passed) earned.add(b.badge_id);
    }
  }
  return Array.from(earned);
}

export function updateStreakNonGuilt(
  current: V4StreakRecord,
  activityDateIso: string
): V4StreakRecord {
  const today = activityDateIso.slice(0, 10);
  const prev = (current.last_activity || '').slice(0, 10);
  if (prev === today) {
    return {
      ...current,
      last_activity: activityDateIso,
      supportive_message: 'Hebat! Aktivitas belajarmu hari ini sudah tercatat.',
    };
  }
  const diffDays = prev
    ? Math.round((new Date(today).getTime() - new Date(prev).getTime()) / (24 * 60 * 60 * 1000))
    : 1;
  const nextCount = diffDays === 1 ? current.streak_count + 1 : Math.max(1, current.streak_count);
  return {
    student_id: current.student_id,
    streak_count: nextCount,
    last_activity: activityDateIso,
    supportive_message:
      diffDays > 1
        ? 'Selamat datang kembali! Setiap langkah kecil belajar tetap sangat berarti.'
        : `Mantap! Kamu konsisten belajar ${nextCount} hari berturut-turut.`,
  };
}

export function buildClassLeaderboard(
  students: StudentRecord[],
  earnedBadgesByStudent: Record<string, string[]>,
  txs: V4XpTransaction[]
) {
  return [...students]
    .map((s) => {
      const badgeCount = earnedBadgesByStudent[s.student_id]?.length ?? s.progress.unlockedBadges.length;
      const recentXp = txs
        .filter((t) => t.student_id === s.student_id)
        .reduce((sum, t) => sum + t.xp, 0);
      const level = computeV4Level(s.progress.xp);
      return {
        student_id: s.student_id,
        full_name: s.full_name,
        xp: s.progress.xp,
        recent_xp: recentXp,
        badge_count: badgeCount,
        completed_subjects_count: s.progress.completedSubjects.length,
        level: level.level,
        level_title: level.title,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.badge_count - a.badge_count);
}
