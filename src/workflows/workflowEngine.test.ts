import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoLayoutWorkflowGraph,
  createDefaultWorkflowGraph,
  createWorkflowTemplate,
  getTopologicalNodeOrder,
  wouldCreateCycle,
} from './workflowEngine';

test('Workflow Engine builds all 18 ordered nodes and detects cycles accurately', () => {
  const graph = createDefaultWorkflowGraph();
  assert.equal(graph.nodes.length, 18);
  assert.equal(graph.edges.length, 17);

  const ordered = getTopologicalNodeOrder(graph);
  assert.equal(ordered[0].type, 'input_document');
  assert.equal(ordered[ordered.length - 1].type, 'export');

  // Adding backward edge from export -> input_document creates a cycle
  assert.equal(wouldCreateCycle(graph, 'node-export', 'node-input_document'), true);
  assert.equal(wouldCreateCycle(graph, 'node-input_document', 'node-input_document'), true);

  const laidOut = autoLayoutWorkflowGraph(graph);
  assert.equal(laidOut.nodes.length, 18);

  const remedialTpl = createWorkflowTemplate('remedial_fast');
  assert.equal(remedialTpl.nodes.length, 7);
});
