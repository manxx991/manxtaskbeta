import type { IdGenerator } from '@manxtask/application/ports';
import { CommitQueue } from '@manxtask/application/commitQueue';
import { scopeState } from '@manxtask/core/access';
import { guardOwnership, planCommit } from '@manxtask/core/commit';
import { DomainRuleError } from '@manxtask/core/errors';
import { balanceOf, walletBalances } from '@manxtask/core/finance';
import {
  dayName,
  formatDateShort,
  formatRupiah,
  formatTime,
  localDateKey,
} from '@manxtask/core/format';
import { parseAmount } from '@manxtask/core/money';
import { nextClass } from '@manxtask/core/study';
import { resolveTheme, themeColors, typography, spacing, radius, componentSize, elevation } from '@manxtask/core/theme/tokens';
import { emptyState, type AppState } from '@manxtask/core/types';
import { createTask } from '@manxtask/core/commands/taskCommands';
import { saveOpeningBalance, transferWallet } from '@manxtask/core/commands/walletCommands';

export type SmokeStatus = 'PASS' | 'FAIL';

export interface SmokeCheck {
  id: string;
  label: string;
  status: SmokeStatus;
  detail: string;
}

export interface RuntimeFacts {
  isHermes: boolean;
  hermesVersion: string | null;
  timezone: string;
  hasIntlNumberFormat: boolean;
  hasIntlDateTimeFormat: boolean;
  hasCryptoRandomUUID: boolean;
  maxSafeInteger: number;
  hasStructuredClone: boolean;
  hasPromise: boolean;
  localeSample: string;
}

export interface SmokeResult {
  checks: SmokeCheck[];
  passCount: number;
  failCount: number;
  finishedAt: string;
  facts: RuntimeFacts;
}

type HermesGlobal = typeof globalThis & {
  HermesInternal?: { getRuntimeProperties?: () => Record<string, string> };
};

