// Targeted tests untuk exclusive per-device lock runner E2E.
// Jalankan: node --test mobile/e2e/tests/deviceLock.test.mjs

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import {
  DeviceLockError,
  acquireDeviceLock,
  isProcessAlive,
  lockFilePath,
  withDeviceLock,
} from '../adb/deviceLock.mjs';

const TEST_ROOT = path.resolve(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '.scratch',
  'adb-qa',
  'locks-test',
  `run-${process.pid}-${Date.now()}`,
);

const SERIAL_A = '127.0.0.1:16384';
const SERIAL_B = '127.0.0.1:16385';

function lockDir(name) {
  const dir = path.join(TEST_ROOT, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanup(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // abaikan
  }
}

function deadPid() {
  const result = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
  if (!result.pid) throw new Error('Tidak dapat memperoleh PID proses anak');
  if (isProcessAlive(result.pid)) throw new Error('PID proses anak masih hidup');
  return result.pid;
}

test('1. runner pertama memperoleh lock', () => {
  const dir = lockDir('first');
  try {
    const lock = acquireDeviceLock(SERIAL_A, { flow: 'test-first', dir });
    const file = lockFilePath(SERIAL_A, { dir });
    assert.equal(lock.path, file);
    assert.ok(fs.existsSync(file), 'lock file harus ada');
    const content = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(content.serial, SERIAL_A);
    assert.equal(content.pid, process.pid);
    assert.equal(content.flow, 'test-first');
    assert.ok(content.token);
    lock.release();
    assert.equal(fs.existsSync(file), false, 'lock file terhapus setelah release');
  } finally {
    cleanup(dir);
  }
});

test('2. runner kedua pada device yang sama ditolak', () => {
  const dir = lockDir('second');
  try {
    const first = acquireDeviceLock(SERIAL_A, { flow: 'test-first', dir });
    const file = lockFilePath(SERIAL_A, { dir });
    assert.throws(
      () => acquireDeviceLock(SERIAL_A, { flow: 'test-second', dir }),
      (error) => {
        assert.ok(error instanceof DeviceLockError);
        assert.equal(error.code, 'DEVICE_LOCKED');
        assert.equal(error.details.owner.pid, process.pid);
        return true;
      },
    );
    assert.ok(fs.existsSync(file), 'lock milik runner pertama tidak boleh dihapus');
    const content = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(content.token, first.token);
    first.release();
  } finally {
    cleanup(dir);
  }
});

test('3. device berbeda tidak saling memblokir', () => {
  const dir = lockDir('different-devices');
  try {
    const lockA = acquireDeviceLock(SERIAL_A, { flow: 'test-a', dir });
    const lockB = acquireDeviceLock(SERIAL_B, { flow: 'test-b', dir });
    assert.notEqual(lockA.path, lockB.path);
    assert.ok(fs.existsSync(lockA.path));
    assert.ok(fs.existsSync(lockB.path));
    lockA.release();
    assert.equal(fs.existsSync(lockA.path), false);
    assert.equal(fs.existsSync(lockB.path), true, 'release A tidak mempengaruhi B');
    lockB.release();
  } finally {
    cleanup(dir);
  }
});

test('4. lock dilepas setelah normal completion', async () => {
  const dir = lockDir('normal-completion');
  try {
    const file = lockFilePath(SERIAL_A, { dir });
    const result = await withDeviceLock(SERIAL_A, { flow: 'test-normal', dir }, async () => {
      assert.ok(fs.existsSync(file), 'lock harus dipegang selama fn berjalan');
      return 'ok';
    });
    assert.equal(result, 'ok');
    assert.equal(fs.existsSync(file), false, 'lock harus dilepas lewat finally');
  } finally {
    cleanup(dir);
  }
});

test('5. lock dilepas setelah exception', async () => {
  const dir = lockDir('exception');
  try {
    const file = lockFilePath(SERIAL_A, { dir });
    await assert.rejects(
      withDeviceLock(SERIAL_A, { flow: 'test-error', dir }, async () => {
        assert.ok(fs.existsSync(file), 'lock harus dipegang sebelum exception');
        throw new Error('boom');
      }),
      /boom/,
    );
    assert.equal(fs.existsSync(file), false, 'lock harus dilepas walau fn melempar error');
  } finally {
    cleanup(dir);
  }
});

test('6. stale lock ditangani secara aman', () => {
  const dir = lockDir('stale');
  try {
    const file = lockFilePath(SERIAL_A, { dir });
    const stalePid = deadPid();
    fs.writeFileSync(
      file,
      JSON.stringify({
        serial: SERIAL_A,
        flow: 'stale-owner',
        pid: stalePid,
        startedAt: new Date(Date.now() - 60000).toISOString(),
        token: 'stale-token',
      }),
      'utf8',
    );
    const lock = acquireDeviceLock(SERIAL_A, { flow: 'test-stale', dir });
    const content = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(content.pid, process.pid);
    assert.equal(content.flow, 'test-stale');
    assert.notEqual(content.token, 'stale-token');
    lock.release();
    assert.equal(fs.existsSync(file), false);
  } finally {
    cleanup(dir);
  }
});

test('7. lock milik proses aktif tidak dihapus saat pemeriksaan stale', async () => {
  const dir = lockDir('active-other-process');
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], {
    stdio: 'ignore',
    windowsHide: true,
  });
  try {
    const file = lockFilePath(SERIAL_A, { dir });
    assert.ok(isProcessAlive(child.pid), 'proses anak harus hidup');
    const original = {
      serial: SERIAL_A,
      flow: 'other-process',
      pid: child.pid,
      startedAt: new Date().toISOString(),
      token: 'active-token',
    };
    fs.writeFileSync(file, JSON.stringify(original), 'utf8');
    assert.throws(
      () => acquireDeviceLock(SERIAL_A, { flow: 'test-active', dir }),
      (error) => error instanceof DeviceLockError && error.code === 'DEVICE_LOCKED',
    );
    const content = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(content.token, 'active-token');
    assert.equal(content.pid, child.pid);
  } finally {
    child.kill();
    cleanup(dir);
  }
});
