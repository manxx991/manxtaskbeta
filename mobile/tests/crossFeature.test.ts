import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopeState } from '../../src/core/access';
import { pendingCount, planCommit } from '../../src/core/commit';
import { saveBudget } from '../../src/core/commands/budgetCommands';
import { createClass, updateClass } from '../../src/core/commands/scheduleCommands';
import {
  createSubject,
  toggleSubjectArchive,
  updateSubject,
} from '../../src/core/commands/subjectCommands';
import {
  createTask,
  toggleTaskDone,
  updateTask,
} from '../../src/core/commands/taskCommands';
import {
  createCategory,
  createTransaction,
  updateCategory,
  updateTransaction,
} from '../../src/core/commands/transactionCommands';
import { saveOpeningBalance, transferWallet } from '../../src/core/commands/walletCommands';
import {
  balanceOf,
  budgetUsage,
  categoryName,
  monthlyReportData,
  monthlySummary,
  subjectName,
  walletBalances,
} from '../../src/core/finance';
import { activeSubjects, classesForDay, nextClass } from '../../src/core/study';
import { emptyState, type AppState } from '../../src/core/types';
import { buildHistoryItems, findFinanceDetail } from '../src/features/finance/financeState';
import { pendingOperationsFor } from '../src/features/storage/storageState';
import {
  draftFromClass,
  findClassForDetail,
  validateScheduleDraft,
} from '../src/features/schedule/scheduleState';
import {
  draftFromTask,
  findTaskForDetail,
  groupTasksForList,
  homeUpcomingTasks,
  taskSubjectFilterOptions,
  taskSubjectOptions,
  validateTaskDraft,
  type TaskFormDraft,
} from '../src/features/tasks/taskState';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-28T03:00:00.000Z';
const LATER = '2026-12-28T04:00:00.000Z';
const YM = '2026-12';
const FUTURE_DUE = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const FUTURE_DUE_2 = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
const MONDAY_NOON = new Date(2026, 11, 28, 12, 0, 0);

let idSeq = 0;
const nextId = () => `m3-test-${++idSeq}`;

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  if (!plan.candidate) throw new Error('planCommit harus menghasilkan kandidat');
  return plan.candidate;
}

function freshAccount(): AppState {
  return { ...structuredClone(emptyState), currentUserId: UID_A };
}

function baseTaskDraft(overrides: Partial<TaskFormDraft> = {}): TaskFormDraft {
  return {
    title: 'Tugas uji',
    subjectId: '',
    dueDate: '2026-12-30',
    dueTime: '10:00',
    priority: 'sedang',
    notes: '',
    reminderLeadMinutes: 0,
    ...overrides,
  };
}

test('M3-1: update dan completion tugas tercermin di Beranda dan daftar Tugas dengan ID sama', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Biologi Sel' }, NOW),
  );
  state = commit(state, (current) =>
    createTask(
      current,
      UID_A,
      'task-1',
      {
        title: 'Laporan pengamatan sel',
        subjectId: 'sub-1',
        dueAt: FUTURE_DUE,
        priority: 'sedang',
      },
      NOW,
    ),
  );

  // Beranda dan daftar Tugas membaca baris yang sama.
  assert.deepEqual(homeUpcomingTasks(state).map((row) => row.id), ['task-1']);
  assert.deepEqual(
    groupTasksForList(state, 'semua').sections.flatMap((section) =>
      section.data.map((row) => row.id),
    ),
    ['task-1'],
  );
  assert.equal(subjectName(state, homeUpcomingTasks(state)[0].subjectId), 'Biologi Sel');

  // Task update (judul + tenggat) langsung terlihat di kedua layar, ID tetap.
  state = commit(
    state,
    (current) =>
      updateTask(
        current,
        'task-1',
        {
          title: 'Laporan pengamatan sel (revisi)',
          subjectId: 'sub-1',
          dueAt: FUTURE_DUE_2,
          priority: 'tinggi',
        },
        LATER,
      ),
    UID_A,
    LATER,
  );
  assert.equal(state.tasks.length, 1);
  assert.equal(homeUpcomingTasks(state)[0].id, 'task-1');
  assert.equal(homeUpcomingTasks(state)[0].title, 'Laporan pengamatan sel (revisi)');
  const updatedList = groupTasksForList(state, 'semua');
  assert.deepEqual(
    updatedList.sections.flatMap((section) => section.data.map((row) => row.title)),
    ['Laporan pengamatan sel (revisi)'],
  );
  assert.equal(findTaskForDetail(state, 'task-1', UID_A)?.title, 'Laporan pengamatan sel (revisi)');

  // Completion: keluar dari Beranda, masuk section Selesai di daftar Tugas.
  state = commit(
    state,
    (current) => toggleTaskDone(current, 'task-1', '2026-12-28T05:00:00.000Z'),
    UID_A,
    '2026-12-28T05:00:00.000Z',
  );
  assert.equal(homeUpcomingTasks(state).length, 0);
  const completedList = groupTasksForList(state, 'semua');
  assert.deepEqual(completedList.sections.map((section) => section.key), ['selesai']);
  assert.deepEqual(completedList.sections[0].data.map((row) => row.id), ['task-1']);
  assert.equal(groupTasksForList(state, 'belum').emptyReason, 'no-match');
  assert.equal(groupTasksForList(state, 'selesai').totalMatched, 1);
  assert.equal(state.tasks.length, 1);

  // Reopen: kembali ke Beranda dan section Mendatang, tetap satu baris.
  state = commit(
    state,
    (current) => toggleTaskDone(current, 'task-1', '2026-12-28T06:00:00.000Z'),
    UID_A,
    '2026-12-28T06:00:00.000Z',
  );
  assert.deepEqual(homeUpcomingTasks(state).map((row) => row.id), ['task-1']);
  assert.deepEqual(
    groupTasksForList(state, 'semua').sections.map((section) => section.key),
    ['mendatang'],
  );
  assert.equal(state.tasks.length, 1);
});

