/**
 * Static architecture guard untuk keamanan usage react-native-svg.
 *
 * Berdasarkan PHASE6A_M4C_SECURITY_REVIEW.md (Opsi C - temporary risk acceptance):
 * - Hanya primitive SVG statis (`Svg`, `Circle`) dari root `react-native-svg` yang boleh dipakai.
 * - Dilarang: subpaket `react-native-svg/css`, `SvgXml`, `SvgUri`, `SvgCss`, `SvgCssUri`,
 *   `SvgWithCss`, `SvgWithCssUri`, `LocalSvg`, `WithLocalSvg`, `inlineStyles`.
 * - Tidak boleh memproses SVG/XML/CSS dari URL atau input pengguna.
 *
 * Script ini dapat dijalankan langsung:
 *   node scripts/check-svg-security.mjs [folder]
 * atau diimpor oleh `scripts/check-boundaries.mjs` (npm test).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FORBIDDEN_SVG_IMPORTS = [
  'SvgXml',
  'SvgUri',
  'SvgCss',
  'SvgCssUri',
  'SvgWithCss',
  'SvgWithCssUri',
  'LocalSvg',
  'WithLocalSvg',
  'inlineStyles',
];

export const FORBIDDEN_SVG_SUBPACKAGE = 'react-native-svg/css';

const ALLOWED_IMPORTS = ['Svg', 'Circle'];

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Pindai satu sumber TS/TSX. Mengembalikan daftar pelanggaran
 * `{ file, rule, detail }`.
 */
export function scanSvgSource(text, file = 'source') {
  const code = stripComments(text);
  const violations = [];

  const subpackagePattern =
    /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of code.matchAll(subpackagePattern)) {
    const spec = match[1] ?? match[2] ?? '';
    if (spec === FORBIDDEN_SVG_SUBPACKAGE || spec.includes(FORBIDDEN_SVG_SUBPACKAGE)) {
      violations.push({
        file,
        rule: 'svg-css-subpackage',
        detail: `impor "${spec}" dilarang (subpaket CSS/SVG selector tidak boleh masuk bundle)`,
      });
    }
  }

  const importPattern =
    /\bimport\s+(?:type\s+)?(?:['"]([^'"]+)['"]|([\s\S]*?)\s+from\s+['"]([^'"]+)['"])/g;
  for (const match of code.matchAll(importPattern)) {
    const sideEffectSpec = match[1] ?? '';
    const clause = match[2] ?? '';
    const spec = sideEffectSpec || (match[3] ?? '');
    if (spec !== 'react-native-svg' || !clause) continue;
    for (const name of FORBIDDEN_SVG_IMPORTS) {
      if (new RegExp(`\\b${name}\\b`).test(clause)) {
        violations.push({
          file,
          rule: 'svg-forbidden-import',
          detail: `named import "${name}" dari react-native-svg dilarang`,
        });
      }
    }
    const named = clause.match(/\{([\s\S]*?)\}/);
    if (named) {
      const names = named[1]
        .split(',')
        .map((part) => part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim())
        .filter(Boolean);
      for (const name of names) {
        if (!ALLOWED_IMPORTS.includes(name)) {
          violations.push({
            file,
            rule: 'svg-unexpected-import',
            detail: `"${name}" bukan primitive SVG yang diizinkan (${ALLOWED_IMPORTS.join(', ')})`,
          });
        }
      }
    }
  }

  for (const name of FORBIDDEN_SVG_IMPORTS) {
    if (new RegExp(`<${name}\\b`).test(code)) {
      violations.push({
        file,
        rule: 'svg-forbidden-jsx',
        detail: `JSX <${name}> dilarang`,
      });
    }
  }

  const seen = new Set();
  return violations.filter((violation) => {
    const key = `${violation.rule}:${violation.detail}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Pindai seluruh file .ts/.tsx di satu folder. */
export function scanSvgDirectory(rootDir) {
  const files = walk(rootDir).sort();
  const violations = [];
  for (const full of files) {
    const text = readFileSync(full, 'utf8');
    const rel = relative(process.cwd(), full).replace(/\\/g, '/');
    violations.push(...scanSvgSource(text, rel));
  }
  return { files, violations };
}

const isMain = Boolean(
  process.argv[1] && /(^|[\\/])check-svg-security\.mjs$/.test(process.argv[1]),
);

if (isMain) {
  const defaultTarget = resolve(
    fileURLToPath(new URL('..', import.meta.url)),
    'mobile',
    'src',
  );
  const target = process.argv[2] ? resolve(process.argv[2]) : defaultTarget;
  const { files, violations } = scanSvgDirectory(target);
  if (violations.length > 0) {
    console.error(
      `FAIL: ${violations.length} pelanggaran SVG security guard di ${target}:`,
    );
    for (const violation of violations) {
      console.error(
        ` - ${violation.file}: [${violation.rule}] ${violation.detail}`,
      );
    }
    process.exit(1);
  }
  console.log(
    `PASS: SVG security guard aman (${files.length} file .ts/.tsx diperiksa; hanya Svg/Circle statis diizinkan).`,
  );
}
