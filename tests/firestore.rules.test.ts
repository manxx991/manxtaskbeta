import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, getApps, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';

const config = {
  apiKey: 'fake-api-key',
  authDomain: 'demo-manxtask.firebaseapp.com',
  projectId: 'demo-manxtask',
  appId: '1:000000000000:web:0000000000000000000000',
};

const app = initializeApp(config);
const auth = getAuth(app);
connectAuthEmulator(auth, process.env.FIREBASE_AUTH_EMULATOR_URL ?? 'http://127.0.0.1:9099', {
  disableWarnings: true,
});
const db = getFirestore(app);
connectFirestoreEmulator(
  db,
  process.env.FIRESTORE_EMULATOR_HOST_NAME ?? '127.0.0.1',
  Number(process.env.FIRESTORE_EMULATOR_PORT_NUMBER ?? '8085'),
);

const run = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const password = 'rahasia123';

async function register(suffix: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    `rules-${suffix}-${run}@manxtask.test`,
    password,
  );
  return credential.user;
}

const userA = await register('a');
const userB = await register('b');
const uidA = userA.uid;
const uidB = userB.uid;

const TS = '2026-12-29T00:00:00.000Z';
const base = (uid: string, id: string, extra: Record<string, unknown> = {}) => ({
  id,
  ownerUid: uid,
  createdAt: TS,
  updatedAt: TS,
  version: 1,
  ...extra,
});

async function asUser(user: User, action: () => Promise<void>): Promise<void> {
  await signOut(auth).catch(() => {});
  // signInWithEmailAndPassword diimpor dinamis untuk menjaga daftar import tetap ringkas.
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  await signInWithEmailAndPassword(auth, user.email as string, password);
  await action();
}

async function expectDenied(action: () => Promise<unknown>, label: string): Promise<void> {
  let caught: unknown = null;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `${label}: seharusnya ditolak`);
  const code = String((caught as { code?: string }).code ?? '');
  assert.match(code, /permission-denied/, `${label}: kode error ${code}`);
}

function path(...segments: string[]) {
  return doc(db, ...segments);
}

after(async () => {
  await signOut(auth).catch(() => {});
  for (const instance of getApps()) await deleteApp(instance).catch(() => {});
});

test('rules: user A dapat membuat dan membaca datanya sendiri', async () => {
  await asUser(userA, async () => {
    await setDoc(path('users', uidA), base(uidA, uidA, { displayName: 'A' }));
    await setDoc(path('users', uidA, 'subjects', 'sub-a1'), base(uidA, 'sub-a1', { name: 'Algoritma' }));
    const snapshot = await getDoc(path('users', uidA, 'subjects', 'sub-a1'));
    assert.equal(snapshot.exists(), true);
    assert.equal(snapshot.data()?.name, 'Algoritma');
  });
});

test('rules: user B tidak bisa membaca/menulis data user A', async () => {
  await asUser(userB, async () => {
    await expectDenied(
      () => getDoc(path('users', uidA, 'subjects', 'sub-a1')),
      'B membaca subjek A',
    );
    await expectDenied(
      () => setDoc(path('users', uidA, 'subjects', 'sub-b-hack'), base(uidA, 'sub-b-hack', { name: 'Hack' })),
      'B menulis ke path A',
    );
    await expectDenied(
      () => setDoc(path('users', uidB, 'subjects', 'sub-b-hack'), base(uidA, 'sub-b-hack', { name: 'Hack' })),
      'B menulis ownerUid A di path sendiri',
    );
    await expectDenied(
      () => setDoc(path('users', uidA), base(uidA, uidA, { displayName: 'Hack' })),
      'B menulis profil A',
    );
  });
});

test('rules: field immutable dan id dokumen tidak boleh diubah', async () => {
  await asUser(userA, async () => {
    await expectDenied(
      () => updateDoc(path('users', uidA, 'subjects', 'sub-a1'), { createdAt: '2026-01-01T00:00:00.000Z' }),
      'ubah createdAt',
    );
    await expectDenied(
      () => updateDoc(path('users', uidA, 'subjects', 'sub-a1'), { ownerUid: uidB }),
      'ubah ownerUid',
    );
    await expectDenied(
      () => setDoc(path('users', uidA, 'subjects', 'sub-a1'), base(uidA, 'sub-lain', { name: 'Salah id' })),
      'ganti id dokumen',
    );
    await updateDoc(path('users', uidA, 'subjects', 'sub-a1'), { name: 'Algoritma 2', version: 2 });
    const snapshot = await getDoc(path('users', uidA, 'subjects', 'sub-a1'));
    assert.equal(snapshot.data()?.name, 'Algoritma 2');
    assert.equal(snapshot.data()?.createdAt, TS);
  });
});

