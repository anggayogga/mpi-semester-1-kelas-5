import test from 'node:test';
import assert from 'node:assert/strict';
import { createDbAtPath } from './db';
import {
  awardXpTransactionV4,
  createV4Class,
  createV4User,
  getV4School,
  getV4UserByEmailWithHash,
  listClassroomPostsV4,
  listMpiPresentationsV4,
  listProjectTeamsV4,
  listV4Classes,
  listV4Users,
  verifyPasswordScrypt,
} from './dbV4';

test('Migration 6 seeds V4 School Hub, 28 users, LMS posts, PjBL teams, and MPI Studio V4 cleanly without exposing password hashes', () => {
  const db = createDbAtPath(':memory:');

  const school = getV4School(db);
  assert.equal(school.name, 'SD Negeri 1 Pujiharjo');

  const users = listV4Users(db);
  // 25 students + 1 admin + 1 teacher + 1 principal = 28
  assert.equal(users.length, 28);
  assert.equal('password_hash' in users[0], false);

  const created = createV4User(db, {
    name: 'Guru IPA Baru',
    email: 'guru.ipa@sdn1pujiharjo.sch.id',
    role: 'teacher',
    password: 'TestPass123!',
  });
  assert.equal(created.has_password, true);
  const withHash = getV4UserByEmailWithHash(db, 'guru.ipa@sdn1pujiharjo.sch.id');
  assert.ok(withHash?.password_salt && withHash.password_hash);
  assert.equal(
    verifyPasswordScrypt('TestPass123!', withHash!.password_salt!, withHash!.password_hash!),
    true
  );
  assert.equal(
    verifyPasswordScrypt('WrongPass', withHash!.password_salt!, withHash!.password_hash!),
    false
  );

  const extraClass = createV4Class(db, {
    class_name: 'Kelas V-B',
    grade: 'V',
    academic_year: '2026/2027',
    homeroom_teacher: 'Guru IPA Baru',
  });
  assert.equal(listV4Classes(db).length, 2);
  assert.equal(extraClass.name, 'Kelas V-B');

  assert.ok(listClassroomPostsV4(db).length >= 3);
  assert.ok(listProjectTeamsV4(db).length >= 1);
  assert.ok(listMpiPresentationsV4(db).length >= 1);

  const tx = awardXpTransactionV4(db, 'stu-k5-01', 'Menyelesaikan kuis V4', 45);
  assert.equal(tx.xp, 45);

  db.close();
});
