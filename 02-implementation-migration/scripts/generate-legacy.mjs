// Generates the SYNTHETIC legacy export (data/legacy/*.csv) for the fictional Maple Ridge Family Clinic,
// with PLANTED data problems, and the answer key (data/ground-truth/planted-issues.json + docs/planted-issues.md).
// Seeded and deterministic: the same seed always produces byte-identical files.
// The migration never reads the answer key. Only the validation runner uses it, to score detection.
// Usage: node scripts/generate-legacy.mjs
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRng } from './lib/rng.mjs';
import { writeCsv } from './lib/csv.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'migration/config/settings.json'), 'utf8'));
const SEED = 20270111;
const rng = makeRng(SEED);

const FIRST = ['Avery', 'Blake', 'Carmen', 'Dana', 'Elena', 'Farah', 'Gabriel', 'Hana', 'Isaac', 'Jada', 'Kofi', 'Lena', 'Marco', 'Nadia', 'Omar',
  'Priya', 'Quinn', 'Rosa', 'Samir', 'Tara', 'Uma', 'Victor', 'Wren', 'Ximena', 'Yusuf', 'Zoe', 'Aaron', 'Bianca', 'Caleb', 'Dmitri', 'Esme',
  'Felix', 'Grace', 'Hector', 'Iris', 'Jonah', 'Keira', 'Luis', 'Maya', 'Noah', 'Olivia', 'Pablo', 'Rhea', 'Seth', 'Tess', 'Uriel', 'Vera', 'Wade'];
const LAST = ['Abara', 'Bergstrom', 'Castillo', 'Delacroix', 'Eriksen', 'Fontaine', 'Guzman', 'Haddad', 'Ibarra', 'Jansen', 'Kowalski', 'Lindqvist',
  'Moreau', 'Nakamura', 'Oduya', 'Pereira', 'Quintero', 'Rasmussen', 'Salazar', 'Takeda', 'Underwood', 'Varga', 'Whitfield', 'Xiong', 'Yilmaz',
  'Zielinski', 'Ashford', 'Brennan', 'Coelho', 'Dunmore', 'Esposito', 'Farrow', 'Galloway', 'Holloway', 'Iwasaki', 'Kerrigan', 'Lachance', 'Mbeki'];
const DOMAINS = ['example.com', 'example.net', 'example.org'];
const AREA = ['312', '630', '708', '773', '815', '847'];
const REASONS = ['Annual physical', 'Follow-up: blood pressure', 'Sore throat, 3 days', 'Medication refill', 'Well-child visit', 'Lab results review',
  'Flu-like symptoms', 'Back pain', 'Rash on arm', 'Sports physical', 'Vaccination', 'Ear pain', 'Follow-up after urgent care visit',
  'Headaches, recurring', 'Diabetes check-in', 'Allergy symptoms', 'Cough, 1 week', 'Pre-op clearance', 'Knee pain after running',
  'Asthma follow-up', 'Sleep concerns', 'Stomach pain', 'Thyroid follow-up', 'Skin check', 'Patient asked for "same doctor as last time"'];

