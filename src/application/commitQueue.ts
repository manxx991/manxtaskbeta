import { NO_ACCOUNT_ERROR, planCommit, STORAGE_ERROR, type CommitResult, type Mutate } from '../core/commit';
import type { AppState } from '../core/types';

export const BLOCKED_ERROR = 'Data lama tidak terbaca sehingga penyimpanan ditahan. Unduh cadangan lalu mulai dari data kosong.';
export const SESSION_CHANGED_ERROR = 'Sesi akun berubah. Perubahan ini tidak disimpan.';
export const SYNC_WRITE_ERROR = 'Perubahan sinkronisasi dibatalkan: data tidak dapat dihitung.';

export interface CommitQueueOptions {
  raw: AppState;
  blocked?: boolean;
  /**
   * Penulisan atomik (data bisnis + antrean pending sekaligus).
   * Promise yang reject dianggap gagal tulis, bukan sukses.
   */
  save: (state: AppState) => Promise<boolean>;
  now?: () => string;
  nextId?: () => string;
  /** Sumber ID perangkat opsional untuk audit operasi sinkronisasi. */
  deviceId?: () => string | undefined;
}

export interface RetryOutcome {
  result: CommitResult;
  outcome: 'saved' | 'failed';
}

export interface ApplyStateResult {
  ok: boolean;
  state: AppState;
  error?: string;
}

/**
 * Antrean commit serial untuk satu perangkat.
 *
 * Jaminan:
 * - Satu penulisan berjalan pada satu waktu; commit berikutnya menghitung kandidat dari
 *   state committed terbaru (tidak menimpa perubahan yang lebih baru).
 * - Setiap permintaan terikat pada UID dan generation sesi saat diminta. Bila sesi berubah
 *   sebelum giliran tiba, permintaan ditolak dan tidak ditulis.
 * - State committed hanya berubah setelah `save` menghasilkan true.
 * - Retry memakai command intent yang sama dan direncanakan ulang terhadap state terbaru
 *   (termasuk validasi saldo transfer).
 */
export class CommitQueue {
  private raw: AppState;
  private blocked: boolean;
  private readonly save: (state: AppState) => Promise<boolean>;
  private readonly now?: () => string;
  private readonly nextId?: () => string;
  private readonly deviceId?: () => string | undefined;
  private uid: string | null = null;
  private generation = 0;
  private chain: Promise<void> = Promise.resolve();
  private queued = 0;
  private pendingRetry: { mutate: Mutate; uid: string; generation: number } | null = null;
  private lastError: string | null = null;

  constructor(options: CommitQueueOptions) {
    this.raw = options.raw;
    this.blocked = options.blocked ?? false;
    this.save = options.save;
    this.now = options.now;
    this.nextId = options.nextId;
    this.deviceId = options.deviceId;
  }

  getRaw(): AppState {
    return this.raw;
  }

  getLastError(): string | null {
    return this.lastError;
  }

  isBlocked(): boolean {
    return this.blocked;
  }

  /** True bila commit terakhir yang gagal ditulis masih menunggu retry pada state terbaru. */
  hasPendingRetry(): boolean {
    return this.pendingRetry !== null;
  }

  isBusy(): boolean {
    return this.queued > 0;
  }

  getSessionUid(): string | null {
    return this.uid;
  }

  /** Dipanggil setiap auth berubah. Generation naik agar permintaan sesi lama ditolak. */
  setSession(uid: string | null): void {
    if (uid === this.uid) return;
    this.uid = uid;
    this.generation += 1;
    this.pendingRetry = null;
    this.lastError = null;
  }

  clearError(): void {
    this.lastError = null;
  }

  /** Mengganti state setelah data rusak selain sudah dipindahkan ke cadangan. */
  replaceState(next: AppState): void {
    this.raw = next;
    this.blocked = false;
    this.pendingRetry = null;
    this.lastError = null;
  }

  commit(mutate: Mutate): Promise<CommitResult> {
    return this.enqueue(mutate, false);
  }

