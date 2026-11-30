import test from 'node:test';
import assert from 'node:assert/strict';
import { createDbAtPath } from './db';
import {
  createOrResumeAssessmentSessionV3,
  createProjectV3,
  DEFAULT_PROJECT_ID,
  duplicateProjectV3,
  getAdaptiveConfigV3,
  listIndicatorsV3,
  listMediaAssetsV3,
  listProjectsV3,
  listQuestionValidationsV3,
  upsertAdaptiveConfigV3,
} from './dbV3';

test('Migration 5 seeds default V3 project, 11-subject indicators, media assets, 550 question validations, and adaptive thresholds', () => {
  const db = createDbAtPath(':memory:');
  const projects = listProjectsV3(db);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].project_id, DEFAULT_PROJECT_ID);

  const indicators = listIndicatorsV3(db, DEFAULT_PROJECT_ID);
  assert.ok(indicators.length >= 30);

  const media = listMediaAssetsV3(db, DEFAULT_PROJECT_ID);
  assert.equal(media.length, 22); // 2 media assets x 11 subjects

  const validations = listQuestionValidationsV3(db, DEFAULT_PROJECT_ID);
  assert.equal(validations.length, 550);

  const cfg = getAdaptiveConfigV3(db, DEFAULT_PROJECT_ID);
  assert.equal(cfg.enrichment_min, 85);
  assert.equal(cfg.penguatan_min, 70);
  assert.equal(cfg.default_question_count, 50);

  const updatedCfg = upsertAdaptiveConfigV3(db, DEFAULT_PROJECT_ID, { enrichment_min: 88 });
  assert.equal(updatedCfg.enrichment_min, 88);

  const customProj = createProjectV3(db, { title: 'IPAS Air Sumber Kehidupan' });
  const dup = duplicateProjectV3(db, customProj.project_id);
  assert.ok(dup && dup.title.includes('(Salinan)'));

  const sess = createOrResumeAssessmentSessionV3(db, {
    projectId: DEFAULT_PROJECT_ID,
    studentId: 'stu-k5-01',
    subjectId: 'matematika',
    questionIds: ['mtk-1', 'mtk-2'],
    isRemedial: false,
  });
  assert.equal(sess.question_ids.length, 2);
  assert.equal(sess.resumed, false);

  const resumed = createOrResumeAssessmentSessionV3(db, {
    projectId: DEFAULT_PROJECT_ID,
    studentId: 'stu-k5-01',
    subjectId: 'matematika',
    questionIds: ['mtk-1', 'mtk-2'],
    isRemedial: false,
  });
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.session_id, sess.session_id);
});
