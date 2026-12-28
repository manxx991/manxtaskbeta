import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FirebaseRuntimeConfig } from '../../src/core/auth/config';
import {
  createFirebaseAuthNative,
  DEFAULT_NATIVE_EMULATOR_URL,
  type NativeAuthSdk,
  type NativeAuthSdkUser,
} from '../src/platform/firebaseAuth';

const CONFIG: FirebaseRuntimeConfig = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-manxtask.firebaseapp.com',
  projectId: 'demo-manxtask',
  appId: '1:000000000000:web:0000000000000000000000',
};

function firebaseError(code: string): Error & { code: string } {
  const error = new Error(`Firebase: Error (${code}).`) as Error & { code: string };
  error.code = code;
  return error;
}

class FakeFirebaseSdk implements NativeAuthSdk {
  calls: string[] = [];
  apps: unknown[] = [];
  app = { name: 'fake-app' };
  currentUser: NativeAuthSdkUser | null = null;
  listener: ((user: NativeAuthSdkUser | null) => void) | null = null;
  initializeAuthCalls = 0;
  getAuthCalls = 0;
  emulatorUrls: Array<string | undefined> = [];
  nextError: Error | null = null;
  alreadyInitialized = false;
  updateProfileHold: Promise<void> | null = null;
  storageSeen: unknown[] = [];

  getApps(): readonly unknown[] {
    return this.apps;
  }
  getApp(): unknown {
    return this.app;
  }
  initializeApp(config: FirebaseRuntimeConfig): unknown {
    this.calls.push(`initializeApp:${config.projectId}`);
    this.apps.push(this.app);
    return this.app;
  }
  initializeAuth(_app: unknown, deps: { persistence: unknown }): unknown {
    this.initializeAuthCalls += 1;
    this.storageSeen.push(deps.persistence);
    if (this.alreadyInitialized) throw firebaseError('auth/already-initialized');
    return { name: 'fake-auth' };
  }
  getAuth(): unknown {
    this.getAuthCalls += 1;
    return { name: 'fake-auth' };
  }
  getReactNativePersistence(storage: unknown): unknown {
    return { persistenceFor: storage };
  }
  connectAuthEmulator(_auth: unknown, url: string, options?: { disableWarnings?: boolean }): void {
    this.calls.push(`connectAuthEmulator:${url}`);
    this.emulatorUrls.push(url);
    void options;
  }
  async authStateReady(): Promise<void> {
    this.calls.push('authStateReady');
  }
  currentUserOf(): NativeAuthSdkUser | null {
    return this.currentUser;
  }
  onAuthStateChanged(_auth: unknown, next: (user: NativeAuthSdkUser | null) => void): () => void {
    this.calls.push('onAuthStateChanged');
    this.listener = next;
    return () => {
      if (this.listener === next) this.listener = null;
    };
  }
  async signInWithEmailAndPassword(
    _auth: unknown,
    email: string,
    password: string,
  ): Promise<{ user: NativeAuthSdkUser }> {
    if (this.nextError) {
      const error = this.nextError;
      this.nextError = null;
      throw error;
    }
    this.calls.push(`signIn:${email}:${password.length}`);
    this.currentUser = { uid: 'firebase-1', email, displayName: 'Cached Name' };
    this.listener?.(this.currentUser);
    return { user: this.currentUser };
  }
  async createUserWithEmailAndPassword(
    _auth: unknown,
    email: string,
    _password: string,
  ): Promise<{ user: NativeAuthSdkUser }> {
    if (this.nextError) {
      const error = this.nextError;
      this.nextError = null;
      throw error;
    }
    this.calls.push(`createUser:${email}`);
    this.currentUser = { uid: 'firebase-new', email, displayName: null };
    this.listener?.(this.currentUser);
    return { user: this.currentUser };
  }
  async updateProfile(user: NativeAuthSdkUser, profile: { displayName: string }): Promise<void> {
    if (this.updateProfileHold) await this.updateProfileHold;
    this.calls.push(`updateProfile:${profile.displayName}`);
    this.currentUser = { ...user, displayName: profile.displayName };
  }
  async signOut(): Promise<void> {
    if (this.nextError) {
      const error = this.nextError;
      this.nextError = null;
      throw error;
    }
    this.calls.push('signOut');
    this.currentUser = null;
    this.listener?.(null);
  }
  async sendPasswordResetEmail(_auth: unknown, email: string): Promise<void> {
    if (this.nextError) {
      const error = this.nextError;
      this.nextError = null;
      throw error;
    }
    this.calls.push(`resetPassword:${email}`);
  }
}

