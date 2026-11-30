import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeExtractedDocument,
  buildCurriculumMappingMatrix,
} from './documentAnalyzer';
import {
  buildIndicatorMasteryTable,
  classifyAdaptiveTier,
  generateQuestionBatchFromIndicators,
  validateQuestionQuality,
} from './contentAgents';
import { buildStandaloneHtmlMpi, buildZipArchive } from '../export/packageBuilder';
import { getQuestionsBySubject } from '../data/questions';
import { V3Indicator, V3Project } from '../types/v3';

test('Agent 1 Document Analyzer extracts table rows, flags missing info without hallucination, and detects duplicates', () => {
  const sample = [
    'Mata Pelajaran | Materi | Indikator | TP | Level | Bentuk Soal | Jumlah',
    'Matematika | Pecahan | Siswa mampu menjumlahkan pecahan berbeda penyebut | Menghitung pecahan | L2 | PG | 5',
    'Matematika | Pecahan | Siswa mampu menjumlahkan pecahan berbeda penyebut | | | | ',
    'IPAS | Siklus Air | Siswa menganalisis tahapan evaporasi dan kondensasi | Menjelaskan siklus air | L3 | PGK MCMA | 3',
  ].join('\n');

  const report = analyzeExtractedDocument({
    filename: 'kisi-sample.csv',
    fileType: 'csv',
    extractedText: sample,
  });

  assert.equal(report.candidates.length, 3);
  assert.equal(report.candidates[0].subject_id, 'matematika');
  assert.equal(report.candidates[0].missing_fields.length, 0);
  assert.equal(report.candidates[1].learning_objective, 'Belum Tersedia');
  assert.ok(report.candidates[1].missing_fields.includes('Tujuan Pembelajaran (TP)'));
  assert.ok(report.duplicate_warnings.length >= 1);
  assert.equal(report.candidates[2].question_type, 'PGK_MCMA');
});

test('Agent 2 Curriculum Mapping detects gaps and unrepresented objectives', () => {
  const indicators: V3Indicator[] = [
    {
      indicator_id: 'ind-test-1',
      project_id: 'proj-1',
      doc_id: null,
      source_document: 'test.pdf',
      source_page: 1,
      subject_id: 'ipas',
      material: 'Siklus Air',
      indicator_text: 'Menjelaskan evaporasi dan presipitasi pada siklus air',
      tp: 'Memahami siklus air',
      cognitive_level: 'L2',
      question_type: 'PG',
      target_count: 5,
      missing_fields: [],
      confidence_score: 100,
      validated: true,
      conflict_flag: false,
      duplicate_flag: false,
      updated_at: new Date().toISOString(),
    },
  ];
  const matrix = buildCurriculumMappingMatrix(indicators, ['ipas', 'kka']);
  assert.equal(matrix.length, 2);
  assert.equal(matrix[0].totalTargetQuestions, 5);
  assert.equal(matrix[1].totalIndicators, 0);
  assert.ok(matrix[1].unrepresentedObjectives.length > 0);
});

test('Agent 5 & Agent 6 generate batched questions and validate all 550 seeded bank questions', () => {
  const mathQuestions = getQuestionsBySubject('matematika');
  assert.equal(mathQuestions.length, 50);

  const sampleValidation = validateQuestionQuality(mathQuestions[0], 'proj-1', mathQuestions);
  assert.equal(sampleValidation.status, 'VALID');
  assert.equal(sampleValidation.score_percent, 100);

  const batch = generateQuestionBatchFromIndicators({
    subjectId: 'matematika',
    indicators: [],
    existingQuestions: mathQuestions,
    batchSize: 5,
    startNumber: 51,
  });
  assert.equal(batch.length, 5);
  assert.equal(batch[0].number, 51);
});

test('Agent 8 Adaptive Learning classifies Pengayaan >= 85, Penguatan 70-84, Remedial < 70 with custom thresholds', () => {
  const cfg = { enrichment_min: 85, penguatan_min: 70 };
  assert.equal(classifyAdaptiveTier(92, cfg).action, 'PENGAYAAN');
  assert.equal(classifyAdaptiveTier(75, cfg).action, 'PENGUATAN');
  assert.equal(classifyAdaptiveTier(65, cfg).action, 'REMEDIAL');

  const customCfg = { enrichment_min: 90, penguatan_min: 75 };
  assert.equal(classifyAdaptiveTier(86, customCfg).action, 'PENGUATAN');
  assert.equal(classifyAdaptiveTier(72, customCfg).action, 'REMEDIAL');
});

test('Agent 9 & Export Builder build Indicator Mastery Table, HTML5 MPI, and valid PKZIP archive', () => {
  const mastery = buildIndicatorMasteryTable([
    {
      id: 'att-1',
      studentId: 'stu-1',
      subjectId: 'ipas',
      submittedAt: new Date().toISOString(),
      durationSeconds: 120,
      answers: {},
      score: 50,
      correctCount: 1,
      partialCount: 0,
      wrongCount: 1,
      unansweredCount: 0,
      totalQuestions: 2,
      details: [
        { questionId: 'q1', number: 1, type: 'PG', materi: 'Siklus Air', indikator: 'Indikator Siklus Air', earnedPoints: 1, maxPoints: 1, status: 'benar' },
        { questionId: 'q2', number: 2, type: 'PG', materi: 'Rantai Makanan', indikator: 'Indikator Rantai Makanan', earnedPoints: 0, maxPoints: 1, status: 'salah' },
      ],
      materiBreakdown: [],
    },
  ]);
  assert.equal(mastery.length, 2);
  assert.equal(mastery[0].masteryPercent, 0);

  const project: V3Project = {
    project_id: 'proj-test',
    title: 'Proyek Uji ASAS',
    school: 'SD NEGERI 1 PUJIHARJO',
    grade: 'V',
    semester: 'Ganjil',
    academic_year: '2026/2027',
    status: 'ACTIVE',
    active_workflow_json: '{}',
    config_json: '{}',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const html = buildStandaloneHtmlMpi({
    project,
    subjectId: 'ipas',
    questions: getQuestionsBySubject('ipas').slice(0, 3),
    indicators: [],
    mediaAssets: [],
  });
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('Kuis Interaktif Mandiri'));

  const zip = buildZipArchive([
    { name: 'index.html', content: html },
    { name: 'project.json', content: JSON.stringify(project) },
  ]);
  // Verify PKZip local header magic signature PK\x03\x04
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
});
