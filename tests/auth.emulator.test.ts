import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, getApps } from 'firebase/app';
import { createFirebaseAuth } from '../src/infrastructure/web/auth/firebase.ts';
import { createAuthAdapter } from '../src/infrastructure/web/auth/index.ts';
import { mapAuthError } from '../src/core/auth/types.ts';

/**
 * Tes integrasi Firebase Authentication Emulator (localhost saja).
 * Jalankan emulator dulu: npm run emulator:auth
 * Lalu tes ini:        npm run test:auth
 */

const config = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-manxtask.firebaseapp.com',
  projectId: 'demo-manxtask',
  appId: '1:000000000000:web:0000000000000000000000',
};

const emulatorUrl = process.env.FIREBASE_AUTH_EMULATOR_URL ?? 'http://127.0.0.1:9099';
const run = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const emailA = `akun-a-${run}@manxtask.test`;
const emailB = `akun-b-${run}@manxtask.test`;
const emailMissing = `tidak-ada-${run}@manxtask.test`;
const password = 'rahasia123';

// Adapter memeriksa location.hostname sebelum menyambung ke emulator. Node tidak
// punya location, jadi tes menyediakan nilai localhost yang sama seperti browser.
const globalScope = globalThis as unknown as { location?: { hostname: string } };
if (typeof globalScope.location === 'undefined') globalScope.location = { hostname: '127.0.0.1' };

const adapter = createFirebaseAuth(config, { emulator: true, emulatorUrl });

function env(partial: Record<string, unknown>): ImportMetaEnv {
  return partial as unknown as ImportMetaEnv;
}

async function expectAuthError(action: () => Promise<unknown>, code: string, message?: string) {
  let caught: unknown;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `seharusnya gagal dengan ${code}`);
  const mapped = mapAuthError(caught);
  assert.equal(mapped.code, code);
  if (message) assert.equal(mapped.message, message);
  return mapped;
}

after(async () => {
  for (const app of getApps()) await deleteApp(app).catch(() => {});
});

const completeDev = {
  PROD: false,
  DEV: true,
  VITE_FIREBASE_API_KEY: config.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: config.authDomain,
  VITE_FIREBASE_PROJECT_ID: config.projectId,
  VITE_FIREBASE_APP_ID: config.appId,
};
const prodRealEnv = { ...completeDev, PROD: true, DEV: false, VITE_FIREBASE_PROJECT_ID: 'manxtask-prod' };

test('createAuthAdapter memilih mode firebase/preview secara eksplisit di pengembangan', () => {
  const noConfig = createAuthAdapter(env({ PROD: false, DEV: true }));
  assert.equal(noConfig.adapter.kind, 'preview');
  assert.match(noConfig.notice ?? '', /Firebase Authentication belum dikonfigurasi/);
  assert.equal(noConfig.configError, undefined);

  const explicitPreview = createAuthAdapter(env({ ...completeDev, VITE_AUTH_MODE: 'preview' }));
  assert.equal(explicitPreview.adapter.kind, 'preview');
  assert.match(explicitPreview.notice ?? '', /Mode pratinjau lokal \(demo\) aktif secara eksplisit/);

  const emulatorNoConfig = createAuthAdapter(env({ PROD: false, DEV: true, VITE_AUTH_EMULATOR: '1' }));
  assert.equal(emulatorNoConfig.adapter.kind, 'preview');
  assert.match(emulatorNoConfig.notice ?? '', /Firebase Authentication belum dikonfigurasi/);

  assert.equal(createAuthAdapter(env({ ...completeDev, VITE_AUTH_EMULATOR: '1' })).adapter.kind, 'firebase');
  assert.equal(createAuthAdapter(env(completeDev)).adapter.kind, 'firebase');

  const unknownMode = createAuthAdapter(env({ ...completeDev, VITE_AUTH_MODE: 'ajaib' }));
  assert.match(unknownMode.configError ?? '', /VITE_AUTH_MODE tidak dikenal/);
});

