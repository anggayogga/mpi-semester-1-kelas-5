import React, { useCallback, useEffect, useState } from 'react';
import { AuthSession, StudentRecord, SubjectId } from '../../../types/mpi';
import {
  MpiComponentType,
  MpiSceneType,
  V4MpiPresentation,
  V4MpiScene,
} from '../../../types/v4';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  createMpiPresentationV4Api,
  fetchMpiStudioV4Api,
  saveMpiProgressV4Api,
  updateMpiPresentationV4Api,
  V4MpiProgressRecord,
} from '../../../services/v4Api';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  Film,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Trash2,
} from 'lucide-react';

interface MpiStudioV4ViewProps {
  session: AuthSession | null;
  student: StudentRecord;
}

const SCENE_TYPES: MpiSceneType[] = [
  'OPENING',
  'INTRODUCTION',
  'LEARNING_OBJECTIVES',
  'MATERIAL',
  'VIDEO',
  'INTERACTIVE_ACTIVITY',
  'GAME',
  'QUIZ',
  'ASSESSMENT',
  'REFLECTION',
  'CLOSING',
];

const COMPONENT_TYPES: MpiComponentType[] = [
  'TEXT',
  'IMAGE',
  'VIDEO',
  'AUDIO',
  'BUTTON',
  'CARD',
  'QUIZ',
  'DRAG_DROP',
  'MATCHING',
  'HOTSPOT',
  'TIMELINE',
  'FLASHCARD',
  'GAME',
  'REFLECTION',
];

