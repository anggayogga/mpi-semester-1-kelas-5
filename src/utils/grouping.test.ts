import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSmartGroups } from './grouping';
import { SEED_ATTEMPTS, SEED_STUDENTS } from '../data/seedStudents';

test('generateSmartGroups distributes all 25 students cleanly and honors cannotPair exclusions', () => {
  const groups = generateSmartGroups({
    students: SEED_STUDENTS,
    attempts: SEED_ATTEMPTS,
    mode: 'heterogeneous',
    groupCount: 5,
    cannotPair: [['stu-k5-01', 'stu-k5-02']],
  });

  assert.equal(groups.length, 5);
  const allMemberIds = groups.flatMap((g) => g.members.map((m) => m.student_id));
  assert.equal(allMemberIds.length, 25);
  assert.equal(new Set(allMemberIds).size, 25);

  const g1 = groups.find((g) => g.members.some((m) => m.student_id === 'stu-k5-01'));
  assert.ok(g1);
  assert.equal(
    g1.members.some((m) => m.student_id === 'stu-k5-02'),
    false,
    'Excluded pair must not appear in same group'
  );
});

test('generateSmartGroups remedial mode selects students below KKM 75 (Ahmad Maulana Arif)', () => {
  const groups = generateSmartGroups({
    students: SEED_STUDENTS,
    attempts: SEED_ATTEMPTS,
    mode: 'remedial',
    subjectId: 'matematika',
    groupSize: 4,
  });

  assert.ok(groups.length >= 1);
  const firstGroup = groups[0];
  assert.equal(
    firstGroup.members.some((m) => m.student_id === 'stu-k5-04'),
    true,
    'Ahmad Maulana Arif (score 66) must be placed in remedial group'
  );
});
