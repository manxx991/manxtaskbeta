#!/usr/bin/env node
// Phase 7C E2E: pengingat lokal ManxTask (S-25) di MuMuPlayer / Expo Go SDK 58.
//
// Prasyarat Metro default SQLite (tanpa EXPO_PUBLIC_STORAGE_MODE/SYNC_MODE):
//   cd mobile && npx expo start --go --lan --clear
// Jalankan:
//   EXPO_URL=exp://192.168.18.21:8081 node mobile/e2e/flows/reminders-notifications.mjs --serial=127.0.0.1:16384
//
// Temuan Expo Go SDK 58 di Android yang dicatat apa adanya (lihat PHASE7C_REPORT.md):
// - setNotificationChannelAsync('reminders') gagal di Expo Go (expo/expo#53907);
//   expo-notifications memakai channel fallback importance tinggi dan notifikasi lokal tetap terkirim.
// - Mengetuk notifikasi dapat memicu crash internal Expo Go LauncherActivity (Room main thread)
//   sebelum kode ManxTask berjalan; flow mencatatnya sebagai NOT VERIFIED dengan bukti logcat.

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  clearText,
  findWithScroll,
  hideKeyboard,
  openRoute,
  scrollToTop,
  sleep,
  tapSelector,
  typeText,
  waitFor,
} from '../adb/actions.mjs';
import { find, stringsOfNodes } from '../adb/selectors.mjs';
import { captureLogcat, findRuntimeErrorLines } from '../adb/logs.mjs';
import {
  DEV_PASSWORD,
  EXPO_URL,
  clearExpoData,
  confirmLogout,
  launchLoginScreen,
  loginDevelopment,
  openLogoutDialog,
  openSettings,
  registerAccount,
} from './phase7a-support.mjs';

const TASK_A_TITLE = 'Pengingat E2E tugas';
const TASK_B_TITLE = 'Pengingat E2E ubah';
const TASK_D_TITLE = 'Pengingat E2E restart';
const TASK_E_TITLE = 'Pengingat E2E cold start';
const SUBJECT_NAME = 'Pengingat E2E Kuliah';
const TASK_REMINDER_LABEL = '3 jam sebelum';
const TASK_REMINDER_LEAD = 180;
const CLASS_REMINDER_LABEL = '5 menit sebelum';
const CLASS_REMINDER_LEAD = 5;
const CLASS_REMINDER_OCCURRENCES = 8;
const TEST_PASSWORDS = ['dev-password', 'uji12345'];

const runtimeSegments = [];
const tapLogs = [];
const monthNamesEn = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const weekdayNamesId = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function pad2(value) {
  return String(value).padStart(2, '0');
}

function deviceNow(device) {
  const epochMs = String(device.shell("date '+%s%3N'")).trim();
  return new Date(Number(epochMs));
}

/** Waktu pengingat terdekat yang dibulatkan ke menit dan minimal 90 detik dari sekarang. */
function alignTrigger(now, offsetMinutes) {
  const trigger = new Date(now.getTime() + offsetMinutes * 60_000);
  trigger.setSeconds(0, 0);
  if (trigger.getTime() < now.getTime() + 90_000) trigger.setMinutes(trigger.getMinutes() + 1);
  return trigger;
}

function localLabel(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function captureRuntimeSegment(device, evidence, sinceTime, label) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`phase7c-runtime-${label}.txt`, raw);
  runtimeSegments.push({
    label,
    pid,
    relativePath: saved.relativePath,
    errorLines: findRuntimeErrorLines(raw),
    raw,
  });
}

async function relaunchAndLogin(device, label) {
  device.forceStopExpo();
  await sleep(1500);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, `${label}: layar login`);
  await loginDevelopment(device, label);
}

async function pickSubjectOption(device, name) {
  await waitFor(device, { desc: 'Pilih mata pelajaran', className: 'android.view.ViewGroup' }, {
    timeout: 8000,
    label: 'sheet Pilih mata pelajaran',
  });
  await sleep(400);
  const screen = device.getScreen();
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const node = find(device.dumpHierarchy().nodes, { text: name });
    if (
      node &&
      node.bounds.height > 0 &&
      node.bounds.bottom > node.bounds.top &&
      node.bounds.centerY < screen.height - 40
    ) {
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(600);
      return node;
    }
    await sleep(300);
  }
  throw new Error(`Opsi pelajaran tidak ditemukan di sheet: ${name}`);
}

async function setDateViaPicker(device, target) {
  await tapSelector(device, { descIncludes: 'Tenggat tanggal' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Tenggat tanggal',
    settle: 1000,
  });
  await waitFor(device, { id: 'android:id/date_picker_header_date' }, {
    timeout: 10000,
    label: 'date picker Android',
  });
  await sleep(500);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const nodes = device.dumpHierarchy().nodes;
    const header = find(nodes, { id: 'android:id/date_picker_header_date' })?.text ?? '';
    const year = find(nodes, { id: 'android:id/date_picker_header_year' })?.text ?? '';
    const monthShort = monthNamesEn[target.getMonth()].slice(0, 3);
    const headerText = `${header} ${year}`;
    if (headerText.includes(monthShort) && headerText.includes(String(target.getFullYear()))) break;
    const nextBtn = find(nodes, { id: 'android:id/next' });
    if (!nextBtn) break;
    device.tapXY(nextBtn.bounds.centerX, nextBtn.bounds.centerY);
    await sleep(700);
  }

  const dayDesc = `${pad2(target.getDate())} ${monthNamesEn[target.getMonth()]} ${target.getFullYear()}`;
  const dayNode = find(device.dumpHierarchy().nodes, { desc: dayDesc });
  if (!dayNode || dayNode.bounds.height === 0) {
    throw new Error(`Tanggal ${dayDesc} tidak ditemukan di date picker`);
  }
  device.tapXY(dayNode.bounds.centerX, dayNode.bounds.centerY);
  await sleep(700);
  const ok = find(device.dumpHierarchy().nodes, { id: 'android:id/button1' });
  if (!ok) throw new Error('Tombol OK date picker tidak ditemukan');
  device.tapXY(ok.bounds.centerX, ok.bounds.centerY);
  await sleep(900);
  await waitFor(
    device,
    { descIncludes: `Tenggat tanggal: ${weekdayNamesId[target.getDay()]}, ${target.getDate()} ` },
    { timeout: 10000, label: 'nilai Tenggat tanggal' },
  );
}

async function setTimeViaPicker(device, fieldDescIncludes, labelPrefix, hour, minute) {
  await tapSelector(device, { descIncludes: fieldDescIncludes }, {
    direction: 'down',
    maxScrolls: 8,
    label: `field ${fieldDescIncludes}`,
    settle: 1000,
  });
  await waitFor(device, { id: 'android:id/timePicker' }, {
    timeout: 10000,
    label: `time picker ${fieldDescIncludes}`,
  });
  await sleep(350);

  const current = device.dumpHierarchy().nodes;
  if (!find(current, { id: 'android:id/input_hour' })) {
    const toggle = find(current, { id: 'android:id/toggle_mode' });
    if (!toggle) throw new Error('Kontrol mode input waktu tidak ditemukan');
    device.tapXY(toggle.bounds.centerX, toggle.bounds.centerY);
    await sleep(800);
  }

  for (const [id, value] of [
    ['android:id/input_hour', pad2(hour)],
    ['android:id/input_minute', pad2(minute)],
  ]) {
    const input = find(device.dumpHierarchy().nodes, { id });
    if (!input) throw new Error(`Field ${id} tidak ditemukan di time picker`);
    device.tapXY(input.bounds.centerX, input.bounds.centerY);
    await sleep(250);
    device.shell('input keyevent 123');
    device.shell('input keyevent 67 67 67');
    device.shell(`input text '${value}'`);
    await sleep(350);
  }

  const ok = find(device.dumpHierarchy().nodes, { id: 'android:id/button1' });
  if (!ok) throw new Error('Tombol OK time picker tidak ditemukan');
  device.tapXY(ok.bounds.centerX, ok.bounds.centerY);
  await sleep(900);
  await waitFor(
    device,
    { descIncludes: `${labelPrefix}: ${pad2(hour)}:${pad2(minute)}` },
    { timeout: 10000, label: `nilai ${labelPrefix}` },
  );
}

