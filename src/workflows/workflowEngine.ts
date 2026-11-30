import { V3WorkflowEdge, V3WorkflowGraph, V3WorkflowNode } from '../types/v3';

export const WORKFLOW_NODE_CATALOG: Array<{
  type: V3WorkflowNode['type'];
  label: string;
  defaultConfig: Record<string, string | number | boolean>;
}> = [
  { type: 'input_document', label: '1. Input Document', defaultConfig: { acceptFormats: 'PDF, DOCX, XLSX, CSV, PNG' } },
  { type: 'ocr', label: '2. OCR Extractor', defaultConfig: { language: 'ind+eng', mode: 'auto' } },
  { type: 'document_analyzer', label: '3. Document Analyzer', defaultConfig: { strictNoHallucination: true } },
  { type: 'curriculum_mapper', label: '4. Curriculum Mapper', defaultConfig: { detectGaps: true } },
  { type: 'teacher_approval', label: '5. Teacher Approval', defaultConfig: { requireManualCheck: true } },
  { type: 'instructional_designer', label: '6. Instructional Designer', defaultConfig: { approach: 'Kurikulum Merdeka' } },
  { type: 'material_generator', label: '7. Material Generator', defaultConfig: { subjectId: 'bahasa-indonesia', level: 'Kelas V' } },
  { type: 'image_generator', label: '8. Image Generator', defaultConfig: { style: 'Ilustrasi Buku Siswa' } },
  { type: 'video_generator', label: '9. Video Generator', defaultConfig: { durationMinutes: 4, includeSubtitle: true } },
  { type: 'audio_generator', label: '10. Audio Generator', defaultConfig: { voiceLang: 'id-ID', rate: 0.95 } },
  {
    type: 'question_generator',
    label: '11. Question Generator',
    defaultConfig: {
      subjectId: 'bahasa-indonesia',
      materi: 'Sesuai Kisi-Kisi',
      indikator: 'Otomatis dari Mapping',
      questionCount: 50,
      questionType: 'CAMPURAN (20 PG, 15 MCMA, 15 Kategori)',
      difficulty: 'Proporsional (Mudah-Sedang-HOTS)',
      cognitiveLevel: 'L1-L3',
      language: 'Bahasa Indonesia',
      batchSize: 5,
    },
  },
  { type: 'question_validator', label: '12. Question Validator', defaultConfig: { minChecksPercent: 90 } },
  { type: 'game_generator', label: '13. Game Generator', defaultConfig: { template: 'Quiz Adventure / Matching' } },
  { type: 'mpi_builder', label: '14. MPI Builder', defaultConfig: { targetGrade: 'Kelas V' } },
  { type: 'evaluation_engine', label: '15. Evaluation Engine', defaultConfig: { durationMinutes: 90, hideAnswerKeyOnClient: true } },
  { type: 'adaptive_learning', label: '16. Adaptive Learning', defaultConfig: { enrichmentMin: 85, penguatanMin: 70 } },
  { type: 'report_generator', label: '17. Report Generator', defaultConfig: { includeIndicatorMatrix: true } },
  { type: 'export', label: '18. Export Engine', defaultConfig: { format: 'HTML + ZIP + JSON + CSV' } },
];

export function createDefaultWorkflowGraph(): V3WorkflowGraph {
  const nodes: V3WorkflowNode[] = WORKFLOW_NODE_CATALOG.map((item, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return {
      id: `node-${item.type}`,
      type: item.type,
      label: item.label,
      x: 24 + col * 218,
      y: 36 + row * 124,
      status: 'WAITING',
      config: { ...item.defaultConfig },
    };
  });

  const edges: V3WorkflowEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push({
      id: `edge-${nodes[i].id}-${nodes[i + 1].id}`,
      source: nodes[i].id,
      target: nodes[i + 1].id,
    });
  }

  return { nodes, edges };
}

export function createWorkflowTemplate(templateName: 'full_asas' | 'remedial_fast'): V3WorkflowGraph {
  if (templateName === 'full_asas') {
    return createDefaultWorkflowGraph();
  }
  const subsetTypes: V3WorkflowNode['type'][] = [
    'evaluation_engine',
    'adaptive_learning',
    'question_generator',
    'question_validator',
    'mpi_builder',
    'report_generator',
    'export',
  ];
  const nodes: V3WorkflowNode[] = subsetTypes.map((type, idx) => {
    const meta = WORKFLOW_NODE_CATALOG.find((c) => c.type === type)!;
    return {
      id: `node-${type}`,
      type,
      label: meta.label,
      x: 36 + (idx % 3) * 240,
      y: 48 + Math.floor(idx / 3) * 130,
      status: 'WAITING',
      config:
        type === 'question_generator'
          ? { ...meta.defaultConfig, questionCount: 10, batchSize: 5, materi: 'Indikator Lemah (<70)' }
          : { ...meta.defaultConfig },
    };
  });
  const edges: V3WorkflowEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push({
      id: `edge-${nodes[i].id}-${nodes[i + 1].id}`,
      source: nodes[i].id,
      target: nodes[i + 1].id,
    });
  }
  return { nodes, edges };
}

export function autoLayoutWorkflowGraph(graph: V3WorkflowGraph): V3WorkflowGraph {
  const ordered = getTopologicalNodeOrder(graph);
  const posMap = new Map<string, { x: number; y: number }>();
  ordered.forEach((node, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    posMap.set(node.id, { x: 24 + col * 218, y: 36 + row * 124 });
  });
  return {
    ...graph,
    nodes: graph.nodes.map((n) => ({
      ...n,
      ...(posMap.get(n.id) ?? { x: n.x, y: n.y }),
    })),
  };
}

export function wouldCreateCycle(graph: V3WorkflowGraph, sourceId: string, targetId: string): boolean {
  if (sourceId === targetId) return true;
  const visited = new Set<string>();
  const stack = [targetId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (cur === sourceId) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    for (const e of graph.edges) {
      if (e.source === cur) stack.push(e.target);
    }
  }
  return false;
}

export function getTopologicalNodeOrder(graph: V3WorkflowGraph): V3WorkflowNode[] {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  const nodeMap = new Map<string, V3WorkflowNode>();

  for (const n of graph.nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
    nodeMap.set(n.id, n);
  }
  for (const e of graph.edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const n of graph.nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) queue.push(n.id);
  }

  const result: V3WorkflowNode[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodeMap.get(id);
    if (node) result.push(node);
    for (const nextId of adj.get(id) ?? []) {
      const deg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, deg);
      if (deg === 0) queue.push(nextId);
    }
  }

  // Include any remaining nodes if graph has isolated components
  for (const n of graph.nodes) {
    if (!result.some((r) => r.id === n.id)) result.push(n);
  }
  return result;
}