test('M3-2: rename pelajaran mempertahankan ID dan tercermin di tugas, filter, jadwal, agenda, dan Beranda', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Biologi Sel' }, NOW),
  );
  state = commit(state, (current) =>
    createTask(
      current,
      UID_A,
      'task-1',
      {
        title: 'Laporan pengamatan sel',
        subjectId: 'sub-1',
        dueAt: FUTURE_DUE,
        priority: 'sedang',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'class-1',
      {
        subjectId: 'sub-1',
        weekday: 2,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: 'Lab 101',
      },
      NOW,
    ),
  );

  // Sebelum rename: Beranda (nextClass) dan agenda memakai nama lama.
  const beforeNext = nextClass(state, MONDAY_NOON);
  assert.equal(beforeNext?.id, 'class-1');
  assert.equal(subjectName(state, beforeNext?.subjectId), 'Biologi Sel');

  // Rename lewat command shared (hanya satu baris subject berubah).
  state = commit(
    state,
    (current) => updateSubject(current, 'sub-1', { name: 'Biologi Sel Lanjut' }, LATER),
    UID_A,
    LATER,
  );
  assert.equal(state.subjects.length, 1);
  assert.equal(state.subjects[0].id, 'sub-1');
  assert.equal(state.tasks[0].subjectId, 'sub-1');
  assert.equal(state.classes[0].subjectId, 'sub-1');

  // Tugas: detail dan daftar memakai nama baru, ID relasi tetap.
  const task = findTaskForDetail(state, 'task-1', UID_A);
  assert.ok(task);
  assert.equal(task.subjectId, 'sub-1');
  assert.equal(subjectName(state, task.subjectId), 'Biologi Sel Lanjut');
  assert.deepEqual(homeUpcomingTasks(state).map((row) => row.id), ['task-1']);

  // Filter pelajaran: label baru, filter ID sama, hasil tetap tugas yang sama.
  const filterOptions = taskSubjectFilterOptions(state, 'mata kuliah');
  const subjectOption = filterOptions.find(
    (option) => option.filter.kind === 'subject' && option.filter.subjectId === 'sub-1',
  );
  assert.ok(subjectOption);
  assert.equal(subjectOption.label, 'Biologi Sel Lanjut');
  assert.equal(subjectOption.archived, false);
  assert.equal(subjectOption.taskCount, 1);
  const filtered = groupTasksForList(state, 'semua', subjectOption.filter);
  assert.equal(filtered.totalMatched, 1);
  assert.equal(filtered.sections[0].data[0].id, 'task-1');

  // Jadwal, agenda harian, detail jadwal, dan Beranda (Kelas berikutnya).
  const dayClasses = classesForDay(state, 2);
  assert.equal(dayClasses.length, 1);
  assert.equal(dayClasses[0].subjectId, 'sub-1');
  assert.equal(subjectName(state, dayClasses[0].subjectId), 'Biologi Sel Lanjut');
  const afterNext = nextClass(state, MONDAY_NOON);
  assert.equal(afterNext?.id, 'class-1');
  assert.equal(subjectName(state, afterNext?.subjectId), 'Biologi Sel Lanjut');
  const classDetail = findClassForDetail(state, 'class-1', UID_A);
  assert.equal(classDetail?.subjectId, 'sub-1');

  // Tidak ada duplikasi baris; hanya satu operasi update subject.
  assert.equal(state.tasks.length, 1);
  assert.equal(state.classes.length, 1);
  assert.equal(
    state.syncQueue.filter(
      (op) => op.entityType === 'subject' && op.operationKind === 'update',
    ).length,
    1,
  );
});

