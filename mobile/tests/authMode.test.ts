import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapAuthError, friendlyAuthMessage } from '../../src/core/auth/types';
import { planNativeAuth, DEFAULT_EMULATOR_URL } from '../src/platform/authMode';
import { resolveNativeStorageMode } from '../src/platform/storageMode';

test('planNativeAuth: development tanpa konfigurasi memakai development auth', () => {
  assert.deepEqual(planNativeAuth({}, { dev: true }), { kind: 'development' });
  assert.deepEqual(
    planNativeAuth({ EXPO_PUBLIC_AUTH_MODE: 'preview' }, { dev: true }),
    { kind: 'development' },
  );
});

test('planNativeAuth: konfigurasi lengkap di development memilih Firebase tanpa emulator', () => {
  const plan = planNativeAuth(
    {
      EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
      EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-manxtask.firebaseapp.com',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-manxtask',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
    },
    { dev: true },
  );
  assert.equal(plan.kind, 'firebase');
  if (plan.kind === 'firebase') {
    assert.equal(plan.emulator, false);
    assert.equal(plan.config.projectId, 'demo-manxtask');
    assert.equal(plan.emulatorUrl, DEFAULT_EMULATOR_URL);
  }
});

test('planNativeAuth: emulator di development memakai 10.0.2.2:9099 atau URL override', () => {
  const baseEnv = {
    EXPO_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-manxtask.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-manxtask',
    EXPO_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
    EXPO_PUBLIC_AUTH_MODE: 'firebase',
    EXPO_PUBLIC_AUTH_EMULATOR: '1',
  };
  const plan = planNativeAuth(baseEnv, { dev: true });
  assert.equal(plan.kind, 'firebase');
  if (plan.kind === 'firebase') {
    assert.equal(plan.emulator, true);
    assert.equal(plan.emulatorUrl, 'http://10.0.2.2:9099');
  }
  const override = planNativeAuth(
    { ...baseEnv, EXPO_PUBLIC_AUTH_EMULATOR_URL: 'http://127.0.0.1:9099' },
    { dev: true },
  );
  assert.equal(override.kind, 'firebase');
  if (override.kind === 'firebase') {
    assert.equal(override.emulatorUrl, 'http://127.0.0.1:9099');
  }
});

test('planNativeAuth: mode firebase tanpa konfigurasi lengkap menjadi configuration error dengan nama env native', () => {
  const plan = planNativeAuth(
    { EXPO_PUBLIC_AUTH_MODE: 'firebase', EXPO_PUBLIC_FIREBASE_API_KEY: 'hanya-api-key' },
    { dev: true },
  );
  assert.equal(plan.kind, 'error');
  if (plan.kind === 'error') {
    assert.match(plan.error, /EXPO_PUBLIC_FIREBASE_API_KEY/);
    assert.match(plan.error, /EXPO_PUBLIC_FIREBASE_PROJECT_ID/);
    assert.match(plan.error, /EXPO_PUBLIC_FIREBASE_APP_ID/);
  }
});

test('planNativeAuth: build produksi menolak emulator dan project demo', () => {
  const complete = {
    EXPO_PUBLIC_FIREBASE_API_KEY: 'prod-api-key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'manxtask.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'manxtask-prod',
    EXPO_PUBLIC_FIREBASE_APP_ID: '1:111111111111:web:1111111111111111111111',
  };
  const emulator = planNativeAuth(
    { ...complete, EXPO_PUBLIC_AUTH_EMULATOR: '1' },
    { dev: false },
  );
  assert.equal(emulator.kind, 'error');
  if (emulator.kind === 'error') {
    assert.match(emulator.error, /EXPO_PUBLIC_AUTH_EMULATOR/);
    assert.equal(emulator.error.includes('EXPO_PUBLIC_AUTH_MODE=preview'), false);
  }
  const demo = planNativeAuth(
    { ...complete, EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-manxtask' },
    { dev: false },
  );
  assert.equal(demo.kind, 'error');
  if (demo.kind === 'error') assert.match(demo.error, /demo-\*/);

  const valid = planNativeAuth(complete, { dev: false });
  assert.equal(valid.kind, 'firebase');
  if (valid.kind === 'firebase') assert.equal(valid.emulator, false);
});

test('planNativeAuth: mode tidak dikenal menjadi error dengan nama env native', () => {
  const plan = planNativeAuth({ EXPO_PUBLIC_AUTH_MODE: 'ajaib' }, { dev: true });
  assert.equal(plan.kind, 'error');
  if (plan.kind === 'error') assert.match(plan.error, /EXPO_PUBLIC_AUTH_MODE/);
});

test('resolveNativeStorageMode: hanya nilai memory yang menonaktifkan SQLite', () => {
  assert.equal(resolveNativeStorageMode(undefined), 'persistent');
  assert.equal(resolveNativeStorageMode(''), 'persistent');
  assert.equal(resolveNativeStorageMode('sqlite'), 'persistent');
  assert.equal(resolveNativeStorageMode('memory'), 'memory');
  assert.equal(resolveNativeStorageMode(' MEMORY '), 'memory');
});

test('mapAuthError menangani semua kode Firebase native baru dengan pesan Indonesia', () => {
  const expectedMessages: Record<string, string> = {
    'auth/internal-error': 'Layanan autentikasi sedang bermasalah. Coba lagi beberapa saat lagi.',
    'auth/timeout': 'Permintaan masuk terlalu lama. Periksa koneksi lalu coba lagi.',
    'auth/quota-exceeded': 'Batas percobaan habis. Coba lagi nanti.',
    'auth/missing-email': 'Email perlu diisi.',
    'auth/account-exists-with-different-credential':
      'Email ini sudah terdaftar dengan metode masuk lain. Masuk dengan metode tersebut lalu coba lagi.',
    'auth/provider-already-linked': 'Akun ini sudah terhubung dengan Google.',
    'auth/credential-already-in-use': 'Akun Google ini sudah terhubung ke akun lain.',
    'auth/email-change-needs-verification': 'Email baru perlu diverifikasi terlebih dahulu.',
    'auth/tenant-id-mismatch': 'Konfigurasi akun tidak cocok. Hubungi pengelola aplikasi.',
    'auth/cancelled-popup-request': 'Proses masuk dibatalkan. Coba lagi.',
    'auth/popup-closed-by-user': 'Jendela masuk ditutup sebelum selesai. Coba lagi.',
    'auth/popup-blocked': 'Jendela masuk diblokir. Izinkan popup lalu coba lagi.',
    'auth/unknown': 'Autentikasi gagal. Coba lagi.',
  };
  for (const [code, message] of Object.entries(expectedMessages)) {
    const error = Object.assign(new Error('Firebase error'), { code });
    const mapped = mapAuthError(error);
    assert.equal(mapped.code, code);
    assert.equal(mapped.message, message);
    assert.equal(friendlyAuthMessage(error), message);
  }
  const withoutCode = mapAuthError(new Error('pesan mentah'));
  assert.equal(withoutCode.code, 'auth/unknown');
  assert.equal(withoutCode.message, 'pesan mentah');
});
