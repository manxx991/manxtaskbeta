// Adapter ADB untuk perangkat Android fisik via Expo Go.
// Hanya memakai modul bawaan Node.js; tidak ada dependency eksternal.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseHierarchy } from './selectors.mjs';
import { INPUT_RETRY_MAX_ATTEMPTS, shouldRetryInput } from './inputPolicy.mjs';

export const EXPO_PACKAGE = 'host.exp.exponent';
export const MANXTASK_PACKAGE = 'com.manxtask.dev';
export const DEFAULT_EXPO_URL = 'exp://192.168.18.21:8081';

/**
 * Target aplikasi E2E:
 * - default / E2E_TARGET=expo-go: Expo Go (host.exp.exponent)
 * - E2E_TARGET=apk: build standalone ManxTask (com.manxtask.dev)
 * Saat E2E_TARGET=apk, alur tetap memakai helper yang sama; `launchExpo` membuka
 * MainActivity APK dan `openRoute` memakai deep link scheme `manxtask://`.
 */
export function getTargetMode() {
  return String(process.env.E2E_TARGET || 'expo-go').toLowerCase() === 'apk' ? 'apk' : 'expo-go';
}

export function getTargetPackage() {
  return getTargetMode() === 'apk' ? MANXTASK_PACKAGE : EXPO_PACKAGE;
}

// Parameter resmi Expo SDK 58 untuk menyembunyikan tombol "Tools"/dev menu saat
// otomatis/agent-driven run (docs.expo.dev/debugging/tools, changelog SDK 58).
// Berlaku hanya untuk launch tersebut; tidak mengubah pengaturan tersimpan.
export const DEFAULT_LAUNCHER_PARAMS = [
  '__expo_disable_fab=1',
  '__expo_disable_auto_launch=1',
  '__expo_disable_onboarding=1',
].join('&');

export function withLauncherParams(url) {
  if (process.env.EXPO_HIDE_DEV_MENU === '0') return url;
  const separator = String(url).includes('?') ? '&' : '?';
  return `${url}${separator}${DEFAULT_LAUNCHER_PARAMS}`;
}

function cliOption(name) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : null;
}

function isIpPortSerial(serial) {
  return /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(serial);
}

function isMdnsConnectSerial(serial) {
  return /^adb-.*\._adb-tls-connect\._tcp$/.test(serial);
}

function readSerialNo(adbPath, serial) {
  const result = runAdb(adbPath, ['-s', serial, 'shell', 'getprop', 'ro.serialno'], {
    timeout: 15000,
  });
  return result.status === 0 ? String(result.stdout).trim() : '';
}

const WINGET_ADB = path.join(
  process.env.LOCALAPPDATA || '',
  'Microsoft',
  'WinGet',
  'Packages',
  'Google.PlatformTools_Microsoft.Winget.Source_8wekyb3d8bbwe',
  'platform-tools',
  'adb.exe',
);

/** Pesan error ADB yang menandakan transport putus sementara (mis. emulator TCP restart). */
const DISCONNECT_RE =
  /device offline|device '.*' not found|device not found|device still connecting|no devices\/emulators found|protocol fault|connection reset|closed|waiting for device/i;

export function syncSleep(ms) {
  const signal = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(signal, 0, 0, ms);
}

/**
 * Cari executable adb: ADB_PATH env, adb di PATH, lalu lokasi winget Google.PlatformTools.
 */
export function resolveAdbPath() {
  if (process.env.ADB_PATH && fs.existsSync(process.env.ADB_PATH)) return process.env.ADB_PATH;
  const probe = spawnSync('adb', ['version'], { encoding: 'utf8', windowsHide: true });
  if (probe.status === 0) return 'adb';
  if (fs.existsSync(WINGET_ADB)) return WINGET_ADB;
  throw new Error(
    'adb tidak ditemukan. Set ADB_PATH atau pasang Android SDK Platform-Tools (Google.PlatformTools).',
  );
}

export function runAdb(adbPath, args, { binary = false, timeout = 120000 } = {}) {
  const result = spawnSync(adbPath, args, {
    encoding: binary ? 'buffer' : 'utf8',
    timeout,
    windowsHide: true,
    maxBuffer: 128 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  const stdout = binary ? result.stdout : String(result.stdout ?? '');
  const stderr = binary ? '' : String(result.stderr ?? '');
  return { status: result.status, stdout, stderr };
}

export function listDevices(adbPath = resolveAdbPath()) {
  const result = runAdb(adbPath, ['devices', '-l']);
  if (result.status !== 0) {
    throw new Error(`adb devices gagal: ${result.stderr || result.stdout}`);
  }
  return result.stdout
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s+/);
      const [serial, state, ...rest] = parts;
      const props = {};
      for (const token of rest) {
        const index = token.indexOf(':');
        if (index > 0) props[token.slice(0, index)] = token.slice(index + 1);
      }
      return { serial, state, props };
    });
}

