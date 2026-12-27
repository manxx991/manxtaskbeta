import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeThemePreference, resolveTheme } from '../../src/core/theme/tokens';
import { createMemoryDevicePreferences } from '../src/platform/memoryDevicePreferences';

test('adapter preferensi perangkat default memakai system', async () => {
  const preferences = createMemoryDevicePreferences();
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
  assert.deepEqual(preferences.peek(), { themePreference: 'system' });
});

test('save/load untuk system, light, dan dark', async () => {
  const preferences = createMemoryDevicePreferences();
  for (const themePreference of ['light', 'dark', 'system'] as const) {
    assert.equal(await preferences.save({ themePreference }), true);
    assert.deepEqual(await preferences.load(), { themePreference });
  }
});

test('nilai preferensi tidak valid dinormalkan ke system', async () => {
  assert.equal(normalizeThemePreference('light'), 'light');
  assert.equal(normalizeThemePreference('dark'), 'dark');
  assert.equal(normalizeThemePreference('neon'), 'system');
  assert.equal(normalizeThemePreference(undefined), 'system');

  const preferences = createMemoryDevicePreferences({ themePreference: 'neon' as never });
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
  assert.equal(await preferences.save({ themePreference: 'sepia' as never }), true);
  assert.deepEqual(await preferences.load(), { themePreference: 'system' });
});

test('save gagal tidak mengubah preferensi tersimpan', async () => {
  const preferences = createMemoryDevicePreferences({ themePreference: 'dark' });
  preferences.failNextSave(1);
  assert.equal(await preferences.save({ themePreference: 'light' }), false);
  assert.deepEqual(await preferences.load(), { themePreference: 'dark' });
  assert.equal(await preferences.save({ themePreference: 'light' }), true);
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
});

test('preferensi tetap ada lintas siklus load (tidak terikat akun)', async () => {
  const preferences = createMemoryDevicePreferences();
  await preferences.save({ themePreference: 'light' });
  // Login/logout/ganti akun tidak membuat adapter baru; load berulang tetap light.
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
  assert.deepEqual(await preferences.load(), { themePreference: 'light' });
});

test('resolveTheme mengikuti perubahan tema sistem saat preferensi system', () => {
  assert.equal(resolveTheme('system', 'light'), 'light');
  assert.equal(resolveTheme('system', 'dark'), 'dark');
  assert.equal(resolveTheme('light', 'dark'), 'light');
  assert.equal(resolveTheme('dark', 'light'), 'dark');
});
