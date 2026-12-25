#!/usr/bin/env node
/**
 * Pemeriksaan batas arsitektur ManxTask (ringan, tanpa dependency).
 *
 * Aturan:
 * - src/core tidak boleh mengimpor paket platform (React, React Native, Firebase, dll.)
 *   dan tidak boleh memakai API browser atau import.meta.env.
 * - src/application hanya boleh mengimpor src/core atau src/application, tanpa API browser.
 * - Tidak boleh ada circular dependency di src.
 * - Aturan bisnis inti hanya boleh didefinisikan satu kali di src/core.
 * - Adapter web harus mengimplementasikan port aplikasi.
 * - mobile/src hanya boleh memakai shared core/application lewat alias @manxtask/*,
 *   tidak boleh mengimpor lapisan web-only, dan tidak boleh memakai API browser.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanSvgDirectory } from './check-svg-security.mjs';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const srcRoot = join(projectRoot, 'src');
const mobileRoot = join(projectRoot, 'mobile', 'src');

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const srcFiles = walk(srcRoot).sort();
const mobileFiles = walk(mobileRoot).sort();
const files = [...srcFiles, ...mobileFiles];
const rel = (p) => relative(projectRoot, p).replace(/\\/g, '/');
const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const importPattern = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

function importsOf(text) {
  const out = [];
  for (const match of text.matchAll(importPattern)) out.push({ spec: match[1] ?? match[2], index: match.index ?? 0 });
  return out;
}

function resolveFile(base) {
  for (const candidate of [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate)) return rel(candidate);
  }
  return rel(base);
}

function resolveInternal(fromFile, spec) {
  if (spec.startsWith('.')) return resolveFile(join(fromFile, '..', spec));
  if (spec === '@/') return resolveFile(join(mobileRoot, 'index.ts'));
  if (spec.startsWith('@/')) return resolveFile(join(mobileRoot, spec.slice(2)));
  if (spec === '@manxtask/core') return resolveFile(join(srcRoot, 'core', 'index.ts'));
  if (spec.startsWith('@manxtask/core/')) return resolveFile(join(srcRoot, 'core', spec.slice('@manxtask/core/'.length)));
  if (spec === '@manxtask/application') return resolveFile(join(srcRoot, 'application', 'index.ts'));
  if (spec.startsWith('@manxtask/application/')) return resolveFile(join(srcRoot, 'application', spec.slice('@manxtask/application/'.length)));
  return null;
}

const graph = new Map();
const texts = new Map();
const rawSpecs = new Map();
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const name = rel(file);
  texts.set(name, text);
  const deps = [];
  const specs = [];
  for (const { spec } of importsOf(text)) {
    const resolved = resolveInternal(file, spec);
    specs.push(spec);
    deps.push(resolved ?? `package:${spec}`);
  }
  rawSpecs.set(name, specs);
  graph.set(name, deps);
}

const failures = [];
const notes = [];

const browserApiPattern = /\b(window|document|localStorage|sessionStorage|navigator)\b|import\.meta\.env/;
const codeOf = (name) => stripComments(texts.get(name));

// 1. Core murni
for (const [name, deps] of graph) {
  if (!name.startsWith('src/core/')) continue;
  const code = codeOf(name);
  for (const dep of deps) {
    if (dep.startsWith('package:')) failures.push(`${name}: core mengimpor paket terlarang ${dep}`);
    else if (!dep.startsWith('src/core/')) failures.push(`${name}: core mengimpor modul di luar core (${dep})`);
  }
  const match = code.match(browserApiPattern);
  if (match) failures.push(`${name}: core memakai API terlarang "${match[0]}"`);
}

// 2. Application hanya bergantung pada core/application
for (const [name, deps] of graph) {
  if (!name.startsWith('src/application/')) continue;
  const code = codeOf(name);
  for (const dep of deps) {
    if (dep.startsWith('package:')) failures.push(`${name}: application mengimpor paket terlarang ${dep}`);
    else if (!dep.startsWith('src/core/') && !dep.startsWith('src/application/')) failures.push(`${name}: application mengimpor modul terlarang (${dep})`);
  }
  const match = code.match(browserApiPattern);
  if (match) failures.push(`${name}: application memakai API terlarang "${match[0]}"`);
}

// 3. Tidak ada circular dependency
const colors = new Map();
const stack = [];
const cycles = [];
function dfs(node) {
  colors.set(node, 1);
  stack.push(node);
  for (const dep of graph.get(node) ?? []) {
    if (dep.startsWith('package:')) continue;
    if (!graph.has(dep)) continue;
    if (!colors.get(dep)) dfs(dep);
    else if (colors.get(dep) === 1) cycles.push([...stack.slice(stack.indexOf(dep)), dep].join(' -> '));
  }
  stack.pop();
  colors.set(node, 2);
}
for (const name of graph.keys()) if (!colors.get(name)) dfs(name);
for (const cycle of cycles) failures.push(`Circular dependency: ${cycle}`);
notes.push(`Import graph: ${graph.size} file (${srcFiles.length} src + ${mobileFiles.length} mobile/src), ${cycles.length} siklus`);

// 4. Satu definisi aturan bisnis, hanya di core
const ruleNames = [
  'parseAmount', 'validateTransfer', 'walletBalances', 'balanceOf', 'budgetUsage', 'expenseByCategory',
  'migrateState', 'seedDemo', 'removeDemo', 'withWalletSetup', 'planCommit', 'applyCommit',
  'guardOwnership', 'scopeState', 'findOwned', 'upsertById', 'toggleTaskDone', 'transferWallet',
];
for (const rule of ruleNames) {
  const pattern = new RegExp(`export\\s+(?:async\\s+)?(?:function|const)\\s+${rule}\\b`, 'g');
  const hits = [...graph.keys()].filter((name) => (texts.get(name).match(pattern) ?? []).length > 0);
  if (hits.length !== 1 || !hits[0].startsWith('src/core/')) {
    failures.push(`Aturan "${rule}" harus didefinisikan tepat sekali di src/core, ditemukan di: ${hits.join(', ') || '(tidak ada)'}`);
  }
}

// 5. Infrastruktur web mengimplementasikan port aplikasi
const storageRepo = 'src/infrastructure/web/storageRepository.ts';
if (!texts.get(storageRepo)?.includes('webStorageRepository: StorageRepository')) {
  failures.push(`${storageRepo}: harus mengimplementasikan StorageRepository sebagai webStorageRepository`);
}
if (!texts.get(storageRepo)?.includes('application/ports')) {
  failures.push(`${storageRepo}: harus mengimpor port dari application/ports`);
}
const preview = 'src/infrastructure/web/auth/preview.ts';
if (!texts.get(preview)?.includes('KeyValueStore')) {
  failures.push(`${preview}: harus memakai port KeyValueStore`);
}

// 6. import.meta.env hanya di lapisan web
for (const [name, text] of texts) {
  if (name.startsWith('src/core/') || name.startsWith('src/application/')) continue;
  if (name.startsWith('mobile/src/')) continue;
  if (text.includes('import.meta.env')) notes.push(`import.meta.env di ${name}`);
}

// 7. Mobile hanya memakai shared core/application dan tidak membawa lapisan web-only
const webOnlyPackages = ['react-dom', 'react-native-web'];
for (const [name, deps] of graph) {
  if (!name.startsWith('mobile/src/')) continue;
  const code = codeOf(name);
  deps.forEach((dep, index) => {
    const spec = rawSpecs.get(name)?.[index] ?? '';
    if (!dep.startsWith('package:')) {
      if (dep.startsWith('src/') && !dep.startsWith('src/core/') && !dep.startsWith('src/application/')) {
        failures.push(`${name}: mobile mengimpor modul di luar core/application (${dep})`);
      }
      return;
    }
    if (webOnlyPackages.some((pkg) => spec === pkg || spec.startsWith(`${pkg}/`))) {
      failures.push(`${name}: mobile mengimpor paket web-only ${spec}`);
    }
  });
  const match = code.match(browserApiPattern);
  if (match) failures.push(`${name}: mobile memakai API web-only "${match[0]}"`);
}

// 8. Mobile tidak boleh menyalin file core
for (const [name] of graph) {
  if (!name.startsWith('mobile/src/')) continue;
  if (/(^|\/)(types|money|finance|study|migrate|demo|commit|access|upsert|format|id|errors)\.ts$/.test(name)) {
    failures.push(`${name}: nama file core tidak boleh diduplikasi di mobile/src`);
  }
}

// 9. Mobile hanya boleh memakai primitive SVG statis (Svg/Circle) dari root react-native-svg
const svgScan = scanSvgDirectory(mobileRoot);
for (const violation of svgScan.violations) {
  failures.push(
    `${violation.file}: pelanggaran SVG security guard [${violation.rule}] ${violation.detail}`,
  );
}
notes.push(
  `SVG security guard: ${svgScan.files.length} file mobile/src diperiksa, ${svgScan.violations.length} pelanggaran`,
);

notes.push(`Mobile: ${mobileFiles.length} file diperiksa; shared core via @manxtask/core dan @manxtask/application`);

for (const note of notes) console.log(`info: ${note}`);
if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} pelanggaran batas arsitektur:`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(`PASS: batas arsitektur aman (${graph.size} file, ${files.length} modul diperiksa).`);
