// Aksi tingkat tinggi di atas adapter ADB: tunggu elemen, scroll, tap berbasis selector,
// ketik teks, dan pengumpulan teks lintas scroll.

import { allStrings, find, stringsOfNodes } from './selectors.mjs';

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function swipeCoords(device) {
  const screen = device.getScreen();
  return {
    x: Math.round(screen.width / 2),
    downStartY: Math.round(screen.height * 0.72),
    downEndY: Math.round(screen.height * 0.22),
    // Mulai swipe scroll-up di tengah layar (di bawah banner/header yang tinggi saat font besar).
    upStartY: Math.round(screen.height * 0.5),
    upEndY: Math.round(screen.height * 0.87),
  };
}

export async function scrollDown(device, { settle = 700 } = {}) {
  const { x, downStartY, downEndY } = swipeCoords(device);
  device.swipe(x, downStartY, x, downEndY, 300);
  await sleep(settle);
}

export async function scrollUp(device, { settle = 700 } = {}) {
  const { x, upStartY, upEndY } = swipeCoords(device);
  device.swipe(x, upStartY, x, upEndY, 300);
  await sleep(settle);
}

export async function waitForNodes(device, selector, { timeout = 60000, interval = 1000, label } = {}) {
  const deadline = Date.now() + timeout;
  let lastError = null;
  for (;;) {
    try {
      const nodes = device.dumpHierarchy().nodes;
      const node = find(nodes, selector);
      if (node) return nodes;
      lastError = null;
    } catch (error) {
      lastError = error;
    }
    if (Date.now() >= deadline) {
      const hint = label || JSON.stringify(selector);
      const suffix = lastError ? ` (error terakhir: ${lastError.message})` : '';
      throw new Error(`Timeout ${timeout} ms menunggu elemen: ${hint}${suffix}`);
    }
    await sleep(interval);
  }
}

export async function waitFor(device, selector, options = {}) {
  const nodes = await waitForNodes(device, selector, options);
  return find(nodes, selector);
}

/**
 * Posisikan elemen agar berada di area viewport yang nyaman dibaca. Memakai swipe lambat
 * (900 ms) agar tidak fling terlalu jauh. Bila expectedHeightPx diberikan, elemen yang
 * terpotong di tepi atas ikut digeser turun sampai seluruh tingginya terlihat.
 */
export async function bringIntoView(
  device,
  selector,
  { targetTop = 400, minTop = 340, expectedHeightPx = 0, maxAttempts = 12 } = {},
) {
  const screen = device.getScreen();
  const x = Math.round(screen.width / 2);
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const node = find(device.dumpHierarchy().nodes, selector);
    if (process.env.E2E_DEBUG_BRING) {
      console.log(
        `[bringIntoView] attempt=${attempt} selector=${JSON.stringify(selector)} bounds=${node ? JSON.stringify(node.bounds) : 'null'}`,
      );
    }
    if (!node) {
      // Belum ter-render: scroll konten ke atas untuk melihat bagian lebih bawah.
      const from = Math.round(screen.height * 0.62);
      device.swipe(x, from, x, from - 400, 600);
      await sleep(600);
      continue;
    }

    const unrendered = node.bounds.top === 0 && node.bounds.bottom === 0;
    const inverted = !unrendered && node.bounds.bottom < node.bounds.top;
    const visibleHeight = Math.max(0, node.bounds.bottom - node.bounds.top);
    const inComfortZone =
      !unrendered && !inverted && node.bounds.top >= minTop && node.bounds.top <= targetTop + 220;
    const heightOk = expectedHeightPx > 0 ? visibleHeight >= expectedHeightPx - 4 : true;

    if (inComfortZone && heightOk) return node;

    if (unrendered || inverted || node.bounds.top < minTop) {
      // Belum ter-render / terpotong atas / terlalu tinggi: geser konten turun (finger down).
      const needed = inverted
        ? 400
        : Math.min(450, Math.max(150, minTop - node.bounds.top + 100));
      const from = Math.round(screen.height * 0.45);
      device.swipe(x, from, x, Math.min(screen.height - 30, from + needed), 700);
    } else if (node.bounds.bottom >= screen.height - 80 && !heightOk) {
      // Terpotong di bawah: geser konten naik (finger up).
      const needed = Math.min(450, Math.max(150, expectedHeightPx - visibleHeight + 100));
      const from = Math.round(screen.height * 0.68);
      device.swipe(x, from, x, from - needed, 700);
    } else {
      // Terlalu bawah: geser konten naik (finger up).
      const needed = Math.min(450, Math.max(200, node.bounds.top - targetTop));
      const from = Math.round(screen.height * 0.68);
      device.swipe(x, from, x, from - needed, 700);
    }
    await sleep(600);
  }
  return find(device.dumpHierarchy().nodes, selector);
}

