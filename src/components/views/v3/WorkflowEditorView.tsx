import React, { useEffect, useRef, useState } from 'react';
import { AuthSession } from '../../../types/mpi';
import { V3WorkflowGraph, V3WorkflowLog, V3WorkflowNode } from '../../../types/v3';
import {
  autoLayoutWorkflowGraph,
  createDefaultWorkflowGraph,
  createWorkflowTemplate,
  WORKFLOW_NODE_CATALOG,
  wouldCreateCycle,
} from '../../../workflows/workflowEngine';
import {
  executeWorkflowV3Api,
  fetchWorkflowGraphV3Api,
  saveWorkflowGraphV3Api,
} from '../../../services/v3Api';
import { TeacherAuthGate } from '../TeacherAuthGate';
import {
  Copy,
  GitBranch,
  LayoutGrid,
  Play,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface WorkflowEditorViewProps {
  projectId: string;
  session: AuthSession | null;
  onAuthenticated: (s: AuthSession) => void;
}

export const WorkflowEditorView: React.FC<WorkflowEditorViewProps> = ({
  projectId,
  session,
  onAuthenticated,
}) => {
  const isTeacher = session?.role === 'teacher' || session?.role === 'admin';
  const [graph, setGraph] = useState<V3WorkflowGraph>(() => createDefaultWorkflowGraph());
  const [undoStack, setUndoStack] = useState<V3WorkflowGraph[]>([]);
  const [redoStack, setRedoStack] = useState<V3WorkflowGraph[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('node-question_generator');
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [addNodeType, setAddNodeType] = useState<V3WorkflowNode['type']>('question_generator');
  const [zoom, setZoom] = useState(0.72);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [logs, setLogs] = useState<V3WorkflowLog[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const draggingRef = useRef<{
    nodeId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    fetchWorkflowGraphV3Api(projectId).then((g) => {
      if (g) {
        setGraph(g);
        if (g.nodes[0]) setSelectedNodeId(g.nodes[0].id);
      }
    });
  }, [projectId]);

  if (!isTeacher) {
    return <TeacherAuthGate session={session} onAuthenticated={onAuthenticated} />;
  }

  const pushGraph = (next: V3WorkflowGraph) => {
    setUndoStack((prev) => [...prev.slice(-19), graph]);
    setRedoStack([]);
    setGraph(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, graph]);
    setUndoStack((u) => u.slice(0, -1));
    setGraph(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, graph]);
    setRedoStack((r) => r.slice(0, -1));
    setGraph(next);
  };

  const handleSave = async () => {
    setError('');
    const res = await saveWorkflowGraphV3Api(projectId, graph, session?.token ?? null);
    if (res.error) setError(res.error);
    else setNotice('Graf workflow node berhasil disimpan ke SQLite.');
  };

  const handleExecute = async (nodeId?: string) => {
    setError('');
    await saveWorkflowGraphV3Api(projectId, graph, session?.token ?? null);
    const res = await executeWorkflowV3Api(projectId, nodeId, session?.token ?? null);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.graph) setGraph(res.graph);
    if (res.run) setLogs(res.run.logs);
    setNotice(
      nodeId
        ? 'Node terpilih berhasil dieksekusi!'
        : 'Seluruh pipeline workflow (18 node topologis) berhasil dijalankan!'
    );
  };

  const handleConnect = (targetId: string) => {
    if (!connectSourceId) {
      setConnectSourceId(targetId);
      return;
    }
    if (connectSourceId === targetId) {
      setConnectSourceId(null);
      return;
    }
    if (wouldCreateCycle(graph, connectSourceId, targetId)) {
      setError('Koneksi ditolak: menghubungkan node tersebut akan membentuk siklus melingkar.');
      setConnectSourceId(null);
      return;
    }
    const exists = graph.edges.some(
      (e) => e.source === connectSourceId && e.target === targetId
    );
    if (!exists) {
      pushGraph({
        ...graph,
        edges: [
          ...graph.edges,
          { id: `edge-${Date.now()}`, source: connectSourceId, target: targetId },
        ],
      });
    }
    setConnectSourceId(null);
  };

  const handleAddNode = () => {
    const meta = WORKFLOW_NODE_CATALOG.find((c) => c.type === addNodeType)!;
    const id = `node-${addNodeType}-${Date.now().toString(36).slice(-4)}`;
    const nextNode: V3WorkflowNode = {
      id,
      type: addNodeType,
      label: `${meta.label} (Tambahan)`,
      x: 80 + ((graph.nodes.length % 4) * 240),
      y: 80 + Math.floor(graph.nodes.length / 4) * 120,
      status: 'WAITING',
      config: { ...meta.defaultConfig },
    };
    pushGraph({ ...graph, nodes: [...graph.nodes, nextNode] });
    setSelectedNodeId(id);
  };

  const handleDuplicateNode = (node: V3WorkflowNode) => {
    const id = `${node.id}-copy-${Date.now().toString(36).slice(-3)}`;
    const copy: V3WorkflowNode = {
      ...node,
      id,
      label: `${node.label} (Salinan)`,
      x: node.x + 30,
      y: node.y + 30,
      config: { ...node.config },
    };
    pushGraph({ ...graph, nodes: [...graph.nodes, copy] });
    setSelectedNodeId(id);
  };

  const handleDeleteNode = (nodeId: string) => {
    pushGraph({
      nodes: graph.nodes.filter((n) => n.id !== nodeId),
      edges: graph.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const { nodeId, startX, startY, origX, origY } = draggingRef.current;
    const dx = (e.clientX - startX) / zoom;
    const dy = (e.clientY - startY) / zoom;
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, x: Math.max(10, Math.round(origX + dx)), y: Math.max(10, Math.round(origY + dy)) }
          : n
      ),
    }));
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) ?? null;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Visual AI Workflow Studio · 18-Node Pipeline
            </div>
            <h1 className="mt-0.5 text-xl font-bold text-slate-900">
              Editor Alur Kerja Visual & Konfigurasi Parameter Agent
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExecute(undefined)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              <Play className="h-3.5 w-3.5" /> Jalankan Seluruh Workflow
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              <Save className="h-3.5 w-3.5" /> Simpan Graf
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
          <select
            value={addNodeType}
            onChange={(e) => setAddNodeType(e.target.value as V3WorkflowNode['type'])}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-bold"
          >
            {WORKFLOW_NODE_CATALOG.map((c) => (
              <option key={c.type} value={c.type}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-800 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah Node
          </button>
          <button
            type="button"
            onClick={() => pushGraph(autoLayoutWorkflowGraph(graph))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-800 hover:bg-slate-100"
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Auto-Layout
          </button>
          <button
            type="button"
            onClick={() => pushGraph(createWorkflowTemplate('full_asas'))}
            className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 font-bold text-sky-800"
          >
            Template: Full ASAS (18 Node)
          </button>
          <button
            type="button"
            onClick={() => pushGraph(createWorkflowTemplate('remedial_fast'))}
            className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-bold text-amber-900"
          >
            Template: Remedial Cepat
          </button>
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            aria-label="Undo"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-700 disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            aria-label="Redo"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-700 disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            aria-label="Zoom out"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-700"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="tabular-nums font-bold text-slate-600">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            aria-label="Zoom in"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-700"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(0.72);
              setPan({ x: 0, y: 0 });
            }}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-bold text-slate-600"
          >
            Fit View
          </button>
        </div>

        {(notice || error || connectSourceId) && (
          <div
            className={`mt-3 rounded-xl border p-2.5 text-xs font-bold ${
              error
                ? 'border-red-200 bg-red-50 text-red-800'
                : connectSourceId
                  ? 'border-sky-200 bg-sky-50 text-sky-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {error ||
              (connectSourceId
                ? `Mode Koneksi Aktif: klik tombol "Hubungkan" pada node tujuan (asal: ${connectSourceId}).`
                : notice)}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Canvas */}
        <div
          className="relative h-[540px] overflow-auto rounded-2xl border border-slate-200 bg-slate-100/80 lg:col-span-8"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div
            style={{
              width: 940,
              height: 700,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className="relative"
          >
            {/* SVG Edges */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              {graph.edges.map((edge) => {
                const s = graph.nodes.find((n) => n.id === edge.source);
                const t = graph.nodes.find((n) => n.id === edge.target);
                if (!s || !t) return null;
                const x1 = s.x + 190;
                const y1 = s.y + 38;
                const x2 = t.x;
                const y2 = t.y + 38;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={edge.id}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="2"
                  />
                );
              })}
            </svg>

            {/* Nodes */}
            {graph.nodes.map((node) => {
              const selected = node.id === selectedNodeId;
              return (
                <div
                  key={node.id}
                  style={{ left: node.x, top: node.y, width: 196 }}
                  onPointerDown={(e) => {
                    setSelectedNodeId(node.id);
                    draggingRef.current = {
                      nodeId: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: node.x,
                      origY: node.y,
                    };
                  }}
                  className={`absolute cursor-grab select-none rounded-xl border bg-white p-3 shadow-sm transition active:cursor-grabbing ${
                    selected ? 'border-sky-600 ring-2 ring-sky-200' : 'border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span
                      className={
                        node.status === 'COMPLETED'
                          ? 'text-emerald-700'
                          : node.status === 'FAILED'
                            ? 'text-red-700'
                            : 'text-slate-500'
                      }
                    >
                      {node.status}
                    </span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => handleConnect(node.id)}
                      className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 hover:bg-sky-100"
                    >
                      <GitBranch className="inline h-2.5 w-2.5" />{' '}
                      {connectSourceId === node.id ? 'Batal' : 'Hubungkan'}
                    </button>
                  </div>
                  <div className="mt-1 truncate text-xs font-extrabold text-slate-900">
                    {node.label}
                  </div>
                  {node.lastOutputSummary && (
                    <div className="mt-1 line-clamp-2 text-[10px] text-slate-500">
                      {node.lastOutputSummary}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Config & Logs Inspector */}
        <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
          {selectedNode ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">{selectedNode.label}</h2>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => handleDuplicateNode(selectedNode)}
                    aria-label="Duplikat node"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteNode(selectedNode.id)}
                    aria-label="Hapus node"
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {Object.entries(selectedNode.config).map(([key, val]) => (
                  <label key={key} className="block text-xs font-bold text-slate-700">
                    {key}
                    {typeof val === 'boolean' ? (
                      <div className="mt-1">
                        <input
                          type="checkbox"
                          checked={val}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, [key]: checked } }
                                  : n
                              ),
                            }));
                          }}
                        />
                        <span className="ml-2 font-normal text-slate-600">
                          {val ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                    ) : (
                      <input
                        type={typeof val === 'number' ? 'number' : 'text'}
                        value={String(val)}
                        onChange={(e) => {
                          const parsed =
                            typeof val === 'number' ? Number(e.target.value) : e.target.value;
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, config: { ...n.config, [key]: parsed } }
                                : n
                            ),
                          }));
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-normal"
                      />
                    )}
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleExecute(selectedNode.id)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2 text-xs font-extrabold text-white hover:bg-sky-700"
              >
                <Play className="h-3.5 w-3.5" /> Jalankan Node Ini Saja
              </button>

              {/* Connected Edges Removal */}
              <div className="border-t border-slate-100 pt-3">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Koneksi Keluar / Masuk
                </div>
                <div className="mt-1.5 max-h-24 space-y-1 overflow-y-auto text-[11px]">
                  {graph.edges
                    .filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
                    .map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1"
                      >
                        <span className="truncate">
                          {e.source} → {e.target}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            pushGraph({
                              ...graph,
                              edges: graph.edges.filter((x) => x.id !== e.id),
                            })
                          }
                          className="ml-2 font-bold text-red-600"
                        >
                          Putus
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">Klik salah satu node untuk konfigurasi.</div>
          )}

          {/* Live Execution Logs */}
          <div className="border-t border-slate-100 pt-3">
            <div className="text-xs font-bold text-slate-900">Log Eksekusi Node</div>
            <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
              {logs.length === 0 ? (
                <div className="text-slate-400">Belum ada eksekusi di sesi ini.</div>
              ) : (
                logs.map((l) => (
                  <div key={l.id}>
                    <strong>{l.node_label}:</strong> {l.message}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