test('konfigurasi Firebase parsial atau dipaksa firebase tanpa config menghasilkan configuration error', async () => {
  const partial = createAuthAdapter(env({ PROD: false, DEV: true, VITE_FIREBASE_API_KEY: 'nilai-rahasia-pendek' }));
  assert.ok(partial.configError);
  assert.match(partial.configError ?? '', /Konfigurasi Firebase Authentication tidak lengkap/);
  assert.equal(partial.configError?.includes('nilai-rahasia-pendek'), false, 'nilai konfigurasi tidak boleh muncul di pesan error');
  assert.equal(partial.adapter.kind, 'firebase');
  assert.equal(await partial.adapter.init(), null);
  await expectAuthError(() => partial.adapter.signIn(emailA, password), 'auth/config-invalid');
  await expectAuthError(() => partial.adapter.signUp(emailA, password), 'auth/config-invalid');
  await expectAuthError(() => partial.adapter.resetPassword(emailA), 'auth/config-invalid');

  const forced = createAuthAdapter(env({ PROD: false, DEV: true, VITE_AUTH_MODE: 'firebase' }));
  assert.ok(forced.configError);
  assert.match(forced.configError ?? '', /tidak lengkap/);
});

test('build produksi menolak emulator, project demo, dan fallback tanpa verifikasi', () => {
  const prodNoConfig = createAuthAdapter(env({ PROD: true, DEV: false }));
  assert.ok(prodNoConfig.configError);
  assert.equal(prodNoConfig.adapter.kind, 'firebase');

  const prodEmulator = createAuthAdapter(env({ ...completeDev, PROD: true, DEV: false, VITE_AUTH_EMULATOR: '1' }));
  assert.ok(prodEmulator.configError);
  assert.match(prodEmulator.configError ?? '', /Auth Emulator tidak dapat dipakai pada build produksi/);
  assert.equal(prodEmulator.adapter.kind, 'firebase');

  const prodDemoProject = createAuthAdapter(env({ ...completeDev, PROD: true, DEV: false }));
  assert.ok(prodDemoProject.configError);
  assert.match(prodDemoProject.configError ?? '', /Project ID demo/);

  const prodReal = createAuthAdapter(env(prodRealEnv));
  assert.equal(prodReal.configError, undefined);
  assert.equal(prodReal.adapter.kind, 'firebase');

  const prodDemoMode = createAuthAdapter(env({ ...completeDev, PROD: true, DEV: false, VITE_AUTH_EMULATOR: '1', VITE_AUTH_MODE: 'preview' }));
  assert.equal(prodDemoMode.configError, undefined);
  assert.equal(prodDemoMode.adapter.kind, 'preview');
  assert.match(prodDemoMode.notice ?? '', /Mode pratinjau lokal \(demo\)/);
});

test('host non-localhost tidak dapat menyambung ke Auth Emulator', async () => {
  const previous = globalScope.location;
  globalScope.location = { hostname: 'contoh.example' };
  try {
    const blocked = createFirebaseAuth(config, { emulator: true, emulatorUrl });
    await expectAuthError(() => blocked.signIn(emailA, password), 'auth/emulator-only', 'Auth Emulator hanya boleh dipakai di localhost.');
  } finally {
    globalScope.location = previous;
  }
});

test('init tanpa sesi mengembalikan null dan listener terpasang', async () => {
  assert.equal(await adapter.init(), null);
  assert.equal(adapter.currentUser(), null);
  assert.equal(adapter.kind, 'firebase');
  assert.equal(adapter.google, 'unavailable');
});

let uidA = '';
let uidB = '';