/**
 * Cari elemen dengan scroll ke arah tertentu. Mengembalikan node atau null.
 */
export async function findWithScroll(
  device,
  selector,
  { direction = 'down', maxScrolls = 10 } = {},
) {
  let nodes = device.dumpHierarchy().nodes;
  let node = find(nodes, selector);
  if (node) return node;
  for (let i = 0; i < maxScrolls; i += 1) {
    if (direction === 'up') await scrollUp(device);
    else await scrollDown(device);
    nodes = device.dumpHierarchy().nodes;
    node = find(nodes, selector);
    if (node) return node;
  }
  return null;
}

export async function scrollToTop(device, { maxScrolls = 12 } = {}) {
  let previous = null;
  for (let i = 0; i < maxScrolls; i += 1) {
    const current = stringsOfNodes(device.dumpHierarchy().nodes).join('|');
    if (previous === current) break;
    previous = current;
    await scrollUp(device);
  }
}

/**
 * Geser konten turun sejauh `pixels` px (swipe ke bawah) untuk menggeser elemen
 * yang terlalu tinggi di dekat header agar masuk ke viewport.
 */
export async function scrollUpPx(device, pixels, { settle = 500 } = {}) {
  const screen = device.getScreen();
  const x = Math.round(screen.width / 2);
  const startY = Math.round(screen.height * 0.55);
  const endY = Math.min(Math.round(screen.height * 0.9), startY + Math.max(10, Math.round(pixels)));
  device.swipe(x, startY, x, endY, 250);
  await sleep(settle);
}

/**
 * Tap elemen berdasarkan selector. Bila belum terlihat, cari dengan scroll.
 * direction: 'down' | 'up' | 'none' | 'auto' (down, fallback scroll ke atas lalu down lagi).
 */
export async function tapSelector(
  device,
  selector,
  { direction = 'auto', maxScrolls = 10, settle = 900, label } = {},
) {
  let node = find(device.dumpHierarchy().nodes, selector);
  if (!node && direction !== 'none') {
    const primary = direction === 'up' ? 'up' : 'down';
    node = await findWithScroll(device, selector, { direction: primary, maxScrolls });
  }
  if (!node && direction === 'auto') {
    await scrollToTop(device);
    node = await findWithScroll(device, selector, { direction: 'down', maxScrolls: maxScrolls + 4 });
  }
  if (!node) {
    throw new Error(`Elemen tidak ditemukan: ${label || JSON.stringify(selector)}`);
  }
  // Bila elemen ditemukan tetapi terpotong di tepi (mis. bounds terbalik saat baru muncul
  // dari atas viewport), posisikan dulu agar tap tidak jatuh ke area header/di luar elemen.
  // Untuk tap, area nyaman lebih longgar daripada screenshot (cukup terlihat penuh).
  if (node.bounds.height === 0 || node.bounds.bottom <= node.bounds.top) {
    const positioned = await bringIntoView(device, selector, { targetTop: 700, minTop: 300 });
    if (positioned) node = positioned;
    if (node.bounds.height === 0 || node.bounds.bottom <= node.bounds.top) {
      throw new Error(
        `Elemen ditemukan tetapi tidak dapat diposisikan ke area yang dapat di-tap: ${label || JSON.stringify(selector)} (${JSON.stringify(node.bounds)})`,
      );
    }
  }
  // Hindari zona overlay bawah (tab bar + tombol FAB tengah "Tambah catatan"): bila center
  // elemen berada di zona tersebut, geser konten perlahan (tanpa fling) agar elemen naik.
  const screen = device.getScreen();
  const safeBottom = screen.height - 240;
  const centerX = Math.round(screen.width / 2);
  for (let attempt = 0; attempt < 2 && node.bounds.centerY > safeBottom; attempt += 1) {
    const delta = Math.min(320, Math.max(120, node.bounds.centerY - (safeBottom - 100)));
    const from = Math.round(screen.height * 0.66);
    device.swipe(centerX, from, centerX, from - delta, 900);
    await sleep(600);
    const next = find(device.dumpHierarchy().nodes, selector);
    if (!next) break;
    if (next.bounds.height === 0 || next.bounds.bottom <= next.bounds.top) {
      const positioned = await bringIntoView(device, selector, { targetTop: 500, minTop: 300 });
      if (
        positioned &&
        positioned.bounds.height > 0 &&
        positioned.bounds.bottom > positioned.bounds.top
      ) {
        node = positioned;
      }
      break;
    }
    node = next;
  }
  // Fallback: bila tetap di zona bawah (mis. elemen di dialog/bottom sheet yang tidak dapat
  // di-scroll), pilih titik x yang tidak tertutup FAB tengah dan y yang masih dalam bounds.
  const tapX =
    node.bounds.centerY > safeBottom
      ? node.bounds.left + Math.min(120, Math.max(24, Math.round(node.bounds.width * 0.2)))
      : node.bounds.centerX;
  const tapY = Math.min(node.bounds.centerY, screen.height - 24);
  device.tapXY(tapX, tapY);
  await sleep(settle);
  return node;
}
export async function tapText(device, text, options = {}) {
  return tapSelector(device, { text }, { label: `text "${text}"`, ...options });
}

