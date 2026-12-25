import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  FORBIDDEN_SVG_IMPORTS,
  scanSvgDirectory,
  scanSvgSource,
} from '../../scripts/check-svg-security.mjs';

test('SVG guard mengizinkan Svg dan Circle dari root react-native-svg', () => {
  const allowed = `import Svg, { Circle } from 'react-native-svg';\nexport const Chart = () => <Svg width={10} height={10}><Circle r={4} /></Svg>;`;
  assert.deepEqual(scanSvgSource(allowed, 'allowed.tsx'), []);

  const realScan = scanSvgDirectory(resolve(process.cwd(), 'src'));
  assert.equal(realScan.violations.length, 0, JSON.stringify(realScan.violations));
  assert.ok(realScan.files.length > 0);
});

test('SVG guard mendeteksi seluruh named import yang dilarang', () => {
  for (const name of FORBIDDEN_SVG_IMPORTS) {
    const source = `import Svg, { ${name} } from 'react-native-svg';`;
    const violations = scanSvgSource(source, 'bad-import.tsx');
    assert.ok(
      violations.some(
        (violation) => violation.rule === 'svg-forbidden-import' && violation.detail.includes(name),
      ),
      `guard harus mendeteksi ${name}`,
    );
  }
});

test('SVG guard mendeteksi subpaket css, require, JSX, dan import tak dikenal', () => {
  const cssImport = scanSvgSource(
    `import { SvgCss } from 'react-native-svg/css';`,
    'css.tsx',
  );
  assert.ok(cssImport.some((violation) => violation.rule === 'svg-css-subpackage'));

  const cssRequire = scanSvgSource(
    `const css = require('react-native-svg/css');`,
    'require.tsx',
  );
  assert.ok(cssRequire.some((violation) => violation.rule === 'svg-css-subpackage'));

  const jsx = scanSvgSource(`export const Bad = () => <SvgXml xml="<svg/>" />;`, 'jsx.tsx');
  assert.ok(jsx.some((violation) => violation.rule === 'svg-forbidden-jsx'));

  const unexpected = scanSvgSource(
    `import Svg, { Rect } from 'react-native-svg';`,
    'unexpected.tsx',
  );
  assert.ok(
    unexpected.some(
      (violation) =>
        violation.rule === 'svg-unexpected-import' && violation.detail.includes('Rect'),
    ),
  );

  // Komentar tidak dianggap pelanggaran.
  assert.deepEqual(
    scanSvgSource(`// import { SvgXml } from 'react-native-svg';`, 'comment.tsx'),
    [],
  );
});

test('SVG guard CLI gagal (exit 1) saat menemukan pelanggaran pada folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'manxtask-svg-guard-'));
  try {
    writeFileSync(
      join(dir, 'bad.tsx'),
      `import { SvgXml } from 'react-native-svg';\nexport const Bad = () => <SvgXml xml="<svg/>" />;\n`,
      'utf8',
    );
    const script = resolve(process.cwd(), '..', 'scripts', 'check-svg-security.mjs');
    const result = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /FAIL: 3 pelanggaran SVG security guard/);
    assert.match(result.stderr, /SvgXml/);
    assert.match(result.stderr, /svg-forbidden-import/);
    assert.match(result.stderr, /svg-forbidden-jsx/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
