import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord, SubjectId } from '../../../types/mpi';
import { ClassroomPostType, V4ClassRecord, V4ClassroomPost } from '../../../types/v4';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  addPostCommentV4Api,
  completeClassroomPostV4Api,
  createClassV4Api,
  createClassroomPostV4Api,
  createPjblTeamV4Api,
  deleteClassroomPostV4Api,
  fetchClassesAndFeedV4Api,
  fetchPjblTeamsV4Api,
  updatePjblMilestoneV4Api,
  V4ProjectTeamWithMilestones,
} from '../../../services/v4Api';
import {
  CheckCircle2,
  FolderGit2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';

interface DigitalClassroomViewProps {
  session: AuthSession | null;
  activeStudent: StudentRecord;
  students: StudentRecord[];
}

const POST_TYPES: ClassroomPostType[] = [
  'PENGUMUMAN',
  'MATERI',
  'TUGAS',
  'VIDEO',
  'MPI',
  'KUIS',
  'PROYEK',
  'JADWAL',
  'REFLEKSI',
];

export const DigitalClassroomView: React.FC<DigitalClassroomViewProps> = ({
  session,
  activeStudent,
  students,
}) => {
  const [classes, setClasses] = useState<V4ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('cls-5-2026');
  const [posts, setPosts] = useState<V4ClassroomPost[]>([]);
  const [teams, setTeams] = useState<V4ProjectTeamWithMilestones[]>([]);
  const [filterType, setFilterType] = useState<string>('ALL');

  const [postForm, setPostForm] = useState({
    subject_id: 'ipas' as SubjectId,
    post_type: 'MATERI' as ClassroomPostType,
    title: '',
    content: '',
    attachment_url: '',
    allow_comments: true,
  });

  const [newClassForm, setNewClassForm] = useState({
    class_name: '',
    grade: 'V',
    academic_year: '2026/2027',
    homeroom_teacher: session?.actorName || 'Guru Kelas V',
  });

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [teamForm, setTeamForm] = useState({
    title: '',
    subject_id: 'ipas' as SubjectId,
    description: '',
    deliverable: 'Laporan Observasi & Poster Karya',
    due_date: '2026-12-18',
  });
  const [milestoneNotes, setMilestoneNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadAll = useCallback(async () => {
    try {
      const [clsRes, pjblRes] = await Promise.all([
        fetchClassesAndFeedV4Api(selectedClassId),
        fetchPjblTeamsV4Api(),
      ]);
      setClasses(clsRes.classes);
      setPosts(clsRes.posts);
      setTeams(pjblRes.teams);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat kelas digital.' });
    }
  }, [selectedClassId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await createClassroomPostV4Api(session?.token, selectedClassId, postForm);
      setPosts(res.posts);
      setPostForm({ ...postForm, title: '', content: '', attachment_url: '' });
      setNotice({ type: 'ok', text: 'Postingan berhasil diterbitkan ke Classroom Feed.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat postingan.' });
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await createClassV4Api(session?.token, newClassForm);
      setClasses(res.classes);
      setSelectedClassId(res.classRecord.class_id);
      setNewClassForm({ ...newClassForm, class_name: '' });
      setNotice({ type: 'ok', text: `Kelas paralel ${res.classRecord.name} berhasil dibuat.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menambah kelas.' });
    }
  };

  const handleCompletePost = async (postId: string) => {
    setNotice(null);
    try {
      const res = await completeClassroomPostV4Api(postId, activeStudent.student_id);
      setPosts(res.posts);
      setNotice({ type: 'ok', text: `Materi ditandai selesai untuk ${activeStudent.full_name}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menandai selesai.' });
    }
  };

  const handleAddComment = async (postId: string) => {
    const content = (commentDrafts[postId] || '').trim();
    if (!content) return;
    setNotice(null);
    try {
      const res = await addPostCommentV4Api(session?.token, postId, {
        author_id: session?.userId || activeStudent.student_id,
        author_name: session?.actorName || activeStudent.full_name,
        content,
      });
      setPosts(res.posts);
      setCommentDrafts({ ...commentDrafts, [postId]: '' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Komentar ditolak.' });
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await createPjblTeamV4Api(session?.token, {
        class_id: selectedClassId,
        subject_id: teamForm.subject_id,
        title: teamForm.title,
        description: teamForm.description,
        learning_objectives: `Kolaborasi proyek ${SUBJECT_MAP[teamForm.subject_id].name}`,
        mode: 'GROUP',
        member_ids: students.slice(0, 4).map((s) => s.student_id),
        deliverable: teamForm.deliverable,
        rubric: 'Ketepatan konsep (40%), Kerjasama (30%), Kreativitas (30%)',
        due_date: teamForm.due_date,
      });
      setTeams(res.teams);
      setTeamForm({ ...teamForm, title: '', description: '' });
      setNotice({ type: 'ok', text: 'Proyek PjBL & milestone baru berhasil dibuat.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat proyek PjBL.' });
    }
  };

  const handleUpdateMilestone = async (milestoneId: string, status: 'IN_PROGRESS' | 'SUBMITTED' | 'APPROVED') => {
    setNotice(null);
    try {
      const res = await updatePjblMilestoneV4Api(session?.token, milestoneId, {
        status,
        progress_note: milestoneNotes[milestoneId] || undefined,
        student_id: activeStudent.student_id,
      });
      setTeams(res.teams);
      setNotice({ type: 'ok', text: `Milestone diperbarui menjadi ${status}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memperbarui milestone.' });
    }
  };

  const visiblePosts = filterType === 'ALL' ? posts : posts.filter((p) => p.post_type === filterType);
  const currentClass = classes.find((c) => c.class_id === selectedClassId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            LMS Digital Classroom & Proyek PjBL
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Aliran pengumuman, materi, video, tugas, kuis, dan kolaborasi proyek kelas digital.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">Kelas Aktif:</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
          >
            {classes.map((c) => (
              <option key={c.class_id} value={c.class_id}>
                {c.name} ({c.student_ids.length} siswa)
              </option>
            ))}
          </select>
        </div>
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

      {currentClass && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Wali Kelas</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{currentClass.teacher_name}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Anggota Kelas</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">
              {currentClass.student_ids.length} siswa aktif
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Aktivitas Classroom Feed</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">
              {posts.length} kiriman kelas
            </p>
          </div>
        </div>
      )}

      {/* Teacher Class + Post Composer */}
      {isTeacherOrAdmin && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleCreatePost} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <h3 className="text-base font-bold text-slate-900">Terbitkan ke Classroom Feed</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={postForm.post_type}
                onChange={(e) => setPostForm({ ...postForm, post_type: e.target.value as ClassroomPostType })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {POST_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select
                value={postForm.subject_id}
                onChange={(e) => setPostForm({ ...postForm, subject_id: e.target.value as SubjectId })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Judul pengumuman, materi, atau arahan tugas..."
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              placeholder="Isi panduan belajar untuk siswa..."
              value={postForm.content}
              onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={postForm.allow_comments}
                  onChange={(e) => setPostForm({ ...postForm, allow_comments: e.target.checked })}
                />
                Izinkan diskusi komentar siswa
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-4 w-4" />
                Terbitkan Kiriman
              </button>
            </div>
          </form>

          <form onSubmit={handleCreateClass} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-bold text-slate-900">Tambah Kelas / Paralel</h3>
            <input
              type="text"
              required
              placeholder="Contoh: Kelas V-B"
              value={newClassForm.class_name}
              onChange={(e) => setNewClassForm({ ...newClassForm, class_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Wali kelas"
              value={newClassForm.homeroom_teacher}
              onChange={(e) => setNewClassForm({ ...newClassForm, homeroom_teacher: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Buat Kelas Baru
            </button>
          </form>
        </div>
      )}

      {/* Classroom Feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900">Classroom Feed</h3>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Semua Tipe Kiriman</option>
            {POST_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const completed = post.completed_by_student_ids.includes(activeStudent.student_id);
            return (
              <article key={post.post_id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                      {post.post_type} · {SUBJECT_MAP[post.subject_id]?.shortName || post.subject_id}
                    </p>
                    <h4 className="mt-1 text-base font-bold text-slate-900">{post.title}</h4>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Oleh {post.created_by} · {new Date(post.created_at).toLocaleDateString('id-ID')} · Selesai: {post.completed_by_student_ids.length} siswa
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCompletePost(post.post_id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        completed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {completed ? 'Sudah Selesai' : 'Tandai Selesai (+XP)'}
                    </button>
                    {isTeacherOrAdmin && (
                      <button
                        type="button"
                        aria-label="Hapus kiriman"
                        onClick={() =>
                          void deleteClassroomPostV4Api(session?.token, selectedClassId, post.post_id).then((r) =>
                            setPosts(r.posts)
                          )
                        }
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{post.content}</p>
                {post.attachment_url && (
                  <p className="mt-2 text-xs font-medium text-slate-600">Lampiran: {post.attachment_url}</p>
                )}

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Komentar Kelas ({post.comments.length})
                  </div>
                  {post.comments.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {post.comments.map((c) => (
                        <li key={c.comment_id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                          <span className="font-bold text-slate-800">{c.author_name}</span>:{' '}
                          <span className="text-slate-700">{c.content}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {post.allow_comments ? (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        placeholder="Tulis pertanyaan atau komentar..."
                        value={commentDrafts[post.post_id] || ''}
                        onChange={(e) =>
                          setCommentDrafts({ ...commentDrafts, [post.post_id]: e.target.value })
                        }
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddComment(post.post_id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <Send className="h-3 w-3" />
                        Kirim
                      </button>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Komentar siswa dinonaktifkan pada kiriman ini.</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Digital PjBL Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FolderGit2 className="h-5 w-5 text-sky-600" />
          <h3 className="text-base font-bold text-slate-900">Proyek Kolaboratif Digital (PjBL)</h3>
        </div>

        {isTeacherOrAdmin && (
          <form onSubmit={handleCreateTeam} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Judul proyek PjBL"
              value={teamForm.title}
              onChange={(e) => setTeamForm({ ...teamForm, title: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={teamForm.subject_id}
              onChange={(e) => setTeamForm({ ...teamForm, subject_id: e.target.value as SubjectId })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>{s.shortName}</option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Buat Proyek PjBL
            </button>
          </form>
        )}

        <div className="space-y-4">
          {teams.map((team) => (
            <div key={team.team_id} className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{team.title}</h4>
                  <p className="text-xs text-slate-600">
                    {SUBJECT_MAP[team.subject_id]?.name} · Luaran: {team.deliverable} · Tenggat: {team.due_date}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Users className="h-3.5 w-3.5" />
                  {team.member_ids.length} anggota
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {team.milestones.map((ms) => (
                  <div key={ms.milestone_id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-900">{ms.title}</p>
                      <span className="text-[11px] font-bold text-sky-700">{ms.status}</span>
                    </div>
                    <p className="text-xs text-slate-600">{ms.progress_note || 'Belum ada catatan progres.'}</p>
                    <input
                      type="text"
                      placeholder="Catat progres / refleksi siswa..."
                      value={milestoneNotes[ms.milestone_id] ?? ''}
                      onChange={(e) =>
                        setMilestoneNotes({ ...milestoneNotes, [ms.milestone_id]: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleUpdateMilestone(ms.milestone_id, 'SUBMITTED')}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Kirim Progres
                      </button>
                      {isTeacherOrAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateMilestone(ms.milestone_id, 'APPROVED')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Setujui Guru
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
