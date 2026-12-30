// Targeted tests untuk klasifikasi baris error logcat.
// Jalankan: node --test mobile/e2e/tests/logs.test.mjs

import assert from 'node:assert/strict';
import test from 'node:test';
import { findRuntimeErrorLines } from '../adb/logs.mjs';

test('baris debug AndroidRuntime dari uiautomator bukan runtime error', () => {
  const log = [
    '12-30 07:44:04.263 11424 11424 D AndroidRuntime: >>>>>> START com.android.internal.os.RuntimeInit uid 2000 <<<<<<',
    '12-30 07:44:04.268 11424 11424 I AndroidRuntime: Using default boot image',
    '12-30 07:44:04.448 11424 11424 D AndroidRuntime: Calling main entry com.android.commands.uiautomator.Launcher',
    '12-30 07:44:05.497 11424 11424 D AndroidRuntime: Shutting down VM',
  ].join('\n');
  assert.deepEqual(findRuntimeErrorLines(log), []);
});

test('FATAL EXCEPTION dan baris E AndroidRuntime tetap terdeteksi', () => {
  const log = [
    '12-30 07:24:45.013  5548  5590 E AndroidRuntime: FATAL EXCEPTION: mqt_v_native',
    '12-30 07:24:45.013  5548  5590 E AndroidRuntime: Process: com.manxtask.dev, PID: 5548',
    '12-30 07:24:45.013  5548  5590 E AndroidRuntime: com.facebook.react.common.JavascriptException: Error: x',
  ].join('\n');
  const lines = findRuntimeErrorLines(log);
  assert.equal(lines.length, 3);
  assert.ok(lines.every((line) => line.includes('E AndroidRuntime')));
});

test('error JS ReactNativeJS terdeteksi, log info ReactNativeJS tidak', () => {
  const log = [
    '12-30 07:24:44.788  5548  5589 I ReactNativeJS: Running "main"',
    '12-30 07:24:45.010  5548  5589 E ReactNativeJS: Error: useNativeStore dipakai di luar NativeStoreProvider',
  ].join('\n');
  const lines = findRuntimeErrorLines(log);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].includes('useNativeStore'));
});