test('rules: transaksi valid divalidasi nominal, tipe, dompet, currency, dan kategori milik uid', async () => {
  await asUser(userA, async () => {
    await setDoc(
      path('users', uidA, 'categories', 'cat-a1'),
      base(uidA, 'cat-a1', { name: 'Makan', transactionType: 'expense' }),
    );
    const validTx = base(uidA, 'tx-a1', {
      type: 'expense',
      amountMinor: 50000,
      currencyCode: 'IDR',
      occurredAt: '2026-12-29T01:00:00.000Z',
      categoryId: 'cat-a1',
      paymentType: 'cash',
    });
    await setDoc(path('users', uidA, 'transactions', 'tx-a1'), validTx);
    assert.equal((await getDoc(path('users', uidA, 'transactions', 'tx-a1'))).exists(), true);

    const invalidCases: Array<[string, Record<string, unknown>]> = [
      ['nominal nol', { amountMinor: 0 }],
      ['nominal negatif', { amountMinor: -1 }],
      ['nominal terlalu besar', { amountMinor: 1000000000001 }],
      ['nominal pecahan', { amountMinor: 1.5 }],
      ['nominal string', { amountMinor: '50000' }],
      ['type salah', { type: 'transfer' }],
      ['paymentType salah', { paymentType: 'wallet' }],
      ['currency salah', { currencyCode: 'USD' }],
      ['kategori tidak ada', { categoryId: 'cat-tidak-ada' }],
    ];
    for (const [label, patch] of invalidCases) {
      await expectDenied(
        () =>
          setDoc(
            path('users', uidA, 'transactions', `tx-invalid-${label.replace(/\s+/g, '-')}`),
            { ...validTx, id: `tx-invalid-${label.replace(/\s+/g, '-')}`, ...patch },
          ),
        `transaksi ${label}`,
      );
    }
  });
});

test('rules: kategori milik akun lain tidak bisa dipakai sebagai referensi transaksi', async () => {
  await asUser(userB, async () => {
    await setDoc(
      path('users', uidB, 'categories', 'cat-b1'),
      base(uidB, 'cat-b1', { name: 'Makan B', transactionType: 'expense' }),
    );
  });
  await asUser(userA, async () => {
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'transactions', 'tx-ref-b'),
          base(uidA, 'tx-ref-b', {
            type: 'expense',
            amountMinor: 10000,
            currencyCode: 'IDR',
            occurredAt: TS,
            categoryId: 'cat-b1',
            paymentType: 'cash',
          }),
        ),
      'transaksi A memakai kategori B',
    );
  });
});

test('rules: referensi subjectId pada tugas dan jadwal harus milik uid yang sama', async () => {
  await asUser(userA, async () => {
    await setDoc(
      path('users', uidA, 'tasks', 'task-valid'),
      base(uidA, 'task-valid', {
        title: 'Tugas valid',
        dueAt: TS,
        priority: 'sedang',
        status: 'belum',
        subjectId: 'sub-a1',
      }),
    );
    await setDoc(
      path('users', uidA, 'tasks', 'task-no-subject'),
      base(uidA, 'task-no-subject', {
        title: 'Tanpa pelajaran',
        dueAt: TS,
        priority: 'sedang',
        status: 'belum',
      }),
    );
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'tasks', 'task-bad-subject'),
          base(uidA, 'task-bad-subject', {
            title: 'Tugas salah',
            dueAt: TS,
            priority: 'sedang',
            status: 'belum',
            subjectId: 'sub-tidak-ada',
          }),
        ),
      'tugas dengan subjectId tidak ada',
    );
    await setDoc(
      path('users', uidA, 'classes', 'class-valid'),
      base(uidA, 'class-valid', {
        subjectId: 'sub-a1',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
      }),
    );
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'classes', 'class-bad'),
          base(uidA, 'class-bad', {
            subjectId: 'sub-tidak-ada',
            weekday: 1,
            startLocalTime: '08:00',
            endLocalTime: '09:40',
          }),
        ),
      'jadwal dengan subjectId tidak ada',
    );
  });
});

