// Runs the full suite against one build and keeps the results file.
// Usage: node scripts/run.mjs seeded | fixed
// The seeded build is EXPECTED to fail the tests that target planted defects, so this script
// exits 0 for it (the results are what matter). The fixed build must pass: its exit code is real.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const build = process.argv[2] === 'fixed' ? 'fixed' : 'seeded';
const r = spawnSync('npx', ['playwright', 'test'], { stdio: 'inherit', shell: true, env: { ...process.env, BUILD: build } });

// Make paths in the results file relative, so it never exposes this machine's folder names.
const out = `results/${build}.json`;
if (existsSync(out)) {
  const root = process.cwd();
  let txt = readFileSync(out, 'utf8');
  for (const v of [JSON.stringify(root).slice(1, -1), root.split(String.fromCharCode(92)).join('/'), root]) txt = txt.split(v).join('.');
  writeFileSync(out, txt);
}

console.log(`\n${build} build finished with exit code ${r.status}. Results: ${out}`);
process.exit(build === 'fixed' ? r.status : 0);
