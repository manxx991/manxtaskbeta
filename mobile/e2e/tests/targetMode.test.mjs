// Targeted tests untuk pemilihan target aplikasi E2E (Expo Go vs APK standalone).
// Jalankan: node --test mobile/e2e/tests/targetMode.test.mjs

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPO_PACKAGE,
  MANXTASK_PACKAGE,
  getTargetMode,
  getTargetPackage,
} from '../adb/device.mjs';

function withTarget(value, fn) {
  const previous = process.env.E2E_TARGET;
  if (value === undefined) delete process.env.E2E_TARGET;
  else process.env.E2E_TARGET = value;
  try {
    fn();
  } finally {
    if (previous === undefined) delete process.env.E2E_TARGET;
    else process.env.E2E_TARGET = previous;
  }
}

test('target default adalah Expo Go', () => {
  withTarget(undefined, () => {
    assert.equal(getTargetMode(), 'expo-go');
    assert.equal(getTargetPackage(), EXPO_PACKAGE);
  });
});

test('E2E_TARGET=apk menargetkan paket ManxTask standalone', () => {
  withTarget('apk', () => {
    assert.equal(getTargetMode(), 'apk');
    assert.equal(getTargetPackage(), MANXTASK_PACKAGE);
  });
});

test('E2E_TARGET tidak dikenal kembali ke Expo Go', () => {
  withTarget('lainnya', () => {
    assert.equal(getTargetMode(), 'expo-go');
    assert.equal(getTargetPackage(), EXPO_PACKAGE);
  });
});
