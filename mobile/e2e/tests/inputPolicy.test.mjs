import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INPUT_RETRY_MAX_ATTEMPTS,
  isRetryableInputCommand,
  shouldRetryInput,
} from '../adb/inputPolicy.mjs';

function timeoutError() {
  const error = new Error('spawnSync adb ETIMEDOUT');
  error.code = 'ETIMEDOUT';
  return error;
}

test('swipe timeout pada percobaan pertama boleh di-retry sekali', () => {
  assert.equal(
    shouldRetryInput({
      command: 'input swipe 360 640 360 1114 300',
      error: timeoutError(),
      attempt: 1,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    true,
  );
});

test('swipe timeout pada percobaan terakhir tidak di-retry lagi', () => {
  assert.equal(
    shouldRetryInput({
      command: 'input swipe 360 640 360 1114 300',
      error: timeoutError(),
      attempt: INPUT_RETRY_MAX_ATTEMPTS,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    false,
  );
});

test('swipe timeout sebelum percobaan terakhir masih boleh di-retry', () => {
  assert.equal(
    shouldRetryInput({
      command: 'input swipe 360 640 360 1114 300',
      error: timeoutError(),
      attempt: INPUT_RETRY_MAX_ATTEMPTS - 1,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    true,
  );
});

test('tap tidak di-retry otomatis untuk mencegah double tap / double submit', () => {
  assert.equal(isRetryableInputCommand('input tap 360 870'), false);
  assert.equal(
    shouldRetryInput({
      command: 'input tap 360 870',
      error: timeoutError(),
      attempt: 1,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    false,
  );
});

test('keyevent tidak di-retry otomatis untuk mencegah navigasi/hapus karakter ganda', () => {
  assert.equal(isRetryableInputCommand('input keyevent 4'), false);
  assert.equal(
    shouldRetryInput({
      command: 'input keyevent 4',
      error: timeoutError(),
      attempt: 1,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    false,
  );
});

test('error selain ETIMEDOUT tidak di-retry', () => {
  const other = new Error('command failed');
  other.code = 'ENOENT';
  assert.equal(
    shouldRetryInput({
      command: 'input swipe 1 2 3 4 100',
      error: other,
      attempt: 1,
      maxAttempts: INPUT_RETRY_MAX_ATTEMPTS,
    }),
    false,
  );
});

test('hanya command swipe yang dikenali sebagai retryable', () => {
  assert.equal(isRetryableInputCommand('input swipe'), true);
  assert.equal(isRetryableInputCommand('  input   swipe 1 2 3 4 100 '), true);
  assert.equal(isRetryableInputCommand('input text hello'), false);
  assert.equal(isRetryableInputCommand('input swiper 1 2 3 4'), false);
});