async function createTaskViaUi(device, { title, dueDate }) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 25000,
    label: 'layar Tugas sebelum tambah tugas',
  });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah tugas' }, {
    direction: 'none',
    label: 'tombol Tambah tugas',
    settle: 800,
  });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 15000, label: 'form Tambah tugas' });
  await sleep(600);
  await tapSelector(device, { desc: 'Judul tugas' }, {
    direction: 'none',
    label: 'input Judul tugas',
    settle: 300,
  });
  await clearText(device, 40);
  await typeText(device, title);
  await hideKeyboard(device);
  await setDateViaPicker(device, dueDate);
  await setTimeViaPicker(device, 'Tenggat waktu', 'Tenggat waktu', dueDate.getHours(), dueDate.getMinutes());
  await tapSelector(device, { text: TASK_REMINDER_LABEL }, {
    direction: 'down',
    maxScrolls: 10,
    label: `chip ${TASK_REMINDER_LABEL}`,
    settle: 500,
  });
  await sleep(400);
  await tapSelector(device, { desc: 'Simpan tugas' }, {
    direction: 'down',
    maxScrolls: 14,
    label: 'tombol Simpan tugas',
    settle: 1000,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'kembali ke daftar Tugas',
  });
  await sleep(600);
}

async function openTaskDetailViaUi(device, title) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 25000,
    label: 'layar Tugas sebelum buka detail',
  });
  await sleep(500);
  await tapSelector(device, { desc: `${title}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 12,
    label: `buka detail ${title}`,
    settle: 800,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas' });
  await sleep(400);
}

async function editTaskDueViaUi(device, { title, newDueDate }) {
  await openTaskDetailViaUi(device, title);
  await tapSelector(device, { desc: 'Edit tugas' }, {
    direction: 'none',
    label: 'tombol Edit tugas',
    settle: 800,
  });
  await waitFor(device, { text: 'Edit tugas' }, { timeout: 15000, label: 'form Edit tugas' });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 8000, label: 'input Judul tugas edit' });
  await setDateViaPicker(device, newDueDate);
  await setTimeViaPicker(
    device,
    'Tenggat waktu',
    'Tenggat waktu',
    newDueDate.getHours(),
    newDueDate.getMinutes(),
  );
  await sleep(300);
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 14,
    label: 'tombol Simpan perubahan tugas',
    settle: 1000,
  });
  await waitFor(device, { text: 'Detail tugas' }, {
    timeout: 15000,
    label: 'detail tugas setelah edit',
  });
  await sleep(500);
}

async function completeTaskOnDetail(device) {
  await tapSelector(device, { text: 'Tandai selesai' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Tandai selesai',
    settle: 900,
  });
  await waitFor(device, { text: 'Buka kembali' }, { timeout: 15000, label: 'tugas selesai' });
  await sleep(600);
}

async function createSubjectViaUi(device, name) {
  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata kuliah' }, { timeout: 25000, label: 'layar Mata kuliah' });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah mata kuliah' }, {
    direction: 'down',
    maxScrolls: 5,
    label: 'tombol Tambah mata kuliah',
    settle: 700,
  });
  await waitFor(device, { text: 'Tambah mata kuliah' }, {
    timeout: 15000,
    label: 'form Tambah mata kuliah',
  });
  await sleep(400);
  await tapSelector(device, { desc: 'Nama mata kuliah' }, {
    direction: 'none',
    label: 'input Nama mata kuliah',
    settle: 300,
  });
  await clearText(device, 40);
  await typeText(device, name);
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tombol Simpan mata kuliah',
    settle: 900,
  });
  await waitFor(device, { text: name }, { timeout: 15000, label: 'pelajaran tersimpan di daftar' });
  await sleep(400);
}

async function createClassViaUi(device, { subjectName, startDate, endDate }) {
  openRoute(device, EXPO_URL, '/schedule');
  await waitFor(device, { text: 'Jadwal' }, { timeout: 25000, label: 'layar Jadwal' });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah jadwal' }, {
    direction: 'none',
    label: 'tombol Tambah jadwal',
    settle: 800,
  });
  await waitFor(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    timeout: 15000,
    label: 'form Tambah jadwal',
  });
  await sleep(400);
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Mata pelajaran/kuliah jadwal',
    settle: 700,
  });
  await pickSubjectOption(device, subjectName);
  await waitFor(device, { descIncludes: `Mata pelajaran/kuliah: ${subjectName}` }, {
    timeout: 8000,
    label: 'pelajaran terpilih di form jadwal',
  });
  await tapSelector(device, { text: weekdayNamesId[startDate.getDay()] }, {
    direction: 'down',
    maxScrolls: 6,
    label: `chip hari ${weekdayNamesId[startDate.getDay()]}`,
    settle: 400,
  });
  await setTimeViaPicker(device, 'Jam mulai', 'Jam mulai', startDate.getHours(), startDate.getMinutes());
  await setTimeViaPicker(device, 'Jam selesai', 'Jam selesai', endDate.getHours(), endDate.getMinutes());
  await tapSelector(device, { text: CLASS_REMINDER_LABEL }, {
    direction: 'down',
    maxScrolls: 10,
    label: `chip ${CLASS_REMINDER_LABEL}`,
    settle: 500,
  });
  await sleep(400);
  await tapSelector(device, { desc: 'Simpan jadwal' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tombol Simpan jadwal',
    settle: 1000,
  });
  await waitFor(device, { text: 'Jadwal' }, { timeout: 15000, label: 'kembali ke Jadwal' });
  await sleep(600);
}

async function openRemindersScreen(device, label) {
  openRoute(device, EXPO_URL, '/reminders');
  await waitFor(device, { id: 'reminder-permission-status' }, { timeout: 30000, label });
  await sleep(900);
  await scrollToTop(device, { maxScrolls: 6 });
}

function readReminderScreen(device) {
  const nodes = device.dumpHierarchy().nodes;
  return {
    nodes,
    permissionText: nodes.find((n) => n.resourceId === 'reminder-permission-text')?.text ?? '',
    enabledStatus: nodes.find((n) => n.resourceId === 'reminders-enabled-status')?.text ?? '',
    count: nodes.find((n) => n.resourceId === 'scheduled-reminder-count')?.text ?? '',
    scheduleError: nodes.find((n) => n.resourceId === 'reminder-schedule-error')?.text ?? '',
    switchNode: nodes.find((n) => n.resourceId === 'reminders-enabled-switch') ?? null,
    strings: stringsOfNodes(nodes),
  };
}

function permissionFromText(text) {
  const match = /^Status izin notifikasi perangkat: (.+)\.$/.exec(text);
  return match ? match[1] : '';
}

async function waitForScheduledCount(device, expected, label, timeout = 30000) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    let node = find(device.dumpHierarchy().nodes, { id: 'scheduled-reminder-count' });
    if (!node) {
      await scrollToTop(device, { maxScrolls: 4 });
      node = await findWithScroll(device, { id: 'scheduled-reminder-count' }, {
        direction: 'down',
        maxScrolls: 8,
      });
    }
    last = node?.text ?? '';
    if (last === `Pengingat terjadwal: ${expected}`) return last;
    await sleep(900);
  }
  throw new Error(`Timeout menunggu ${label}: "Pengingat terjadwal: ${expected}"; terakhir: "${last}"`);
}

function readNotificationDump(device) {
  return device.shell('dumpsys notification --noredact', { allowFailure: true, timeout: 60000 });
}

/**
 * Ambil baris NotificationChannel milik paket target dari dumpsys notification.
 * Format Android 12: "AppSettings: <package> (<uid>)" lalu baris "NotificationChannel{...}".
 */
function readAppChannelLines(device, pkg) {
  const raw = readNotificationDump(device);
  const lines = raw.split(/\r?\n/);
  const channels = [];
  let inApp = false;
  for (const line of lines) {
    if (/^\s*AppSettings: /.test(line)) {
      inApp = line.includes(`AppSettings: ${pkg} (`);
      continue;
    }
    if (inApp && line.includes('NotificationChannel{')) channels.push(line.trim());
  }
  return channels;
}

async function waitForReminderChannel(device, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let lines = [];
  while (Date.now() < deadline) {
    lines = readAppChannelLines(device, device.targetPackage);
    if (lines.some((line) => line.includes("mId='reminders'"))) return lines;
    await sleep(800);
  }
  return lines;
}

function notificationHasTitle(dump, title) {
  return dump.split(/\r?\n/).some((line) => line.includes(`android.title=String (${title})`));
}

/** Ambil baris penting hanya dari NotificationRecord yang judulnya cocok. */
function notificationBlockLines(dump, title) {
  const lines = dump.split(/\r?\n/);
  const titleIndex = lines.findIndex((line) => line.includes(`android.title=String (${title})`));
  if (titleIndex < 0) return [];
  let blockStart = titleIndex;
  while (blockStart > 0 && !lines[blockStart].includes('NotificationRecord(')) blockStart -= 1;
  let blockEnd = titleIndex + 1;
  while (blockEnd < lines.length && !lines[blockEnd].includes('NotificationRecord(')) blockEnd += 1;
  return lines
    .slice(blockStart, blockEnd)
    .filter((line) => /NotificationRecord\(|android\.(title|text|bigText)=|body=String/.test(line))
    .map((line) => line.trim());
}

function expoAlarmTimes(device) {
  const out = device.shell(
    "dumpsys alarm | grep -A2 'tag=\\*walarm\\*:expo.modules.notifications.NOTIFICATION_EVENT'",
    { allowFailure: true },
  );
  const times = [];
  for (const line of out.split(/\r?\n/)) {
    const match = /origWhen=([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(line);
    if (match) times.push(match[1]);
  }
  return times;
}

async function waitForExpoAlarms(device, expectedCount, label, timeout = 40000) {
  const deadline = Date.now() + timeout;
  let last = [];
  while (Date.now() < deadline) {
    last = expoAlarmTimes(device);
    if (last.length === expectedCount) return last;
    await sleep(800);
  }
  throw new Error(
    `Timeout menunggu ${expectedCount} alarm expo (${label}); terakhir ${last.length}: ${JSON.stringify(last)}`,
  );
}

async function waitForAlarmAt(device, expectedTime, label, timeout = 40000) {
  const deadline = Date.now() + timeout;
  let last = [];
  while (Date.now() < deadline) {
    last = expoAlarmTimes(device);
    if (last.length === 1 && last[0] === expectedTime) return last;
    await sleep(800);
  }
  throw new Error(
    `Timeout menunggu alarm expo hanya pada ${expectedTime} (${label}); terakhir: ${JSON.stringify(last)}`,
  );
}

async function waitForTaskNotification(device, title, triggerAt, evidence, label, timeoutMs = 240000) {
  const startedAt = Date.now();
  const deadline = startedAt + timeoutMs;
  while (Date.now() < deadline) {
    const dump = readNotificationDump(device);
    if (notificationHasTitle(dump, title)) {
      const seenAt = deviceNow(device);
      const lines = notificationBlockLines(dump, title);
      const saved = evidence.log(`notification-${label}.txt`, lines.join('\n'));
      return {
        seenAt,
        latencyMs: seenAt.getTime() - triggerAt.getTime(),
        lines,
        relativePath: saved.relativePath,
      };
    }
    await sleep(1000);
  }
  return null;
}

async function attemptNotificationTap(device, title, evidence, label, options = {}) {
  const { fallbackXY = null } = options;
  const beforePid = device.getPid();
  const logMark = device.logcatNow();
  device.shell('input keyevent 224');
  await sleep(500);
  device.shell('wm dismiss-keyguard');
  await sleep(500);
  device.shell('cmd statusbar expand-notifications');
  await sleep(1000);

  let nodes = [];
  let sourcePackages = [];
  let found = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    nodes = device.dumpHierarchy().nodes;
    sourcePackages = [...new Set(nodes.map((node) => node.packageName).filter(Boolean))];
    found = nodes.find(
      (node) => (node.text || '').includes(title) || (node.contentDesc || '').includes(title),
    );
    if (found) break;
    // Kadang dump mengambil window aplikasi/launcher, bukan SystemUI. Buka ulang shade
    // di tengah polling supaya hasilnya deterministik, bukan bergantung satu sleep.
    if (attempt === 3) {
      device.shell('cmd statusbar collapse');
      await sleep(300);
      device.shell('cmd statusbar expand-notifications');
    }
    await sleep(700);
  }
  const target =
    found ||
    (fallbackXY
      ? { bounds: { centerX: fallbackXY.x, centerY: fallbackXY.y } }
      : null);
  if (!target) {
    device.shell('cmd statusbar collapse');
    return {
      targetFound: false,
      tapped: false,
      tapMethod: 'none',
      sourcePackages,
      beforePid,
      afterPid: device.getPid(),
      crashLines: [],
      rawLog: '',
      logPath: null,
    };
  }
  const tapMethod = found ? 'uiautomator' : `coordinate(${fallbackXY.x},${fallbackXY.y})`;
  const shadeStrings = stringsOfNodes(nodes);
  device.tapXY(target.bounds.centerX, target.bounds.centerY);
  await sleep(6000);
  const afterPid = device.getPid();
  const rawLog = device.shell(`logcat -d -T '${logMark}'`, { allowFailure: true, timeout: 60000 });
  const crashLines = rawLog
    .split(/\r?\n/)
    .filter((line) =>
      /FATAL EXCEPTION|Cannot access database on the main thread|LauncherActivity|Process: host\.exp\.exponent/.test(
        line,
      ),
    );
  const saved = evidence.log(`tap-${label}.log`, rawLog);
  tapLogs.push({ label, rawLog, crashLines, sourcePackages, tapMethod });
  const afterNodes = device.dumpHierarchy().nodes;
  return {
    targetFound: true,
    tapped: true,
    tapMethod,
    sourcePackages,
    beforePid,
    afterPid,
    crashLines,
    rawLog,
    logPath: saved.relativePath,
    shadeStrings,
    afterStrings: stringsOfNodes(afterNodes),
  };
}

async function run({ device, evidence, checks, info, logcatStart }) {
  const shadeTapFallback = {
    x: Math.round(info.screen.width / 2),
    y: Math.round(info.screen.height * 0.375),
  };
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah data dibersihkan');
  await loginDevelopment(device, 'login development');

  // ---------------------------------------------------------------- R-01
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, {
    timeout: 25000,
    label: 'layar Pengaturan',
  });
  await sleep(800);
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'open-reminders-screen' }, {
    direction: 'down',
    maxScrolls: 22,
    label: 'tombol Buka pengingat',
    settle: 900,
  });
  await waitFor(device, { id: 'reminder-permission-status' }, {
    timeout: 20000,
    label: 'layar Pengingat dari Pengaturan',
  });
  await sleep(1000);
  const initialDump = evidence.hierarchy(device, 'r01-reminders-initial.xml');
  const initial = readReminderScreen(device);
  const permission = permissionFromText(initial.permissionText);
  const allowedPermissions = ['Diizinkan', 'Ditolak', 'Belum diminta'];
  checks.check(
    'R-01',
    'Membuka /reminders dari Pengaturan menampilkan status izin jujur dan saklar pengingat',
    {
      expected:
        'Judul Pengingat; status izin salah satu dari Diizinkan/Ditolak/Belum diminta; "Pengingat terjadwal: 0"; "Pengingat sedang nonaktif."; saklar off; tidak mengklaim aktif',
      evidence: [initialDump.relativePath],
    },
    () => {
      const missing = [];
      for (const item of [
        'Pengingat',
        'Izin notifikasi',
        'Pengingat tugas dan kelas',
        'Pengingat berikutnya',
        'Pengingat terjadwal: 0',
        'Pengingat sedang nonaktif.',
        'Pengingat belum aktif, belum ada pengingat yang dijadwalkan.',
      ]) {
        if (!initial.strings.includes(item)) missing.push(item);
      }
      if (!allowedPermissions.includes(permission)) missing.push(`status izin valid (didapat "${permission}")`);
      if (!initial.permissionText.startsWith('Status izin notifikasi perangkat: ')) {
        missing.push('teks status izin perangkat');
      }
      if (!initial.switchNode) missing.push('saklar reminders-enabled-switch');
      else if (String(initial.switchNode.checked) === 'true') missing.push('saklar harus off di awal');
      if (permission !== 'Diizinkan' && !initial.strings.includes('Pengingat belum aktif.')) {
        missing.push('pesan Pengingat belum aktif.');
      }
      if (initial.strings.includes('Pengingat aktif untuk akun ini.')) {
        missing.push('tidak boleh mengklaim aktif sebelum diaktifkan');
      }
      return {
        pass: missing.length === 0,
        actual:
          missing.length === 0
            ? `Status izin: ${permission}; saklar off; Pengingat terjadwal: 0; pesan belum aktif sesuai izin`
            : `Gagal: ${missing.join(' ; ')}`,
      };
    },
  );
  evidence.screenshot(device, 'r01-reminders-initial.png');

  // ---------------------------------------------------------------- R-02
  await tapSelector(device, { id: 'reminders-enabled-switch' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'saklar Pengingat tugas dan kelas',
    settle: 1200,
  });
  await sleep(1500);
  let afterEnable = readReminderScreen(device);
  if (permission !== 'Diizinkan') {
    // Bila OS belum mengizinkan, tombol permintaan izin muncul. Coba minta izin eksplisit.
    const requestButton = find(device.dumpHierarchy().nodes, { id: 'request-notification-permission' });
    if (requestButton) {
      device.tapXY(requestButton.bounds.centerX, requestButton.bounds.centerY);
      await sleep(2500);
      afterEnable = readReminderScreen(device);
    }
  }
  const afterPermission = permissionFromText(afterEnable.permissionText);
  const enabledDump = evidence.hierarchy(device, 'r02-reminders-enabled.xml');
  checks.check(
    'R-02',
    'Mengaktifkan pengingat meminta izin notifikasi (atau sesuai status OS) dan status menjadi aktif',
    {
      expected:
        'Setelah izin granted dan saklar diaktifkan: "Pengingat aktif untuk akun ini.", saklar checked, "Pengingat terjadwal: 0"',
      evidence: [enabledDump.relativePath],
    },
    () => {
      if (afterPermission !== 'Diizinkan') {
        return {
          pass:
            afterEnable.enabledStatus === 'Pengingat belum aktif karena izin notifikasi belum diberikan.' ||
            afterEnable.strings.includes('Pengingat belum aktif.'),
          actual: `Izin OS belum granted (${afterPermission}); UI menampilkan status jujur: ${afterEnable.enabledStatus}`,
        };
      }
      const pass =
        afterEnable.enabledStatus === 'Pengingat aktif untuk akun ini.' &&
        String(afterEnable.switchNode?.checked) === 'true' &&
        afterEnable.count === 'Pengingat terjadwal: 0';
      return {
        pass,
        actual: `status="${afterEnable.enabledStatus}", checked=${afterEnable.switchNode?.checked}, "${afterEnable.count}"`,
      };
    },
  );
  evidence.screenshot(device, 'r02-reminders-enabled.png');

  // ---------------------------------------------------------------- R-10 (channel reminders)
  const channelLines = await waitForReminderChannel(device, 20000);
  const reminderChannelLine = channelLines.find((line) => line.includes("mId='reminders'"));
  const channelText = channelLines.length
    ? channelLines.join(String.fromCharCode(10))
    : '(tidak ada NotificationChannel untuk paket target)';
  const channelLog = evidence.log('notification-channel-reminders.txt', channelText);
  checks.check(
    'R-10',
    'Channel notifikasi "reminders" dibuat di Android dengan nama dan importance HIGH',
    {
      expected:
        "NotificationChannel dengan mId='reminders', mName=Pengingat ManxTask, mImportance=4, mDeleted=false untuk paket target",
      evidence: [channelLog.relativePath],
    },
    () => {
      if (!reminderChannelLine) {
        return {
          pass: false,
          actual: `Channel 'reminders' tidak ditemukan; ${channelLines.length} channel terbaca untuk ${device.targetPackage}`,
        };
      }
      const pass =
        reminderChannelLine.includes('mName=Pengingat ManxTask') &&
        reminderChannelLine.includes('mImportance=4,') &&
        reminderChannelLine.includes('mDeleted=false');
      return { pass, actual: reminderChannelLine.slice(0, 420) };
    },
  );

  // ---------------------------------------------------------------- R-03 + R-07 (tugas)
  const nowA = deviceNow(device);
  const triggerA = alignTrigger(nowA, 4);
  const dueA = new Date(triggerA.getTime() + TASK_REMINDER_LEAD * 60_000);
  await createTaskViaUi(device, { title: TASK_A_TITLE, dueDate: dueA });
  await openRemindersScreen(device, 'layar Pengingat setelah buat tugas A');
  await waitForScheduledCount(device, 1, 'jadwal tugas A');
  await waitForExpoAlarms(device, 1, 'alarm tugas A');
  const countADump = evidence.hierarchy(device, 'r03-reminders-after-task.xml');
  const screenA = readReminderScreen(device);
  const alarmsA = expoAlarmTimes(device);

  checks.check(
    'R-03a',
    'Tugas dengan pengingat di masa depan terjadwal di /reminders dan AlarmManager',
    {
      expected: `Pengingat terjadwal: 1; daftar menampilkan "${TASK_A_TITLE}"; alarm expo pada ${localLabel(triggerA)}`,
      evidence: [countADump.relativePath],
    },
    () => {
      const pass =
        screenA.count === 'Pengingat terjadwal: 1' &&
        screenA.strings.some((value) => value.includes(`Pengingat tugas: ${TASK_A_TITLE}`)) &&
        alarmsA.includes(`${localLabel(triggerA)}:00`);
      return {
        pass,
        actual: `count="${screenA.count}", daftar=${screenA.strings.some((v) => v.includes(TASK_A_TITLE))}, alarm=${JSON.stringify(alarmsA)}`,
      };
    },
  );
  evidence.screenshot(device, 'r03-reminders-task-scheduled.png');
  captureRuntimeSegment(device, evidence, logcatStart, 'pid1');

  // Mode pesawat: notifikasi lokal tetap harus muncul (REM-01 / R-07).
  // Flow tidak mengubah mode pesawat lewat adb: di MuMuPlayer perintah
  // `cmd connectivity airplane-mode enable` / `svc wifi disable` membekukan shell guest.
  // Jalankan flow saat perangkat sudah offline (airplane_mode_on=1) + adb reverse 8081.
  const airplaneState = String(device.shell('settings get global airplane_mode_on')).trim();

  device.shell('input keyevent 3');
  await sleep(800);
  device.shell('input keyevent 26');

  const notifA = await waitForTaskNotification(
    device,
    `Pengingat tugas: ${TASK_A_TITLE}`,
    triggerA,
    evidence,
    'task-a',
    240000,
  );

  checks.check(
    'R-03',
    'Notifikasi lokal tugas muncul saat aplikasi di latar belakang / layar terkunci',
    {
      expected: `Notifikasi "Pengingat tugas: ${TASK_A_TITLE}" muncul di dumpsys notification dengan latensi terukur`,
      evidence: notifA ? [notifA.relativePath] : [],
    },
    () => ({
      pass: Boolean(notifA),
      actual: notifA
        ? `Muncul; latensi ${notifA.latencyMs} ms dari waktu pengingat ${localLabel(triggerA)}; baris: ${notifA.lines.join(' || ').slice(0, 400)}`
        : 'Tidak muncul dalam 240 detik',
    }),
  );

  if (airplaneState === '1') {
    checks.check(
      'R-07',
      'Pengingat tetap muncul saat mode pesawat/offline (REM-01)',
      {
        expected: 'airplane_mode_on=1 saat pemicu dan notifikasi tetap muncul',
      },
      () => ({
        pass: Boolean(notifA),
        actual: `airplane_mode_on=${airplaneState}, notifikasi=${notifA ? 'muncul' : 'tidak muncul'}`,
      }),
    );
  } else {
    checks.notVerified(
      'R-07',
      'Pengingat tetap muncul saat mode pesawat/offline (REM-01)',
      `TIDAK DIJALANKAN: airplane_mode_on=${airplaneState}; MuMuPlayer membekukan shell guest saat mode pesawat/Wi-Fi diubah lewat adb. Jalankan flow saat perangkat sudah offline.`,
    );
  }

  // ---------------------------------------------------------------- R-04 (tap)
  const tapA = await attemptNotificationTap(
    device,
    `Pengingat tugas: ${TASK_A_TITLE}`,
    evidence,
    'task-a',
    { fallbackXY: shadeTapFallback },
  );
  const crashedA = tapA.crashLines.some((line) => /FATAL EXCEPTION/.test(line));
  if (!tapA.targetFound) {
    checks.check(
      'R-04',
      'Mengetuk notifikasi tugas membuka detail tugas yang sesuai',
      { expected: 'Detail tugas tampil setelah notifikasi diketuk' },
      () => ({ pass: false, actual: 'Notifikasi tidak ditemukan di shade untuk diketuk' }),
    );
  } else if (crashedA) {
    checks.notVerified(
      'R-04',
      'Mengetuk notifikasi tugas membuka detail tugas yang sesuai',
      `TERBLOKIR: Expo Go 58.0.7 crash internal (LauncherActivity/Room main thread) sebelum kode ManxTask berjalan. pid ${tapA.beforePid} -> ${tapA.afterPid}. Baris: ${tapA.crashLines.slice(0, 4).join(' || ')}. Bukti: ${tapA.logPath}`,
      { evidence: [tapA.logPath] },
    );
  } else {
    checks.check(
      'R-04',
      'Mengetuk notifikasi tugas membuka detail tugas yang sesuai',
      { expected: `Layar "Detail tugas" menampilkan judul "${TASK_A_TITLE}"` },
      () => {
        const strings = tapA.afterStrings;
        const pass =
          strings.includes('Detail tugas') && strings.some((value) => value.includes(TASK_A_TITLE));
        return { pass, actual: strings.slice(0, 20).join(' | ') };
      },
    );
  }

  if (crashedA) {
    await relaunchAndLogin(device, 'login setelah tap tugas A');
  } else {
    // Kembalikan ke daftar tugas agar langkah berikutnya mulai dari state bersih.
    device.shell('input keyevent 4');
    await sleep(800);
  }

  // ---------------------------------------------------------------- R-05 (ubah tenggat lalu selesaikan)
  const nowB = deviceNow(device);
  const triggerB1 = alignTrigger(nowB, 6);
  const dueB1 = new Date(triggerB1.getTime() + TASK_REMINDER_LEAD * 60_000);
  await createTaskViaUi(device, { title: TASK_B_TITLE, dueDate: dueB1 });
  await openRemindersScreen(device, 'layar Pengingat setelah buat tugas B');
  await waitForScheduledCount(device, 1, 'jadwal awal tugas B');

  // Ubah tenggat +4 menit -> pengingat lama harus dibatalkan.
  const dueB2 = new Date(dueB1.getTime() + 4 * 60_000);
  const triggerB2 = new Date(triggerB1.getTime() + 4 * 60_000);
  await editTaskDueViaUi(device, { title: TASK_B_TITLE, newDueDate: dueB2 });
  await openRemindersScreen(device, 'layar Pengingat setelah ubah tugas B');
  await waitForScheduledCount(device, 1, 'jadwal baru tugas B');
  await waitForAlarmAt(device, `${localLabel(triggerB2)}:00`, 'alarm baru tugas B');
  const screenB2 = readReminderScreen(device);
  const alarmsB2 = expoAlarmTimes(device);

  const waitOldMs = Math.max(1000, triggerB1.getTime() + 12000 - Date.now());
  if (waitOldMs > 0) await sleep(waitOldMs);
  const dumpAfterOld = readNotificationDump(device);
  const oldFired = notificationHasTitle(dumpAfterOld, `Pengingat tugas: ${TASK_B_TITLE}`);

  // Selesaikan tugas B -> pengingat baru juga dibatalkan.
  await openTaskDetailViaUi(device, TASK_B_TITLE);
  await completeTaskOnDetail(device);
  await openRemindersScreen(device, 'layar Pengingat setelah selesaikan tugas B');
  await waitForScheduledCount(device, 0, 'jadwal tugas B setelah selesai');
  await waitForExpoAlarms(device, 0, 'alarm setelah tugas B selesai');
  const alarmsAfterComplete = expoAlarmTimes(device);
  await sleep(3000);
  const dumpAfterComplete = readNotificationDump(device);
  const newFiredBeforeDue = notificationHasTitle(dumpAfterComplete, `Pengingat tugas: ${TASK_B_TITLE}`);

  const editEvidenceDump = evidence.hierarchy(device, 'r05-reminders-after-complete.xml');
  checks.check(
    'R-05',
    'Perubahan tenggat lalu penyelesaian tugas membatalkan pengingat lama dan tidak menggandakan notifikasi',
    {
      expected: `Setelah ubah tenggat: count=1, alarm hanya pada ${localLabel(triggerB2)}; pada waktu lama (${localLabel(triggerB1)}) tidak ada notifikasi; setelah selesai: count=0 dan alarm expo kosong`,
      evidence: [editEvidenceDump.relativePath],
    },
    () => {
      const pass =
        screenB2.count === 'Pengingat terjadwal: 1' &&
        alarmsB2.length === 1 &&
        alarmsB2[0] === `${localLabel(triggerB2)}:00` &&
        !oldFired &&
        alarmsAfterComplete.length === 0 &&
        !newFiredBeforeDue;
      return {
        pass,
        actual: `setelah ubah: count="${screenB2.count}", alarm=${JSON.stringify(alarmsB2)}, notifikasi lama muncul=${oldFired}; setelah selesai: alarm=${JSON.stringify(alarmsAfterComplete)}, notifikasi baru muncul=${newFiredBeforeDue}`,
      };
    },
  );

  // ---------------------------------------------------------------- R-06 (kelas mingguan)
  await createSubjectViaUi(device, SUBJECT_NAME);
  const nowC = deviceNow(device);
  const triggerC = alignTrigger(nowC, 4);
  const startC = new Date(triggerC.getTime() + CLASS_REMINDER_LEAD * 60_000);
  const endC = new Date(startC.getTime() + 20 * 60_000);
  if (startC.getDate() !== endC.getDate()) {
    throw new Error('Waktu uji kelas melewati tengah malam; jalankan flow sebelum pukul 23.30.');
  }
  await createClassViaUi(device, {
    subjectName: SUBJECT_NAME,
    startDate: startC,
    endDate: endC,
  });
  await openRemindersScreen(device, 'layar Pengingat setelah buat kelas');
  await waitForScheduledCount(device, CLASS_REMINDER_OCCURRENCES, 'jadwal kelas');
  await waitForExpoAlarms(device, CLASS_REMINDER_OCCURRENCES, 'alarm kelas');
  const classDump = evidence.hierarchy(device, 'r06-reminders-class.xml');
  const screenC = readReminderScreen(device);
  const alarmsC = expoAlarmTimes(device);

  checks.check(
    'R-06a',
    'Kelas mingguan dengan pengingat dekat terjadwal untuk 8 pertemuan ke depan',
    {
      expected: `Pengingat terjadwal: ${CLASS_REMINDER_OCCURRENCES}; daftar menampilkan "Pengingat jadwal: ${SUBJECT_NAME}"; alarm expo pada ${localLabel(triggerC)}`,
      evidence: [classDump.relativePath],
    },
    () => {
      const pass =
        screenC.count === `Pengingat terjadwal: ${CLASS_REMINDER_OCCURRENCES}` &&
        screenC.strings.some((value) => value.includes(`Pengingat jadwal: ${SUBJECT_NAME}`)) &&
        alarmsC.length >= CLASS_REMINDER_OCCURRENCES &&
        alarmsC.includes(`${localLabel(triggerC)}:00`);
      return {
        pass,
        actual: `count="${screenC.count}", alarm=${JSON.stringify(alarmsC)}`,
      };
    },
  );
  evidence.screenshot(device, 'r06-reminders-class-scheduled.png');

  device.shell('input keyevent 3');
  await sleep(800);
  device.shell('input keyevent 26');

  const notifC = await waitForTaskNotification(
    device,
    `Pengingat jadwal: ${SUBJECT_NAME}`,
    triggerC,
    evidence,
    'class',
    240000,
  );
  checks.check(
    'R-06',
    'Notifikasi pengingat kelas muncul dan berisi jadwal kelas',
    {
      expected: `Notifikasi "Pengingat jadwal: ${SUBJECT_NAME}" muncul dengan latensi terukur`,
      evidence: notifC ? [notifC.relativePath] : [],
    },
    () => ({
      pass: Boolean(notifC),
      actual: notifC
        ? `Muncul; latensi ${notifC.latencyMs} ms dari ${localLabel(triggerC)}; baris: ${notifC.lines.join(' || ').slice(0, 400)}`
        : 'Tidak muncul dalam 240 detik',
    }),
  );

  // Tap notifikasi kelas (R-06 tap) - kemungkinan terblokir bug Expo Go yang sama.
  const tapC = await attemptNotificationTap(
    device,
    `Pengingat jadwal: ${SUBJECT_NAME}`,
    evidence,
    'class',
    { fallbackXY: shadeTapFallback },
  );
  const crashedC = tapC.crashLines.some((line) => /FATAL EXCEPTION/.test(line));
  if (!tapC.targetFound) {
    checks.check(
      'R-06b',
      'Mengetuk notifikasi kelas membuka detail jadwal kelas',
      { expected: 'Detail jadwal tampil setelah notifikasi kelas diketuk' },
      () => ({ pass: false, actual: 'Notifikasi kelas tidak ditemukan di shade' }),
    );
  } else if (crashedC) {
    checks.notVerified(
      'R-06b',
      'Mengetuk notifikasi kelas membuka detail jadwal kelas',
      `TERBLOKIR: Expo Go 58.0.7 crash internal (LauncherActivity/Room main thread) sebelum kode ManxTask berjalan. pid ${tapC.beforePid} -> ${tapC.afterPid}. Baris: ${tapC.crashLines.slice(0, 4).join(' || ')}. Bukti: ${tapC.logPath}`,
      { evidence: [tapC.logPath] },
    );
  } else {
    checks.check(
      'R-06b',
      'Mengetuk notifikasi kelas membuka detail jadwal kelas',
      { expected: `Layar "Detail jadwal" menampilkan "${SUBJECT_NAME}"` },
      () => {
        const strings = tapC.afterStrings;
        const pass =
          strings.includes('Detail jadwal') && strings.some((value) => value.includes(SUBJECT_NAME));
        return { pass, actual: strings.slice(0, 20).join(' | ') };
      },
    );
  }

  if (crashedC) {
    await relaunchAndLogin(device, 'login setelah tap kelas');
  } else {
    device.shell('input keyevent 4');
    await sleep(800);
  }

  // ---------------------------------------------------------------- R-08 (force-stop/restart)
  const nowD = deviceNow(device);
  const triggerD = alignTrigger(nowD, 6);
  const dueD = new Date(triggerD.getTime() + TASK_REMINDER_LEAD * 60_000);
  await createTaskViaUi(device, { title: TASK_D_TITLE, dueDate: dueD });
  await openRemindersScreen(device, 'layar Pengingat sebelum force-stop');
  await waitForScheduledCount(
    device,
    CLASS_REMINDER_OCCURRENCES + 1,
    'jadwal sebelum force-stop',
  );
  await waitForExpoAlarms(device, CLASS_REMINDER_OCCURRENCES + 1, 'alarm sebelum force-stop');
  const alarmsBeforeStop = expoAlarmTimes(device);

  device.forceStopExpo();
  await sleep(2500);
  const pidAfterStop = device.getPid();
  const alarmsAfterStop = expoAlarmTimes(device);

  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah force-stop');
  await loginDevelopment(device, 'login setelah force-stop');
  await openRemindersScreen(device, 'layar Pengingat setelah restart');
  await waitForScheduledCount(
    device,
    CLASS_REMINDER_OCCURRENCES + 1,
    'jadwal setelah restart',
  );
  await waitForExpoAlarms(device, CLASS_REMINDER_OCCURRENCES + 1, 'alarm setelah restart');
  const alarmsAfterRestart = expoAlarmTimes(device);
  const restartDump = evidence.hierarchy(device, 'r08-reminders-after-restart.xml');

  device.shell('input keyevent 3');
  await sleep(800);
  device.shell('input keyevent 26');
  const notifD = await waitForTaskNotification(
    device,
    `Pengingat tugas: ${TASK_D_TITLE}`,
    triggerD,
    evidence,
    'task-d-restart',
    240000,
  );

  checks.check(
    'R-08',
    'Setelah force-stop/restart aplikasi, pengingat yang masih akan datang dijadwalkan ulang (REM-07)',
    {
      expected: `force-stop menghapus alarm (0); setelah relaunch+login alarm dijadwalkan ulang dan notifikasi "${TASK_D_TITLE}" muncul pada ${localLabel(triggerD)}`,
      evidence: [restartDump.relativePath, notifD ? notifD.relativePath : ''],
    },
    () => {
      const pass =
        alarmsBeforeStop.length >= CLASS_REMINDER_OCCURRENCES + 1 &&
        pidAfterStop === null &&
        alarmsAfterStop.length === 0 &&
        alarmsAfterRestart.length >= CLASS_REMINDER_OCCURRENCES + 1 &&
        Boolean(notifD);
      return {
        pass,
        actual: `sebelum stop=${alarmsBeforeStop.length} alarm, pid setelah stop=${pidAfterStop}, alarm setelah stop=${alarmsAfterStop.length}, alarm setelah restart=${alarmsAfterRestart.length}, notifikasi setelah restart=${notifD ? `muncul (latensi ${notifD.latencyMs} ms)` : 'tidak muncul'}`,
      };
    },
  );
  evidence.screenshot(device, 'r08-reminders-after-restart.png');

  // ---------------------------------------------------------------- R-12 (tap saat app foreground)
  device.shell('input keyevent 224');
  await sleep(400);
  device.shell('wm dismiss-keyguard');
  await sleep(400);
  device.launchExpo(EXPO_URL);
  await waitFor(device, { id: 'reminder-permission-status' }, {
    timeout: 20000,
    label: 'app foreground di /reminders sebelum tap',
  });
  await sleep(800);
  const tapD = await attemptNotificationTap(
    device,
    `Pengingat tugas: ${TASK_D_TITLE}`,
    evidence,
    'task-d-foreground',
    { fallbackXY: shadeTapFallback },
  );
  checks.check(
    'R-12',
    'Mengetuk notifikasi saat aplikasi di foreground membuka detail tugas',
    { expected: `Layar "Detail tugas" menampilkan "${TASK_D_TITLE}" tanpa crash` },
    () => {
      if (!tapD.targetFound) {
        return { pass: false, actual: 'Notifikasi tugas D tidak ditemukan di shade' };
      }
      const crashed = tapD.crashLines.some((line) => line.includes('FATAL EXCEPTION'));
      const pass =
        !crashed &&
        tapD.afterStrings.includes('Detail tugas') &&
        tapD.afterStrings.some((value) => value.includes(TASK_D_TITLE));
      return {
        pass,
        actual: `tapMethod=${tapD.tapMethod}; crash=${crashed}; pid ${tapD.beforePid}->${tapD.afterPid}; strings: ${tapD.afterStrings.slice(0, 20).join(' | ')}`,
      };
    },
  );

  // ---------------------------------------------------------------- R-11 (tap dari cold start)
  const nowE = deviceNow(device);
  const triggerE = alignTrigger(nowE, 4);
  const dueE = new Date(triggerE.getTime() + TASK_REMINDER_LEAD * 60_000);
  await createTaskViaUi(device, { title: TASK_E_TITLE, dueDate: dueE });
  const notifE = await waitForTaskNotification(
    device,
    `Pengingat tugas: ${TASK_E_TITLE}`,
    triggerE,
    evidence,
    'task-e-cold',
    240000,
  );
  device.shell('input keyevent 3');
  await sleep(1000);
  device.shell(`am kill ${device.targetPackage}`);
  let pidAfterKill = device.getPid();
  for (let attempt = 0; attempt < 10 && pidAfterKill; attempt += 1) {
    await sleep(500);
    pidAfterKill = device.getPid();
  }
  if (pidAfterKill) {
    device.forceStopExpo();
    await sleep(1000);
    pidAfterKill = device.getPid();
  }
  const coldDump = readNotificationDump(device);
  const coldNotificationPresent = notificationHasTitle(coldDump, `Pengingat tugas: ${TASK_E_TITLE}`);
  const tapE = coldNotificationPresent
    ? await attemptNotificationTap(
        device,
        `Pengingat tugas: ${TASK_E_TITLE}`,
        evidence,
        'task-e-cold',
        { fallbackXY: shadeTapFallback },
      )
    : {
        targetFound: false,
        tapMethod: 'none',
        sourcePackages: [],
        crashLines: [],
        beforePid: null,
        afterPid: device.getPid(),
        afterStrings: [],
        rawLog: '',
        logPath: null,
      };
  let coldDetailSeen = false;
  let coldLoginSeen = false;
  let coldFinalStrings = [];
  if (tapE.targetFound) {
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const nodes = device.dumpHierarchy().nodes;
      coldFinalStrings = stringsOfNodes(nodes);
      if (
        coldFinalStrings.includes('Detail tugas') &&
        coldFinalStrings.some((value) => value.includes(TASK_E_TITLE))
      ) {
        coldDetailSeen = true;
        break;
      }
      if (nodes.some((node) => node.resourceId === 'login-email')) {
        coldLoginSeen = true;
        break;
      }
      await sleep(700);
    }
    if (coldLoginSeen) {
      // Development auth tidak menyimpan sesi antar proses; setelah login respons notifikasi diproses.
      await loginDevelopment(device, 'login setelah cold start', { waitFor: null });
      const detailDeadline = Date.now() + 30000;
      while (Date.now() < detailDeadline) {
        coldFinalStrings = stringsOfNodes(device.dumpHierarchy().nodes);
        if (
          coldFinalStrings.includes('Detail tugas') &&
          coldFinalStrings.some((value) => value.includes(TASK_E_TITLE))
        ) {
          coldDetailSeen = true;
          break;
        }
        await sleep(600);
      }
    }
  }
  checks.check(
    'R-11',
    'Mengetuk notifikasi saat aplikasi ditutup (cold start) membuka detail tugas setelah login',
    {
      expected: `Proses mati (pid null), notifikasi tetap ada, tap -> login -> detail tugas "${TASK_E_TITLE}" tanpa crash`,
    },
    () => {
      const crashed = tapE.crashLines.some((line) => line.includes('FATAL EXCEPTION'));
      const pass =
        Boolean(notifE) && tapE.targetFound && pidAfterKill === null && !crashed && coldDetailSeen;
      return {
        pass,
        actual: `notif muncul=${Boolean(notifE)}; pid setelah kill=${pidAfterKill}; notifikasi tetap ada=${coldNotificationPresent}; tap=${tapE.targetFound} (${tapE.tapMethod}); login=${coldLoginSeen}; crash=${crashed}; detail terlihat=${coldDetailSeen}`,
      };
    },
  );

  // ---------------------------------------------------------------- R-13 (logout membatalkan pengingat)
  await openSettings(device, 'Pengaturan sebelum logout pengingat');
  await openLogoutDialog(device);
  await confirmLogout(device, 'konfirmasi logout pengingat');
  await sleep(1500);
  const alarmsAfterLogout = expoAlarmTimes(device);
  const pidAfterLogout = device.getPid();
  checks.check(
    'R-13',
    'Logout membatalkan semua pengingat terjadwal (0 alarm tersisa)',
    {
      expected: 'Setelah logout: 0 alarm expo di AlarmManager, aplikasi tetap di layar login',
    },
    () => ({
      pass: alarmsAfterLogout.length === 0 && pidAfterLogout !== null,
      actual: `alarm setelah logout=${alarmsAfterLogout.length} ${JSON.stringify(alarmsAfterLogout)}; pid=${pidAfterLogout}`,
    }),
  );

  // ---------------------------------------------------------------- R-14 (ganti akun)
  const newAccountEmail = `pengingat-baru-${Date.now()}@manxtask.local`;
  await registerAccount(device, {
    name: 'Akun Pengingat Baru',
    email: newAccountEmail,
    password: 'uji12345',
  });
  openRoute(device, EXPO_URL, '/reminders');
  await waitFor(device, { id: 'reminder-permission-status' }, {
    timeout: 30000,
    label: 'layar Pengingat akun baru',
  });
  await sleep(1200);
  const newAccountScreen = readReminderScreen(device);
  const newAccountAlarms = expoAlarmTimes(device);
  const newAccountDump = evidence.hierarchy(device, 'r14-reminders-akun-baru.xml');
  checks.check(
    'R-14',
    'Akun baru setelah ganti akun tidak mewarisi pengingat akun sebelumnya',
    {
      expected:
        'Pengingat terjadwal: akun baru 0; 0 alarm expo; tidak ada judul pengingat akun lama (saklar global perangkat tidak direset)',
      evidence: [newAccountDump.relativePath],
    },
    () => {
      const leaked = newAccountScreen.strings.filter(
        (value) =>
          value.includes(TASK_D_TITLE) ||
          value.includes(TASK_E_TITLE) ||
          value.includes(SUBJECT_NAME),
      );
      // AppState.settings.remindersEnabled adalah preferensi perangkat (src/core/types.ts
      // DeviceSettings), bukan per akun; yang wajib untuk akun baru adalah 0 pengingat
      // terjadwal, 0 alarm, dan tidak ada data/pengingat akun lama yang terbawa.
      const pass =
        newAccountScreen.count === 'Pengingat terjadwal: 0' &&
        newAccountAlarms.length === 0 &&
        leaked.length === 0;
      return {
        pass,
        actual: `count="${newAccountScreen.count}", checked=${newAccountScreen.switchNode?.checked}, alarm=${newAccountAlarms.length}, bocor=${leaked.length}`,
      };
    },
  );
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'reminders-notifications',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('reminders-notifications', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7C E2E: REMINDERS & LOCAL NOTIFICATIONS ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(
      `Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`,
    );
    console.log(
      `Device : ${info.deviceType} | ${info.manufacturer} ${info.marketName || info.model} (${info.model}), Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`,
    );
    console.log(`Serial : ${device.serial}`);

    let failure = null;
    try {
      await run({ device, evidence, checks, info, logcatStart });
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, 'phase7c-reminders-logcat.txt', logcatStart, pid);

    const tapRawLogs = tapLogs.map((entry) => entry.rawLog);
    const allRawLogs = [
      logcat.raw,
      ...runtimeSegments.map((segment) => segment.raw ?? ''),
      ...tapRawLogs,
    ];
    const combinedLogs = allRawLogs.join('\n');
    const segmentErrors = runtimeSegments.flatMap((segment) => segment.errorLines);
    const tapErrors = tapRawLogs.flatMap((raw) => findRuntimeErrorLines(raw));
    const allErrorLines = [...new Set([...logcat.errorLines, ...segmentErrors, ...tapErrors])];
    const jsErrorLines = allErrorLines.filter(
      (line) =>
        /ReactNativeJS/.test(line) &&
        /(?:Error|TypeError|ReferenceError|SyntaxError|RangeError)/.test(line),
    );
    const fatalLines = allErrorLines.filter((line) => /FATAL EXCEPTION/.test(line));
    const leakedPasswords = TEST_PASSWORDS.filter((password) => combinedLogs.includes(password));

    checks.check(
      'R-09',
      'Tidak ada error runtime JS ManxTask (ReactNativeJS Error) dan tidak ada kata sandi uji di logcat',
      {
        expected:
          '0 baris ReactNativeJS Error/TypeError/ReferenceError/SyntaxError/RangeError; 0 kata sandi uji di logcat',
        evidence: [logcat.relativePath],
      },
      () => ({
        pass: jsErrorLines.length === 0 && leakedPasswords.length === 0,
        actual: `JS errors=${jsErrorLines.length}${jsErrorLines.length ? `: ${jsErrorLines.slice(0, 3).join(' || ')}` : ''}; kata sandi bocor=${leakedPasswords.length ? leakedPasswords.join(', ') : 'tidak ada'}`,
      }),
    );

    checks.check(
      'R-09b',
      'Tidak ada FATAL EXCEPTION di logcat selama flow (aplikasi yang diuji)',
      {
        expected: '0 baris FATAL EXCEPTION',
        evidence: [logcat.relativePath],
      },
      () => ({
        pass: fatalLines.length === 0,
        actual:
          fatalLines.length === 0
            ? '0 FATAL EXCEPTION'
            : `${fatalLines.length} baris FATAL EXCEPTION: ${fatalLines.slice(0, 3).join(' || ')}`,
      }),
    );

    const finishedAt = new Date().toISOString();
    const summary = summarize(checks.checks);
    const report = {
      flow: 'reminders-notifications',
      runId: evidence.runId,
      deviceType: info.deviceType,
      emulator: info.emulator,
      gitHead: evidence.gitHead,
      git: evidence.git,
      startedAt,
      finishedAt,
      expoUrl: EXPO_URL,
      device: info,
      summary,
      checks: checks.checks,
      screenshots: evidence.screenshots,
      runtimeErrors: allErrorLines,
      jsErrorLines,
      fatalLines,
      runtimeSegments: runtimeSegments.map(({ raw: _raw, ...rest }) => rest),
      tapSources: tapLogs.map((entry) => ({
        label: entry.label,
        tapMethod: entry.tapMethod,
        sourcePackages: entry.sourcePackages,
        crashLines: entry.crashLines.length,
      })),
      logcatStart,
      logcatPid: pid,
      leakedPasswords,
      error: failure ? String(failure?.stack || failure) : null,
    };
    const reportName = `reminders-notifications-${evidence.runId}.json`;
    report.reportFile = `.scratch/adb-qa/reports/${reportName}`;
    const reportFile = evidence.writeReport(reportName, report);

    for (const check of checks.checks) {
      console.log(`[${check.status}] ${check.id} ${check.name}`);
      console.log(`        expected: ${check.expected}`);
      console.log(`        actual  : ${check.actual}`);
      if (check.evidence?.length) console.log(`        evidence: ${check.evidence.join(', ')}`);
    }
    console.log(`SUMMARY: ${summary.PASS} PASS, ${summary.FAIL} FAIL, ${summary['NOT VERIFIED']} NOT VERIFIED`);
    console.log(`REPORT: ${reportFile.path}`);
    console.log(`RUNTIME_ERRORS: ${allErrorLines.length}`);

    if (failure) {
      console.error(`FAILED: ${failure.message}`);
      process.exitCode = 1;
      return;
    }
    process.exitCode = summary.FAIL > 0 ? 1 : 0;
  } finally {
    deviceLock.release();
  }
}

main().catch((error) => {
  console.error('REMINDERS_NOTIFICATIONS_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
