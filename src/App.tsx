import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityEntry,
  AppStoreState,
  AuthSession,
  EvaluationAttempt,
  LearningModuleSection,
  Question,
  StudentRecord,
  SubjectId,
} from './types/mpi';
import { V3AdaptiveConfig, V3Project } from './types/v3';
import { BADGE_DEFINITIONS } from './data/seedStudents';
import { SUBJECT_MAP } from './data/subjects';
import { KKM_SCORE } from './utils/scoring';
import {
  createInitialStoreState,
  createStudentApi,
  deleteOrArchiveStudentApi,
  loadAppState,
  resetDemoState,
  saveAppState,
  StudentMutationPayload,
  updateStudentApi,
} from './services/api';
import { fetchAdaptiveConfigV3Api, fetchProjectsV3Api } from './services/v3Api';
import { SchoolEmblem, StudentAvatar } from './components/visuals/StudentAvatar';
import { ActiveTab, HomeView } from './components/views/HomeView';
import { SubjectCenterView } from './components/views/SubjectCenterView';
import { LearningView } from './components/views/LearningView';
import { EducationalGames } from './components/games/EducationalGames';
import { PracticeView } from './components/views/PracticeView';
import { EvaluationView } from './components/views/EvaluationView';
import { ResultsView } from './components/views/ResultsView';
import { TeacherDashboardView } from './components/views/TeacherDashboardView';
import { StudentManagementView } from './components/views/StudentManagementView';
import { ClassManagementView } from './components/views/ClassManagementView';
import { LmsPortfolioView } from './components/views/LmsPortfolioView';
import { AiLearningHubView } from './components/views/AiLearningHubView';
import { WaliKelasDashboardView } from './components/views/WaliKelasDashboardView';
import { GroupingEngineView } from './components/views/GroupingEngineView';
import { RemedialEnrichmentView } from './components/views/RemedialEnrichmentView';
import { ReflectionNotesView } from './components/views/ReflectionNotesView';
import { ScheduleCalendarView } from './components/views/ScheduleCalendarView';
import { StudentProfileModal } from './components/views/StudentProfileModal';
import { ProjectManagerView } from './components/views/v3/ProjectManagerView';
import { SourceDocumentCenterView } from './components/views/v3/SourceDocumentCenterView';
import { CurriculumMappingView } from './components/views/v3/CurriculumMappingView';
import { MultimediaStudioView } from './components/views/v3/MultimediaStudioView';
import { QuestionBankValidatorView } from './components/views/v3/QuestionBankValidatorView';
import { OrchestratorCenterView } from './components/views/v3/OrchestratorCenterView';
import { WorkflowEditorView } from './components/views/v3/WorkflowEditorView';
import { ExportCenterView } from './components/views/v3/ExportCenterView';
import { SchoolAuthHubView } from './components/views/v4/SchoolAuthHubView';
import { DigitalClassroomView } from './components/views/v4/DigitalClassroomView';
import { SahabatTutorView } from './components/views/v4/SahabatTutorView';
import { GuruAiAssistantView } from './components/views/v4/GuruAiAssistantView';
import { SmartAssessmentView } from './components/views/v4/SmartAssessmentView';
import { LearningPathView } from './components/views/v4/LearningPathView';
import { GamificationHubView } from './components/views/v4/GamificationHubView';
import { MpiStudioV4View } from './components/views/v4/MpiStudioV4View';
import { AnalyticsV4View } from './components/views/v4/AnalyticsV4View';
import {
  BarChart2,
  BookHeart,
  BookOpen,
  Bot,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  Compass,
  Cpu,
  Download,
  FileSearch,
  Film,
  FolderGit2,
  FolderKanban,
  Gamepad2,
  GitBranch,
  GraduationCap,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Menu,
  MessageSquareHeart,
  PenTool,
  Presentation,
  School,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  WifiOff,
  Workflow,
  X,
} from 'lucide-react';