const pad = (n, w = 2) => String(n).padStart(w, '0');
const mdy = (iso) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`;
const addDays = (iso, d) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
const ampm = (h, m = 0) => `${pad(h % 12 === 0 ? 12 : h % 12)}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
const canonPhone = (d) => `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;

// ---------------- providers ----------------
const providers = [
  { PROV_ID: 101, PROV_NAME: 'REYES, ANA MD', SPECIALTY: 'Family Medicine', ACTIVE: 'Y' },
  { PROV_ID: 102, PROV_NAME: 'Okafor, Sam MD', SPECIALTY: 'Pediatrics', ACTIVE: 'Y' },
  { PROV_ID: 103, PROV_NAME: 'Lee, Jordan NP', SPECIALTY: 'Family Medicine', ACTIVE: 'Y' },
  { PROV_ID: 104, PROV_NAME: 'Dr. Ana Reyes', SPECIALTY: 'Family Med', ACTIVE: 'Y' },
  { PROV_ID: 105, PROV_NAME: 'Patel, Priya MD (retired 12/2026)', SPECIALTY: 'Family Medicine', ACTIVE: 'N' },
];
const DISPLAY = {
  101: ['Reyes, Ana', 'Dr. Reyes', 'ANA REYES MD'], 104: ['Dr. Ana Reyes', 'Reyes A'],
  102: ['Okafor, Sam', 'Dr. Okafor', 'SAM OKAFOR MD'], 103: ['Lee, Jordan', 'J. Lee NP', 'JORDAN LEE'],
  105: ['Patel, Priya', 'Dr. Patel'], 199: ['Dr. Morgan (locum)'],
};

const planted = [];
const plant = (entity, legacy_id, type, expected_issue, detail) => planted.push({ entity, legacy_id: Number(legacy_id), type, expected_issue, detail });

// ---------------- patients ----------------
const N_BASE = 470;
const patients = [];
const emails = new Set(), nameDob = new Set();
let pid = 10000;
for (let i = 0; i < N_BASE; i++) {
  let first, last, dob;
  do {
    first = rng.pick(FIRST); last = rng.pick(LAST);
    dob = `${rng.int(1938, 2023)}-${pad(rng.int(1, 12))}-${pad(rng.int(1, 28))}`;
  } while (nameDob.has(`${first}|${last}|${dob}`));
  nameDob.add(`${first}|${last}|${dob}`);
  let email, n = 0;
  do { email = `${first}.${last}${n ? n : ''}@${rng.pick(DOMAINS)}`.toLowerCase(); n++; } while (emails.has(email));
  emails.add(email);
  pid += rng.int(1, 3);
  const created = addDays('2019-01-02', rng.int(0, 2700));
  patients.push({ PAT_ID: pid, LAST_NAME: last, FIRST_NAME: first, DOB: mdy(dob), EMAIL: email,
    // Phone: area code + 555-01xx (the fictional-use range).
    HOME_PHONE: canonPhone(`${rng.pick(AREA)}55501${pad(rng.int(0, 99))}`), CREATED: mdy(created), _dob: dob, _created: created });
}

// Pick disjoint base rows for in-place problems. Rows used as duplicate sources stay clean.
const order = rng.shuffle(patients.map((_, i) => i));
let cursor = 0;
const take = (n) => order.slice(cursor, (cursor += n)).map((i) => patients[i]);

for (const p of take(6)) { p.EMAIL = ''; plant('patient', p.PAT_ID, 'Missing email', 'email_missing', 'EMAIL is blank'); }
const badEmails = ['{f}.{l}@example', '{f} at example.com', '{f}..{l}example.com', '{f}@@example.org', '{f} {l}@example.net', '@example.com', '{f}.{l}@'];
for (const [i, p] of take(7).entries()) {
  p.EMAIL = badEmails[i].replace('{f}', p.FIRST_NAME.toLowerCase()).replace('{l}', p.LAST_NAME.toLowerCase());
  plant('patient', p.PAT_ID, 'Invalid email format', 'email_invalid', `EMAIL "${p.EMAIL}"`);
}
const fmts = [(d) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`, (d) => `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`, (d) => d,
  (d) => `+1 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`, (d) => `1-${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`, (d) => `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`];