export const MpiStudioV4View: React.FC<MpiStudioV4ViewProps> = ({ session, student }) => {
  const [presentations, setPresentations] = useState<V4MpiPresentation[]>([]);
  const [progressList, setProgressList] = useState<V4MpiProgressRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [mode, setMode] = useState<'PLAYER' | 'EDITOR'>('PLAYER');
  const [playerSceneIndex, setPlayerSceneIndex] = useState(0);
  const [completedScenes, setCompletedScenes] = useState<string[]>([]);
  const [quizChoice, setQuizChoice] = useState<Record<string, string>>({});

  // Editor state with Undo/Redo
  const [editTitle, setEditTitle] = useState('');
  const [editScenes, setEditScenes] = useState<V4MpiScene[]>([]);
  const [undoStack, setUndoStack] = useState<V4MpiScene[][]>([]);
  const [redoStack, setRedoStack] = useState<V4MpiScene[][]>([]);
  const [newMpiTitle, setNewMpiTitle] = useState('');
  const [newMpiSubject, setNewMpiSubject] = useState<SubjectId>('ipas');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = session?.role === 'teacher' || session?.role === 'admin';

  const loadData = useCallback(async () => {
    try {
      const res = await fetchMpiStudioV4Api(student.student_id);
      setPresentations(res.presentations);
      setProgressList(res.progress);
      if (res.presentations.length > 0 && !selectedId) {
        const first = res.presentations[0];
        setSelectedId(first.mpi_id);
        setEditTitle(first.title);
        setEditScenes(first.scenes);
      }
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal memuat MPI Studio.' });
    }
  }, [student.student_id, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeMpi = presentations.find((p) => p.mpi_id === selectedId) ?? presentations[0] ?? null;

  useEffect(() => {
    if (!activeMpi) return;
    setEditTitle(activeMpi.title);
    setEditScenes(activeMpi.scenes);
    setUndoStack([]);
    setRedoStack([]);
    const prog = progressList.find((p) => p.mpi_id === activeMpi.mpi_id);
    setPlayerSceneIndex(prog ? prog.current_scene_index : 0);
    setCompletedScenes(prog ? prog.completed_scene_ids : []);
  }, [activeMpi?.mpi_id]);

  const pushSceneHistory = (nextScenes: V4MpiScene[]) => {
    setUndoStack((prev) => [...prev.slice(-15), editScenes]);
    setRedoStack([]);
    setEditScenes(nextScenes.map((s, i) => ({ ...s, order_index: i + 1 })));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, editScenes]);
    setUndoStack(undoStack.slice(0, -1));
    setEditScenes(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, editScenes]);
    setRedoStack(redoStack.slice(0, -1));
    setEditScenes(next);
  };

  const handleSaveEditor = async () => {
    if (!activeMpi) return;
    setNotice(null);
    try {
      const res = await updateMpiPresentationV4Api(session?.token, activeMpi.mpi_id, {
        title: editTitle,
        scenes: editScenes,
      });
      setPresentations(res.presentations);
      setNotice({ type: 'ok', text: 'Perubahan Scene MPI Studio V4 disimpan.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal menyimpan MPI.' });
    }
  };

  const handleCreateMpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMpiTitle.trim()) return;
    setNotice(null);
    try {
      const res = await createMpiPresentationV4Api(session?.token, {
        title: newMpiTitle,
        description: 'Sajian multimedia interaktif berbasis scene.',
        subject_id: newMpiSubject,
      });
      setPresentations(res.presentations);
      setSelectedId(res.presentations[0].mpi_id);
      setNewMpiTitle('');
      setNotice({ type: 'ok', text: 'Sajian MPI baru berhasil dibuat.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Gagal membuat MPI.' });
    }
  };

  const handleCompleteScene = async (sceneId: string, nextIdx: number) => {
    if (!activeMpi) return;
    const nextDone = Array.from(new Set([...completedScenes, sceneId]));
    const allDone = nextDone.length >= activeMpi.scenes.length;
    setCompletedScenes(nextDone);
    setPlayerSceneIndex(Math.min(activeMpi.scenes.length - 1, nextIdx));
    try {
      await saveMpiProgressV4Api(activeMpi.mpi_id, {
        student_id: student.student_id,
        current_scene_index: Math.min(activeMpi.scenes.length - 1, nextIdx),
        completed_scene_ids: nextDone,
        completed: allDone,
      });
      if (allDone) {
        setNotice({ type: 'ok', text: `Selamat! Seluruh scene "${activeMpi.title}" telah tuntas (+XP)!` });
      }
    } catch {
      // handled gracefully
    }
  };

  const activePlayerScene = activeMpi?.scenes[playerSceneIndex] ?? activeMpi?.scenes[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            MPI Studio V4 — Pembuat Scene & Pemutar Interaktif Siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Susun sajian multimedia berbasis scene (11 jenis scene, 14 komponen) atau mainkan pembelajaran interaktif dengan simpan otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            {presentations.map((p) => (
              <option key={p.mpi_id} value={p.mpi_id}>
                {p.title} ({SUBJECT_MAP[p.subject_id]?.shortName})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setMode('PLAYER')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold ${
              mode === 'PLAYER' ? 'bg-sky-600 text-white' : 'border border-slate-300 bg-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Pemutar Siswa
          </button>
          <button
            type="button"
            onClick={() => setMode('EDITOR')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold ${
              mode === 'EDITOR' ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            Editor Visual Guru
          </button>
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

      {mode === 'PLAYER' && activeMpi && activePlayerScene && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                Scene {playerSceneIndex + 1} / {activeMpi.scenes.length} · {activePlayerScene.scene_type}
              </p>
              <h3 className="text-lg font-bold text-slate-900">{activePlayerScene.title}</h3>
              <p className="text-xs text-slate-600">{activePlayerScene.subtitle}</p>
            </div>
            <div className="text-xs font-bold tabular-nums text-emerald-700">
              Progres: {completedScenes.length} / {activeMpi.scenes.length} scene selesai
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeMpi.scenes.map((sc, idx) => (
              <button
                key={sc.scene_id}
                type="button"
                onClick={() => setPlayerSceneIndex(idx)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  idx === playerSceneIndex
                    ? 'bg-sky-600 text-white'
                    : completedScenes.includes(sc.scene_id)
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {idx + 1}. {sc.scene_type}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {activePlayerScene.components.map((cmp) => (
              <div key={cmp.component_id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-sky-700">{cmp.type}</p>
                <h4 className="text-sm font-bold text-slate-900">{cmp.title}</h4>
                <p className="text-sm text-slate-700">{cmp.body}</p>
                {cmp.type === 'QUIZ' && cmp.meta?.optionA && cmp.meta?.optionB && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {(['A', 'B'] as const).map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => setQuizChoice({ ...quizChoice, [cmp.component_id]: letter })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          quizChoice[cmp.component_id] === letter
                            ? 'bg-sky-600 text-white'
                            : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {letter}. {letter === 'A' ? cmp.meta!.optionA : cmp.meta!.optionB}
                      </button>
                    ))}
                    {quizChoice[cmp.component_id] && (
                      <span className="self-center text-xs font-bold text-emerald-700">
                        {quizChoice[cmp.component_id] === cmp.meta.correct
                          ? 'Benar! Hebat!'
                          : 'Coba periksa kembali ya.'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={playerSceneIndex === 0}
              onClick={() => setPlayerSceneIndex((i) => Math.max(0, i - 1))}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
            >
              Scene Sebelumnya
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCompleteScene(activePlayerScene.scene_id, playerSceneIndex + 1)
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {playerSceneIndex >= activeMpi.scenes.length - 1
                ? 'Tuntaskan Sajian MPI'
                : 'Selesai & Lanjut Scene'}
            </button>
          </div>
        </section>
      )}

      {mode === 'EDITOR' && (
        <section className="space-y-5">
          {isTeacherOrAdmin && (
            <form onSubmit={handleCreateMpi} className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4">
              <input
                type="text"
                required
                placeholder="Judul sajian MPI baru..."
                value={newMpiTitle}
                onChange={(e) => setNewMpiTitle(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={newMpiSubject}
                onChange={(e) => setNewMpiSubject(e.target.value as SubjectId)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.shortName}</option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Buat MPI Baru
              </button>
            </form>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Redo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pushSceneHistory([
                      ...editScenes,
                      {
                        scene_id: `sc-${Date.now()}`,
                        order_index: editScenes.length + 1,
                        scene_type: 'INTERACTIVE_ACTIVITY',
                        title: `Scene Baru ${editScenes.length + 1}`,
                        subtitle: 'Aktivitas belajar interaktif',
                        duration_minutes: 3,
                        components: [
                          {
                            component_id: `cmp-${Date.now()}`,
                            type: 'TEXT',
                            title: 'Teks Panduan',
                            body: 'Tuliskan petunjuk belajar siswa di sini.',
                          },
                        ],
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Scene
                </button>
                <button
                  type="button"
                  disabled={!isTeacherOrAdmin}
                  onClick={() => void handleSaveEditor()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan MPI
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {editScenes.map((sc, idx) => (
                <div key={sc.scene_id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <span className="text-xs font-bold text-slate-500">#{idx + 1}</span>
                      <select
                        value={sc.scene_type}
                        onChange={(e) => {
                          const next = [...editScenes];
                          next[idx] = { ...sc, scene_type: e.target.value as MpiSceneType };
                          pushSceneHistory(next);
                        }}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                      >
                        {SCENE_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => {
                          const next = [...editScenes];
                          next[idx] = { ...sc, title: e.target.value };
                          setEditScenes(next);
                        }}
                        className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...editScenes];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          pushSceneHistory(next);
                        }}
                        className="rounded border border-slate-200 p-1 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === editScenes.length - 1}
                        onClick={() => {
                          const next = [...editScenes];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          pushSceneHistory(next);
                        }}
                        className="rounded border border-slate-200 p-1 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplikat scene"
                        onClick={() => {
                          const copy: V4MpiScene = {
                            ...sc,
                            scene_id: `sc-${Date.now()}`,
                            title: `${sc.title} (Salinan)`,
                          };
                          const next = [...editScenes];
                          next.splice(idx + 1, 0, copy);
                          pushSceneHistory(next);
                        }}
                        className="rounded border border-slate-200 p-1 text-slate-600"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={editScenes.length <= 1}
                        onClick={() =>
                          pushSceneHistory(editScenes.filter((_, i) => i !== idx))
                        }
                        className="rounded border border-slate-200 p-1 text-red-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Components in Scene */}
                  <div className="space-y-2 pl-4 border-l-2 border-slate-200">
                    {sc.components.map((cmp, cIdx) => (
                      <div key={cmp.component_id} className="grid gap-2 sm:grid-cols-4 items-center">
                        <select
                          value={cmp.type}
                          onChange={(e) => {
                            const next = [...editScenes];
                            const cmps = [...sc.components];
                            cmps[cIdx] = { ...cmp, type: e.target.value as MpiComponentType };
                            next[idx] = { ...sc, components: cmps };
                            pushSceneHistory(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {COMPONENT_TYPES.map((ct) => (
                            <option key={ct} value={ct}>{ct}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={cmp.title}
                          onChange={(e) => {
                            const next = [...editScenes];
                            const cmps = [...sc.components];
                            cmps[cIdx] = { ...cmp, title: e.target.value };
                            next[idx] = { ...sc, components: cmps };
                            setEditScenes(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold"
                        />
                        <input
                          type="text"
                          value={cmp.body}
                          onChange={(e) => {
                            const next = [...editScenes];
                            const cmps = [...sc.components];
                            cmps[cIdx] = { ...cmp, body: e.target.value };
                            next[idx] = { ...sc, components: cmps };
                            setEditScenes(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1 text-xs sm:col-span-2"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...editScenes];
                        next[idx] = {
                          ...sc,
                          components: [
                            ...sc.components,
                            {
                              component_id: `cmp-${Date.now()}`,
                              type: 'CARD',
                              title: 'Komponen Baru',
                              body: 'Konten pembelajaran interaktif',
                            },
                          ],
                        };
                        pushSceneHistory(next);
                      }}
                      className="text-xs font-semibold text-sky-700 hover:underline"
                    >
                      + Tambah Komponen ke Scene
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
