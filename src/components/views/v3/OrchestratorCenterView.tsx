import React, { useEffect, useState } from 'react';
import { AuthSession, SubjectId } from '../../../types/mpi';
import { AiProviderStatusInfo, V3WorkflowRun } from '../../../types/v3';
import { SUBJECTS, SUBJECT_MAP } from '../../../data/subjects';
import {
  controlOrchestratorRunV3Api,
  fetchAiProviderStatusApi,
  fetchOrchestratorRunsV3Api,
  runOrchestratorBatchV3Api,
  testAiProviderApi,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import { Bot, Cpu, Pause, Play, ShieldCheck, XCircle } from 'lucide-react';

interface OrchestratorCenterViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
  onQuestionsAdded?: () => Promise<void>;
}

const NINE_AGENTS = [
  '1. Document Analyzer Agent',
  '2. Curriculum Mapping Agent',
  '3. Instructional Design Agent',
  '4. Content & Media Agent',
  '5. Question Generator Agent',
  '6. Question Validator Agent',
  '7. Assessment Agent',
  '8. Adaptive Learning Agent',
  '9. Report & Analytics Agent',
];

export const OrchestratorCenterView: React.FC<OrchestratorCenterViewProps> = ({
  projectId,
  session,
  onAuthenticated,
  onQuestionsAdded,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [runs, setRuns] = useState<V3WorkflowRun[]>([]);
  const [aiStatus, setAiStatus] = useState<AiProviderStatusInfo | null>(null);
  const [testResult, setTestResult] = useState<string>('');
  const [subjectId, setSubjectId] = useState<SubjectId>('bahasa-indonesia');
  const [batchSize, setBatchSize] = useState(5);
  const [totalTarget, setTotalTarget] = useState(10);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    const [rList, status] = await Promise.all([
      fetchOrchestratorRunsV3Api(projectId),
      fetchAiProviderStatusApi(),
    ]);
    setRuns(rList);
    setAiStatus(status);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const handleTestProvider = async () => {
    setTestResult('Menguji koneksi...');
    const res = await testAiProviderApi(session?.token ?? null);
    setTestResult(res.message);
    const updatedStatus = await fetchAiProviderStatusApi();
    setAiStatus(updatedStatus);
  };

  const handleRunNextBatch = async (existingRunId?: string) => {
    setLoading(true);
    const res = await runOrchestratorBatchV3Api(
      {
        project_id: projectId,
        subject_id: subjectId,
        batch_size: batchSize,
        total_target: totalTarget,
        run_id: existingRunId,
      },
      session?.token ?? null
    );
    setLoading(false);
    if (res.runs) setRuns(res.runs);
    if (onQuestionsAdded) await onQuestionsAdded();
  };

  const handleControl = async (runId: string, action: 'pause' | 'resume' | 'cancel') => {
    const res = await controlOrchestratorRunV3Api(
      runId,
      { project_id: projectId, action },
      session?.token ?? null
    );
    if (res.runs) setRuns(res.runs);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              AI Agent Orchestrator · Checkpoint & Batch Engine
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              Pusat Orkestrasi 9 Agent & Monitor Penyedia AI
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Menjalankan produksi soal per batch (default 5 soal/batch) dengan partial save ke database SQLite agar progres tidak hilang.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestProvider}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100"
          >
            <ShieldCheck className="h-4 w-4" /> Test Koneksi AI
          </button>
        </div>

        {testResult && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-800">
            {testResult}
          </div>
        )}
      </section>

      {/* AI Provider Monitor & 9 Agent Registry */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Cpu className="h-4 w-4 text-sky-600" /> Status Penyedia AI (Server-Side)
          </h2>
          {aiStatus && (
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Penyedia</dt>
                <dd className="font-bold text-slate-900">{aiStatus.provider}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Model</dt>
                <dd className="font-mono font-bold text-slate-900">{aiStatus.model}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Mode Operasi</dt>
                <dd
                  className={`font-bold ${
                    aiStatus.configured ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {aiStatus.configured ? 'Live Gemini API' : 'Kurikulum Lokal (Fallback)'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Total Panggilan</dt>
                <dd className="tabular-nums font-bold text-slate-900">{aiStatus.totalCalls}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-500">Estimasi Pemakaian</dt>
                <dd className="font-semibold text-slate-700">{aiStatus.estimatedTokenRate}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bot className="h-4 w-4 text-sky-600" /> Arsitektur 9 AI Agent Aktif
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {NINE_AGENTS.map((name) => (
              <div
                key={name}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-bold text-slate-800"
              >
                {name}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Batch Queue Launcher */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-bold text-slate-900">Jalankan Batch Produksi Soal Terjadwal</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-bold text-slate-700">
            Mata Pelajaran
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as SubjectId)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">
            Soal per Batch
            <input
              type="number"
              min={1}
              max={10}
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Target Total Sesi
            <input
              type="number"
              min={5}
              max={50}
              value={totalTarget}
              onChange={(e) => setTotalTarget(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRunNextBatch()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" /> {loading ? 'Memproses...' : 'Mulai Run Batch Baru'}
            </button>
          </div>
        </div>
      </section>

      {/* Run History & Checkpoint Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-bold text-slate-900">
          Riwayat Eksekusi & Antrean Batch ({runs.length})
        </h2>
        <div className="mt-4 space-y-3">
          {runs.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada eksekusi batch pada proyek ini. Klik &ldquo;Mulai Run Batch Baru&rdquo; di atas.
            </p>
          ) : (
            runs.map((run) => (
              <div key={run.run_id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{run.current_stage}</span>
                    <span className="ml-2 font-bold text-sky-700">[{run.status}]</span>
                    {run.batch_progress && (
                      <span className="ml-2 tabular-nums text-slate-600">
                        {SUBJECT_MAP[run.batch_progress.subjectId]?.shortName} ·{' '}
                        {run.batch_progress.completedCount}/{run.batch_progress.totalTarget} soal (Batch{' '}
                        {run.batch_progress.currentBatch}/{run.batch_progress.totalBatches})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {run.batch_progress &&
                      run.status !== 'COMPLETED' &&
                      run.status !== 'FAILED' && (
                        <button
                          type="button"
                          onClick={() => handleRunNextBatch(run.run_id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                        >
                          <Play className="h-3 w-3" /> Lanjut Batch Berikutnya
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => handleControl(run.run_id, 'pause')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-700"
                    >
                      <Pause className="h-3 w-3" /> Jeda
                    </button>
                    <button
                      type="button"
                      onClick={() => handleControl(run.run_id, 'cancel')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 font-bold text-red-700"
                    >
                      <XCircle className="h-3 w-3" /> Batalkan
                    </button>
                  </div>
                </div>
                <div className="mt-2 max-h-24 space-y-1 overflow-y-auto rounded-lg bg-white p-2.5 font-mono text-[11px] text-slate-600">
                  {run.logs.map((l) => (
                    <div key={l.id}>
                      [{new Date(l.timestamp).toLocaleTimeString('id-ID')}] {l.node_label}: {l.message}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
