import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planNativeAuth } from '../src/platform/authMode';
import { planNativeRuntime } from '../src/platform/runtimeMode';
import { resolveNativeStorageMode } from '../src/platform/storageMode';

const PROD_ENV = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'AIzaTEST-DUMMY',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'manxtask-config-test',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:123456789:android:abcdef',
};

function expectConfigError(
  plan: ReturnType<typeof planNativeRuntime>,
  pattern: RegExp,
): string {
  assert.equal(plan.kind, 'config-error');
  if (plan.kind !== 'config-error') return '';
  assert.match(plan.error, pattern);
  assert.equal(plan.error.includes('dev-password'), false);
  assert.equal(plan.error.includes('dev@manxtask.local'), false);
  return plan.error;
}

test('planNativeRuntime: produksi tanpa env menjadi config error yang menyebut env wajib', () => {
  const plan = planNativeRuntime({}, { dev: false });
  const error = expectConfigError(plan, /Konfigurasi Firebase Authentication tidak lengkap/);
  assert.match(error, /EXPO_PUBLIC_FIREBASE_API_KEY/);
  assert.match(error, /EXPO_PUBLIC_FIREBASE_PROJECT_ID/);
  assert.match(error, /EXPO_PUBLIC_FIREBASE_APP_ID/);
});

test('planNativeRuntime: produksi dengan env parsial menjadi config error', () => {
  const partial = planNativeRuntime(
    {
      EXPO_PUBLIC_FIREBASE_API_KEY: PROD_ENV.EXPO_PUBLIC_FIREBASE_API_KEY,
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: PROD_ENV.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    },
    { dev: false },
  );
  expectConfigError(partial, /Konfigurasi Firebase Authentication tidak lengkap/);

  const partialKey = planNativeRuntime(
    { EXPO_PUBLIC_FIREBASE_API_KEY: PROD_ENV.EXPO_PUBLIC_FIREBASE_API_KEY },
    { dev: false },
  );
  expectConfigError(partialKey, /EXPO_PUBLIC_FIREBASE_PROJECT_ID/);
});

test('planNativeRuntime: produksi menolak EXPO_PUBLIC_AUTH_MODE=preview (bukan development)', () => {
  const withComplete = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_AUTH_MODE: 'preview' },
    { dev: false },
  );
  expectConfigError(withComplete, /EXPO_PUBLIC_AUTH_MODE=preview/);
  assert.equal(withComplete.kind === 'ready' && withComplete.auth.kind === 'development', false);

  const previewOnly = planNativeRuntime(
    { EXPO_PUBLIC_AUTH_MODE: 'preview' },
    { dev: false },
  );
  expectConfigError(previewOnly, /Mode EXPO_PUBLIC_AUTH_MODE=preview \(pratinjau\) tidak dapat dipakai/);
});

test('planNativeRuntime: produksi menolak EXPO_PUBLIC_AUTH_EMULATOR=1', () => {
  const plan = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_AUTH_MODE: 'firebase', EXPO_PUBLIC_AUTH_EMULATOR: '1' },
    { dev: false },
  );
  const error = expectConfigError(plan, /EXPO_PUBLIC_AUTH_EMULATOR/);
  assert.equal(error.includes('=preview'), false);
});

test('planNativeRuntime: produksi menolak project Firebase demo-*', () => {
  const plan = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-manxtask' },
    { dev: false },
  );
  expectConfigError(plan, /Project ID demo \(demo-\*\)/);
});

test('planNativeRuntime: produksi menolak EXPO_PUBLIC_AUTH_MODE yang tidak dikenal', () => {
  const plan = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_AUTH_MODE: 'tidak-dikenal' },
    { dev: false },
  );
  expectConfigError(plan, /EXPO_PUBLIC_AUTH_MODE tidak dikenal/);
});

test('planNativeRuntime: produksi dengan konfigurasi Firebase lengkap valid siap dengan auth Firebase', () => {
  const plan = planNativeRuntime(PROD_ENV, { dev: false });
  assert.equal(plan.kind, 'ready');
  if (plan.kind === 'ready') {
    assert.equal(plan.dev, false);
    assert.equal(plan.auth.kind, 'firebase');
    if (plan.auth.kind === 'firebase') {
      assert.equal(plan.auth.config.projectId, 'manxtask-config-test');
      assert.equal(plan.auth.emulator, false);
    }
    assert.equal(plan.storageMode, 'persistent');
    assert.equal(plan.syncMode, 'none');
    assert.equal(plan.exposeDevHooks, false);
  }
});

test('planNativeRuntime: produksi mengabaikan EXPO_PUBLIC_SYNC_MODE=fake dan hanya memakai firebase bila diminta', () => {
  const fake = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_SYNC_MODE: 'fake' },
    { dev: false },
  );
  assert.equal(fake.kind, 'ready');
  if (fake.kind === 'ready') assert.equal(fake.syncMode, 'none');

  const firebase = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_SYNC_MODE: 'firebase' },
    { dev: false },
  );
  assert.equal(firebase.kind, 'ready');
  if (firebase.kind === 'ready') assert.equal(firebase.syncMode, 'firebase');
});

test('planNativeRuntime: produksi mengabaikan EXPO_PUBLIC_STORAGE_MODE=memory dan tidak mengekspos hook dev', () => {
  const plan = planNativeRuntime(
    { ...PROD_ENV, EXPO_PUBLIC_STORAGE_MODE: 'memory' },
    { dev: false },
  );
  assert.equal(plan.kind, 'ready');
  if (plan.kind === 'ready') {
    assert.equal(plan.storageMode, 'persistent');
    assert.equal(plan.exposeDevHooks, false);
  }
  assert.equal(resolveNativeStorageMode('memory', false), 'persistent');
  assert.equal(resolveNativeStorageMode('memory', true), 'memory');
  assert.equal(resolveNativeStorageMode('memory'), 'memory');
});

test('planNativeRuntime: development mempertahankan perilaku lama (memory auth, SQLite, storage memory, fake sync)', () => {
  const defaults = planNativeRuntime({}, { dev: true });
  assert.equal(defaults.kind, 'ready');
  if (defaults.kind === 'ready') {
    assert.equal(defaults.dev, true);
    assert.deepEqual(defaults.auth, { kind: 'development' });
    assert.equal(defaults.storageMode, 'persistent');
    assert.equal(defaults.syncMode, 'none');
    assert.equal(defaults.exposeDevHooks, true);
  }

  const legacy = planNativeRuntime(
    {
      EXPO_PUBLIC_STORAGE_MODE: 'memory',
      EXPO_PUBLIC_SYNC_MODE: 'fake',
      EXPO_PUBLIC_AUTH_MODE: 'preview',
    },
    { dev: true },
  );
  assert.equal(legacy.kind, 'ready');
  if (legacy.kind === 'ready') {
    assert.deepEqual(legacy.auth, { kind: 'development' });
    assert.equal(legacy.storageMode, 'memory');
    assert.equal(legacy.syncMode, 'fake');
    assert.equal(legacy.exposeDevHooks, true);
  }
});

test('planNativeAuth: produksi menolak preview dan tetap menerima Firebase lengkap', () => {
  const preview = planNativeAuth(
    { ...PROD_ENV, EXPO_PUBLIC_AUTH_MODE: 'preview' },
    { dev: false },
  );
  assert.equal(preview.kind, 'error');
  if (preview.kind === 'error') assert.match(preview.error, /preview/);

  const ok = planNativeAuth(PROD_ENV, { dev: false });
  assert.equal(ok.kind, 'firebase');
});