export async function tapDesc(device, desc, options = {}) {
  return tapSelector(device, { desc }, { label: `desc "${desc}"`, ...options });
}

/**
 * Ketik teks ke input yang sedang fokus. Spasi dikirim sebagai %s (format `input text`).
 */
export async function typeText(device, text) {
  const remote = String(text)
    .replace(/ /g, '%s')
    .replace(/'/g, `'\\''`);
  device.shell(`input text '${remote}'`);
  await sleep(400);
}

/**
 * Hapus `count` karakter di depan kursor (MOVE_END lalu DEL berulang).
 */
export async function clearText(device, count = 40) {
  const deletions = Array.from({ length: Math.min(count, 60) }, () => '67').join(' ');
  device.shell(`input keyevent 123 ${deletions}`);
  await sleep(400);
}

export async function hideKeyboard(device) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const state = device.shell('dumpsys input_method | grep mInputShown', { allowFailure: true });
    if (!/mInputShown=true/.test(state)) return;
    device.shell('input keyevent 4');
    await sleep(600);
  }
}

/**
 * Ambil snapshot layar saat ini sebagai array string unik (text + content-desc).
 */
export function snapshotStrings(device) {
  const { nodes } = device.dumpHierarchy();
  return { nodes, strings: allStrings(nodes) };
}

/**
 * Kumpulkan seluruh teks dari atas sampai bawah layar dengan scroll bertahap.
 * Berhenti jika snapshot tidak berubah (sudah mentok bawah) atau maxScrolls tercapai.
 * Bila `screenshotEvery` true, simpan screenshot untuk setiap snapshot (evidence)
 * sehingga tidak perlu scroll ulang untuk mencari posisi screenshot.
 */
export async function collectScroll(
  device,
  evidence,
  { prefix, maxScrolls = 10, screenshotEvery = false } = {},
) {
  const snapshots = [];
  const all = new Set();
  const orderedStrings = [];
  let previousSignature = null;

  for (let index = 0; index <= maxScrolls; index += 1) {
    const dump = evidence.hierarchy(device, `${prefix}-${index}.xml`);
    const strings = stringsOfNodes(dump.nodes);
    for (const value of strings) {
      all.add(value);
      orderedStrings.push(value);
    }
    let screenshot = null;
    if (screenshotEvery) {
      screenshot = evidence.screenshot(device, `${prefix}-snap-${index}.png`);
    }
    snapshots.push({
      index,
      path: dump.path,
      relativePath: dump.relativePath,
      nodes: dump.nodes,
      strings,
      screenshot,
    });
    const signature = strings.join('|');
    if (signature === previousSignature) break;
    previousSignature = signature;
    if (index === maxScrolls) break;
    await scrollDown(device);
  }

  return { snapshots, strings: [...all], orderedStrings, all };
}

/**
 * Cek apakah sequence muncul berurutan di salah satu snapshot (bukan lintas scroll).
 */
export function snapshotHasOrdered(snapshots, sequence) {
  return snapshots.some((snapshot) => {
    let cursor = 0;
    for (const value of snapshot.strings) {
      if (value === sequence[cursor]) cursor += 1;
      if (cursor === sequence.length) return true;
    }
    return sequence.length === 0;
  });
}

export async function openRoute(device, expoUrl, route, { settle = 1200 } = {}) {
  device.openRoute(expoUrl, route);
  await sleep(settle);
}