for (const p of take(40)) {
  const d = p.HOME_PHONE.replace(/\D/g, '');
  p.HOME_PHONE = rng.pick(fmts)(d);
  plant('patient', p.PAT_ID, 'Phone in a non-standard format (fixable)', 'phone_reformatted', `HOME_PHONE "${p.HOME_PHONE}"`);
}
const badPhones = ['555-0142', '312-555-014', '31255501422', '', 'N/A'];
for (const [i, p] of take(5).entries()) {
  p.HOME_PHONE = badPhones[i];
  plant('patient', p.PAT_ID, 'Invalid or missing phone', 'phone_invalid', `HOME_PHONE "${p.HOME_PHONE}"`);
}
for (const p of take(4)) {
  const fut = `20${rng.int(28, 39)}${p._dob.slice(4)}`;
  p.DOB = mdy(fut);
  plant('patient', p.PAT_ID, 'Date of birth in the future', 'dob_out_of_range', `DOB ${p.DOB} (likely a typo for 19${fut.slice(2, 4)})`);
}
for (const [i, p] of take(2).entries()) {
  p.DOB = ['02/30/1988', '13/05/1990'][i];
  plant('patient', p.PAT_ID, 'Date of birth is not a real date', 'dob_invalid', `DOB ${p.DOB}`);
}
const cleanPool = order.slice(cursor).map((i) => patients[i]); // untouched rows

// Extra rows (created later, so higher IDs): duplicates and shared emails.
let extraId = 19000;
const extras = [];
const cap = (e) => e[0].toUpperCase() + e.slice(1);
const variants = [(e) => e.toUpperCase(), (e) => ` ${e}`, (e) => `${e} `, cap, (e) => e.split('@')[0].toUpperCase() + '@' + e.split('@')[1],
  (e) => `  ${cap(e)}`, (e) => e.split('@')[0] + '@' + e.split('@')[1].toUpperCase(), (e) => `${e.toUpperCase()} `];
const dupSources = cleanPool.slice(0, 8);
dupSources.forEach((src, i) => {
  extraId += rng.int(2, 9);
  const created = addDays('2026-06-01', rng.int(0, 180));
  extras.push({ ...src, PAT_ID: extraId, EMAIL: variants[i](src.EMAIL), CREATED: mdy(created), _created: created, _survivor: src.PAT_ID });
  plant('patient', extraId, 'Duplicate patient (same person; email differs only by case or spaces)', 'duplicate_merged', `Duplicate of ${src.PAT_ID}; EMAIL "${variants[i](src.EMAIL)}"`);
});
const nameDobSources = cleanPool.slice(8, 13);
nameDobSources.forEach((src) => {
  extraId += rng.int(2, 9);
  const created = addDays('2026-06-01', rng.int(0, 180));
  let email; do { email = `${src.FIRST_NAME[0]}${src.LAST_NAME}${rng.int(10, 99)}@${rng.pick(DOMAINS)}`.toLowerCase(); } while (emails.has(email));
  emails.add(email);
  extras.push({ ...src, PAT_ID: extraId, EMAIL: email, CREATED: mdy(created), _created: created });
  plant('patient', extraId, 'Possible duplicate (same name and date of birth, different email)', 'possible_duplicate', `Same name and DOB as ${src.PAT_ID}`);
});
const sharedSources = cleanPool.slice(13, 16);
sharedSources.forEach((src) => {
  extraId += rng.int(2, 9);
  const created = addDays('2026-06-01', rng.int(0, 180));
  let first; do { first = rng.pick(FIRST); } while (first === src.FIRST_NAME);
  const dob = `${rng.int(2012, 2022)}-${pad(rng.int(1, 12))}-${pad(rng.int(1, 28))}`;
  extras.push({ ...src, PAT_ID: extraId, FIRST_NAME: first, DOB: mdy(dob), _dob: dob, CREATED: mdy(created), _created: created });
  plant('patient', extraId, 'Email shared with a different patient (family member)', 'email_shared', `Shares EMAIL with ${src.PAT_ID}`);
});
const allPatients = [...patients, ...extras].sort((a, b) => a.PAT_ID - b.PAT_ID);
const plantedPatientIds = new Set(planted.map((p) => p.legacy_id));
// Patients a careful load would keep under their own ID (used to pick patients for planted appointments).
const usedAsSource = new Set([...dupSources, ...nameDobSources, ...sharedSources].map((p) => p.PAT_ID));
const safePatients = allPatients.filter((p) => !plantedPatientIds.has(p.PAT_ID));
const survivorOf = new Map(extras.filter((e) => e._survivor).map((e) => [e.PAT_ID, e._survivor]));
const identity = (patId) => survivorOf.get(patId) ?? patId;
const regularPool = allPatients.filter((p) => !survivorOf.has(p.PAT_ID)); // duplicate records get exactly one appointment each, below