function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

test('adapter native: kind firebase, google unavailable, currentUser null sebelum init', () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: { name: 'async-storage' },
    loadSdk: async () => sdk,
  });
  assert.equal(adapter.kind, 'firebase');
  assert.equal(adapter.google, 'unavailable');
  assert.equal(adapter.currentUser(), null);
});

test('init idempoten: SDK dimuat sekali, initializeAuth sekali, sesi tersimpan dikembalikan', async () => {
  const sdk = new FakeFirebaseSdk();
  sdk.currentUser = { uid: 'stored-1', email: 'stored@manxtask.test', displayName: 'Stored' };
  let loadCalls = 0;
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: { name: 'async-storage' },
    loadSdk: async () => {
      loadCalls += 1;
      return sdk;
    },
  });

  const first = await adapter.init();
  const second = await adapter.init();
  assert.deepEqual(first, { uid: 'stored-1', email: 'stored@manxtask.test', displayName: 'Stored' });
  assert.deepEqual(second, first);
  assert.equal(loadCalls, 1);
  assert.equal(sdk.initializeAuthCalls, 1);
  assert.equal(sdk.calls.filter((call) => call === 'authStateReady').length, 1);
  assert.equal(sdk.calls.filter((call) => call === 'onAuthStateChanged').length, 1);
  assert.deepEqual(adapter.currentUser(), first);
  assert.deepEqual(sdk.storageSeen, [{ persistenceFor: { name: 'async-storage' } }]);
});

test('init fallback ke getAuth saat auth/already-initialized', async () => {
  const sdk = new FakeFirebaseSdk();
  sdk.alreadyInitialized = true;
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  assert.equal(sdk.initializeAuthCalls, 1);
  assert.equal(sdk.getAuthCalls, 1);
});

test('onChange menerima perubahan sesi dan unsubscribe menghentikan callback', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  const events: Array<string | null> = [];
  const unsubscribe = adapter.onChange((user) => events.push(user?.uid ?? null));
  await adapter.init();
  await adapter.signIn('ani@manxtask.test', 'rahasia123');
  assert.deepEqual(events, ['firebase-1']);
  assert.deepEqual(adapter.currentUser(), {
    uid: 'firebase-1',
    email: 'ani@manxtask.test',
    displayName: 'Cached Name',
  });
  unsubscribe();
  sdk.listener?.(null);
  assert.deepEqual(events, ['firebase-1']);
  assert.equal(adapter.currentUser(), null);
});

test('signIn memangkas email dan memetakan error Firebase ke pesan Indonesia', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  sdk.nextError = firebaseError('auth/invalid-credential');
  await assert.rejects(
    () => adapter.signIn('  ani@manxtask.test  ', 'salah'),
    (error: { code?: string; message?: string }) =>
      error.code === 'auth/invalid-credential' && error.message === 'Email atau kata sandi salah.',
  );
  const user = await adapter.signIn('  ani@manxtask.test  ', 'rahasia123');
  assert.equal(user.email, 'ani@manxtask.test');
  assert.equal(sdk.calls.includes('signIn:ani@manxtask.test:10'), true);
});

test('signUp mengirim displayName dan menunda emit sampai updateProfile selesai', async () => {
  const sdk = new FakeFirebaseSdk();
  let releaseUpdate: () => void = () => {};
  sdk.updateProfileHold = new Promise<void>((resolve) => {
    releaseUpdate = resolve;
  });
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  const events: Array<string | null | undefined> = [];
  adapter.onChange((user) => events.push(user?.displayName));
  const signUpPromise = adapter.signUp('  baru@manxtask.test ', 'rahasia123', '  Rani  ');
  await flush();
  assert.deepEqual(events, []);
  releaseUpdate();
  const created = await signUpPromise;
  await flush();
  assert.deepEqual(created, {
    uid: 'firebase-new',
    email: 'baru@manxtask.test',
    displayName: 'Rani',
  });
  assert.deepEqual(events, ['Rani']);
  assert.equal(sdk.calls.includes('createUser:baru@manxtask.test'), true);
  assert.equal(sdk.calls.includes('updateProfile:Rani'), true);
});

