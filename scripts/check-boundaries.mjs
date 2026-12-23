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
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const srcRoot = join(projectRoot, 'src');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(srcRoot).sort();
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

function resolveInternal(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = join(fromFile, '..', spec);
  for (const candidate of [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(candidate)) return rel(candidate);
  }
  return rel(base);
}

const graph = new Map();
const texts = new Map();
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  texts.set(rel(file), text);
  const deps = [];
  for (const { spec } of importsOf(text)) {
    const resolved = resolveInternal(file, spec);
    deps.push(resolved ?? `package:${spec}`);
  }
  graph.set(rel(file), deps);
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
notes.push(`Import graph: ${graph.size} file, ${cycles.length} siklus`);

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
  if (text.includes('import.meta.env')) notes.push(`import.meta.env di ${name}`);
}

for (const note of notes) console.log(`info: ${note}`);
if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} pelanggaran batas arsitektur:`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(`PASS: batas arsitektur aman (${graph.size} file, ${files.length} modul diperiksa).`);