  /** Coba lagi commit terakhir yang gagal ditulis, direncanakan ulang pada state terbaru. */
  retry(): Promise<RetryOutcome> {
    const pending = this.pendingRetry;
    if (!pending) {
      const result: CommitResult = { ok: false, state: this.raw, error: this.lastError ?? undefined, appended: 0 };
      return Promise.resolve({ result, outcome: 'failed' });
    }
    if (pending.uid !== this.uid || pending.generation !== this.generation) {
      this.pendingRetry = null;
      this.lastError = null;
      const result: CommitResult = { ok: false, state: this.raw, error: SESSION_CHANGED_ERROR, appended: 0 };
      return Promise.resolve({ result, outcome: 'failed' });
    }
    return this.enqueue(pending.mutate, true).then((result) => ({
      result,
      outcome: result.ok ? 'saved' : 'failed',
    }));
  }

  private enqueue(mutate: Mutate, isRetry: boolean): Promise<CommitResult> {
    const requestedUid = this.uid;
    const requestedGeneration = this.generation;
    this.queued += 1;

    const job = this.chain.then(async (): Promise<CommitResult> => {
      try {
        if (this.blocked) {
          this.lastError = BLOCKED_ERROR;
          return { ok: false, state: this.raw, error: BLOCKED_ERROR, appended: 0 };
        }
        if (!requestedUid) {
          this.lastError = NO_ACCOUNT_ERROR;
          return { ok: false, state: this.raw, error: NO_ACCOUNT_ERROR, appended: 0 };
        }
        if (requestedUid !== this.uid || requestedGeneration !== this.generation) {
          this.lastError = SESSION_CHANGED_ERROR;
          return { ok: false, state: this.raw, error: SESSION_CHANGED_ERROR, appended: 0 };
        }

        const base = this.raw;
        const plan = planCommit(base, mutate, {
          uid: requestedUid,
          now: this.now,
          nextId: this.nextId,
          deviceId: this.deviceId?.(),
        });
        if (!plan.ok) {
          this.lastError = plan.error ?? null;
          this.pendingRetry = null;
          return { ok: false, state: base, error: plan.error, appended: 0 };
        }
        if (!plan.candidate) {
          this.lastError = null;
          return { ok: true, state: base, appended: 0 };
        }

        let saved = false;
        try {
          saved = await this.save(plan.candidate);
        } catch {
          saved = false;
        }
        if (!saved) {
          this.pendingRetry = { mutate, uid: requestedUid, generation: requestedGeneration };
          this.lastError = STORAGE_ERROR;
          return { ok: false, state: base, error: STORAGE_ERROR, appended: 0, candidate: plan.candidate };
        }

        this.raw = plan.candidate;
        this.lastError = null;
        if (isRetry) this.pendingRetry = null;
        return { ok: true, state: plan.candidate, appended: plan.appended };
      } finally {
        this.queued -= 1;
      }
    });

    this.chain = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  }

  /**
   * Menulis ulang state tanpa membuat operasi pending baru (dipakai sync worker untuk ack,
   * pull merge, konflik, dan pruning). Tetap serial dengan commit UI dan tunduk pada
   * uid/generation sesi yang sama.
   */
  applyState(mutate: (state: AppState) => AppState): Promise<ApplyStateResult> {
    const requestedUid = this.uid;
    const requestedGeneration = this.generation;
    this.queued += 1;

    const job = this.chain.then(async (): Promise<ApplyStateResult> => {
      try {
        if (this.blocked) {
          this.lastError = BLOCKED_ERROR;
          return { ok: false, state: this.raw, error: BLOCKED_ERROR };
        }
        if (!requestedUid) {
          this.lastError = NO_ACCOUNT_ERROR;
          return { ok: false, state: this.raw, error: NO_ACCOUNT_ERROR };
        }
        if (requestedUid !== this.uid || requestedGeneration !== this.generation) {
          return { ok: false, state: this.raw, error: SESSION_CHANGED_ERROR };
        }

        const base = this.raw;
        let next: AppState;
        try {
          next = mutate(base);
        } catch {
          return { ok: false, state: base, error: SYNC_WRITE_ERROR };
        }
        if (next === base) return { ok: true, state: base };

        let saved = false;
        try {
          saved = await this.save(next);
        } catch {
          saved = false;
        }
        if (!saved) {
          this.lastError = STORAGE_ERROR;
          return { ok: false, state: base, error: STORAGE_ERROR };
        }

        this.raw = next;
        this.lastError = null;
        return { ok: true, state: next };
      } finally {
        this.queued -= 1;
      }
    });

    this.chain = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  }
}
