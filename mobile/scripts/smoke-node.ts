/**
 * Node harness for the shared-core smoke checks (not part of the Android bundle).
 * Run from mobile/ after bundling with the repository's rolldown:
 *   ../node_modules/.bin/rolldown scripts/smoke-node.ts --format esm --platform node -o ../.scratch/smoke-node.mjs
 *   node ../.scratch/smoke-node.mjs
 *
 * This proves the smoke assertions with Node's runtime only. Hermes/Android runtime
 * must still be verified by running the smoke screen on an Android device/emulator.
 */
import { runCoreSmoke } from '../src/dev/smokeCore';

const result = await runCoreSmoke({ next: () => globalThis.crypto.randomUUID() }, 'light (system)');
for (const check of result.checks) {
  console.log(`${check.status} ${check.id}: ${check.label} -> ${check.detail}`);
}
console.log(`SUMMARY ${result.passCount}/${result.checks.length} PASS, ${result.failCount} FAIL`);
console.log(`FACTS ${JSON.stringify(result.facts)}`);
if (result.failCount > 0) {
  throw new Error(`Smoke test gagal: ${result.failCount} pemeriksaan`);
}
