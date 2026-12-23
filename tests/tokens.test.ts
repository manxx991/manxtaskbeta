import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { elevation, radius, spacing, themeColors, typography } from '../src/core/theme/tokens.ts';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

function block(pattern: RegExp): string {
  const match = css.match(pattern);
  assert.ok(match, `blok CSS tidak ditemukan: ${pattern}`);
  return match[1];
}

function cssVars(body: string, prefix: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const match of body.matchAll(new RegExp(`--${prefix}([a-z0-9-]+):\\s*([^;]+);`, 'g'))) {
    map.set(match[1], match[2].trim());
  }
  return map;
}

const kebab = (key: string) => key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);

test('tokens.ts dan index.css: warna light/dark sama persis', () => {
  for (const theme of ['light', 'dark'] as const) {
    const selector = theme === 'light' ? ':root\\s*\\{([^}]*)\\}' : '\\.dark\\s*\\{([^}]*)\\}';
    const vars = cssVars(block(new RegExp(selector)), 'c-');
    const expected = themeColors[theme];
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(vars.get(kebab(key)), value.toLowerCase(), `${theme}.${key}`);
    }
    const cssKeys = [...vars.keys()].filter((key) => key !== 'scrim').sort();
    assert.deepEqual(cssKeys, Object.keys(expected).map(kebab).sort());
  }
});

test('tokens.ts dan index.css: tipografi, spacing, radius, dan elevation sinkron', () => {
  const theme = block(/@theme\s*\{([\s\S]*?)\n\}/);

  for (const [key, value] of Object.entries(typography)) {
    const name = kebab(key);
    assert.equal(theme.match(new RegExp(`--text-${name}:\\s*(\\d+)px;`))?.[1], String(value.fontSize), `fontSize ${key}`);
    assert.equal(theme.match(new RegExp(`--text-${name}--line-height:\\s*(\\d+)px;`))?.[1], String(value.lineHeight), `lineHeight ${key}`);
    const weight = theme.match(new RegExp(`--text-${name}--font-weight:\\s*(\\d+);`))?.[1] ?? '400';
    assert.equal(weight, String(value.fontWeight), `fontWeight ${key}`);
  }

  for (const [key, value] of Object.entries(spacing)) {
    assert.equal(theme.match(new RegExp(`--spacing-${key}:\\s*(\\d+)px;`))?.[1], String(value), `spacing ${key}`);
  }

  for (const [key, value] of Object.entries(radius)) {
    if (key === 'full') continue; // Tailwind memakai rounded-full bawaan
    assert.equal(theme.match(new RegExp(`--radius-${key}:\\s*(\\d+)px;`))?.[1], String(value), `radius ${key}`);
  }

  for (const [key, value] of Object.entries(elevation)) {
    assert.equal(theme.match(new RegExp(`--shadow-elevation-${key}:\\s*([^;]+);`))?.[1].trim(), value, `elevation ${key}`);
  }
});
