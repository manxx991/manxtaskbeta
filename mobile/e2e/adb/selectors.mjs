// Parser UI hierarchy (uiautomator dump) dan selector sederhana.
// Hanya memakai modul bawaan Node.js; tidak ada dependency eksternal.

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/**
 * Decode XML entities pada atribut dump uiautomator.
 */
export function decodeXml(value) {
  return String(value).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith('#')) {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

/**
 * Ubah XML `uiautomator dump` menjadi array node datar.
 * Setiap node: text, contentDesc, resourceId, className, packageName, bounds, flags.
 */
export function parseHierarchy(xml) {
  const nodes = [];
  const nodePattern = /<node\s+([^>]*?)\/?>/g;
  let nodeMatch;
  while ((nodeMatch = nodePattern.exec(String(xml)))) {
    const attrs = {};
    const attrPattern = /([\w:-]+)="([^"]*)"/g;
    let attrMatch;
    while ((attrMatch = attrPattern.exec(nodeMatch[1]))) {
      attrs[attrMatch[1]] = decodeXml(attrMatch[2]);
    }
    const boundsMatch = /^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/.exec(attrs.bounds || '');
    const left = boundsMatch ? Number(boundsMatch[1]) : 0;
    const top = boundsMatch ? Number(boundsMatch[2]) : 0;
    const right = boundsMatch ? Number(boundsMatch[3]) : 0;
    const bottom = boundsMatch ? Number(boundsMatch[4]) : 0;
    nodes.push({
      index: nodes.length,
      text: attrs.text ?? '',
      contentDesc: attrs['content-desc'] ?? '',
      resourceId: attrs['resource-id'] ?? '',
      className: attrs.class ?? '',
      packageName: attrs.package ?? '',
      clickable: attrs.clickable === 'true',
      enabled: attrs.enabled !== 'false',
      focusable: attrs.focusable === 'true',
      focused: attrs.focused === 'true',
      scrollable: attrs.scrollable === 'true',
      selected: attrs.selected === 'true',
      checked: attrs.checked === 'true',
      bounds: {
        left,
        top,
        right,
        bottom,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
        centerX: Math.floor((left + right) / 2),
        centerY: Math.floor((top + bottom) / 2),
      },
    });
  }
  return nodes;
}

function normalize(value, caseInsensitive) {
  return caseInsensitive ? String(value).toLowerCase() : String(value);
}

/**
 * Selector yang didukung:
 * { id, idIncludes, text, textIncludes, desc, descIncludes, className, caseInsensitive }
 * Semua field yang diberikan harus cocok (AND).
 */
export function matches(node, selector) {
  if (!selector || typeof selector !== 'object') return false;
  const ci = Boolean(selector.caseInsensitive);
  if (selector.id !== undefined && node.resourceId !== selector.id) return false;
  if (selector.idIncludes !== undefined && !node.resourceId.includes(selector.idIncludes)) {
    return false;
  }
  if (selector.text !== undefined && normalize(node.text, ci) !== normalize(selector.text, ci)) {
    return false;
  }
  if (
    selector.textIncludes !== undefined &&
    !normalize(node.text, ci).includes(normalize(selector.textIncludes, ci))
  ) {
    return false;
  }
  if (
    selector.desc !== undefined &&
    normalize(node.contentDesc, ci) !== normalize(selector.desc, ci)
  ) {
    return false;
  }
  if (
    selector.descIncludes !== undefined &&
    !normalize(node.contentDesc, ci).includes(normalize(selector.descIncludes, ci))
  ) {
    return false;
  }
  if (selector.className !== undefined && !node.className.includes(selector.className)) {
    return false;
  }
  return true;
}

export function find(nodes, selector) {
  return nodes.find((node) => matches(node, selector)) ?? null;
}

export function findAll(nodes, selector) {
  return nodes.filter((node) => matches(node, selector));
}

/**
 * Semua string yang dapat dibaca pengguna / screen reader pada satu snapshot,
 * dalam urutan node: text lalu content-desc.
 */
export function stringsOfNodes(nodes) {
  const out = [];
  for (const node of nodes) {
    if (node.text) out.push(node.text);
    if (node.contentDesc && node.contentDesc !== node.text) out.push(node.contentDesc);
  }
  return out;
}

export function allStrings(nodes) {
  return [...new Set(stringsOfNodes(nodes))];
}

export function hasExactString(strings, expected) {
  return strings.some((value) => value === expected);
}

export function hasSubstring(strings, expected) {
  return strings.some((value) => value.includes(expected));
}

/**
 * Urutan node: node bertext `label` diikuti node bertext berikutnya yang harus sama
 * dengan `expected` (dipakai untuk baris label/nilai seperti "Pemasukan periode").
 */
export function textFollowedBy(nodes, label, expected) {
  for (let i = 0; i < nodes.length; i += 1) {
    if (nodes[i].text !== label) continue;
    for (let j = i + 1; j < nodes.length; j += 1) {
      if (!nodes[j].text) continue;
      if (nodes[j].text === expected) return true;
      break;
    }
  }
  return false;
}

/**
 * Cek apakah `sequence` muncul berurutan (tidak harus berdampingan) dalam daftar string.
 */
export function containsOrderedSubsequence(strings, sequence) {
  let cursor = 0;
  for (const value of strings) {
    if (value === sequence[cursor]) cursor += 1;
    if (cursor === sequence.length) return true;
  }
  return sequence.length === 0;
}

export function findOutOfBounds(nodes, screenWidth) {
  return nodes.filter((node) => {
    const { left, right, width, height } = node.bounds;
    if (width === 0 && height === 0) return false;
    return left < 0 || right > screenWidth;
  });
}

export function findForbiddenStrings(strings, forbidden = ['NaN', 'Infinity']) {
  return strings.filter((value) => forbidden.some((needle) => value.includes(needle)));
}
