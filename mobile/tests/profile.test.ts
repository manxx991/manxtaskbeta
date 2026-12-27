import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { STORAGE_ERROR } from '../../src/core/commit';
import { saveProfile } from '../../src/core/commands/profileCommands';
import { DomainRuleError } from '../../src/core/errors';
import { emptyState, type AppState, type User } from '../../src/core/types';
import { createMemoryStorageRepository } from '../src/platform/memoryStorageRepository';
import {
  PROFILE_STUDENT_TYPES,
  profileNeedsSetup,
  studentTypeLabel,
  validateProfileDraft,
} from '../src/features/profile/profileState';
import { subjectTerms } from '../src/features/subjects/subjectState';

const NOW = '2026-12-27T10:00:00.000Z';
const UID_A = 'user-a';
const UID_B = 'user-b';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: UID_A,
    ownerUid: UID_A,
    createdAt: NOW,
    updatedAt: NOW,
    displayName: 'Pengguna Development',
    email: 'dev@manxtask.local',
    studentType: 'mahasiswa',
    timezone: 'Asia/Jakarta',
    currencyCode: 'IDR',
    ...overrides,
  };
}

function stateWithUsers(users: User[]): AppState {
  return { ...structuredClone(emptyState), currentUserId: users[0]?.id ?? null, users };
}

test('profileNeedsSetup: akun development lengkap tidak dipaksa onboarding, nama kosong/spasi perlu setup', () => {
  assert.equal(profileNeedsSetup(null), false);
  assert.equal(profileNeedsSetup(makeUser()), false);
  assert.equal(profileNeedsSetup(makeUser({ displayName: '' })), true);
  assert.equal(profileNeedsSetup(makeUser({ displayName: '   ' })), true);
});

test('studentTypeLabel dan istilah memakai helper bersama', () => {
  assert.equal(studentTypeLabel('siswa'), 'Siswa');
  assert.equal(studentTypeLabel('mahasiswa'), 'Mahasiswa');
  assert.equal(studentTypeLabel(undefined), 'Mahasiswa');
  assert.deepEqual(
    PROFILE_STUDENT_TYPES.map((option) => option.value),
    ['mahasiswa', 'siswa'],
  );
  assert.equal(subjectTerms('siswa').noun, 'mata pelajaran');
  assert.equal(subjectTerms('siswa').teacherLabel, 'Guru');
  assert.equal(subjectTerms('mahasiswa').noun, 'mata kuliah');
  assert.equal(subjectTerms('mahasiswa').teacherLabel, 'Dosen');
});

test('validasi profil: nama wajib diisi dan di-trim, studentType harus siswa/mahasiswa', () => {
  const empty = validateProfileDraft({ displayName: '', studentType: 'mahasiswa' });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.errors.displayName, 'Nama panggilan perlu diisi');

  const spaces = validateProfileDraft({ displayName: '   ', studentType: 'siswa' });
  assert.equal(spaces.ok, false);

  const badType = validateProfileDraft({ displayName: 'Rani', studentType: 'guru' });
  assert.equal(badType.ok, false);
  if (!badType.ok) assert.equal(badType.errors.studentType, 'Pilihan profil tidak valid');

  const valid = validateProfileDraft({ displayName: '  Rani  ', studentType: 'siswa' });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.input.displayName, 'Rani');
    assert.equal(valid.input.studentType, 'siswa');
  }
});

test('saveProfile hanya mengubah uid yang diminta dan menolak nama kosong', () => {
  const state = stateWithUsers([
    makeUser({ displayName: 'Akun A' }),
    makeUser({ id: UID_B, ownerUid: UID_B, displayName: 'Akun B', email: 'b@manxtask.local' }),
  ]);
  const next = saveProfile(state, UID_A, { displayName: '  Nama Baru  ', studentType: 'siswa' }, NOW);
  assert.equal(next.users[0].displayName, 'Nama Baru');
  assert.equal(next.users[0].studentType, 'siswa');
  assert.equal(next.users[1].displayName, 'Akun B');
  assert.equal(next.users[1].studentType, 'mahasiswa');

  assert.throws(
    () => saveProfile(state, UID_A, { displayName: '   ', studentType: 'siswa' }, NOW),
    (error: unknown) =>
      error instanceof DomainRuleError && error.message === 'Nama panggilan perlu diisi',
  );
});

test('save failure + retry profil tidak membuat user ganda dan state failed tetap utuh', async () => {
  const initial = stateWithUsers([makeUser({ displayName: '' })]);
  const repository = createMemoryStorageRepository(initial);
  const loaded = await repository.load();
  const queue = new CommitQueue({
    raw: loaded.state,
    save: (next) => repository.save(next),
  });
  queue.setSession(UID_A);
  repository.failNextSave(1);

  const first = await queue.commit((state) =>
    saveProfile(state, UID_A, { displayName: 'Rani', studentType: 'siswa' }, NOW),
  );
  assert.equal(first.ok, false);
  assert.equal(first.error, STORAGE_ERROR);
  assert.equal(queue.getRaw().users.length, 1);
  assert.equal(queue.getRaw().users[0].displayName, '');
  assert.equal(repository.saveCalls(), 0);

  const retry = await queue.retry();
  assert.equal(retry.outcome, 'saved');
  assert.equal(queue.getRaw().users.length, 1);
  assert.equal(queue.getRaw().users[0].id, UID_A);
  assert.equal(queue.getRaw().users[0].displayName, 'Rani');
  assert.equal(queue.getRaw().users[0].studentType, 'siswa');
  assert.equal(repository.saveCalls(), 1);
  assert.equal(profileNeedsSetup(queue.getRaw().users[0]), false);
});
