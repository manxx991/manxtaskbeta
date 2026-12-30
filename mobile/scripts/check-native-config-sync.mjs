#!/usr/bin/env node
// Memeriksa sinkronisasi konfigurasi app.json dengan proyek native Android yang di-commit.
// Proyek ini sengaja menyimpan mobile/android/ di Git (non-CNG) sehingga expo-doctor check
// appConfigFieldsNotSyncedCheck dinonaktifkan di mobile/package.json. Script ini menggantikan
// pemeriksaan manual untuk field-field native yang dipakai build.
// Usage: node mobile/scripts/check-native-config-sync.mjs [mobileRoot]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(process.argv[2] ?? path.join(here, '..'));
const androidRoot = path.join(mobileRoot, 'android');
const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
const buildGradlePath = path.join(androidRoot, 'app', 'build.gradle');
const stringsPath = path.join(androidRoot, 'app', 'src', 'main', 'res', 'values', 'strings.xml');
const colorsPath = path.join(androidRoot, 'app', 'src', 'main', 'res', 'values', 'colors.xml');
const nightColorsPath = path.join(
  androidRoot,
  'app',
  'src',
  'main',
  'res',
  'values-night',
  'colors.xml',
);
const stylesPath = path.join(androidRoot, 'app', 'src', 'main', 'res', 'values', 'styles.xml');

function readText(file) {
  return fs.readFileSync(file, 'utf8');
}

function readJson(file) {
  return JSON.parse(readText(file));
}

function pluginConfig(plugins, name) {
  for (const plugin of plugins ?? []) {
    if (plugin === name) return { present: true, config: {} };
    if (Array.isArray(plugin) && plugin[0] === name) {
      return { present: true, config: plugin[1] ?? {} };
    }
  }
  return { present: false, config: {} };
}