test('M3-3: pelajaran arsip tidak tersedia di form baru, referensi lama tetap terbaca, filter arsip tetap memilih', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Sejarah Sel' }, NOW),
  );
  state = commit(state, (current) =>
    createTask(
      current,
      UID_A,
      'task-1',
      {
        title: 'Tugas arsip sel',
        subjectId: 'sub-1',
        dueAt: FUTURE_DUE,
        priority: 'sedang',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'class-1',
      {
        subjectId: 'sub-1',
        weekday: 3,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: 'Lab 103',
      },
      NOW,
    ),
  );

  state = commit(
    state,
    (current) => toggleSubjectArchive(current, 'sub-1', LATER),
    UID_A,
    LATER,
  );
  assert.equal(activeSubjects(state).length, 0);

  // Form baru: opsi kosong; validasi form tugas dan jadwal menolak subject arsip.
  assert.deepEqual(taskSubjectOptions(state), []);
  const newTaskValidation = validateTaskDraft(baseTaskDraft({ subjectId: 'sub-1' }), {
    subjectOptions: taskSubjectOptions(state),
  });
  assert.equal(newTaskValidation.ok, false);
  if (!newTaskValidation.ok) {
    assert.match(newTaskValidation.errors.subject ?? '', /diarsipkan/);
  }
  const newClassValidation = validateScheduleDraft(
    {
      subjectId: 'sub-1',
      weekday: 3,
      startLocalTime: '10:00',
      endLocalTime: '11:00',
      room: '',
      instructorOverride: '',
      reminderLeadMinutes: 0,
    },
    { subjectOptions: taskSubjectOptions(state) },
  );
  assert.equal(newClassValidation.ok, false);
  if (!newClassValidation.ok) {
    assert.match(newClassValidation.errors.subject ?? '', /diarsipkan/);
  }

  // Referensi historis tetap terbaca di tugas, detail, jadwal, agenda, dan Beranda.
  const task = findTaskForDetail(state, 'task-1', UID_A);
  assert.ok(task);
  assert.equal(subjectName(state, task.subjectId), 'Sejarah Sel');
  const classDetail = findClassForDetail(state, 'class-1', UID_A);
  assert.ok(classDetail);
  assert.equal(subjectName(state, classDetail.subjectId), 'Sejarah Sel');
  assert.equal(classesForDay(state, 3)[0].subjectId, 'sub-1');
  const following = nextClass(state, MONDAY_NOON);
  assert.equal(following?.id, 'class-1');
  assert.equal(subjectName(state, following?.subjectId), 'Sejarah Sel');

  // Edit data lama: opsi arsip tetap tampil dan validasi edit tetap lolos.
  const editTaskOptions = taskSubjectOptions(state, task);
  assert.deepEqual(
    editTaskOptions.map((option) => ({ id: option.id, archived: option.archived })),
    [{ id: 'sub-1', archived: true }],
  );
  assert.equal(
    validateTaskDraft(draftFromTask(task), { subjectOptions: editTaskOptions }).ok,
    true,
  );
  const editClassOptions = taskSubjectOptions(state, classDetail);
  assert.equal(
    validateScheduleDraft(draftFromClass(classDetail), { subjectOptions: editClassOptions }).ok,
    true,
  );

  // Filter Tugas tetap menampilkan pelajaran arsip bertanda Arsip untuk tugas historis.
  const filterOptions = taskSubjectFilterOptions(state, 'mata kuliah');
  const archivedOption = filterOptions.find(
    (option) => option.filter.kind === 'subject' && option.filter.subjectId === 'sub-1',
  );
  assert.ok(archivedOption);
  assert.equal(archivedOption.archived, true);
  assert.equal(archivedOption.label, 'Sejarah Sel');
  assert.equal(archivedOption.taskCount, 1);
  const filtered = groupTasksForList(state, 'semua', archivedOption.filter);
  assert.equal(filtered.totalMatched, 1);
  assert.equal(filtered.sections[0].data[0].id, 'task-1');
});

