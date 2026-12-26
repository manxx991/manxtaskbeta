// Sistem status pemeriksaan: PASS, FAIL, NOT VERIFIED.

export const PASS = 'PASS';
export const FAIL = 'FAIL';
export const NOT_VERIFIED = 'NOT VERIFIED';

export const AUTOMATED = 'automated-assertion';
export const VISUAL = 'visual-inspection';
export const MANUAL = 'manual-verification';

export function createCheckList() {
  const checks = [];

  return {
    checks,

    /**
     * Jalankan pemeriksaan otomatis. `fn` boleh mengembalikan boolean atau
     * { pass, actual, evidence }.
     */
    check(id, name, { kind = AUTOMATED, expected = '', evidence = [] } = {}, fn) {
      let status = FAIL;
      let actual = '';
      let error;
      try {
        const result = fn();
        if (typeof result === 'boolean') {
          status = result ? PASS : FAIL;
          actual = result ? 'Sesuai ekspektasi' : 'Tidak sesuai ekspektasi';
        } else if (result && typeof result === 'object') {
          status = result.pass ? PASS : FAIL;
          actual = result.actual ?? (result.pass ? 'Sesuai ekspektasi' : 'Tidak sesuai ekspektasi');
          if (Array.isArray(result.evidence)) evidence = [...evidence, ...result.evidence];
        } else {
          actual = 'Pemeriksaan tidak mengembalikan hasil';
        }
      } catch (caught) {
        status = FAIL;
        error = caught?.stack || String(caught);
        actual = `Error: ${caught?.message || caught}`;
      }
      const entry = {
        id,
        name,
        kind,
        status,
        expected,
        actual,
        evidence,
        ...(error ? { error } : {}),
      };
      checks.push(entry);
      return entry;
    },

    /**
     * Catat pemeriksaan visual yang belum dapat diputuskan oleh runner ADB
     * (butuh inspeksi gambar oleh manusia/agent vision).
     */
    visual(id, name, { expected = '', evidence = [], actual } = {}) {
      const entry = {
        id,
        name,
        kind: VISUAL,
        status: NOT_VERIFIED,
        expected,
        actual: actual || 'Screenshot diambil; menunggu inspeksi visual.',
        evidence,
      };
      checks.push(entry);
      return entry;
    },

    notVerified(id, name, reason, { kind = MANUAL, evidence = [] } = {}) {
      const entry = {
        id,
        name,
        kind,
        status: NOT_VERIFIED,
        expected: reason,
        actual: 'Belum diverifikasi',
        evidence,
      };
      checks.push(entry);
      return entry;
    },
  };
}

export function summarize(checks) {
  const summary = { PASS: 0, FAIL: 0, 'NOT VERIFIED': 0 };
  for (const check of checks) {
    summary[check.status] = (summary[check.status] || 0) + 1;
  }
  return summary;
}
