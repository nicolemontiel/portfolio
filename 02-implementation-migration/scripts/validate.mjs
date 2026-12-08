// Runs every query in sql/validation/ against both migration outputs and compares each result to the
// expectation written in the query's header ("-- expect: no rows" | "all rows pass" | "info").
//   rules-based migration: .data/target.db (+ staging.db)          -> the real result
//   naive control run:     .data/target-naive.db (+ staging-naive.db) -> proves the checks catch problems
// Writes results/validation.json and results/exception-worklist.csv. Usage: node scripts/validate.mjs
// Exit code 1 only if a query errors or a database is missing. Failed checks are findings, not crashes.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsv, writeCsv } from './lib/csv.mjs';
import { registerFunctions } from './lib/db.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const settings = JSON.parse(readFileSync(join(root, 'migration/config/settings.json'), 'utf8'));
const truth = JSON.parse(readFileSync(join(root, 'data/ground-truth/planted-issues.json'), 'utf8'));
// Source row counts are taken straight from the CSV files here, independently of the migration.
const srcCounts = Object.fromEntries(['providers', 'patients', 'appointments'].map((e) => [e, readCsv(join(root, 'data/legacy', `${e}.csv`)).rows.length]));

const queries = readdirSync(join(root, 'sql/validation')).filter((f) => f.endsWith('.sql')).sort().map((file) => {
  const sql = readFileSync(join(root, 'sql/validation', file), 'utf8');
  const meta = (k) => (sql.match(new RegExp(`^-- ${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim();
  return { file: `sql/validation/${file}`, id: meta('id'), title: meta('title'), why: meta('why'), expect: meta('expect'), sql };
});

const FULL_ROWS = new Set(['V01', 'V09', 'V13', 'V18']);
function runAll(mode) {
  const suffix = mode === 'naive' ? '-naive' : '';
  const targetPath = join(root, '.data', `target${suffix}.db`);
  const stagingPath = join(root, '.data', `staging${suffix}.db`);
  if (!existsSync(targetPath) || !existsSync(stagingPath)) throw new Error(`Missing ${mode} databases. Run: npm run migrate${mode === 'naive' ? ' -- --naive' : ''}`);
  const db = new DatabaseSync(targetPath);
  registerFunctions(db);
  db.exec(`ATTACH DATABASE '${stagingPath.replace(/'/g, "''")}' AS stg`);
  db.exec('CREATE TEMP TABLE src_counts (entity TEXT PRIMARY KEY, rows INTEGER)');
  for (const [e, n] of Object.entries(srcCounts)) db.prepare('INSERT INTO temp.src_counts VALUES (?, ?)').run(e, n);
  db.exec('CREATE TEMP TABLE ground_truth (id TEXT PRIMARY KEY, entity TEXT, legacy_id INTEGER, type TEXT, expected_issue TEXT)');
  const ins = db.prepare('INSERT INTO temp.ground_truth VALUES (?, ?, ?, ?, ?)');
  for (const g of truth.issues) ins.run(g.id, g.entity, g.legacy_id, g.type, g.expected_issue);

  const checks = queries.map((q) => {
    let rows;
    try { rows = db.prepare(q.sql).all(); } catch (err) { throw new Error(`${q.file} failed in ${mode} run: ${err.message}`); }
    rows = rows.map((r) => ({ ...r }));
    let status;
    if (q.expect === 'no rows') status = rows.length === 0 ? 'pass' : 'fail';
    else if (q.expect === 'all rows pass') status = rows.length > 0 && rows.every((r) => Number(r.pass) === 1) ? 'pass' : 'fail';
    else if (q.expect === 'info') status = 'info';
    else throw new Error(`${q.file}: unknown expectation "${q.expect}"`);
    const problemRows = q.expect === 'all rows pass' ? rows.filter((r) => Number(r.pass) !== 1).length : rows.length;
    const keep = FULL_ROWS.has(q.id) ? rows : q.id === 'V16' ? rows.filter((r) => Number(r.pass) !== 1).slice(0, 25) : rows.slice(0, 25);
    return { id: q.id, file: q.file, title: q.title, why: q.why, expect: q.expect, status, rowCount: rows.length, problemRows, rows: keep, _all: rows };
  });
  const exceptions = db.prepare('SELECT entity, legacy_id, rule_id, issue, disposition, detail, original_value FROM stg.exceptions ORDER BY entity, issue, legacy_id').all().map((r) => ({ ...r }));
  db.close();
  return { checks, exceptions };
}

const runs = { migration: runAll('migration'), naive: runAll('naive') };

// Detection score (from V16 on the rules-based run).
const v16 = runs.migration.checks.find((c) => c.id === 'V16')._all;
const byType = new Map();
for (const r of v16) {
  const k = `${r.entity}|${r.type}|${r.expected_issue}`;
  const e = byType.get(k) || { entity: r.entity, type: r.type, expected_issue: r.expected_issue, planted: 0, caught: 0 };
  e.planted++; if (Number(r.pass) === 1) e.caught++;
  byType.set(k, e);
}
const missed = v16.filter((r) => Number(r.pass) !== 1).map(({ id, entity, legacy_id, type, expected_issue, logged_issues }) => ({ id, entity, legacy_id, type, expected_issue, logged_issues }));
const exc = runs.migration.exceptions;
const recon = runs.migration.checks.find((c) => c.id === 'V01').rows;

// Front-desk / project work list: every rejected or flagged record, with an owner role and the next step.
const ACTION = {
  email_missing: ['Front desk lead', 'Call the patient, collect an email, update the legacy record before the final export'],
  email_invalid: ['Front desk lead', 'Call the patient, confirm the email, update the legacy record'],
  email_shared: ['Practice manager', 'Decide how family members who share one email are registered (see decision DEC-05)'],
  phone_invalid: ['Front desk lead', 'Call or email the patient for a working 10-digit phone number'],
  dob_invalid: ['Front desk lead', 'Confirm date of birth from the patient chart or ID at next contact'],
  dob_out_of_range: ['Front desk lead', 'Confirm date of birth; likely a century typo'],
  name_invalid: ['Front desk lead', 'Correct the name in the legacy record'],
  possible_duplicate: ['Practice manager', 'Compare the two records; merge in the new system only if they are the same person'],
  orphan_patient: ['Implementation specialist', 'Ask the legacy vendor why the patient is missing from the export'],
  orphan_provider: ['Implementation specialist', 'Identify the provider (possible locum) with the practice manager'],
  provider_not_loaded: ['Practice manager', 'Reassign these appointments to an active provider, then tell the patients'],
  provider_inactive: ['Practice manager', 'No action if the provider has left; their open appointments are listed separately'],
  status_unmapped: ['Practice manager', 'Decide per code: waitlist and phone holds are tracked outside the scheduler (see decision DEC-03)'],
  before_cutover: ['Implementation specialist', 'Fix the export filter so it only includes appointments on or after go-live'],
  outside_clinic_hours: ['Front desk lead', 'Confirm the real time with the patient and rebook in clinic hours'],
  slot_conflict: ['Front desk lead', 'Call the later-booked patient and offer a new time'],
  patient_double_booked: ['Front desk lead', 'Confirm which appointment the patient wants'],
  patient_not_loaded: ['Front desk lead', 'Loads automatically once the patient record is fixed'],
  provider_name_mismatch: ['Front desk lead', 'Confirm the right provider with the scheduler; correct in the new system if needed'],
  no_matching_slot: ['Implementation specialist', 'Investigate: should not happen'],
  datetime_invalid: ['Front desk lead', 'Confirm the date and time with the patient'],
  provider_unmapped: ['Implementation specialist', 'Add the provider to the crosswalk or confirm they are not moving'],
};
const worklist = exc.filter((e) => ['rejected', 'flagged'].includes(e.disposition)).map((e) => ({
  entity: e.entity, legacy_id: e.legacy_id, issue: e.issue, disposition: e.disposition, detail: e.detail,
  owner: (ACTION[e.issue] || ['Implementation specialist'])[0], next_step: (ACTION[e.issue] || [, 'Review'])[1], status: 'Open',
}));
mkdirSync(join(root, 'results'), { recursive: true });
writeCsv(join(root, 'results/exception-worklist.csv'), ['entity', 'legacy_id', 'issue', 'disposition', 'owner', 'next_step', 'detail', 'status'], worklist);

const strip = (run) => ({ checks: run.checks.map(({ _all, ...c }) => c) });
const count = (f) => exc.filter(f).length;
const summary = {
  reconciliation: recon,
  exceptions: { total: exc.length, rejected: count((e) => e.disposition === 'rejected'), merged: count((e) => e.disposition === 'merged'),
    corrected: count((e) => e.disposition === 'corrected'), flagged: count((e) => e.disposition === 'flagged'),
    knockOn: count((e) => e.issue === 'patient_not_loaded') },
  detection: { planted: v16.length, caught: v16.filter((r) => Number(r.pass) === 1).length, byType: [...byType.values()], missed },
  falseAlarms: runs.migration.checks.find((c) => c.id === 'V17').rowCount,
  checks: Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, {
    pass: r.checks.filter((c) => c.status === 'pass').length, fail: r.checks.filter((c) => c.status === 'fail').length, info: r.checks.filter((c) => c.status === 'info').length }])),
  worklist: { open: worklist.length, byOwner: Object.fromEntries([...new Set(worklist.map((w) => w.owner))].sort().map((o) => [o, worklist.filter((w) => w.owner === o).length])) },
};
const out = {
  _note: 'Generated by scripts/validate.mjs from the SQLite databases built by scripts/migrate.mjs. Synthetic data; fictional clinic. Do not edit by hand.',
  asOf: { legacy_export_date: settings.legacy_export_date, cutover_local: settings.cutover_local },
  sourceFiles: Object.fromEntries(Object.entries(srcCounts).map(([k, v]) => [`data/legacy/${k}.csv`, v])),
  summary,
  runs: { migration: strip(runs.migration), naive: strip(runs.naive) },
};
writeFileSync(join(root, 'results/validation.json'), JSON.stringify(out, null, 2) + '\n');

for (const [k, r] of Object.entries(runs)) {
  console.log(`\n${k === 'migration' ? 'Rules-based migration' : 'Naive control run (no cleaning rules)'}:`);
  for (const c of r.checks) console.log(`  ${c.status === 'pass' ? 'PASS' : c.status === 'fail' ? 'FAIL' : 'INFO'}  ${c.id}  ${c.title}${c.status === 'fail' ? `  (${c.problemRows} problem rows)` : ''}`);
}
const d = summary.detection;
console.log(`\nPlanted problems caught: ${d.caught} of ${d.planted}${d.missed.length ? `  MISSED: ${d.missed.map((m) => m.id).join(', ')}` : ''}`);
console.log(`False alarms (exceptions on records with no planted problem, excluding knock-on rejections): ${summary.falseAlarms}`);
console.log(`Open work-list items: ${worklist.length}  -> results/exception-worklist.csv`);
console.log('Wrote results/validation.json');