test('rules: anggaran, transfer, dan wallet setup divalidasi', async () => {
  await asUser(userA, async () => {
    await setDoc(
      path('users', uidA, 'budgets', 'bud-valid'),
      base(uidA, 'bud-valid', {
        periodYearMonth: '2026-12',
        limitMinor: 500000,
        currencyCode: 'IDR',
      }),
    );
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'budgets', 'bud-bad-period'),
          base(uidA, 'bud-bad-period', {
            periodYearMonth: '2026-13',
            limitMinor: 500000,
            currencyCode: 'IDR',
          }),
        ),
      'budget periode invalid',
    );
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'budgets', 'bud-bad-limit'),
          base(uidA, 'bud-bad-limit', {
            periodYearMonth: '2026-12',
            limitMinor: 0,
            currencyCode: 'IDR',
          }),
        ),
      'budget limit nol',
    );

    await setDoc(
      path('users', uidA, 'transfers', 'tr-valid'),
      base(uidA, 'tr-valid', {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 10000,
        occurredAt: TS,
      }),
    );
    await expectDenied(
      () =>
        setDoc(
          path('users', uidA, 'transfers', 'tr-same'),
          base(uidA, 'tr-same', {
            fromWallet: 'cash',
            toWallet: 'cash',
            amountMinor: 10000,
            occurredAt: TS,
          }),
        ),
      'transfer dompet sama',
    );

    await setDoc(path('users', uidA, 'meta', 'walletSetupsByOwner'), {
      ownerUid: uidA,
      data: { openingCash: 100000, openingCashless: 50000 },
      version: 1,
    });
    await expectDenied(
      () =>
        setDoc(path('users', uidA, 'meta', 'walletSetupsByOwner'), {
          ownerUid: uidA,
          data: { openingCash: -1, openingCashless: 0 },
          version: 2,
        }),
      'wallet setup negatif',
    );
  });
});

test('rules: field sensitif password/token ditolak', async () => {
  await asUser(userA, async () => {
    for (const field of ['password', 'token', 'refreshToken']) {
      await expectDenied(
        () =>
          setDoc(
            path('users', uidA, 'subjects', `sub-sensitive-${field}`),
            base(uidA, `sub-sensitive-${field}`, { name: 'Sensitif', [field]: 'rahasia' }),
          ),
        `field ${field}`,
      );
    }
    await expectDenied(
      () => setDoc(path('users', uidA), base(uidA, uidA, { password: 'rahasia' })),
      'profil dengan password',
    );
  });
});

test('rules: _operations hanya bisa dibuat pemilik, tidak bisa diubah/dihapus, dan terisolasi per uid', async () => {
  await asUser(userA, async () => {
    await setDoc(path('users', uidA, '_operations', 'op-1'), {
      operationId: 'op-1',
      ownerUid: uidA,
      entityType: 'task',
      entityId: 'task-1',
      accepted: true,
      serverVersion: 1,
    });
    await expectDenied(
      () =>
        setDoc(path('users', uidA, '_operations', 'op-1'), {
          operationId: 'op-1',
          ownerUid: uidA,
          entityType: 'task',
          entityId: 'task-1',
          accepted: false,
        }),
      'update receipt',
    );
  });
  await asUser(userB, async () => {
    await expectDenied(
      () => getDoc(path('users', uidA, '_operations', 'op-1')),
      'B membaca receipt A',
    );
    await expectDenied(
      () =>
        setDoc(path('users', uidA, '_operations', 'op-b'), {
          operationId: 'op-b',
          ownerUid: uidA,
          entityType: 'task',
          entityId: 'task-1',
          accepted: true,
        }),
      'B menulis receipt A',
    );
  });
});

test('rules: _devices hanya metadata pemilik dan menolak field DeviceState', async () => {
  await asUser(userA, async () => {
    await setDoc(path('users', uidA, '_devices', 'device-1'), {
      ownerUid: uidA,
      label: 'HP A',
    });
    await expectDenied(
      () =>
        setDoc(path('users', uidA, '_devices', 'device-2'), {
          ownerUid: uidA,
          lastSyncAt: TS,
        }),
      '_devices dengan lastSyncAt',
    );
    await expectDenied(
      () =>
        setDoc(path('users', uidA, '_devices', 'device-3'), {
          ownerUid: uidA,
          initialDownloadState: 'complete',
        }),
      '_devices dengan initialDownloadState',
    );
  });
  await asUser(userB, async () => {
    await expectDenied(
      () => getDoc(path('users', uidA, '_devices', 'device-1')),
      'B membaca _devices A',
    );
    await expectDenied(
      () => setDoc(path('users', uidA, '_devices', 'device-b'), { ownerUid: uidB }),
      'B menulis _devices A',
    );
  });
});

test('rules: path tidak dikenal ditolak untuk semua user', async () => {
  await asUser(userA, async () => {
    await expectDenied(
      () => setDoc(path('users', uidA, 'unknown', 'doc-1'), { ownerUid: uidA }),
      'koleksi unknown di bawah users/{uid}',
    );
    await expectDenied(() => setDoc(path('foo', 'bar'), { ownerUid: uidA }), 'path top-level foo/bar');
  });
});

test('rules: query koleksi hanya mengembalikan dokumen milik sendiri', async () => {
  await asUser(userB, async () => {
    const snapshot = await getDocs(collection(db, 'users', uidB, 'subjects'));
    assert.equal(snapshot.docs.length, 0);
  });
});
