// Runs the migration: legacy CSV -> staging SQLite DB -> target SQLite DB that uses Project 01's schema.
//   node scripts/migrate.mjs            rules-based migration (the real one)
//   node scripts/migrate.mjs --naive    control run: loads the export as-is, no cleaning rules
// The naive run exists only to prove the validation queries catch problems when nobody cleans the data.
// Output (git-ignored): .data/staging.db, .data/target.db  (naive: .data/staging-naive.db, .data/target-naive.db)
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsv } from './lib/csv.mjs';
import { registerFunctions } from './lib/db.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const naive = process.argv.includes('--naive');
const suffix = naive ? '-naive' : '';
const dataDir = join(root, '.data');
const stagingPath = join(dataDir, `staging${suffix}.db`);
const targetPath = join(dataDir, `target${suffix}.db`);
const schemaPath = join(root, '..', '01-qa-clinic-scheduling', 'app', 'schema.sql');
if (!existsSync(schemaPath)) throw new Error('Project 01 schema not found at ../01-qa-clinic-scheduling/app/schema.sql. Run from the full repo.');

mkdirSync(dataDir, { recursive: true });
for (const f of [stagingPath, targetPath]) for (const s of ['', '-wal', '-shm', '-journal']) rmSync(f + s, { force: true });

// 1. Target database: Project 01's schema, unchanged.
const target = new DatabaseSync(targetPath);
target.exec(readFileSync(schemaPath, 'utf8'));
target.close();

// 2. Staging database: configuration + raw legacy rows (all text, exactly as exported).
const db = new DatabaseSync(stagingPath);
registerFunctions(db);
const settings = JSON.parse(readFileSync(join(root, 'migration/config/settings.json'), 'utf8'));
db.exec('CREATE TABLE cfg (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
const insCfg = db.prepare('INSERT INTO cfg (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(settings)) if (!k.startsWith('_')) insCfg.run(k, String(v));
insCfg.run('slot_hours_json', JSON.stringify(settings.slot_hours.split(',').map(Number)));
insCfg.run('slot_weekdays_json', JSON.stringify(settings.slot_weekdays.split(',').map(Number)));
insCfg.run('cutover_utc', new Date(Date.parse(settings.cutover_local.replace(' ', 'T') + ':00Z') + settings.utc_offset_hours * 3600_000).toISOString());
insCfg.run('mode', naive ? 'naive' : 'rules');

function loadTable(name, file) {
  const { header, rows } = readCsv(file);
  const cols = header.map((h) => h.toLowerCase());
  db.exec(`CREATE TABLE ${name} (src_line INTEGER PRIMARY KEY, ${cols.map((c) => `${c} TEXT`).join(', ')})`);
  const ins = db.prepare(`INSERT INTO ${name} VALUES (${['?', ...cols.map(() => '?')].join(', ')})`);
  db.exec('BEGIN');
  rows.forEach((r, i) => ins.run(i + 2, ...header.map((h) => r[h])));
  db.exec('COMMIT');
  return rows.length;
}
loadTable('cfg_provider_crosswalk', join(root, 'migration/config/provider-crosswalk.csv'));
loadTable('cfg_status_map', join(root, 'migration/config/status-map.csv'));
db.exec('CREATE TABLE load_audit (entity TEXT PRIMARY KEY, source_file TEXT, rows_read INTEGER)');
const audit = db.prepare('INSERT INTO load_audit VALUES (?, ?, ?)');
for (const [entity, file] of [['providers', 'providers.csv'], ['patients', 'patients.csv'], ['appointments', 'appointments.csv']]) {
  audit.run(entity, `data/legacy/${file}`, loadTable(`raw_${entity}`, join(root, 'data/legacy', file)));
}

// 3. Stage, apply rules, load. Each step is a plain SQL file you can read on its own.
const run = (file) => { db.exec(readFileSync(join(root, 'migration/sql', file), 'utf8')); };
db.exec(`ATTACH DATABASE '${targetPath.replace(/'/g, "''")}' AS tgt`);
db.exec(`PRAGMA foreign_keys = ${naive ? 'OFF' : 'ON'}`);
run('01_stage.sql');
if (naive) {
  run('naive_load.sql');
} else {
  db.exec('BEGIN');
  for (const f of ['02_providers.sql', '03_patients.sql', '04_appointments.sql', '05_load_target.sql']) run(f);
  db.exec('COMMIT');
}
db.exec('DETACH DATABASE tgt');

const one = (sql) => Object.values(db.prepare(sql).get())[0];
const line = (entity, x) => {
  const n = (d) => one(`SELECT count(*) FROM ${x} WHERE disposition = '${d}'`);
  return `${entity.padEnd(13)} source ${String(one(`SELECT rows_read FROM load_audit WHERE entity='${entity}'`)).padStart(4)}  loaded ${String(n('loaded')).padStart(4)}  merged ${String(n('merged')).padStart(3)}  rejected ${String(n('rejected')).padStart(3)}`;
};
console.log(`Migration (${naive ? 'NAIVE control run, no cleaning rules' : 'rules-based'}) -> .data/target${suffix}.db`);
console.log('  ' + line('providers', 'provider_xref'));
console.log('  ' + line('patients', 'patient_xref'));
console.log('  ' + line('appointments', 'appt_xref'));
console.log(`  exceptions logged: ${one('SELECT count(*) FROM exceptions')}`);
db.close();