export function resolveSerial(adbPath = resolveAdbPath(), requested) {
  const explicit = requested || cliOption('serial') || process.env.ANDROID_SERIAL;
  if (explicit) return explicit;
  const devices = listDevices(adbPath).filter((device) => device.state === 'device');
  if (devices.length === 0) {
    throw new Error(
      'Tidak ada perangkat Android berstatus "device". Pastikan Wireless/USB debugging aktif dan sudah adb connect/pair.',
    );
  }
  // Satu perangkat fisik dapat muncul sebagai dua transport (IP:port dan mDNS TLS).
  // Hanya dua transport tersebut yang boleh digabung, dan hanya bila ro.serialno
  // identik dan tidak kosong. Dua emulator / dua perangkat fisik dengan model sama
  // tidak pernah digabung; runner akan berhenti dan meminta pemilihan eksplisit.
  const infos = devices.map((device) => ({
    ...device,
    serialno: readSerialNo(adbPath, device.serial),
  }));
  const groups = [];
  for (const dev of infos) {
    let merged = false;
    for (const group of groups) {
      for (const other of group) {
        const pair =
          (isIpPortSerial(dev.serial) && isMdnsConnectSerial(other.serial)) ||
          (isMdnsConnectSerial(dev.serial) && isIpPortSerial(other.serial));
        if (pair && dev.serialno && other.serialno && dev.serialno === other.serialno) {
          group.push(dev);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
    if (!merged) groups.push([dev]);
  }
  if (groups.length > 1) {
    const listing = groups
      .map((group) =>
        group
          .map((device) => `${device.serial} (${device.props.model || 'unknown'}/${device.props.device || 'unknown'})`)
          .join(' + '),
      )
      .join(' ; ');
    throw new Error(
      `Lebih dari satu perangkat fisik/emulator terdeteksi: ${listing}. Set ANDROID_SERIAL atau --serial=<serial> secara eksplisit; runner tidak memilih perangkat otomatis.`,
    );
  }
  const group = groups[0];
  // Utamakan transport IP:port agar stabil.
  const ipPort = group.find((device) => isIpPortSerial(device.serial));
  return (ipPort || group[0]).serial;
}

/**
 * Buat objek device untuk satu serial ADB.
 */
export function createDevice({ serial: requestedSerial } = {}) {
  const adbPath = resolveAdbPath();
  const serial = resolveSerial(adbPath, requestedSerial);
  const targetMode = getTargetMode();
  const targetPackage = getTargetPackage();

  const run = (args, { binary = false, allowFailure = false, timeout } = {}) => {
    let result = runAdb(adbPath, ['-s', serial, ...args], { binary, timeout });
    if (result.status !== 0 && DISCONNECT_RE.test(`${result.stderr || ''}\n${result.stdout || ''}`)) {
      // Transport ADB (terutama emulator TCP) dapat putus sementara. Sambungkan ulang lalu ulangi
      // command yang sama, KECUALI input mutasi (tap/keyevent/text) yang tidak boleh di-retry
      // buta agar tidak terjadi double tap/double submit; untuk input hanya transport dipulihkan.
      const isInputMutation =
        args[0] === 'shell' && /^input\s+(tap|keyevent|text)\b/.test(String(args[1] || ''));
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        console.log(
          `[adb] koneksi ${serial} terputus (${args.join(' ').slice(0, 80)}), reconnect (${attempt}/3)`,
        );
        try {
          if (isIpPortSerial(serial)) {
            runAdb(adbPath, ['connect', serial], { timeout: 20000 });
            runAdb(adbPath, ['-s', serial, 'wait-for-device'], { timeout: 10000 });
          } else {
            runAdb(adbPath, ['reconnect'], { timeout: 20000 });
          }
        } catch (error) {
          console.log(`[adb] reconnect gagal: ${error.message}`);
        }
        syncSleep(2000);
        if (isInputMutation) break;
        result = runAdb(adbPath, ['-s', serial, ...args], { binary, timeout });
        if (result.status === 0 || !DISCONNECT_RE.test(`${result.stderr || ''}\n${result.stdout || ''}`)) {
          break;
        }
      }
    }
    if (result.status !== 0 && !allowFailure) {
      const output = String(result.stderr || result.stdout || '').slice(0, 600);
      throw new Error(`adb ${args.join(' ')} gagal (exit ${result.status}): ${output}`);
    }
    return result;
  };

  let cachedScreen = null;

  // Input injection sederhana kadang timeout di emulator saat UI sedang reload (mis. setelah
  // ganti font scale/density). Hanya swipe (scroll) yang aman di-retry otomatis; tap/keyevent
  // tidak di-retry agar tidak terjadi double tap, double submit, atau navigasi ganda.
  // Lihat inputPolicy.mjs.
  const runInput = (command) => {
    const maxAttempts = INPUT_RETRY_MAX_ATTEMPTS;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        device.shell(command, { timeout: 20000 });
        return;
      } catch (error) {
        if (!shouldRetryInput({ command, error, attempt, maxAttempts })) throw error;
        console.log(`[adb] input swipe timeout, ulang (${attempt + 1}/${maxAttempts}): ${command}`);
        syncSleep(1000);
      }
    }
  };

  const device = {
    adbPath,
    serial,
    targetMode,
    targetPackage,

    shell(command, options = {}) {
      return run(['shell', command], options).stdout;
    },

    execOut(args, options = {}) {
      return run(['exec-out', ...args], options).stdout;
    },

    getProp(name) {
      return device.shell(`getprop ${name}`).trim();
    },

    getPid() {
      const out = device.shell(`pidof ${targetPackage}`, { allowFailure: true }).trim();
      return out || null;
    },

    forceStopExpo() {
      device.shell(`am force-stop ${targetPackage}`);
    },

    launchExpo(url) {
      if (targetMode === 'apk') {
        return device.shell(
          `am start -W -n ${targetPackage}/.MainActivity`,
          { allowFailure: true },
        );
      }
      return device.shell(
        `am start -W -a android.intent.action.VIEW -d "${withLauncherParams(url)}" ${EXPO_PACKAGE}`,
        { allowFailure: true },
      );
    },

    openRoute(url, route) {
      if (targetMode === 'apk') {
        const cleanRoute = String(route).replace(/^\//, '');
        return device.shell(
          `am start -W -a android.intent.action.VIEW -d "manxtask://${cleanRoute}" ${targetPackage}`,
          { allowFailure: true },
        );
      }
      const base = String(url).replace(/\/$/, '');
      return device.launchExpo(`${base}/--${route}`);
    },

    clearAppData() {
      device.forceStopExpo();
      syncSleep(1200);
      const output = device.shell(`pm clear ${targetPackage}`);
      if (!/Success/i.test(output)) {
        throw new Error(`pm clear ${targetPackage} gagal: ${output}`);
      }
      syncSleep(1500);
      return output.trim();
    },

    tapXY(x, y) {
      runInput(`input tap ${Math.round(x)} ${Math.round(y)}`);
    },

    swipe(x1, y1, x2, y2, durationMs = 300) {
      runInput(`input swipe ${x1} ${y1} ${x2} ${y2} ${durationMs}`);
    },

    keyevent(code) {
      runInput(`input keyevent ${code}`);
    },

    getFontScale() {
      const raw = device.shell('settings get system font_scale').trim();
      // MuMu/MIUI mengembalikan "null" bila setting belum pernah diisi; nilai efektifnya 1.0.
      // Normalisasi ke "1.0" agar restore dapat dibandingkan secara efektif.
      return raw && raw !== 'null' ? raw : '1.0';
    },

    getScreen({ refresh = false } = {}) {
      if (cachedScreen && !refresh) return cachedScreen;
      const wmSizeRaw = device.shell('wm size').trim();
      const wmDensityRaw = device.shell('wm density').trim();
      const physicalSize = /Physical size:\s*(\d+)x(\d+)/.exec(wmSizeRaw);
      const overrideSize = /Override size:\s*(\d+)x(\d+)/.exec(wmSizeRaw);
      const physicalDensity = /Physical density:\s*(\d+)/.exec(wmDensityRaw);
      const overrideDensity = /Override density:\s*(\d+)/.exec(wmDensityRaw);
      cachedScreen = {
        width: overrideSize ? Number(overrideSize[1]) : Number(physicalSize?.[1] ?? 720),
        height: overrideSize ? Number(overrideSize[2]) : Number(physicalSize?.[2] ?? 1600),
        physicalWidth: Number(physicalSize?.[1] ?? 0),
        physicalHeight: Number(physicalSize?.[2] ?? 0),
        density: overrideDensity
          ? Number(overrideDensity[1])
          : Number(physicalDensity?.[1] ?? 0),
        physicalDensity: Number(physicalDensity?.[1] ?? 0),
        overrideDensity: overrideDensity ? Number(overrideDensity[1]) : null,
        wmSizeRaw,
        wmDensityRaw,
      };
      return cachedScreen;
    },

    setFontScale(value) {
      if (value === null || value === undefined || value === '' || value === 'null') {
        device.shell('settings delete system font_scale');
      } else {
        device.shell(`settings put system font_scale ${value}`);
      }
    },

    logcatNow() {
      return device.shell("date '+%m-%d %H:%M:%S.000'").trim();
    },

    logcatSince(time, pid) {
      if (!pid) return '';
      const pidArg = ` --pid=${pid}`;
      return device.shell(`logcat -d -T '${time}'${pidArg}`, {
        allowFailure: true,
        timeout: 60000,
      });
    },

    screenshotTo(filePath) {
      const data = device.execOut(['screencap', '-p'], { binary: true });
      if (!Buffer.isBuffer(data) || data.length < 8 || data[0] !== 0x89 || data[1] !== 0x50) {
        throw new Error('screencap tidak mengembalikan PNG yang valid');
      }
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, data);
      return data.length;
    },

    dumpHierarchy() {
      let dumped = false;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const result = run(['shell', 'uiautomator dump /sdcard/window_dump.xml'], {
          allowFailure: true,
        });
        if (/dumped to/i.test(result.stdout)) {
          dumped = true;
          break;
        }
        syncSleep(1200);
      }
      if (!dumped) {
        throw new Error('uiautomator dump gagal setelah 6 percobaan');
      }
      const raw = String(device.execOut(['cat', '/sdcard/window_dump.xml']));
      return { raw, nodes: parseHierarchy(raw) };
    },

    deviceInfo() {
      const screen = device.getScreen();

      const pkgInstalled = device
        .shell(`pm list packages ${EXPO_PACKAGE}`)
        .includes(`package:${EXPO_PACKAGE}`);
      const pkgDump = pkgInstalled
        ? device.shell(`dumpsys package ${EXPO_PACKAGE} | grep -E 'versionName|versionCode' | head -4`)
        : '';
      const versionName = /versionName=([^\s]+)/.exec(pkgDump)?.[1] ?? null;
      const versionCode = /versionCode=(\d+)/.exec(pkgDump)?.[1] ?? null;

      const targetInstalled = device
        .shell(`pm list packages ${targetPackage}`)
        .includes(`package:${targetPackage}`);
      const targetDump = targetInstalled
        ? device.shell(`dumpsys package ${targetPackage} | grep -E 'versionName|versionCode' | head -4`)
        : '';
      const targetVersionName = /versionName=([^\s]+)/.exec(targetDump)?.[1] ?? null;
      const targetVersionCode = /versionCode=(\d+)/.exec(targetDump)?.[1] ?? null;

      const hvPlatform = device.getProp('ro.build.hv.platform');
      const qemuProp = device.getProp('ro.kernel.qemu');
      const isEmulator =
        Boolean(hvPlatform) ||
        qemuProp === '1' ||
        /^(127\.0\.0\.1|10\.0\.2\.2):\d+$/.test(device.serial);
      const deviceType = isEmulator ? 'emulator' : 'physical';
      const hostPort = device.serial.includes(':') ? device.serial.split(':')[1] : null;

      return {
        serial: device.serial,
        deviceType,
        emulator: isEmulator
          ? {
              platform: hvPlatform || (qemuProp === '1' ? 'qemu' : null),
              instance:
                process.env.MUMU_INSTANCE ||
                (device.serial.startsWith('127.0.0.1:') && hostPort
                  ? `MuMuPlayerGlobal-12.0-0 (adb 127.0.0.1:${hostPort})`
                  : device.serial),
            }
          : null,
        adbTransports: listDevices(adbPath).map((row) => ({
          serial: row.serial,
          state: row.state,
          model: row.props.model ?? null,
          device: row.props.device ?? null,
        })),
        manufacturer: device.getProp('ro.product.manufacturer'),
        brand: device.getProp('ro.product.brand'),
        model: device.getProp('ro.product.model'),
        marketName: device.getProp('ro.product.marketname'),
        androidRelease: device.getProp('ro.build.version.release'),
        sdk: Number(device.getProp('ro.build.version.sdk')),
        buildId: device.getProp('ro.build.display.id'),
        fingerprint: device.getProp('ro.build.fingerprint'),
        abi: device.getProp('ro.product.cpu.abi'),
        abiList: device.getProp('ro.product.cpu.abilist'),
        wmSizeRaw: device.shell('wm size').trim(),
        wmDensityRaw: device.shell('wm density').trim(),
        screen,
        resolution: `${screen.width}x${screen.height}`,
        density: screen.density,
        fontScale: device.getFontScale(),
        expoGo: {
          package: EXPO_PACKAGE,
          installed: pkgInstalled,
          versionName,
          versionCode,
        },
        targetApp: {
          mode: targetMode,
          package: targetPackage,
          installed: targetInstalled,
          versionName: targetVersionName,
          versionCode: targetVersionCode,
        },
      };
    },
  };

  return device;
}