// ---------------- appointments ----------------
const weekdays = cfg.slot_weekdays.split(',').map(Number);
const hours = cfg.slot_hours.split(',').map(Number);
const dates = [];
for (let d = cfg.slot_window_start; d <= cfg.slot_window_end; d = addDays(d, 1)) {
  if (weekdays.includes(new Date(d + 'T00:00:00Z').getUTCDay())) dates.push(d);
}
const slotPool = [];
for (const prov of [101, 102, 103]) for (const d of dates) for (const h of hours) slotPool.push({ prov, date: d, hour: h });
const shuffled = rng.shuffle(slotPool);
const N_BOOKED = 870, N_CANCEL_SHARED = 40, N_CANCEL_FREE = 30;
const bookedSlots = shuffled.slice(0, N_BOOKED);
const freeSlots = shuffled.slice(N_BOOKED);
let freeCursor = 0;
const nextFree = () => freeSlots[freeCursor++];

const appts = [];
const busy = new Set(); // identity patient + date + hour, booked only
const pickPatient = (pool, date, hour, booked) => {
  for (;;) {
    const p = rng.pick(pool);
    const k = `${identity(p.PAT_ID)}|${date}|${hour}`;
    if (!booked || !busy.has(k)) { if (booked) busy.add(k); return p; }
  }
};
// Booking dates are before the appointment and no later than the day before the export.
const lastCreated = addDays(cfg.legacy_export_date, -1);
const createdBefore = (date, minDays = 1) => [addDays(date, -rng.int(minDays, 75)), lastCreated].sort()[0];
const mkAppt = (o) => {
  const provForDisplay = o.prov;
  return { PAT_ID: o.pat, PROV_ID: o.prov, PROV_DISPLAY: o.display ?? rng.pick(DISPLAY[provForDisplay]), APPT_DATE: mdy(o.date),
    APPT_TIME: o.time ?? ampm(o.hour), STATUS_CD: o.status, REASON: o.reason ?? rng.pick(REASONS), _created: o.created ?? createdBefore(o.date), _date: o.date, _hour: o.hour, _tag: o.tag };
};

// Booked appointments: some Reyes appointments sit under the duplicate provider record 104.
const reyesBooked = bookedSlots.filter((s) => s.prov === 101);
const under104 = new Set(rng.shuffle(reyesBooked).slice(0, 30));
for (const s of bookedSlots) {
  const p = pickPatient(regularPool, s.date, s.hour, true);
  appts.push(mkAppt({ pat: p.PAT_ID, prov: under104.has(s) ? 104 : s.prov, date: s.date, hour: s.hour, status: rng.next() < 0.6 ? 'SCH' : 'CNF', tag: 'booked' }));
}
// Each email-duplicate patient record gets one booked appointment (tests that appointments follow the merge).
for (const e of extras.filter((x) => x._survivor)) {
  const a = appts.find((x) => x._tag === 'booked' && !x._dupOwner && !plantedPatientIds.has(x.PAT_ID) && !busy.has(`${e._survivor}|${x._date}|${x._hour}`));
  busy.delete(`${identity(a.PAT_ID)}|${a._date}|${a._hour}`); busy.add(`${e._survivor}|${a._date}|${a._hour}`);
  a.PAT_ID = e.PAT_ID; a._dupOwner = true;
}
// Cancelled appointments: some on a slot that was later rebooked (valid, not a conflict), some on open slots.
for (const s of rng.shuffle(bookedSlots).slice(0, N_CANCEL_SHARED)) {
  const p = pickPatient(regularPool, s.date, s.hour, false);
  appts.push(mkAppt({ pat: p.PAT_ID, prov: s.prov, date: s.date, hour: s.hour, status: rng.next() < 0.7 ? 'CAN' : 'CXL', created: createdBefore(s.date, 60), tag: 'cancelled' }));
}
for (let i = 0; i < N_CANCEL_FREE; i++) {
  const s = nextFree();
  const p = pickPatient(regularPool, s.date, s.hour, false);
  appts.push(mkAppt({ pat: p.PAT_ID, prov: s.prov, date: s.date, hour: s.hour, status: rng.next() < 0.7 ? 'CAN' : 'CXL', tag: 'cancelled' }));
}