function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function collectRuntimeFacts(): RuntimeFacts {
  const g = globalThis as HermesGlobal;
  const props = g.HermesInternal?.getRuntimeProperties?.();
  const versionKey = props ? Object.keys(props).find((key) => /version/i.test(key)) : undefined;
  return {
    isHermes: typeof g.HermesInternal !== 'undefined',
    hermesVersion: versionKey && props ? props[versionKey] : null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    hasIntlNumberFormat: typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function',
    hasIntlDateTimeFormat: typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function',
    hasCryptoRandomUUID:
      typeof (globalThis as { crypto?: { randomUUID?: unknown } }).crypto?.randomUUID === 'function',
    maxSafeInteger: Number.MAX_SAFE_INTEGER,
    hasStructuredClone: typeof structuredClone === 'function',
    hasPromise: typeof Promise === 'function',
    localeSample: new Intl.NumberFormat('id-ID').format(1234567),
  };
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function runCoreSmoke(idGenerator: IdGenerator, activeTheme: string): Promise<SmokeResult> {
  const checks: SmokeCheck[] = [];
  const add = async (id: string, label: string, runCheck: () => string | Promise<string>) => {
    try {
      const detail = await runCheck();
      checks.push({ id, label, status: 'PASS', detail });
    } catch (error) {
      checks.push({
        id,
        label,
        status: 'FAIL',
        detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      });
    }
  };

  const uidA = 'smoke-account-a';
  const uidB = 'smoke-account-b';
  const now = '2026-12-24T10:00:00.000Z';
  const planDeps = { uid: uidA, now: () => now, nextId: () => idGenerator.next() };
  let committed: AppState = emptyState;
  let taskId = '';

  await add('id-generation', 'Pembuatan entity ID (UUID v4 dari IdGenerator native)', () => {
    const ids = [idGenerator.next(), idGenerator.next(), idGenerator.next()];
    expect(ids.every((id) => UUID_V4.test(id)), `Bukan UUID v4: ${ids.join(', ')}`);
    expect(new Set(ids).size === 3, 'ID yang dihasilkan tidak unik');
    return `3 UUID v4 unik, contoh ${ids[0]}`;
  });

  await add('task-command', 'Membuat tugas melalui command builder + planCommit', () => {
    taskId = idGenerator.next();
    const plan = planCommit(
      committed,
      (state) =>
        createTask(
          state,
          uidA,
          taskId,
          { title: 'Latihan smoke', dueAt: '2026-12-25T10:00:00.000Z', priority: 'sedang' },
          now,
        ),
      planDeps,
    );
    expect(plan.ok && plan.candidate, `planCommit gagal: ${plan.error ?? 'tanpa kandidat'}`);
    expect(plan.appended === 1, `operasi pending ${plan.appended}, harusnya 1`);
    committed = plan.candidate;
    const task = committed.tasks.find((row) => row.id === taskId);
    expect(task?.title === 'Latihan smoke' && task.status === 'belum', 'Tugas tidak ada di kandidat');
    return `id ${taskId}, 1 operasi pending task:create`;
  });

  await add('money-validation', 'Validasi nominal (parseAmount)', () => {
    const good = parseAmount('50000');
    expect(good.ok && good.value === 50000, '50000 harus valid');
    const neg = parseAmount('-5000');
    const negError = neg.ok ? 'tidak ditolak' : neg.error;
    expect(!neg.ok, 'Nominal negatif harus ditolak');
    const dec = parseAmount('12.5');
    const decError = dec.ok ? 'tidak ditolak' : dec.error;
    expect(!dec.ok, 'Nominal desimal harus ditolak');
    const zero = parseAmount('0');
    expect(!zero.ok, 'Nol harus ditolak');
    return `50000 valid; -5000 ditolak (${negError}); 12.5 ditolak (${decError}); 0 ditolak`;
  });

  await add('opening-balances', 'Saldo awal Cash dan Cashless (saveOpeningBalance)', () => {
    const plan = planCommit(
      committed,
      (state) => saveOpeningBalance(state, uidA, { openingCash: 250000, openingCashless: 600000 }),
      planDeps,
    );
    expect(plan.ok && plan.candidate, `planCommit gagal: ${plan.error ?? 'tanpa kandidat'}`);
    committed = plan.candidate;
    const wallets = walletBalances(committed, uidA);
    expect(wallets.cash === 250000, `Cash ${wallets.cash}, harusnya 250000`);
    expect(wallets.cashless === 600000, `Cashless ${wallets.cashless}, harusnya 600000`);
    expect(balanceOf(committed, uidA) === 850000, `Total ${balanceOf(committed, uidA)}, harusnya 850000`);
    return `Cash ${formatRupiah(wallets.cash)}, Cashless ${formatRupiah(wallets.cashless)}, total ${formatRupiah(balanceOf(committed, uidA))}`;
  });

  await add('internal-transfer', 'Transfer internal + invariant total saldo', () => {
    const beforeTotal = balanceOf(committed, uidA);
    const transferId = idGenerator.next();
    const plan = planCommit(
      committed,
      (state) =>
        transferWallet(
          state,
          uidA,
          transferId,
          { fromWallet: 'cash', toWallet: 'cashless', amountMinor: 100000, occurredAt: now },
          now,
        ),
      planDeps,
    );
    expect(plan.ok && plan.candidate, `Transfer gagal: ${plan.error ?? 'tanpa kandidat'}`);
    committed = plan.candidate;
    const wallets = walletBalances(committed, uidA);
    expect(wallets.cash === 150000 && wallets.cashless === 700000, `Saldo salah: ${wallets.cash}/${wallets.cashless}`);
    const afterTotal = balanceOf(committed, uidA);
    expect(afterTotal === beforeTotal, `Total berubah ${beforeTotal} -> ${afterTotal}`);
    return `Cash ${formatRupiah(wallets.cash)}, Cashless ${formatRupiah(wallets.cashless)}, total tetap ${formatRupiah(afterTotal)}`;
  });

  await add('transfer-validation', 'Transfer melebihi saldo ditolak DomainRuleError', () => {
    const plan = planCommit(
      committed,
      (state) =>
        transferWallet(
          state,
          uidA,
          idGenerator.next(),
          { fromWallet: 'cash', toWallet: 'cashless', amountMinor: 1_000_000, occurredAt: now },
          now,
        ),
      planDeps,
    );
    expect(!plan.ok, 'Transfer melebihi saldo harus ditolak');
    expect((plan.error ?? '').includes('tidak cukup'), `Pesan tidak sesuai: ${plan.error}`);
    return plan.error ?? '';
  });

  await add('ownership-isolation', 'Ownership isolation (scopeState + guardOwnership)', () => {
    const scopedB = scopeState(committed, uidB);
    expect(scopedB.tasks.length === 0, `Akun B melihat ${scopedB.tasks.length} tugas`);
    expect(scopedB.users.length === 0 && scopedB.syncQueue.length === 0, 'scope B masih membawa data A');
    expect(guardOwnership(committed, committed, uidB) === null, 'guardOwnership menolak state bersih');
    const cross = planCommit(
      committed,
      (state) => ({
        ...state,
        tasks: state.tasks.map((row) =>
          row.id === taskId ? { ...row, title: 'Dicoba diubah akun B' } : row,
        ),
      }),
      { ...planDeps, uid: uidB },
    );
    expect(!cross.ok, 'Akun B berhasil mengubah tugas A');
    return `Akun B: 0 tugas, 0 user, 0 antrean; commit silang ditolak (${cross.error})`;
  });

  await add('commit-queue', 'CommitQueue serial + retry dengan storage memory', async () => {
    let savedCount = 0;
    const savedStates: AppState[] = [];
    let failNext = true;
    const queue = new CommitQueue({
      raw: JSON.parse(JSON.stringify(emptyState)) as AppState,
      save: async (next) => {
        if (failNext) {
          failNext = false;
          return false;
        }
        savedCount += 1;
        savedStates.push(next);
        return true;
      },
      nextId: () => idGenerator.next(),
      now: () => now,
    });
    queue.setSession(uidA);

    const firstPlan = await queue.commit((state) =>
      createTask(
        state,
        uidA,
        idGenerator.next(),
        { title: 'Antrean 1', dueAt: '2026-12-25T10:00:00.000Z', priority: 'rendah' },
        now,
      ),
    );
    expect(!firstPlan.ok, 'Penyimpanan gagal pertama harus menghasilkan ok:false');
    const retried = await queue.retry();
    expect(retried.outcome === 'saved', `Retry gagal: ${retried.result.error ?? 'tanpa pesan'}`);
    const secondPlan = await queue.commit((state) =>
      createTask(
        state,
        uidA,
        idGenerator.next(),
        { title: 'Antrean 2', dueAt: '2026-12-26T10:00:00.000Z', priority: 'tinggi' },
        now,
      ),
    );
    expect(secondPlan.ok, `Commit kedua gagal: ${secondPlan.error ?? 'tanpa pesan'}`);
    const finalState = queue.getRaw();
    expect(finalState.tasks.length === 2, `Tugas tersimpan ${finalState.tasks.length}`);
    expect(finalState.syncQueue.length === 2, `Operasi pending ${finalState.syncQueue.length}`);
    expect(
      savedCount === 2 && savedStates.length === 2 && savedStates[1].tasks.length === 2,
      'Jumlah save berhasil tidak sesuai',
    );
    return `gagal -> retry -> 2 commit serial; ${finalState.tasks.length} tugas, ${finalState.syncQueue.length} operasi pending, ${savedCount} save berhasil`;
  });

  await add('format-rupiah', 'Format Rupiah tanpa desimal', () => {
    const plain = formatRupiah(1234567);
    const negative = formatRupiah(-25000);
    const zero = formatRupiah(0);
    expect(plain === 'Rp1.234.567', `1234567 -> ${plain}`);
    expect(negative === '-Rp25.000', `-25000 -> ${negative}`);
    expect(zero === 'Rp0', `0 -> ${zero}`);
    expect(!plain.includes(','), `Ada pemisah desimal koma: ${plain}`);
    return `${plain} | ${negative} | ${zero}`;
  });

  await add('format-date-time', 'Format tanggal Indonesia, jam 24 jam, locale id-ID', () => {
    const fixed = new Date(2026, 11, 24, 19, 5, 0);
    const day = dayName(fixed);
    const dateShort = formatDateShort(fixed.toISOString());
    const time = formatTime(fixed);
    const dateKey = localDateKey(fixed);
    const jakartaMonth = new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      timeZone: 'Asia/Jakarta',
    }).format(new Date('2026-12-24T00:00:00Z'));
    expect(day === 'Kamis', `Hari ${day}, harusnya Kamis`);
    expect(dateShort === '24 Des 2026', `Tanggal ${dateShort}`);
    expect(time === '19.05', `Jam ${time}, harusnya 19.05 (24 jam)`);
    expect(dateKey === '2026-12-24', `localDateKey ${dateKey}`);
    expect(jakartaMonth === 'Desember', `Bulan Asia/Jakarta ${jakartaMonth}`);
    return `${day}, ${dateShort}, ${time}, ${dateKey}, ${jakartaMonth}`;
  });

  await add('schedule-cross-date', 'nextClass lintas tanggal (Minggu malam -> kelas Senin)', () => {
    const scheduleState: AppState = {
      ...emptyState,
      classes: [
        {
          id: 'smoke-class',
          ownerUid: uidA,
          createdAt: now,
          updatedAt: now,
          subjectId: 'smoke-subject',
          weekday: 1,
          startLocalTime: '08:00',
          endLocalTime: '09:40',
        },
      ],
    };
    const sundayNight = new Date(2026, 11, 27, 23, 0, 0);
    const next = nextClass(scheduleState, sundayNight);
    expect(next?.id === 'smoke-class', `nextClass mengembalikan ${next?.id ?? 'undefined'}`);
    return `Dari ${dayName(sundayNight)} ${formatTime(sundayNight)} -> Senin ${next?.startLocalTime}-${next?.endLocalTime}`;
  });

  await add('runtime-compat', 'Runtime: Promise, MAX_SAFE_INTEGER, Intl, structuredClone, Error subclass', () => {
    const facts = collectRuntimeFacts();
    expect(facts.hasPromise, 'Promise tidak tersedia');
    expect(facts.maxSafeInteger === 9007199254740991, `MAX_SAFE_INTEGER ${facts.maxSafeInteger}`);
    expect(facts.hasIntlNumberFormat, 'Intl.NumberFormat tidak tersedia');
    expect(facts.hasIntlDateTimeFormat, 'Intl.DateTimeFormat tidak tersedia');
    expect(facts.hasStructuredClone, 'structuredClone tidak tersedia');
    const error = new DomainRuleError('uji');
    expect(error instanceof Error && error instanceof DomainRuleError, 'DomainRuleError instanceof gagal');
    return `Hermes=${facts.isHermes} (${facts.hermesVersion ?? 'versi tidak terbaca'}), TZ=${facts.timezone}, Intl ok, structuredClone=true, crypto.randomUUID=${facts.hasCryptoRandomUUID}, MAX_SAFE_INTEGER=${facts.maxSafeInteger}`;
  });

  await add('json-serialization', 'JSON serialization roundtrip', () => {
    const roundTrip = JSON.parse(JSON.stringify(committed)) as AppState;
    expect(roundTrip.tasks.length === 1, `Tugas setelah roundtrip ${roundTrip.tasks.length}`);
    expect(roundTrip.syncQueue.length === committed.syncQueue.length, 'syncQueue berubah setelah roundtrip');
    return `${roundTrip.tasks.length} tugas, ${roundTrip.syncQueue.length} operasi pending setelah roundtrip`;
  });

  await add('theme-tokens', 'Token tema light/dark dan resolveTheme', () => {
    const light = themeColors.light;
    const dark = themeColors.dark;
    expect(
      light.background === '#F8FAFC' && light.surface === '#FFFFFF' && light.primary === '#2563EB' && light.text === '#0F172A',
      'Token light tidak sesuai design.md',
    );
    expect(
      dark.background === '#0B1220' && dark.surface === '#111C2F' && dark.primary === '#60A5FA' && dark.text === '#F1F5F9',
      'Token dark tidak sesuai design.md',
    );
    expect(
      resolveTheme('system', 'dark') === 'dark' &&
        resolveTheme('light', 'dark') === 'light' &&
        resolveTheme('dark', 'light') === 'dark',
      'resolveTheme tidak sesuai',
    );
    expect(
      typography.bodyMd.fontSize === 16 &&
        spacing[12] === 48 &&
        radius.card === 20 &&
        componentSize.touchTarget === 48 &&
        typeof elevation.md === 'string',
      'Token skala dasar tidak sesuai',
    );
    return `light #F8FAFC/#FFFFFF/#2563EB/#0F172A; dark #0B1220/#111C2F/#60A5FA/#F1F5F9; resolveTheme ok; tema aktif=${activeTheme}`;
  });

  const failCount = checks.filter((check) => check.status === 'FAIL').length;
  return {
    checks,
    passCount: checks.length - failCount,
    failCount,
    finishedAt: new Date().toISOString(),
    facts: collectRuntimeFacts(),
  };
}