function xmlValue(xml, tag) {
  const match = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`).exec(xml);
  return match ? match[1] : null;
}

function xmlNamedValue(xml, element, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(
    `<${element}\\s+[^>]*name="${escapedName}"[^>]*>([^<]*)</${element}>`,
  ).exec(xml);
  return match ? match[1] : null;
}

const app = readJson(path.join(mobileRoot, 'app.json')).expo;
const buildGradle = readText(buildGradlePath);
const manifest = readText(manifestPath);
const stringsXml = readText(stringsPath);
const colorsXml = readText(colorsPath);
const nightColorsXml = readText(nightColorsPath);
const stylesXml = readText(stylesPath);
const checks = [];

function check(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
}

const pkg = app.android?.package ?? '';
check('android.package', pkg === 'com.manxtask.dev', `app.json=${pkg}`);
check(
  'namespace',
  buildGradle.includes(`namespace '${pkg}'`),
  `build.gradle namespace '${pkg}'`,
);
check(
  'applicationId',
  buildGradle.includes(`applicationId '${pkg}'`),
  `build.gradle applicationId '${pkg}'`,
);
check(
  'versionCode',
  buildGradle.includes(`versionCode ${app.android?.versionCode}`),
  `app.json=${app.android?.versionCode}`,
);
check(
  'versionName',
  buildGradle.includes(`versionName "${app.version}"`),
  `app.json=${app.version}`,
);
check(
  'scheme',
  manifest.includes(`android:scheme="${app.scheme}"`),
  `app.json=${app.scheme}`,
);
check(
  'orientation',
  manifest.includes(`android:screenOrientation="${app.orientation}"`),
  `app.json=${app.orientation}`,
);
const uiStyleMatch = /name="expo_system_ui_user_interface_style"[^>]*>([^<]*)</.exec(stringsXml);
check(
  'userInterfaceStyle',
  (uiStyleMatch?.[1] ?? '') === app.userInterfaceStyle,
  `app.json=${app.userInterfaceStyle} strings.xml=${uiStyleMatch?.[1] ?? '-'}`,
);
for (const permission of app.android?.permissions ?? []) {
  check(
    `permission ${permission}`,
    manifest.includes(`android:name="${permission}"`),
    'AndroidManifest.xml',
  );
}

const notif = pluginConfig(app.plugins, 'expo-notifications');
const notifColor = notif.config.color ?? '';
const notifChannel = notif.config.defaultChannel ?? '';
const nativeNotifColor = xmlNamedValue(colorsXml, 'color', 'notification_icon_color');
check('plugin expo-notifications', notif.present, 'app.json plugins');
check(
  'notification color',
  nativeNotifColor === notifColor,
  `app.json=${notifColor} colors.xml=${nativeNotifColor ?? '-'}`,
);
check(
  'notification defaultChannel',
  manifest.includes(
    `android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="${notifChannel}"`,
  ),
  `app.json=${notifChannel}`,
);
check(
  'notification icon asset',
  Boolean(notif.config.icon) &&
    fs.existsSync(path.join(mobileRoot, notif.config.icon)) &&
    fs.existsSync(
      path.join(androidRoot, 'app', 'src', 'main', 'res', 'drawable-hdpi', 'notification_icon.png'),
    ),
  'asset + drawable-hdpi/notification_icon.png',
);

const splash = pluginConfig(app.plugins, 'expo-splash-screen');
const splashResize = splash.config.resizeMode ?? '';
const nativeSplashResize = /name="expo_splash_screen_resize_mode"[^>]*>([^<]*)</.exec(stringsXml)?.[1];
const nativeSplashBg = xmlNamedValue(colorsXml, 'color', 'splashscreen_background');
const nativeNightBg = xmlNamedValue(nightColorsXml, 'color', 'splashscreen_background');
check('plugin expo-splash-screen', splash.present, 'app.json plugins');
check(
  'splash resizeMode',
  nativeSplashResize === splashResize,
  `app.json=${splashResize} strings.xml=${nativeSplashResize ?? '-'}`,
);
check(
  'splash light background',
  nativeSplashBg === splash.config.backgroundColor,
  `app.json=${splash.config.backgroundColor} colors.xml=${nativeSplashBg ?? '-'}`,
);
check(
  'splash dark background',
  nativeNightBg === splash.config.dark?.backgroundColor,
  `app.json=${splash.config.dark?.backgroundColor} values-night=${nativeNightBg ?? '-'}`,
);
check(
  'splash icon asset',
  Boolean(splash.config.image) && fs.existsSync(path.join(mobileRoot, splash.config.image)),
  `asset ${splash.config.image}`,
);

const adaptive = app.android?.adaptiveIcon ?? {};
const nativeIconBg = xmlNamedValue(colorsXml, 'color', 'iconBackground');
check(
  'adaptive icon background',
  nativeIconBg === adaptive.backgroundColor,
  `app.json=${adaptive.backgroundColor} colors.xml=${nativeIconBg ?? '-'}`,
);
for (const [key, file] of [
  ['icon', app.icon],
  ['adaptiveIcon foregroundImage', adaptive.foregroundImage],
  ['adaptiveIcon backgroundImage', adaptive.backgroundImage],
  ['adaptiveIcon monochromeImage', adaptive.monochromeImage],
]) {
  check(`${key} asset`, Boolean(file) && fs.existsSync(path.join(mobileRoot, file)), String(file));
}
const mipmapDirs = fs
  .readdirSync(path.join(androidRoot, 'app', 'src', 'main', 'res'))
  .filter((name) => name.startsWith('mipmap-') && name !== 'mipmap-anydpi-v26');
for (const name of [
  'ic_launcher.webp',
  'ic_launcher_foreground.webp',
  'ic_launcher_background.webp',
  'ic_launcher_monochrome.webp',
]) {
  const missing = mipmapDirs.filter(
    (dir) => !fs.existsSync(path.join(androidRoot, 'app', 'src', 'main', 'res', dir, name)),
  );
  check(`mipmap ${name}`, missing.length === 0, `densities=${mipmapDirs.length} missing=${missing.join(',') || '-'}`);
}
const adaptiveXml = readText(
  path.join(androidRoot, 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26', 'ic_launcher.xml'),
);
check(
  'adaptive icon xml',
  adaptiveXml.includes('@mipmap/ic_launcher_foreground') &&
    adaptiveXml.includes('@mipmap/ic_launcher_background') &&
    adaptiveXml.includes('@mipmap/ic_launcher_monochrome'),
  'mipmap-anydpi-v26/ic_launcher.xml',
);
check(
  'splash style API 33 compatibility',
  stylesXml.includes('android:windowSplashScreenBehavior') && stylesXml.includes('tools:targetApi="33"'),
  'styles.xml',
);
const doctorDisabled = readJson(path.join(mobileRoot, 'package.json')).expo?.doctor
  ?.appConfigFieldsNotSyncedCheck?.enabled;
check(
  'expo-doctor appConfigFieldsNotSyncedCheck tercatat dinonaktifkan',
  doctorDisabled === false,
  `package.json enabled=${doctorDisabled}`,
);

const failed = checks.filter((item) => !item.pass);
console.log(
  `SUMMARY: ${checks.length - failed.length} PASS, ${failed.length} FAIL`,
);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.name).join(', ')}`);
  process.exit(1);
}
console.log('PASS: konfigurasi app.json sinkron dengan proyek native Android.');