test('signUp tanpa displayName tidak memanggil updateProfile', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  const created = await adapter.signUp('baru@manxtask.test', 'rahasia123');
  assert.equal(created.displayName, null);
  assert.equal(sdk.calls.some((call) => call.startsWith('updateProfile')), false);
});

test('signUp dan resetPassword memetakan error Firebase', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  sdk.nextError = firebaseError('auth/email-already-in-use');
  await assert.rejects(
    () => adapter.signUp('baru@manxtask.test', 'rahasia123'),
    (error: { code?: string; message?: string }) =>
      error.code === 'auth/email-already-in-use' &&
      error.message === 'Email ini sudah terdaftar. Masuk saja.',
  );
  sdk.nextError = firebaseError('auth/network-request-failed');
  await assert.rejects(
    () => adapter.resetPassword('baru@manxtask.test'),
    (error: { code?: string; message?: string }) =>
      error.code === 'auth/network-request-failed' &&
      error.message === 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
  );
});

test('signOut memicu onChange(null) dan error signOut dipetakan', async () => {
  const sdk = new FakeFirebaseSdk();
  sdk.currentUser = { uid: 'stored-1', email: 'stored@manxtask.test', displayName: 'Stored' };
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  const events: Array<string | null> = [];
  adapter.onChange((user) => events.push(user?.uid ?? null));

  await adapter.signOut();
  assert.deepEqual(events, [null]);
  assert.equal(adapter.currentUser(), null);

  sdk.nextError = firebaseError('auth/network-request-failed');
  await assert.rejects(
    () => adapter.signOut(),
    (error: { message?: string }) =>
      error.message === 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
  );
});

test('resetPassword memangkas email dan tidak mengubah sesi', async () => {
  const sdk = new FakeFirebaseSdk();
  sdk.currentUser = { uid: 'stored-1', email: 'stored@manxtask.test', displayName: 'Stored' };
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  await adapter.resetPassword('  ani@manxtask.test ');
  assert.equal(sdk.calls.includes('resetPassword:ani@manxtask.test'), true);
  assert.deepEqual(adapter.currentUser(), {
    uid: 'stored-1',
    email: 'stored@manxtask.test',
    displayName: 'Stored',
  });
});

test('emulator native memakai URL yang diberikan atau default 10.0.2.2:9099', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: true,
    storage: {},
    loadSdk: async () => sdk,
  });
  await adapter.init();
  assert.deepEqual(sdk.emulatorUrls, [DEFAULT_NATIVE_EMULATOR_URL]);
  assert.equal(DEFAULT_NATIVE_EMULATOR_URL, 'http://10.0.2.2:9099');

  const sdkCustom = new FakeFirebaseSdk();
  const adapterCustom = createFirebaseAuthNative({
    config: CONFIG,
    emulator: true,
    emulatorUrl: 'http://127.0.0.1:9099',
    storage: {},
    loadSdk: async () => sdkCustom,
  });
  await adapterCustom.init();
  assert.deepEqual(sdkCustom.emulatorUrls, ['http://127.0.0.1:9099']);
});

test('init gagal dipetakan dan dapat dicoba lagi setelah error hilang', async () => {
  const sdk = new FakeFirebaseSdk();
  let fail = true;
  const loadSdk = async () => {
    if (fail) {
      fail = false;
      throw firebaseError('auth/internal-error');
    }
    return sdk;
  };
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk,
  });
  await assert.rejects(
    () => adapter.init(),
    (error: { code?: string; message?: string }) =>
      error.code === 'auth/internal-error' &&
      error.message === 'Layanan autentikasi sedang bermasalah. Coba lagi beberapa saat lagi.',
  );
  const restored = await adapter.init();
  assert.equal(restored, null);
});

test('tidak ada password atau token yang ditulis ke console', async () => {
  const sdk = new FakeFirebaseSdk();
  const adapter = createFirebaseAuthNative({
    config: CONFIG,
    emulator: false,
    storage: {},
    loadSdk: async () => sdk,
  });
  const captured: unknown[] = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args: unknown[]) => captured.push(args);
  console.warn = (...args: unknown[]) => captured.push(args);
  console.error = (...args: unknown[]) => captured.push(args);
  try {
    await adapter.init();
    await adapter.signIn('ani@manxtask.test', 'rahasia123');
    await adapter.signOut();
    await adapter.signUp('baru@manxtask.test', 'rahasia456', 'Rani');
    await adapter.resetPassword('baru@manxtask.test');
  } finally {
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  }
  assert.deepEqual(captured, []);
});
