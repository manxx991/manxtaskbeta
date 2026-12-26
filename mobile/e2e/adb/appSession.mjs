// Helper sesi aplikasi ManxTask untuk flow ADB: login akun development dan reset ke Beranda.
// Akun development ini hanya ada di adapter in-memory mobile/src/platform/memoryAuth.ts
// dan tidak dipakai pada production.

import { find } from './selectors.mjs';
import { hideKeyboard, sleep, tapSelector, typeText, waitFor } from './actions.mjs';

export const DEV_LOGIN = { email: 'dev@manxtask.local', password: 'dev-password' };

export async function isSignedIn(device) {
  try {
    return Boolean(find(device.dumpHierarchy().nodes, { desc: 'Beranda' }));
  } catch {
    return false;
  }
}

export async function ensureDevelopmentLogin(device, credentials = DEV_LOGIN) {
  if (await isSignedIn(device)) return { alreadySignedIn: true };

  await waitFor(device, { id: 'login-email' }, {
    timeout: 30000,
    label: 'layar login development',
  });
  await tapSelector(device, { id: 'login-email' }, { direction: 'none', label: 'email login' });
  await typeText(device, credentials.email);
  await hideKeyboard(device);

  await tapSelector(device, { id: 'login-password' }, {
    direction: 'down',
    maxScrolls: 4,
    label: 'kata sandi login',
  });
  await typeText(device, credentials.password);
  await hideKeyboard(device);

  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 4,
    label: 'tombol masuk',
  });
  await waitFor(device, { desc: 'Beranda' }, {
    timeout: 30000,
    label: 'Beranda setelah login development',
  });
  await sleep(500);
  return { alreadySignedIn: false };
}

/**
 * Force-stop Expo Go, launch deep link Metro, lalu login akun development bila layar login
 * muncul. Dipakai flow yang membutuhkan state aplikasi bersih di Beranda.
 */
export async function resetAppToBeranda(device, expoUrl) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    device.forceStopExpo();
    await sleep(1500);
    device.launchExpo(expoUrl);
    await sleep(1500);
    try {
      const deadline = Date.now() + 60000;
      while (Date.now() < deadline) {
        const nodes = device.dumpHierarchy().nodes;
        const onLogin = nodes.some((node) => node.resourceId === 'login-email');
        const onBeranda = nodes.some((node) => node.contentDesc === 'Beranda');
        const broken = nodes.some(
          (node) =>
            node.text.includes('Something went wrong') || node.text.includes('[runtime not ready]'),
        );
        if (broken) throw new Error('layar error Expo Go terdeteksi');
        if (onLogin || onBeranda) break;
      }
      await ensureDevelopmentLogin(device);
      await waitFor(device, { desc: 'Beranda' }, {
        timeout: 30000,
        label: 'Beranda setelah reset',
      });
      await sleep(500);
      return;
    } catch (error) {
      console.log(`[resetAppToBeranda] percobaan ${attempt} gagal: ${error.message}`);
      if (attempt === 3) throw error;
    }
  }
}
