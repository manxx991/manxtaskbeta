// Exclusive per-device lock untuk runner E2E ADB.
// Mencegah dua proses automation mengendalikan perangkat yang sama secara bersamaan.
// Hanya memakai modul bawaan Node.js; tidak ada dependency eksternal.
//
// Lock file disimpan di `.scratch/adb-qa/locks/` (gitignored) atau `E2E_LOCK_DIR`.
// Nama file diturunkan dari resolved ADB serial sehingga perangkat berbeda tidak saling blokir.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..', '..');

const EVIDENCE_DIR = process.env.E2E_OUT || path.join(REPO_ROOT, '.scratch', 'adb-qa');
export const DEFAULT_LOCK_DIR = process.env.E2E_LOCK_DIR || path.join(EVIDENCE_DIR, 'locks');

// Grace period untuk file lock yang baru dibuat tetapi belum selesai ditulis metadata-nya.
const WRITE_GRACE_MS = 2500;
const MAX_ACQUIRE_ATTEMPTS = 4;
const UNREADABLE_RETRY_MS = 250;

export class DeviceLockError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'DeviceLockError';
    this.code = details.code || 'DEVICE_LOCKED';
    this.details = details;
  }
}

function sleepSync(ms) {
  const signal = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(signal, 0, 0, ms);
}

export function isProcessAlive(pid) {
  const numeric = Number(pid);
  if (!Number.isInteger(numeric) || numeric <= 0) return false;
  try {
    process.kill(numeric, 0);
    return true;
  } catch (error) {
    // EPERM = proses ada tetapi tidak boleh disinyal; tetap dianggap hidup.
    if (error && error.code === 'EPERM') return true;
    return false;
  }
}

export function lockFilePath(serial, { dir = DEFAULT_LOCK_DIR } = {}) {
  const text = String(serial);
  const safe = text.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60) || 'device';
  const hash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 10);
  return path.join(dir, `${safe}-${hash}.lock`);
}

function readLockFile(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch {
    return null;
  }
}

function fileAgeMs(file) {
  try {
    return Date.now() - fs.statSync(file).mtimeMs;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function createLockHandle(file, payload) {
  let released = false;
  const signalHandlers = new Map();

  const release = () => {
    if (released) return;
    released = true;
    for (const [signal, handler] of signalHandlers) {
      process.removeListener(signal, handler);
    }
    signalHandlers.clear();
    process.removeListener('exit', release);
    try {
      const current = readLockFile(file);
      // Hanya hapus lock milik sendiri; jangan pernah menghapus lock proses lain.
      if (current && current.token === payload.token) {
        fs.unlinkSync(file);
      }
    } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error;
    }
  };

  for (const [signal, exitCode] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ]) {
    const handler = () => {
      try {
        release();
      } finally {
        process.exit(exitCode);
      }
    };
    signalHandlers.set(signal, handler);
    process.once(signal, handler);
  }
  process.once('exit', release);

  return {
    serial: payload.serial,
    path: file,
    token: payload.token,
    pid: payload.pid,
    startedAt: payload.startedAt,
    release,
    get released() {
      return released;
    },
  };
}

/**
 * Ambil exclusive lock untuk `serial`. Melempar DeviceLockError bila lock dipegang
 * proses lain yang masih hidup. Lock stale (pemilik sudah tidak berjalan) dibersihkan
 * secara atomik sebelum mencoba lagi.
 */
export function acquireDeviceLock(
  serial,
  { flow = 'unknown', dir = DEFAULT_LOCK_DIR, command = process.argv.join(' ') } = {},
) {
  fs.mkdirSync(dir, { recursive: true });
  const file = lockFilePath(serial, { dir });
  const payload = {
    serial: String(serial),
    flow,
    pid: process.pid,
    ppid: process.ppid,
    startedAt: new Date().toISOString(),
    hostname: os.hostname(),
    command,
    token: crypto.randomUUID(),
  };

  for (let attempt = 1; attempt <= MAX_ACQUIRE_ATTEMPTS; attempt += 1) {
    try {
      // 'wx' = O_CREAT | O_EXCL: atomic, gagal EEXIST bila file sudah ada.
      const fd = fs.openSync(file, 'wx');
      try {
        fs.writeFileSync(fd, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      return createLockHandle(file, payload);
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;

      let existing = readLockFile(file);
      if (!existing) {
        // File ada tetapi metadata belum terbaca: pemberi lock mungkin baru saja membuatnya.
        let waited = 0;
        while (!existing && waited < WRITE_GRACE_MS) {
          sleepSync(UNREADABLE_RETRY_MS);
          waited += UNREADABLE_RETRY_MS;
          existing = readLockFile(file);
        }
        if (!existing && fileAgeMs(file) < WRITE_GRACE_MS) {
          throw new DeviceLockError(
            `Perangkat ${serial} sedang dikunci oleh proses lain (metadata lock belum selesai ditulis).`,
            { serial: String(serial), lockFile: file, code: 'DEVICE_LOCK_BUSY' },
          );
        }
      }

      if (existing && isProcessAlive(existing.pid)) {
        throw new DeviceLockError(
          `Perangkat ${serial} sedang dipakai oleh proses ${existing.pid} (flow ${existing.flow || 'unknown'}). ` +
            'Tunggu proses tersebut selesai sebelum menjalankan automation lain pada perangkat yang sama.',
          { serial: String(serial), lockFile: file, owner: existing, code: 'DEVICE_LOCKED' },
        );
      }

      // Stale atau rusak: pindahkan atomik lalu hapus. renameSync hanya berhasil untuk satu proses.
      const staleName = `${file}.stale-${process.pid}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      try {
        fs.renameSync(file, staleName);
        try {
          fs.unlinkSync(staleName);
        } catch {
          // abaikan kegagalan cleanup file stale; lock utama sudah bebas.
        }
      } catch (renameError) {
        if (!renameError || renameError.code !== 'ENOENT') throw renameError;
      }
      // Lanjut ke iterasi berikutnya untuk mencoba acquire atomik lagi.
    }
  }

  throw new DeviceLockError(
    `Gagal memperoleh lock untuk perangkat ${serial} setelah ${MAX_ACQUIRE_ATTEMPTS} percobaan.`,
    { serial: String(serial), lockFile: file, code: 'DEVICE_LOCK_BUSY' },
  );
}

/**
 * Jalankan `fn` sambil memegang lock perangkat. Lock selalu dilepas lewat finally.
 */
export async function withDeviceLock(
  serial,
  { flow = 'unknown', dir = DEFAULT_LOCK_DIR, command = process.argv.join(' ') } = {},
  fn,
) {
  const lock = acquireDeviceLock(serial, { flow, dir, command });
  try {
    return await fn(lock);
  } finally {
    lock.release();
  }
}