// ---- planted appointment problems (patients chosen from records a careful load keeps) ----
const plantedAppts = [];
const addPlanted = (o, type, issue, detail) => { const a = mkAppt(o); a._plant = { type, issue, detail }; appts.push(a); plantedAppts.push(a); return a; };
for (let i = 0; i < 6; i++) {
  const s = nextFree();
  addPlanted({ pat: 90000 + rng.int(100, 999), prov: s.prov, date: s.date, hour: s.hour, status: 'SCH' }, 'Orphan appointment: unknown patient ID', 'orphan_patient', 'PAT_ID not in patients.csv');
}
for (let i = 0; i < 4; i++) {
  const d = rng.pick(dates); const h = rng.pick(hours);
  addPlanted({ pat: pickPatient(safePatients, d, h, true).PAT_ID, prov: 199, date: d, hour: h, status: 'SCH' }, 'Orphan appointment: unknown provider ID', 'orphan_provider', 'PROV_ID 199 not in providers.csv');
}
for (let i = 0; i < 5; i++) {
  const d = rng.pick(dates); const h = rng.pick(hours);
  addPlanted({ pat: pickPatient(safePatients, d, h, true).PAT_ID, prov: 105, date: d, hour: h, status: 'CNF' }, 'Future appointment with a retired provider', 'provider_not_loaded', 'PROV_ID 105 is inactive (ACTIVE = N)');
}
const codes = ['WL', 'WL', 'WL', 'TEL', 'TEL', 'PEND', 'PEND', 'PEND'];
for (const code of codes) {
  const s = nextFree();
  addPlanted({ pat: pickPatient(safePatients, s.date, s.hour, true).PAT_ID, prov: s.prov, date: s.date, hour: s.hour, status: code }, 'Status code with no match in the new system', 'status_unmapped', `STATUS_CD "${code}"`);
}
// Double-booked: a second booked appointment on a slot that is already booked (later APPT_ID).
// Two of the six only collide after the duplicate provider record (104) is merged into 101.
const cleanBooked = appts.filter((a) => a._tag === 'booked' && !a._dupOwner && !plantedPatientIds.has(a.PAT_ID) && !usedAsSource.has(a.PAT_ID));
const dbl = [...rng.shuffle(cleanBooked.filter((a) => a.PROV_ID === 104)).slice(0, 2), ...rng.shuffle(cleanBooked.filter((a) => a.PROV_ID !== 104 && a.PROV_ID !== 101)).slice(0, 2),
  ...rng.shuffle(cleanBooked.filter((a) => a.PROV_ID === 101)).slice(0, 2)];
