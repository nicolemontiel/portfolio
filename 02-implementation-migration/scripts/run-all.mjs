// One command, from scratch: generate the legacy export -> migrate (rules-based + naive control) -> validate -> dashboard.
//   node scripts/run-all.mjs           (npm run all)
//   node scripts/run-all.mjs --twice   (npm run determinism) runs everything twice and proves the outputs are byte-identical
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const steps = [
  ['Generate synthetic legacy export', ['scripts/generate-legacy.mjs']],
  ['Migrate (rules-based)', ['scripts/migrate.mjs']],
  ['Migrate (naive control run)', ['scripts/migrate.mjs', '--naive']],
  ['Validate (18 SQL checks x 2 runs)', ['scripts/validate.mjs']],
  ['Build dashboard', ['scripts/build-dashboard.mjs']],
];
const outputs = ['data/legacy/patients.csv', 'data/legacy/providers.csv', 'data/legacy/appointments.csv', 'data/ground-truth/planted-issues.json',
  'docs/planted-issues.md', 'results/validation.json', 'results/exception-worklist.csv', 'dashboard/index.html',
  'docs/milestone-plan.md', 'docs/risk-register.md', 'docs/decision-log.md'];

function runOnce(n) {
  for (const [label, args] of steps) {
    console.log(`\n=== ${n ? `[run ${n}] ` : ''}${label} ===`);
    const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) { console.error(`\nStep failed: ${label}`); process.exit(r.status || 1); }
  }
  return Object.fromEntries(outputs.map((f) => [f, createHash('sha256').update(readFileSync(join(root, f))).digest('hex').slice(0, 16)]));
}

const twice = process.argv.includes('--twice');
const first = runOnce(twice ? 1 : 0);
const lines = Object.entries(first).map(([f, h]) => `${h}  ${f}`);
writeFileSync(join(root, 'results/fingerprint.txt'), `# SHA-256 (first 16 hex) of every generated file. Same seed + same code = same fingerprint.\n${lines.join('\n')}\n`);
if (twice) {
  const second = runOnce(2);
  const diff = outputs.filter((f) => first[f] !== second[f]);
  console.log('\n=== Determinism check ===');
  for (const f of outputs) console.log(`${first[f] === second[f] ? 'SAME' : 'DIFF'}  ${first[f]}  ${f}`);
  if (diff.length) { console.error(`\nNOT deterministic: ${diff.join(', ')}`); process.exit(1); }
  console.log(`\nDeterministic: all ${outputs.length} generated files are byte-identical across two full runs.`);
} else {
  console.log('\nFingerprint written to results/fingerprint.txt. Open dashboard/index.html to see the results.');
}