test('M3-4: update jadwal memindahkan hari/waktu dan tercermin di agenda, nextClass Beranda, dan detail', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    createSubject(current, UID_A, 'sub-1', { name: 'Kimia Dasar' }, NOW),
  );
  state = commit(state, (current) =>
    createClass(
      current,
      UID_A,
      'class-1',
      {
        subjectId: 'sub-1',
        weekday: 2,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: 'Lab 101',
      },
      NOW,
    ),
  );

  const before = nextClass(state, MONDAY_NOON);
  assert.equal(before?.id, 'class-1');
  assert.equal(before?.weekday, 2);
  assert.equal(before?.room, 'Lab 101');
  assert.equal(classesForDay(state, 2).length, 1);

  state = commit(
    state,
    (current) =>
      updateClass(
        current,
        'class-1',
        {
          subjectId: 'sub-1',
          weekday: 4,
          startLocalTime: '10:00',
          endLocalTime: '11:30',
          room: 'Lab 102',
        },
        LATER,
      ),
    UID_A,
    LATER,
  );

  assert.equal(state.classes.length, 1);
  assert.equal(state.classes[0].id, 'class-1');
  assert.equal(state.classes[0].updatedAt, LATER);

  // Agenda harian mengikuti hari baru.
  assert.deepEqual(classesForDay(state, 2), []);
  const thursday = classesForDay(state, 4);
  assert.equal(thursday.length, 1);
  assert.equal(thursday[0].room, 'Lab 102');
  assert.equal(thursday[0].startLocalTime, '10:00');
  assert.equal(thursday[0].endLocalTime, '11:30');

  // Beranda "Kelas berikutnya" memakai nextClass shared: waktu, ruangan, nama pelajaran baru.
  const after = nextClass(state, MONDAY_NOON);
  assert.equal(after?.id, 'class-1');
  assert.equal(after?.weekday, 4);
  assert.equal(after?.startLocalTime, '10:00');
  assert.equal(after?.room, 'Lab 102');
  assert.equal(subjectName(state, after?.subjectId), 'Kimia Dasar');

  // Detail jadwal membaca baris yang sama.
  const detail = findClassForDetail(state, 'class-1', UID_A);
  assert.equal(detail?.weekday, 4);
  assert.equal(detail?.room, 'Lab 102');

  assert.equal(
    state.syncQueue.filter((op) => op.entityType === 'class').length,
    2,
  );
});