dbl.forEach((orig, i) => {
  const prov = i < 2 ? 101 : orig.PROV_ID; // first two: original under 104, the double-booking under 101
  orig._keepFirst = true;
  addPlanted({ pat: pickPatient(safePatients, orig._date, orig._hour, true).PAT_ID, prov, date: orig._date, hour: orig._hour, status: 'SCH', created: [addDays(orig._created, rng.int(1, 5)), addDays(orig._date, -1), lastCreated].sort()[0] },
    i < 2 ? 'Double-booked slot (hidden until provider records are merged)' : 'Double-booked slot', 'slot_conflict', `Same provider and time as an earlier booking (${orig._date} ${ampm(orig._hour)})`);
});
for (let i = 0; i < 5; i++) {
  const d = addDays('2026-12-14', rng.int(0, 24)); const h = rng.pick(hours);
  addPlanted({ pat: rng.pick(safePatients).PAT_ID, prov: rng.pick([101, 102, 103]), date: d, hour: h, status: 'SCH', created: [addDays(d, -20), lastCreated].sort()[0] }, 'Appointment dated before go-live (should not be in a future-appointments export)', 'before_cutover', `APPT_DATE ${mdy(d)}`);
}
const odd = [[6, 30], [7, 0], [12, 0], [18, 30]];
for (const [h, m] of odd) {
  const d = rng.pick(dates);
  addPlanted({ pat: rng.pick(safePatients).PAT_ID, prov: rng.pick([101, 102, 103]), date: d, hour: h, time: ampm(h, m), status: 'SCH' }, 'Appointment outside clinic hours', 'outside_clinic_hours', `APPT_TIME ${ampm(h, m)}`);
}
// In-place problems on existing clean booked rows.
const inPlace = rng.shuffle(cleanBooked.filter((a) => !a._keepFirst));
const longText = 'Patient reports intermittent dizziness for two weeks, worse in the morning, with occasional ringing in both ears. Has tried hydration and rest. '
  + 'Wants to discuss whether current medication could be related, and asked for a printed summary of the last visit and lab results. Prefers afternoon calls.';
inPlace.slice(0, 5).forEach((a, i) => {
  a.REASON = longText.slice(0, 205 + i * 30);
  a._plant = { type: 'Reason longer than 200 characters', issue: 'reason_truncated', detail: `REASON is ${a.REASON.length} characters` };
  plantedAppts.push(a);
});
inPlace.filter((a) => a.PROV_ID !== 104).slice(5, 8).forEach((a) => {
  const other = { 101: 102, 102: 103, 103: 101 }[a.PROV_ID];
  a.PROV_DISPLAY = DISPLAY[other][0];
  a._plant = { type: 'Provider name text disagrees with provider ID', issue: 'provider_name_mismatch', detail: `PROV_ID ${a.PROV_ID} but PROV_DISPLAY "${a.PROV_DISPLAY}"` };
  plantedAppts.push(a);
});

// Assign APPT_IDs in created order (ties: date, hour), so a later booking always has a higher ID.
appts.forEach((a, i) => { a._i = i; });
appts.sort((a, b) => a._created.localeCompare(b._created) || a._date.localeCompare(b._date) || a._hour - b._hour || a._i - b._i);
let aid = 500000;
for (const a of appts) { aid += rng.int(1, 4); a.APPT_ID = aid; a.CREATED_DT = mdy(a._created); }
for (const a of plantedAppts) plant('appointment', a.APPT_ID, a._plant.type, a._plant.issue, a._plant.detail);
// Guarantee: every double-booking has a higher ID than the booking it collides with.
for (const a of plantedAppts.filter((x) => x._plant.issue === 'slot_conflict')) {
  const first = appts.find((x) => x !== a && x._keepFirst && x._date === a._date && x._hour === a._hour);
  if (!first || first.APPT_ID > a.APPT_ID) throw new Error('Generator invariant broken: double-booking order');
}

// Provider-level problems.
plant('provider', 104, 'Same provider entered twice under different names', 'provider_duplicate_merged', '"Dr. Ana Reyes" (104) is the same person as "REYES, ANA MD" (101)');
plant('provider', 105, 'Retired provider still in the export', 'provider_inactive', 'ACTIVE = N');

