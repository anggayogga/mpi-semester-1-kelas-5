import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_BASE_QUESTIONS, BASE_QUESTIONS_BY_SUBJECT } from './index';
import { SUBJECT_ORDER } from '../../utils/scoring';

test('All 11 subjects have exactly 50 authentic questions totaling 550', () => {
  assert.equal(ALL_BASE_QUESTIONS.length, 550);

  for (const subjectId of SUBJECT_ORDER) {
    const list = BASE_QUESTIONS_BY_SUBJECT[subjectId];
    assert.equal(list.length, 50, `${subjectId} must have 50 questions`);

    const pgCount = list.filter((q) => q.type === 'PG').length;
    const mcmaCount = list.filter((q) => q.type === 'PGK_MCMA').length;
    const katCount = list.filter((q) => q.type === 'PGK_KATEGORI').length;

    assert.equal(pgCount, 20, `${subjectId} must have 20 PG questions`);
    assert.equal(mcmaCount, 15, `${subjectId} must have 15 PGK_MCMA questions`);
    assert.equal(katCount, 15, `${subjectId} must have 15 PGK_KATEGORI questions`);
  }
});

test('Every question has valid unique ID, numbering 1..50, complete answer key, and explanation', () => {
  const seenIds = new Set<string>();

  for (const subjectId of SUBJECT_ORDER) {
    const list = BASE_QUESTIONS_BY_SUBJECT[subjectId];
    const numbers = new Set<number>();

    for (const q of list) {
      assert.ok(!seenIds.has(q.id), `Duplicate ID: ${q.id}`);
      seenIds.add(q.id);
      assert.equal(q.subjectId, subjectId);
      assert.ok(q.number >= 1 && q.number <= 50, `Invalid number in ${q.id}`);
      numbers.add(q.number);

      assert.ok(q.materi.trim().length > 0, `Empty materi in ${q.id}`);
      assert.ok(q.tp.trim().length > 0, `Empty tp in ${q.id}`);
      assert.ok(q.indikator.trim().length > 0, `Empty indikator in ${q.id}`);
      assert.ok(q.prompt.trim().length > 10, `Prompt too short in ${q.id}`);
      assert.ok(q.explanation.trim().length > 10, `Explanation too short in ${q.id}`);

      if (q.type === 'PG') {
        assert.ok(Array.isArray(q.options) && q.options.length >= 4, `PG needs 4 options in ${q.id}`);
        assert.ok(
          typeof q.correctIndex === 'number' &&
            q.correctIndex >= 0 &&
            q.correctIndex < q.options.length,
          `Invalid correctIndex in ${q.id}`
        );
      } else if (q.type === 'PGK_MCMA') {
        assert.ok(Array.isArray(q.options) && q.options.length >= 4, `MCMA needs options in ${q.id}`);
        assert.ok(
          Array.isArray(q.correctIndices) && q.correctIndices.length >= 2,
          `MCMA needs >=2 correctIndices in ${q.id}`
        );
        for (const idx of q.correctIndices) {
          assert.ok(idx >= 0 && idx < q.options.length, `Invalid MCMA index in ${q.id}`);
        }
      } else {
        assert.ok(
          Array.isArray(q.categoryLabels) && q.categoryLabels.length === 2,
          `Kategori needs 2 labels in ${q.id}`
        );
        assert.ok(
          Array.isArray(q.categoryRows) && q.categoryRows.length >= 2,
          `Kategori needs >=2 rows in ${q.id}`
        );
        for (const row of q.categoryRows) {
          assert.ok(
            q.categoryLabels.includes(row.correctCategory),
            `Row correctCategory "${row.correctCategory}" not in categoryLabels in ${q.id}`
          );
        }
      }
    }

    assert.equal(numbers.size, 50, `${subjectId} must cover 1..50`);
  }
});