test('M3-5: update nominal dan tanggal transaksi memperbarui dompet, anggaran, dan laporan bulanan', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-01',
    }),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-1', { periodYearMonth: YM, limitMinor: 500_000 }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-food', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-income', { name: 'Gaji', transactionType: 'income' }, NOW),
  );
  const incomeAt = new Date(2026, 11, 3, 9, 0, 0).toISOString();
  const expenseAt = new Date(2026, 11, 10, 12, 0, 0).toISOString();
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      {
        type: 'income',
        amountMinor: 500_000,
        categoryId: 'cat-income',
        occurredAt: incomeAt,
        paymentType: 'cashless',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-food',
      {
        type: 'expense',
        amountMinor: 50_000,
        categoryId: 'cat-food',
        occurredAt: expenseAt,
        paymentType: 'cashless',
      },
      NOW,
    ),
  );

  // Kondisi awal: Rp200.000 Cash + Rp300.000 Cashless + Rp500.000 - Rp50.000.
  assert.deepEqual(walletBalances(state, UID_A), { cash: 200_000, cashless: 750_000 });
  assert.equal(balanceOf(state, UID_A), 950_000);
  let usage = budgetUsage(state, YM, UID_A);
  assert.equal(usage?.used, 50_000);
  assert.equal(usage?.remaining, 450_000);
  assert.equal(usage?.percent, 10);
  let summary = monthlySummary(state, YM, UID_A);
  assert.deepEqual(summary, {
    periodYearMonth: YM,
    income: 500_000,
    expense: 50_000,
    net: 450_000,
    transactionCount: 2,
  });

  // Update nominal dan dompet: jadikan pengeluaran Cash Rp150.000.
  state = commit(
    state,
    (current) =>
      updateTransaction(
        current,
        'tx-food',
        {
          type: 'expense',
          amountMinor: 150_000,
          categoryId: 'cat-food',
          occurredAt: expenseAt,
          paymentType: 'cash',
        },
        LATER,
      ),
    UID_A,
    LATER,
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 50_000, cashless: 800_000 });
  assert.equal(balanceOf(state, UID_A), 850_000);
  usage = budgetUsage(state, YM, UID_A);
  assert.equal(usage?.used, 150_000);
  assert.equal(usage?.remaining, 350_000);
  assert.equal(usage?.percent, 30);
  summary = monthlySummary(state, YM, UID_A);
  assert.equal(summary.income, 500_000);
  assert.equal(summary.expense, 150_000);
  assert.equal(summary.net, 350_000);
  assert.equal(summary.transactionCount, 2);
  let report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.progress?.percentActual, 30);
  assert.deepEqual(
    report.categoryBreakdown.map((row) => [row.name, row.total, row.percent]),
    [['Makan', 150_000, 100]],
  );
  assert.equal(report.weeklyTrend[1].expense, 150_000);
  assert.equal(report.weeklyTrend.reduce((acc, bucket) => acc + bucket.expense, 0), 150_000);

  // Update tanggal dalam bulan yang sama: dompet/anggaran/ringkasan tetap, bucket mingguan berpindah.
  const movedAt = new Date(2026, 11, 25, 12, 0, 0).toISOString();
  state = commit(
    state,
    (current) =>
      updateTransaction(
        current,
        'tx-food',
        {
          type: 'expense',
          amountMinor: 150_000,
          categoryId: 'cat-food',
          occurredAt: movedAt,
          paymentType: 'cash',
        },
        '2026-12-28T05:00:00.000Z',
      ),
    UID_A,
    '2026-12-28T05:00:00.000Z',
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 50_000, cashless: 800_000 });
  assert.equal(balanceOf(state, UID_A), 850_000);
  usage = budgetUsage(state, YM, UID_A);
  assert.equal(usage?.used, 150_000);
  assert.equal(usage?.percent, 30);
  report = monthlyReportData(state, YM, UID_A);
  assert.equal(report.summary.income, 500_000);
  assert.equal(report.summary.expense, 150_000);
  assert.equal(report.summary.net, 350_000);
  assert.equal(report.weeklyTrend[1].expense, 0);
  assert.equal(report.weeklyTrend[3].expense, 150_000);
  assert.equal(report.weeklyTrend.reduce((acc, bucket) => acc + bucket.expense, 0), 150_000);
  assert.equal(state.transactions.length, 2);
  assert.equal(
    state.syncQueue.filter(
      (op) => op.entityType === 'transaction' && op.operationKind === 'update',
    ).length,
    2,
  );
});