// ---------------- write files ----------------
mkdirSync(join(root, 'data/legacy'), { recursive: true });
mkdirSync(join(root, 'data/ground-truth'), { recursive: true });
writeCsv(join(root, 'data/legacy/providers.csv'), ['PROV_ID', 'PROV_NAME', 'SPECIALTY', 'ACTIVE'], providers);
writeCsv(join(root, 'data/legacy/patients.csv'), ['PAT_ID', 'LAST_NAME', 'FIRST_NAME', 'DOB', 'EMAIL', 'HOME_PHONE', 'CREATED'], allPatients);
writeCsv(join(root, 'data/legacy/appointments.csv'), ['APPT_ID', 'PAT_ID', 'PROV_ID', 'PROV_DISPLAY', 'APPT_DATE', 'APPT_TIME', 'STATUS_CD', 'REASON', 'CREATED_DT'],
  [...appts].sort((a, b) => a.APPT_ID - b.APPT_ID));
planted.sort((a, b) => a.entity.localeCompare(b.entity) || a.legacy_id - b.legacy_id);
planted.forEach((p, i) => { p.id = `PI-${String(i + 1).padStart(3, '0')}`; });
writeFileSync(join(root, 'data/ground-truth/planted-issues.json'), JSON.stringify({
  _note: 'ANSWER KEY. Synthetic data. Every problem planted on purpose. The migration does not read this file; scripts/validate.mjs uses it to score detection.',
  seed: SEED, count: planted.length, issues: planted.map(({ id, entity, legacy_id, type, expected_issue, detail }) => ({ id, entity, legacy_id, type, expected_issue, detail })),
}, null, 2) + '\n');

// Human-readable disclosure.
const byType = new Map();
for (const p of planted) { const k = `${p.entity}|${p.type}|${p.expected_issue}`; byType.set(k, [...(byType.get(k) || []), p]); }
const md = [`# Planted data problems: disclosure and answer key`, '',
  `**Synthetic data.** Every problem below was planted on purpose by \`scripts/generate-legacy.mjs\` (seed ${SEED}) so a reviewer can check that the migration and the validation SQL catch them. Generated file; do not edit by hand.`, '',
  `The migration does **not** read this list. \`scripts/validate.mjs\` loads the machine-readable copy (\`data/ground-truth/planted-issues.json\`) only to score detection (query V14) and to look for false alarms (V15).`, '',
  `**${planted.length} planted problems** across ${byType.size} types.`, '',
  '| Entity | Problem | Expected handling (issue code) | Count |', '|---|---|---|---|',
  ...[...byType.entries()].map(([k, v]) => { const [e, t, x] = k.split('|'); return `| ${e} | ${t} | \`${x}\` | ${v.length} |`; }), '',
  '## Not planted, but present on purpose (should be handled without an exception)',
  '- 40 cancelled appointments share a time with a later, valid booking (cancel then rebook). This is not a double-booking.',
  `- 30 of Dr. Reyes's future appointments sit under the duplicate provider record 104. They should load under Dr. Ana Reyes.`,
  '- 8 appointments belong to the duplicate patient records. They should load under the surviving patient.',
  '- Appointments that belong to rejected patients are rejected too (`patient_not_loaded`). That is a consequence of a patient problem, not a separate planted problem.',
  '- Reasons contain commas and quotation marks, to test CSV parsing.', '',
  '## Every planted record', '', '| ID | Entity | Legacy ID | Problem | Detail | Expected issue code |', '|---|---|---|---|---|---|',
  ...planted.map((p) => `| ${p.id} | ${p.entity} | ${p.legacy_id} | ${p.type} | ${p.detail.replace(/\|/g, '/')} | \`${p.expected_issue}\` |`), ''].join('\n');
writeFileSync(join(root, 'docs/planted-issues.md'), md);

console.log(`Generated ${allPatients.length} patients, ${providers.length} providers, ${appts.length} appointments; ${planted.length} planted problems (seed ${SEED}).`);