interface NavGroup {
  title: string;
  items: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Pembelajaran',
    items: [
      { id: 'beranda', label: 'Beranda', icon: Home },
      { id: 'mapel', label: '11 Mapel', icon: LayoutGrid },
      { id: 'materi', label: 'Materi MPI', icon: BookOpen },
      { id: 'permainan', label: 'Permainan', icon: Gamepad2 },
      { id: 'latihan', label: 'Latihan Soal', icon: PenTool },
      { id: 'evaluasi', label: 'Evaluasi ASAS', icon: ClipboardCheck },
      { id: 'lms', label: 'LMS & Karya', icon: FolderKanban },
      { id: 'hasil', label: 'Hasil Belajar', icon: BarChart2 },
    ],
  },
  {
    title: 'Manajemen Kelas',
    items: [
      { id: 'walikelas', label: 'Wali Kelas', icon: ShieldCheck },
      { id: 'siswa', label: 'Master Siswa', icon: Users },
      { id: 'kelas', label: 'Manajemen Kelas', icon: School },
      { id: 'kelompok', label: 'Kelompok Belajar', icon: Layers },
      { id: 'remedial', label: 'Remedial & Pengayaan', icon: TrendingUp },
      { id: 'refleksi', label: 'Refleksi & Catatan', icon: BookHeart },
      { id: 'jadwal', label: 'Jadwal & Kalender', icon: Calendar },
    ],
  },
  {
    title: 'AI & Laporan',
    items: [
      { id: 'ai', label: 'AI Hub', icon: Bot },
      { id: 'guru', label: 'Dashboard Guru', icon: GraduationCap },
    ],
  },
  {
    title: 'Studio AI & Kisi-Kisi V3',
    items: [
      { id: 'v3-proyek', label: 'Manajemen Proyek', icon: FolderGit2 },
      { id: 'v3-dokumen', label: 'Dokumen Kisi-Kisi', icon: FileSearch },
      { id: 'v3-mapping', label: 'Curriculum Mapping', icon: GitBranch },
      { id: 'v3-multimedia', label: 'Multimedia & Video', icon: Film },
      { id: 'v3-validator', label: 'Validator Soal', icon: CheckSquare },
      { id: 'v3-orchestrator', label: 'AI Orchestrator', icon: Cpu },
      { id: 'v3-workflow', label: 'Workflow Visual', icon: Workflow },
      { id: 'v3-ekspor', label: 'Pusat Ekspor', icon: Download },
    ],
  },
  {
    title: 'Hub & LMS V4',
    items: [
      { id: 'v4-school-auth', label: 'School Hub & Auth', icon: KeyRound },
      { id: 'v4-classroom', label: 'Digital Classroom', icon: School },
      { id: 'v4-tutor', label: 'Sahabat Belajar AI', icon: MessageSquareHeart },
      { id: 'v4-guru-ai', label: 'Guru AI & Tugas', icon: Sparkles },
      { id: 'v4-smart-eval', label: 'Smart Assessment', icon: Target },
      { id: 'v4-learning-path', label: 'Learning Path', icon: Compass },
      { id: 'v4-gamification', label: 'Gamifikasi & XP', icon: Trophy },
      { id: 'v4-mpi-studio', label: 'MPI Studio V4', icon: Presentation },
      { id: 'v4-analytics', label: 'Analitik V4', icon: BarChart2 },
    ],
  },
];

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Terjadi kesalahan tampilan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Terjadi Kendala Tampilan</h2>
          <p className="mt-2 text-xs text-slate-600">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white"
          >
            Muat Ulang Tampilan
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [store, setStore] = useState<AppStoreState>(() => createInitialStoreState());
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('bahasa-indonesia');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickProfileId, setQuickProfileId] = useState<string | null>(null);
  // Bearer token / elevated role session held STRICTLY in React memory (never localStorage)
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  // V3 Multi-Project & Offline State
  const [projects, setProjects] = useState<V3Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('proj-asas-2026');
  const [adaptiveConfig, setAdaptiveConfig] = useState<V3AdaptiveConfig | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    fetchProjectsV3Api().then((list) => {
      if (list.length > 0) setProjects(list);
    });
  }, []);

  useEffect(() => {
    fetchAdaptiveConfigV3Api(activeProjectId).then(setAdaptiveConfig);
  }, [activeProjectId]);

  const refreshFromServer = useCallback(async () => {
    const data = await loadAppState();
    setStore(data);
    setLoaded(true);
  }, []);

  useEffect(() => {
    let active = true;
    loadAppState().then((data) => {
      if (active) {
        setStore(data);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateStore = (updater: (prev: AppStoreState) => AppStoreState) => {
    setStore((prev) => {
      const next = updater(prev);
      saveAppState(next);
      return next;
    });
  };

  const activeStudent =
    store.students.find((s) => s.id === store.activeStudentId) ?? store.students[0];

  const isTeacherOrAdmin = authSession?.role === 'teacher' || authSession?.role === 'admin';

  const evaluateUnlockedBadges = (
    student: StudentRecord,
    allAttempts: EvaluationAttempt[]
  ): string[] => {
    const badges = new Set(student.progress.unlockedBadges);
    const studentAttempts = allAttempts.filter((a) => a.studentId === student.id);
    const passedCount = new Set(
      studentAttempts.filter((a) => a.score >= KKM_SCORE).map((a) => a.subjectId)
    ).size;

    for (const b of BADGE_DEFINITIONS) {
      if (b.subjectId) {
        const doneModule = student.progress.completedSubjects.includes(b.subjectId);
        const passedExam = studentAttempts.some(
          (a) => a.subjectId === b.subjectId && a.score >= KKM_SCORE
        );
        if (doneModule || passedExam) badges.add(b.id);
      }
    }
    if (student.progress.xp >= 500) badges.add('bintang-belajar');
    if (passedCount >= 3) badges.add('master-evaluasi');
    return Array.from(badges);
  };

  const handleNavigate = (tab: ActiveTab, subjectId?: SubjectId) => {
    if (subjectId) setSelectedSubject(subjectId);
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteModuleStep = (subjectId: SubjectId, stepId: string) => {
    updateStore((prev) => {
      const students = prev.students.map((st) => {
        if (st.id !== prev.activeStudentId) return st;
        const currentSteps = st.progress.completedModuleSteps[subjectId] ?? [];
        if (currentSteps.includes(stepId)) return st;
        const nextSteps = [...currentSteps, stepId];
        const nextCompletedSubjects =
          nextSteps.length >= 4 && !st.progress.completedSubjects.includes(subjectId)
            ? [...st.progress.completedSubjects, subjectId]
            : st.progress.completedSubjects;

        const updated: StudentRecord = {
          ...st,
          progress: {
            ...st.progress,
            completedModuleSteps: {
              ...st.progress.completedModuleSteps,
              [subjectId]: nextSteps,
            },
            completedSubjects: nextCompletedSubjects,
            xp: st.progress.xp + 20,
          },
        };
        updated.progress.unlockedBadges = evaluateUnlockedBadges(updated, prev.attempts);
        return updated;
      });
      return { ...prev, students };
    });
  };

  const handleSaveReflection = (subjectId: SubjectId, text: string) => {
    updateStore((prev) => {
      const activity: ActivityEntry = {
        id: `act-${Date.now()}`,
        studentId: prev.activeStudentId,
        type: 'materi',
        subjectId,
        title: `Menulis Refleksi ${SUBJECT_MAP[subjectId].shortName}`,
        detail: text.slice(0, 70) || 'Refleksi pembelajaran tersimpan',
        xpEarned: 25,
        timestamp: new Date().toISOString(),
      };
      const students = prev.students.map((st) => {
        if (st.id !== prev.activeStudentId) return st;
        return {
          ...st,
          progress: {
            ...st.progress,
            reflections: { ...st.progress.reflections, [subjectId]: text },
            xp: st.progress.xp + 25,
          },
        };
      });
      return { ...prev, students, activities: [activity, ...prev.activities] };
    });
  };

  const handleCompleteGame = (
    gameId: string,
    subjectId: SubjectId,
    title: string,
    xpEarned: number
  ) => {
    updateStore((prev) => {
      const activity: ActivityEntry = {
        id: `act-${Date.now()}`,
        studentId: prev.activeStudentId,
        type: 'game',
        subjectId,
        title: `Menang Permainan: ${title}`,
        detail: 'Menuntaskan seluruh misi edukatif dengan tepat',
        xpEarned,
        timestamp: new Date().toISOString(),
      };
      const students = prev.students.map((st) => {
        if (st.id !== prev.activeStudentId) return st;
        const nextGames = st.progress.completedGames.includes(gameId)
          ? st.progress.completedGames
          : [...st.progress.completedGames, gameId];
        const updated: StudentRecord = {
          ...st,
          progress: {
            ...st.progress,
            completedGames: nextGames,
            xp: st.progress.xp + xpEarned,
          },
        };
        updated.progress.unlockedBadges = evaluateUnlockedBadges(updated, prev.attempts);
        return updated;
      });
      return { ...prev, students, activities: [activity, ...prev.activities] };
    });
  };

  const handleRecordPractice = (subjectId: SubjectId, correct: boolean) => {
    updateStore((prev) => {
      const xpGain = correct ? 15 : 5;
      const students = prev.students.map((st) => {
        if (st.id !== prev.activeStudentId) return st;
        const updated: StudentRecord = {
          ...st,
          progress: {
            ...st.progress,
            practiceCounts: {
              ...st.progress.practiceCounts,
              [subjectId]: (st.progress.practiceCounts[subjectId] ?? 0) + 1,
            },
            xp: st.progress.xp + xpGain,
          },
        };
        updated.progress.unlockedBadges = evaluateUnlockedBadges(updated, prev.attempts);
        return updated;
      });
      return { ...prev, students };
    });
  };

  const handleSubmitAttempt = (attempt: EvaluationAttempt) => {
    updateStore((prev) => {
      const nextAttempts = [attempt, ...prev.attempts];
      const xpGain = attempt.score >= KKM_SCORE ? 120 : 60;
      const activity: ActivityEntry = {
        id: `act-${Date.now()}`,
        studentId: attempt.studentId,
        type: attempt.isRemedial ? 'remedial' : 'evaluasi',
        subjectId: attempt.subjectId,
        title: `${attempt.isRemedial ? 'Remedial' : 'Evaluasi ASAS'} ${
          SUBJECT_MAP[attempt.subjectId].shortName
        }`,
        detail: `Nilai ${attempt.score} (${attempt.correctCount} benar dari ${attempt.totalQuestions})`,
        xpEarned: xpGain,
        timestamp: attempt.submittedAt,
      };
      const students = prev.students.map((st) => {
        if (st.id !== attempt.studentId) return st;
        const updated: StudentRecord = {
          ...st,
          progress: {
            ...st.progress,
            xp: st.progress.xp + xpGain,
          },
        };
        updated.progress.unlockedBadges = evaluateUnlockedBadges(updated, nextAttempts);
        return updated;
      });
      return {
        ...prev,
        students,
        attempts: nextAttempts,
        activities: [activity, ...prev.activities],
      };
    });
  };

  const handleAddStudent = async (data: StudentMutationPayload) => {
    if (!authSession?.token) return;
    await createStudentApi(data, authSession.token);
    await refreshFromServer();
  };

  const handleUpdateStudent = async (id: string, patch: Partial<StudentMutationPayload>) => {
    if (!authSession?.token) return;
    await updateStudentApi(id, patch, authSession.token);
    await refreshFromServer();
  };

  const handleDeleteStudent = async (id: string) => {
    if (!authSession?.token) return;
    await deleteOrArchiveStudentApi(id, 'archive', authSession.token);
    await refreshFromServer();
  };

  const handleAddCustomQuestion = (q: Question) => {
    updateStore((prev) => ({
      ...prev,
      customQuestions: [...prev.customQuestions, q],
    }));
  };

  const handleDeleteCustomQuestion = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      customQuestions: prev.customQuestions.filter((q) => q.id !== id),
    }));
  };

  const handleUpdateCustomMaterial = (
    subjectId: SubjectId,
    patch: Partial<LearningModuleSection>
  ) => {
    updateStore((prev) => ({
      ...prev,
      customMaterials: {
        ...prev.customMaterials,
        [subjectId]: {
          ...(prev.customMaterials[subjectId] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const handleResetOfficialSeed = async () => {
    const res = await resetDemoState(authSession?.token ?? null);
    if (res.state) {
      setStore(res.state);
    }
  };

  if (!loaded && store.students.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-bold text-slate-600">
        Memuat MPI Belajar Cerdas Kelas 5...
      </div>
    );
  }

  const renderNavSections = () => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            {group.title}
          </div>
          <div className="mt-1.5 space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white print:hidden">
        <div className="border-b border-slate-100 p-4">
          <button
            type="button"
            onClick={() => handleNavigate('beranda')}
            className="flex w-full items-center gap-2.5 text-left"
          >
            <SchoolEmblem size={36} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                MPI Belajar Cerdas 5
              </div>
              <div className="truncate text-[11px] font-semibold text-sky-700">
                SDN 1 Pujiharjo · Platform V4
              </div>
            </div>
          </button>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 overflow-y-auto p-3">
          {renderNavSections()}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => handleNavigate('v4-school-auth')}
            className="flex w-full items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 text-left transition hover:bg-sky-50"
          >
            <StudentAvatar
              avatarId={activeStudent.avatarId}
              photoUrl={activeStudent.profile_photo}
              name={activeStudent.full_name}
              size={34}
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-extrabold text-slate-900">
                {authSession ? authSession.actorName : activeStudent.full_name}
              </div>
              <div className="tabular-nums text-[11px] font-bold text-amber-700">
                {authSession?.role === 'admin'
                  ? 'Administrator V4'
                  : authSession?.role === 'teacher'
                    ? 'Guru Kelas V'
                    : authSession?.role === 'principal'
                      ? 'Kepala Sekolah'
                      : authSession?.role === 'parent'
                        ? 'Wali Murid'
                        : `${activeStudent.progress.xp} XP · ${activeStudent.religion ?? 'Islam'}`}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Mobile Sticky Header (h-14 = 56px <= 15% of 844px) */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-3 backdrop-blur lg:hidden print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('beranda')}
              className="flex items-center gap-2 text-left"
            >
              <SchoolEmblem size={28} />
              <div className="leading-tight">
                <div className="text-xs font-extrabold text-slate-900">MPI Belajar Cerdas 5</div>
                <div className="text-[10px] font-semibold text-sky-700">SDN 1 Pujiharjo</div>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('beranda')}
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 py-1 pl-1 pr-2.5 text-left"
          >
            <StudentAvatar
              avatarId={activeStudent.avatarId}
              photoUrl={activeStudent.profile_photo}
              name={activeStudent.full_name}
              size={26}
            />
            <span className="max-w-[78px] truncate text-[11px] font-extrabold text-slate-900">
              {activeStudent.full_name.split(' ')[0]}
            </span>
          </button>
        </header>

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden print:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigasi Mobile"
          >
            <div
              className="fixed inset-0 bg-slate-900/45"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 p-4">
                <div className="flex items-center gap-2">
                  <SchoolEmblem size={30} />
                  <div className="text-xs font-extrabold text-slate-900">
                    Menu Pembelajaran V3
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3">{renderNavSections()}</nav>
            </div>
          </div>
        )}

        {/* Main Content Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {!isOnline && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                Mode Offline aktif — materi pembelajaran, catatan siswa, dan paket latihan lokal tetap tersedia.
              </span>
            </div>
          )}

          <AppErrorBoundary>
            {activeTab === 'beranda' && (
              <HomeView
                student={activeStudent}
                allStudents={store.students}
                attempts={store.attempts}
                activities={store.activities}
                onSwitchStudent={(id) =>
                  updateStore((prev) => ({ ...prev, activeStudentId: id }))
                }
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'mapel' && (
              <SubjectCenterView
                activeStudent={activeStudent}
                students={store.students}
                attempts={store.attempts}
                roleMode={isTeacherOrAdmin ? 'guru' : 'siswa'}
                session={authSession}
                onAuthenticated={setAuthSession}
                onSelectSubjectAndGo={(sid, target) => handleNavigate(target, sid)}
              />
            )}

            {activeTab === 'materi' && (
              <LearningView
                student={activeStudent}
                selectedSubject={selectedSubject}
                projectId={activeProjectId}
                customMaterials={store.customMaterials}
                onSelectSubject={setSelectedSubject}
                onCompleteStep={handleCompleteModuleStep}
                onSaveReflection={handleSaveReflection}
                onGoToPractice={(sid) => handleNavigate('latihan', sid)}
                onGoToEvaluation={(sid) => handleNavigate('evaluasi', sid)}
              />
            )}

            {activeTab === 'permainan' && (
              <EducationalGames
                completedGames={activeStudent.progress.completedGames}
                studentReligion={activeStudent.religion}
                onCompleteGame={handleCompleteGame}
              />
            )}

            {activeTab === 'latihan' && (
              <PracticeView
                student={activeStudent}
                selectedSubject={selectedSubject}
                customQuestions={store.customQuestions}
                onSelectSubject={setSelectedSubject}
                onRecordPractice={handleRecordPractice}
              />
            )}

            {activeTab === 'evaluasi' && (
              <EvaluationView
                student={activeStudent}
                selectedSubject={selectedSubject}
                customQuestions={store.customQuestions}
                projectId={activeProjectId}
                adaptiveConfig={adaptiveConfig}
                onSelectSubject={setSelectedSubject}
                onSubmitAttempt={handleSubmitAttempt}
                onGoToLearning={(sid) => handleNavigate('materi', sid)}
              />
            )}

            {activeTab === 'lms' && (
              <LmsPortfolioView
                activeStudent={activeStudent}
                students={store.students}
                attempts={store.attempts}
                session={authSession}
                onAuthenticated={setAuthSession}
                onRefreshState={refreshFromServer}
              />
            )}

            {activeTab === 'hasil' && (
              <ResultsView
                student={activeStudent}
                attempts={store.attempts}
                adaptiveConfig={adaptiveConfig}
                onGoToLearning={(sid) => handleNavigate('materi', sid)}
                onGoToEvaluation={(sid) => handleNavigate('evaluasi', sid)}
              />
            )}

            {activeTab === 'walikelas' && (
              <WaliKelasDashboardView
                students={store.students}
                attempts={store.attempts}
                session={authSession}
                onNavigateTab={(tab) => handleNavigate(tab)}
                onOpenStudentProfile={(sid) => setQuickProfileId(sid)}
              />
            )}

            {activeTab === 'siswa' && (
              <StudentManagementView
                students={store.students}
                activeStudentId={store.activeStudentId}
                session={authSession}
                onAuthenticated={setAuthSession}
                onRefreshState={refreshFromServer}
                onSwitchActiveStudent={(id) =>
                  updateStore((prev) => ({ ...prev, activeStudentId: id }))
                }
              />
            )}

            {activeTab === 'kelas' && (
              <ClassManagementView
                students={store.students}
                attempts={store.attempts}
                session={authSession}
                onAuthenticated={setAuthSession}
                onRefreshState={refreshFromServer}
              />
            )}

            {activeTab === 'kelompok' && (
              <GroupingEngineView
                students={store.students}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'remedial' && (
              <RemedialEnrichmentView
                students={store.students}
                attempts={store.attempts}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'refleksi' && (
              <ReflectionNotesView
                activeStudent={activeStudent}
                students={store.students}
                session={authSession}
                onAuthenticated={setAuthSession}
                onRefreshState={refreshFromServer}
              />
            )}

            {activeTab === 'jadwal' && (
              <ScheduleCalendarView
                students={store.students}
                attempts={store.attempts}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'ai' && (
              <AiLearningHubView
                activeStudent={activeStudent}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'guru' && (
              <TeacherDashboardView
                students={store.students}
                attempts={store.attempts}
                customQuestions={store.customQuestions}
                customMaterials={store.customMaterials}
                session={authSession}
                projectId={activeProjectId}
                adaptiveConfig={adaptiveConfig}
                onAdaptiveConfigUpdated={setAdaptiveConfig}
                onNavigateTab={(tab) => handleNavigate(tab)}
                onAuthenticated={setAuthSession}
                onLogout={() => setAuthSession(null)}
                onOpenStudentManagement={() => handleNavigate('siswa')}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
                onAddCustomQuestion={handleAddCustomQuestion}
                onDeleteCustomQuestion={handleDeleteCustomQuestion}
                onUpdateCustomMaterial={handleUpdateCustomMaterial}
                onResetDemo={handleResetOfficialSeed}
              />
            )}

            {activeTab === 'v3-proyek' && (
              <ProjectManagerView
                projects={projects}
                activeProjectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
                onSelectProject={setActiveProjectId}
                onProjectsUpdated={setProjects}
              />
            )}

            {activeTab === 'v3-dokumen' && (
              <SourceDocumentCenterView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'v3-mapping' && (
              <CurriculumMappingView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'v3-multimedia' && (
              <MultimediaStudioView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'v3-validator' && (
              <QuestionBankValidatorView
                projectId={activeProjectId}
                customQuestions={store.customQuestions}
                session={authSession}
                onAuthenticated={setAuthSession}
                onQuestionsAdded={refreshFromServer}
              />
            )}

            {activeTab === 'v3-orchestrator' && (
              <OrchestratorCenterView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
                onQuestionsAdded={refreshFromServer}
              />
            )}

            {activeTab === 'v3-workflow' && (
              <WorkflowEditorView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'v3-ekspor' && (
              <ExportCenterView
                projectId={activeProjectId}
                session={authSession}
                onAuthenticated={setAuthSession}
              />
            )}

            {activeTab === 'v4-school-auth' && (
              <SchoolAuthHubView
                session={authSession}
                activeStudent={activeStudent}
                students={store.students}
                onSessionChange={setAuthSession}
                onSelectStudent={(id) => updateStore((prev) => ({ ...prev, activeStudentId: id }))}
              />
            )}

            {activeTab === 'v4-classroom' && (
              <DigitalClassroomView
                session={authSession}
                activeStudent={activeStudent}
                students={store.students}
              />
            )}

            {activeTab === 'v4-tutor' && (
              <SahabatTutorView
                student={activeStudent}
                selectedSubject={selectedSubject}
                onSelectSubject={setSelectedSubject}
              />
            )}

            {activeTab === 'v4-guru-ai' && (
              <GuruAiAssistantView
                session={authSession}
                activeStudent={activeStudent}
                students={store.students}
              />
            )}

            {activeTab === 'v4-smart-eval' && (
              <SmartAssessmentView
                student={activeStudent}
                selectedSubject={selectedSubject}
                onSelectSubject={setSelectedSubject}
              />
            )}

            {activeTab === 'v4-learning-path' && (
              <LearningPathView
                session={authSession}
                student={activeStudent}
                selectedSubject={selectedSubject}
                onSelectSubject={setSelectedSubject}
              />
            )}

            {activeTab === 'v4-gamification' && (
              <GamificationHubView
                session={authSession}
                student={activeStudent}
                onRefreshState={refreshFromServer}
              />
            )}

            {activeTab === 'v4-mpi-studio' && (
              <MpiStudioV4View session={authSession} student={activeStudent} />
            )}

            {activeTab === 'v4-analytics' && <AnalyticsV4View />}
          </AppErrorBoundary>
        </main>

        <footer className="mt-8 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500 print:hidden">
          MPI Belajar Cerdas Kelas 5 — SD Negeri 1 Pujiharjo, Kec. Tirtoyudo, Kab. Malang · Tahun
          Pelajaran 2026/2027
        </footer>
      </div>

      {/* Quick 13-Tab Profile Modal (opened from Wali Kelas Dashboard) */}
      {quickProfileId && (
        <StudentProfileModal
          studentId={quickProfileId}
          session={authSession}
          onClose={() => setQuickProfileId(null)}
          onEditStudent={() => {
            setQuickProfileId(null);
            handleNavigate('siswa');
          }}
          onPhotoUpdated={refreshFromServer}
        />
      )}
    </div>
  );
}