test('M3-6: transfer internal mengubah dompet tanpa mengubah pemasukan, pengeluaran, anggaran, breakdown, atau tren', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-01',
    }),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-1', { periodYearMonth: YM, limitMinor: 500_000 }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-food', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-income', { name: 'Gaji', transactionType: 'income' }, NOW),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      {
        type: 'income',
        amountMinor: 400_000,
        categoryId: 'cat-income',
        occurredAt: new Date(2026, 11, 3, 9, 0, 0).toISOString(),
        paymentType: 'cashless',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-food-cash',
      {
        type: 'expense',
        amountMinor: 25_000,
        categoryId: 'cat-food',
        occurredAt: new Date(2026, 11, 5, 12, 0, 0).toISOString(),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-food-cashless',
      {
        type: 'expense',
        amountMinor: 50_000,
        categoryId: 'cat-food',
        occurredAt: new Date(2026, 11, 10, 12, 0, 0).toISOString(),
        paymentType: 'cashless',
      },
      NOW,
    ),
  );

  // Sebelum transfer: Cash 200.000 - 25.000 = 175.000; Cashless 300.000 + 400.000 - 50.000 = 650.000.
  assert.deepEqual(walletBalances(state, UID_A), { cash: 175_000, cashless: 650_000 });
  assert.equal(balanceOf(state, UID_A), 825_000);
  const before = monthlyReportData(state, YM, UID_A);
  assert.equal(before.summary.income, 400_000);
  assert.equal(before.summary.expense, 75_000);
  assert.equal(before.budget?.used, 75_000);
  assert.deepEqual(
    before.categoryBreakdown.map((row) => [row.name, row.total]),
    [['Makan', 75_000]],
  );

  // Transfer Cash -> Cashless Rp40.000.
  state = commit(
    state,
    (current) =>
      transferWallet(
        current,
        UID_A,
        'tr-1',
        {
          fromWallet: 'cash',
          toWallet: 'cashless',
          amountMinor: 40_000,
          occurredAt: new Date(2026, 11, 15, 10, 0, 0).toISOString(),
        },
        LATER,
      ),
    UID_A,
    LATER,
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 135_000, cashless: 690_000 });
  assert.equal(balanceOf(state, UID_A), 825_000);
  assert.deepEqual(monthlyReportData(state, YM, UID_A), before);

  // Arah sebaliknya: Cashless -> Cash Rp15.000.
  state = commit(
    state,
    (current) =>
      transferWallet(
        current,
        UID_A,
        'tr-2',
        {
          fromWallet: 'cashless',
          toWallet: 'cash',
          amountMinor: 15_000,
          occurredAt: new Date(2026, 11, 16, 10, 0, 0).toISOString(),
        },
        '2026-12-28T06:00:00.000Z',
      ),
    UID_A,
    '2026-12-28T06:00:00.000Z',
  );
  assert.deepEqual(walletBalances(state, UID_A), { cash: 150_000, cashless: 675_000 });
  assert.equal(balanceOf(state, UID_A), 825_000);
  const after = monthlyReportData(state, YM, UID_A);
  assert.deepEqual(after, before);
  assert.equal(after.summary.income, 400_000);
  assert.equal(after.summary.expense, 75_000);
  assert.equal(after.budget?.used, 75_000);
  assert.equal(after.isEmpty, false);

  // Transfer tercatat di riwayat sebagai jenis transfer, bukan transaksi biasa.
  const history = buildHistoryItems(state, UID_A);
  assert.equal(history.filter((item) => item.kind === 'transfer').length, 2);
  assert.equal(history.filter((item) => item.kind === 'transaction').length, 3);
  assert.equal(state.transactions.length, 3);
  assert.equal(state.transfers.length, 2);
});

test('M3-7: rename kategori tercermin pada laporan historis tanpa mengubah total atau dompet', () => {
  let state = freshAccount();
  state = commit(state, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 100_000,
      openingCashless: 0,
      startDate: '2026-12-01',
    }),
  );
  state = commit(state, (current) =>
    saveBudget(current, UID_A, 'budget-1', { periodYearMonth: YM, limitMinor: 300_000 }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-food', { name: 'Makan', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-transport', { name: 'Transport', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'cat-income', { name: 'Gaji', transactionType: 'income' }, NOW),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-food-1',
      {
        type: 'expense',
        amountMinor: 60_000,
        categoryId: 'cat-food',
        occurredAt: new Date(2026, 11, 4, 10, 0, 0).toISOString(),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-food-2',
      {
        type: 'expense',
        amountMinor: 40_000,
        categoryId: 'cat-food',
        occurredAt: new Date(2026, 11, 6, 10, 0, 0).toISOString(),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-income',
      {
        type: 'income',
        amountMinor: 100_000,
        categoryId: 'cat-income',
        occurredAt: new Date(2026, 11, 9, 10, 0, 0).toISOString(),
        paymentType: 'cashless',
      },
      NOW,
    ),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-transport',
      {
        type: 'expense',
        amountMinor: 25_000,
        categoryId: 'cat-transport',
        occurredAt: new Date(2026, 11, 8, 10, 0, 0).toISOString(),
        paymentType: 'cashless',
      },
      NOW,
    ),
  );

  const before = monthlyReportData(state, YM, UID_A);
  assert.deepEqual(
    before.categoryBreakdown.map((row) => [row.name, row.total, row.percent]),
    [
      ['Makan', 100_000, 80],
      ['Transport', 25_000, 20],
    ],
  );
  const walletsBefore = walletBalances(state, UID_A);
  assert.deepEqual(walletsBefore, { cash: 0, cashless: 75_000 });

  state = commit(
    state,
    (current) =>
      updateCategory(
        current,
        'cat-food',
        { name: 'Makan & Minuman', transactionType: 'expense' },
        LATER,
      ),
    UID_A,
    LATER,
  );

  assert.equal(categoryName(state, 'cat-food'), 'Makan & Minuman');
  const detail = findFinanceDetail(state, 'tx-food-1', UID_A);
  assert.ok(detail && detail.kind === 'transaction');
  if (detail.kind === 'transaction') {
    assert.equal(detail.transaction.categoryId, 'cat-food');
  }

  const after = monthlyReportData(state, YM, UID_A);
  assert.deepEqual(after.summary, before.summary);
  assert.deepEqual(after.budget, before.budget);
  assert.deepEqual(after.weeklyTrend, before.weeklyTrend);
  assert.deepEqual(walletBalances(state, UID_A), walletsBefore);
  assert.deepEqual(
    after.categoryBreakdown.map((row) => [row.name, row.total, row.percent]),
    [
      ['Makan & Minuman', 100_000, 80],
      ['Transport', 25_000, 20],
    ],
  );
  assert.equal(after.categoryBreakdown.some((row) => row.name === 'Makan'), false);
  assert.equal(
    after.categoryBreakdown.reduce((acc, row) => acc + row.total, 0),
    after.summary.expense,
  );
  assert.equal(state.categories.length, 3);
  assert.equal(state.transactions.length, 4);
});