test('registrasi akun baru berhasil dan mengisi displayName', async () => {
  const seen: Array<string | null> = [];
  const off = adapter.onChange((user) => seen.push(user?.displayName ?? null));
  const user = await adapter.signUp(emailA, password, 'Akun A');
  off();
  assert.ok(user.uid);
  assert.equal(user.email, emailA);
  assert.equal(user.displayName, 'Akun A');
  assert.equal(adapter.currentUser()?.uid, user.uid);
  // Listener tidak boleh menerima sesi antara dengan displayName kosong.
  assert.deepEqual(seen, ['Akun A']);
  uidA = user.uid;
});

test('registrasi email duplikat ditolak dengan pesan yang jelas', async () => {
  await expectAuthError(() => adapter.signUp(emailA, password, 'Duplikat'), 'auth/email-already-in-use', 'Email ini sudah terdaftar. Masuk saja.');
});

test('logout menghapus sesi di adapter', async () => {
  const seen: Array<string | null> = [];
  const off = adapter.onChange((user) => seen.push(user?.uid ?? null));
  await adapter.signOut();
  off();
  assert.equal(adapter.currentUser(), null);
  assert.equal(seen.at(-1), null);
});

test('login dengan password benar berhasil', async () => {
  const user = await adapter.signIn(emailA, password);
  assert.equal(user.uid, uidA);
  assert.equal(adapter.currentUser()?.email, emailA);
});

test('login dengan password salah ditolak', async () => {
  await adapter.signOut();
  await expectAuthError(() => adapter.signIn(emailA, 'salah-sekali'), 'auth/wrong-password', 'Email atau kata sandi salah.');
  assert.equal(adapter.currentUser(), null);
});

test('login dengan email tidak terdaftar ditolak dengan pesan yang sama', async () => {
  await expectAuthError(() => adapter.signIn(emailMissing, password), 'auth/user-not-found', 'Email atau kata sandi salah.');
  assert.equal(adapter.currentUser(), null);
});

test('validasi email dan password dari SDK dipetakan ke pesan bahasa Indonesia', async () => {
  await expectAuthError(() => adapter.signUp('bukan-email', password), 'auth/invalid-email', 'Format email belum benar.');
  await expectAuthError(() => adapter.signUp(`lemah-${run}@manxtask.test`, '123'), 'auth/weak-password', 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.');
  await expectAuthError(() => adapter.signUp(`kosong-${run}@manxtask.test`, ''), 'auth/missing-password', 'Kata sandi perlu diisi.');
  await expectAuthError(() => adapter.signIn(emailA, ''), 'auth/missing-password', 'Kata sandi perlu diisi.');
  await expectAuthError(() => adapter.signIn('xx', password), 'auth/invalid-email', 'Format email belum benar.');
});

test('pemulihan kata sandi menerima email terdaftar', async () => {
  await adapter.resetPassword(emailA);
});

test('pergantian akun: daftar akun B lalu masuk bergantian A dan B', async () => {
  const userB = await adapter.signUp(emailB, password, 'Akun B');
  assert.ok(userB.uid);
  assert.notEqual(userB.uid, uidA);
  uidB = userB.uid;

  await adapter.signOut();
  await expectAuthError(() => adapter.signIn(emailMissing, password), 'auth/user-not-found');

  const switchedToA = await adapter.signIn(emailA, password);
  assert.equal(switchedToA.uid, uidA);
  await adapter.signOut();
  const switchedToB = await adapter.signIn(emailB, password);
  assert.equal(switchedToB.uid, uidB);
  await adapter.signOut();
});

test('kegagalan koneksi autentikasi ditolak dengan pesan jaringan, bukan sukses palsu', { timeout: 60_000 }, async () => {
  for (const app of getApps()) await deleteApp(app).catch(() => {});
  const offline = createFirebaseAuth(config, { emulator: true, emulatorUrl: 'http://127.0.0.1:9098' });
  assert.equal(await offline.init(), null);
  await expectAuthError(() => offline.signIn(emailA, password), 'auth/network-request-failed', 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.');
  assert.equal(offline.currentUser(), null);
});
