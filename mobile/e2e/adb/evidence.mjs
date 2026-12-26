// Penyimpanan bukti QA (screenshot, hierarchy, log, report JSON).
// Semua file default masuk ke D:\ManxTask\.scratch\adb-qa (gitignored).
// Setiap run mendapat runId dan folder sendiri (runs/<runId>) agar evidence tidak
// saling menimpa antar run/suite.

import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
export const DEFAULT_EVIDENCE_DIR =
  process.env.E2E_OUT || path.join(REPO_ROOT, '.scratch', 'adb-qa');

function relativeToRoot(filePath) {
  return path.relative(REPO_ROOT, filePath).replace(/\\/g, '/');
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function makeRunId() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

export function gitHead() {
  const result = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

/**
 * Snapshot Git untuk evidence: HEAD, status singkat, dan fingerprint diff
 * (status + diff unstaged + diff staged) agar run dapat dibedakan walau belum commit.
 */
export function gitSnapshot() {
  const head = gitHead();
  const status = spawnSync('git', ['-C', REPO_ROOT, 'status', '--porcelain'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  const diff = spawnSync('git', ['-C', REPO_ROOT, 'diff'], {
    encoding: 'buffer',
    windowsHide: true,
  });
  const cached = spawnSync('git', ['-C', REPO_ROOT, 'diff', '--cached'], {
    encoding: 'buffer',
    windowsHide: true,
  });
  const statusText = status.status === 0 ? status.stdout : '';
  const diffBuffer = Buffer.concat([
    Buffer.from(statusText),
    diff.stdout ?? Buffer.alloc(0),
    cached.stdout ?? Buffer.alloc(0),
  ]);
  const statusLines = statusText
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean);
  return {
    head,
    dirty: statusLines.length > 0,
    statusShort: statusLines,
    diffSha256: sha256(diffBuffer),
  };
}

export function createEvidence(flowName = 'flow', options = {}) {
  const baseDir = options.baseDir || DEFAULT_EVIDENCE_DIR;
  const runId = options.runId || process.env.E2E_RUN_ID || makeRunId();
  const deviceType = options.deviceType || 'unknown';
  const runDir = path.join(baseDir, 'runs', deviceType, runId);
  const dirs = {
    root: baseDir,
    runDir,
    screenshots: path.join(runDir, 'screenshots'),
    hierarchy: path.join(runDir, 'hierarchy'),
    logs: path.join(runDir, 'logs'),
    reports: path.join(baseDir, 'reports'),
  };
  for (const dir of Object.values(dirs)) fs.mkdirSync(dir, { recursive: true });

  const screenshots = [];
  const git = gitSnapshot();

  return {
    flowName,
    runId,
    deviceType,
    gitHead: git.head,
    git,
    dirs,
    screenshots,

    screenshot(device, name) {
      const filePath = path.join(dirs.screenshots, name);
      const bytes = device.screenshotTo(filePath);
      const sha = sha256(fs.readFileSync(filePath));
      const entry = { name, path: filePath, relativePath: relativeToRoot(filePath), bytes, sha256: sha };
      screenshots.push(entry);
      return entry;
    },

    hierarchy(device, name) {
      const dump = device.dumpHierarchy();
      const filePath = path.join(dirs.hierarchy, name);
      fs.writeFileSync(filePath, dump.raw, 'utf8');
      return {
        path: filePath,
        relativePath: relativeToRoot(filePath),
        raw: dump.raw,
        nodes: dump.nodes,
      };
    },

    log(name, text) {
      const filePath = path.join(dirs.logs, name);
      fs.writeFileSync(filePath, String(text), 'utf8');
      return { path: filePath, relativePath: relativeToRoot(filePath) };
    },

    writeReport(name, report) {
      const filePath = path.join(dirs.reports, name);
      fs.writeFileSync(filePath, JSON.stringify(report, null, 2), 'utf8');
      return { path: filePath, relativePath: relativeToRoot(filePath) };
    },
  };
}

export { relativeToRoot, sha256 };