test('M3-8: logout dan ganti akun tidak membocorkan data lintas fitur', () => {
  let raw: AppState = { ...structuredClone(emptyState), currentUserId: UID_A };

  // Akun A: pelajaran, tugas, jadwal, saldo awal, anggaran, kategori, transaksi, transfer.
  raw = commit(raw, (current) =>
    createSubject(current, UID_A, 'a-sub', { name: 'Pelajaran A' }, NOW),
  );
  raw = commit(raw, (current) =>
    createTask(
      current,
      UID_A,
      'a-task',
      { title: 'Tugas A', subjectId: 'a-sub', dueAt: FUTURE_DUE, priority: 'sedang' },
      NOW,
    ),
  );
  raw = commit(raw, (current) =>
    createClass(
      current,
      UID_A,
      'a-class',
      {
        subjectId: 'a-sub',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
        room: 'Ruang A',
      },
      NOW,
    ),
  );
  raw = commit(raw, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-01',
    }),
  );
  raw = commit(raw, (current) =>
    saveBudget(current, UID_A, 'a-budget', { periodYearMonth: YM, limitMinor: 500_000 }, NOW),
  );
  raw = commit(raw, (current) =>
    createCategory(current, UID_A, 'a-cat', { name: 'Kategori A', transactionType: 'expense' }, NOW),
  );
  raw = commit(raw, (current) =>
    createTransaction(
      current,
      UID_A,
      'a-tx',
      {
        type: 'expense',
        amountMinor: 40_000,
        categoryId: 'a-cat',
        occurredAt: new Date(2026, 11, 5, 10, 0, 0).toISOString(),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  raw = commit(raw, (current) =>
    transferWallet(
      current,
      UID_A,
      'a-tr',
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 10_000,
        occurredAt: new Date(2026, 11, 6, 10, 0, 0).toISOString(),
      },
      NOW,
    ),
  );

  // Akun B: pelajaran, tugas, saldo awal.
  raw = commit(
    raw,
    (current) => createSubject(current, UID_B, 'b-sub', { name: 'Pelajaran B' }, NOW),
    UID_B,
    NOW,
  );
  raw = commit(
    raw,
    (current) =>
      createTask(
        current,
        UID_B,
        'b-task',
        { title: 'Tugas B', dueAt: FUTURE_DUE, priority: 'sedang' },
        NOW,
      ),
    UID_B,
    NOW,
  );
  raw = commit(
    raw,
    (current) =>
      saveOpeningBalance(current, UID_B, {
        openingCash: 50_000,
        openingCashless: 0,
        startDate: '2026-12-01',
      }),
    UID_B,
    NOW,
  );

  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);
  const scopedNone = scopeState(raw, null);

  // Akun B hanya melihat datanya sendiri.
  assert.deepEqual(scopedB.subjects.map((row) => row.id), ['b-sub']);
  assert.deepEqual(scopedB.tasks.map((row) => row.id), ['b-task']);
  assert.deepEqual(scopedB.classes, []);
  assert.deepEqual(scopedB.categories, []);
  assert.deepEqual(scopedB.transactions, []);
  assert.deepEqual(scopedB.budgets, []);
  assert.deepEqual(scopedB.transfers, []);
  assert.equal(scopedB.syncQueue.every((op) => op.ownerUid === UID_B), true);
  assert.equal(scopedB.users.every((row) => row.id === UID_B), true);
  assert.deepEqual(Object.keys(scopedB.walletSetupsByOwner), [UID_B]);
  assert.deepEqual(walletBalances(scopedB, UID_B), { cash: 50_000, cashless: 0 });
  assert.equal(balanceOf(scopedB, UID_B), 50_000);

  // Selector layar untuk akun B tidak pernah memuat data A.
  assert.deepEqual(homeUpcomingTasks(scopedB).map((row) => row.id), ['b-task']);
  assert.equal(
    groupTasksForList(scopedB, 'semua')
      .sections.flatMap((section) => section.data.map((row) => row.id))
      .includes('a-task'),
    false,
  );
  assert.deepEqual(classesForDay(scopedB, 1), []);
  assert.equal(nextClass(scopedB, MONDAY_NOON), undefined);
  const bReport = monthlyReportData(scopedB, YM, UID_B);
  assert.equal(bReport.summary.income, 0);
  assert.equal(bReport.summary.expense, 0);
  assert.equal(bReport.isEmpty, true);
  assert.deepEqual(bReport.categoryBreakdown, []);
  assert.equal(bReport.budget, null);
  assert.deepEqual(buildHistoryItems(scopedB, UID_B), []);
  assert.equal(pendingOperationsFor(raw, UID_B), 3);
  assert.equal(pendingCount(raw, UID_B), 3);

  // Akun A tetap utuh.
  assert.equal(pendingOperationsFor(raw, UID_A), 8);
  assert.equal(pendingCount(raw, null), 11);
  assert.deepEqual(scopedA.subjects.map((row) => row.id), ['a-sub']);
  assert.deepEqual(scopedA.tasks.map((row) => row.id), ['a-task']);
  assert.deepEqual(scopedA.classes.map((row) => row.id), ['a-class']);
  assert.equal(subjectName(scopedA, scopedA.tasks[0].subjectId), 'Pelajaran A');
  assert.deepEqual(walletBalances(scopedA, UID_A), { cash: 150_000, cashless: 310_000 });
  assert.equal(balanceOf(scopedA, UID_A), 460_000);
  const aReport = monthlyReportData(scopedA, YM, UID_A);
  assert.equal(aReport.summary.expense, 40_000);
  assert.equal(aReport.budget?.used, 40_000);
  assert.equal(aReport.categoryBreakdown[0].name, 'Kategori A');
  assert.deepEqual(homeUpcomingTasks(scopedA).map((row) => row.id), ['a-task']);
  assert.equal(classesForDay(scopedA, 1).length, 1);

  // Logout: tanpa sesi, seluruh koleksi kosong dan tidak ada pending count global.
  assert.equal(scopedNone.currentUserId, null);
  assert.deepEqual(scopedNone.users, []);
  assert.deepEqual(scopedNone.subjects, []);
  assert.deepEqual(scopedNone.tasks, []);
  assert.deepEqual(scopedNone.classes, []);
  assert.deepEqual(scopedNone.categories, []);
  assert.deepEqual(scopedNone.transactions, []);
  assert.deepEqual(scopedNone.budgets, []);
  assert.deepEqual(scopedNone.transfers, []);
  assert.deepEqual(scopedNone.syncQueue, []);
  assert.deepEqual(scopedNone.walletSetupsByOwner, {});
  assert.equal(pendingOperationsFor(raw, null), 0);
  assert.equal(pendingOperationsFor(scopedNone, null), 0);
  assert.deepEqual(buildHistoryItems(scopedNone, null), []);
  assert.deepEqual(homeUpcomingTasks(scopedNone), []);
  assert.equal(nextClass(scopedNone, MONDAY_NOON), undefined);
  assert.equal(monthlyReportData(scopedNone, YM, null).isEmpty, true);
});
