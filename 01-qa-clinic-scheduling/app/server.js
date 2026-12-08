// Maple Ridge Family Clinic — appointment scheduling demo (FICTIONAL organization, SYNTHETIC data).
// Built only as a system-under-test for an independent QA portfolio project.
//
// SEEDED_DEFECTS=1 (default) turns on five intentionally planted defects (D1–D5).
// They are listed in docs/seeded-defects.md. SEEDED_DEFECTS=0 runs the corrected build.
// No real patient data, no real clinic, no employer or client code.

import http from 'node:http';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const SEEDED = process.env.SEEDED_DEFECTS !== '0';
const TEST_HOOKS = process.env.TEST_HOOKS === '1';
const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || join(here, '..', '.data', 'clinic.db');

const HOUR = 3600_000;
const DAY = 24 * HOUR;

// ---------- database ----------
mkdirSync(dirname(DB_PATH), { recursive: true });
for (const suffix of ['', '-wal', '-shm']) rmSync(DB_PATH + suffix, { force: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'));

function seed() {
  db.exec('DELETE FROM notifications; DELETE FROM appointments; DELETE FROM slots; DELETE FROM patients; DELETE FROM providers;');
  const providers = [
    ['Dr. Ana Reyes', 'Family Medicine'],
    ['Dr. Sam Okafor', 'Pediatrics'],
    ['Jordan Lee, NP', 'Family Medicine'],
  ];
  const insP = db.prepare('INSERT INTO providers (name, specialty) VALUES (?, ?)');
  const insS = db.prepare('INSERT INTO slots (provider_id, starts_at, is_open) VALUES (?, ?, 1)');
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  providers.forEach(([name, spec]) => {
    const pid = Number(insP.run(name, spec).lastInsertRowid);
    for (let d = 1; d <= 14; d++) {
      for (const h of [9, 10, 11, 13, 14, 15, 16]) {
        const t = new Date(start.getTime() + d * DAY);
        t.setHours(h);
        insS.run(pid, t.toISOString());
      }
    }
  });
}
seed();

// ---------- helpers ----------
const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};
const fail = (res, status, code, message, field) => json(res, status, { error: { code, message, ...(field && { field }) } });

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return null; }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isRealDate = (s) => DATE_RE.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) &&
  new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const todayLocal = () => { const n = new Date(); return new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

function validatePatient(b) {
  const first = typeof b.firstName === 'string' ? b.firstName.trim() : '';
  const last = typeof b.lastName === 'string' ? b.lastName.trim() : '';
  if (!first || first.length > 50) return ['firstName', 'First name is required (1–50 characters).'];
  if (!last || last.length > 50) return ['lastName', 'Last name is required (1–50 characters).'];
  if (typeof b.email !== 'string' || !EMAIL_RE.test(b.email.trim())) return ['email', 'Enter a valid email address.'];
  if (typeof b.dob !== 'string' || !isRealDate(b.dob)) return ['dob', 'Date of birth must be a real date in YYYY-MM-DD format.'];
  if (b.dob > todayLocal()) return ['dob', 'Date of birth cannot be in the future.'];
  if (b.dob < '1900-01-01') return ['dob', 'Date of birth must be on or after 1900-01-01.'];
  const digits = typeof b.phone === 'string' ? b.phone.replace(/\D/g, '') : '';
  if (digits.length !== 10) return ['phone', 'Phone must have exactly 10 digits.'];
  return null;
}

// ---------- routes ----------
async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const m = req.method;

  if (m === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true, seededDefects: SEEDED });

  if (m === 'GET' && url.pathname === '/api/providers') {
    return json(res, 200, db.prepare('SELECT id, name, specialty FROM providers ORDER BY id').all());
  }

  if (m === 'GET' && url.pathname === '/api/slots') {
    const providerId = Number(url.searchParams.get('providerId'));
    const date = url.searchParams.get('date') || '';
    if (!Number.isInteger(providerId) || providerId < 1) return fail(res, 400, 'invalid_provider', 'providerId is required.', 'providerId');
    if (!isRealDate(date)) {
      // D5 (seeded): bad date input crashes the handler and returns 500 instead of a 400 validation error.
      if (SEEDED) { new Date(date).toISOString(); }
      return fail(res, 400, 'invalid_date', 'date must be YYYY-MM-DD.', 'date');
    }
    const rows = db.prepare(`SELECT id, provider_id AS providerId, starts_at AS startsAt FROM slots
      WHERE provider_id = ? AND is_open = 1 AND starts_at > ? ORDER BY starts_at`).all(providerId, new Date().toISOString());
    return json(res, 200, rows.filter((r) => {
      const d = new Date(r.startsAt);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) === date;
    }));
  }

  if (m === 'POST' && url.pathname === '/api/patients') {
    const b = await readBody(req);
    if (!b) return fail(res, 400, 'invalid_json', 'Request body must be valid JSON.');
    const v = validatePatient(b);
    if (v) return fail(res, 400, 'validation_error', v[1], v[0]);
    const email = b.email.trim();
    // D3 (seeded): duplicate check is case-sensitive, so Pat@x.com and pat@x.com become two patients.
    const dup = SEEDED
      ? db.prepare('SELECT id FROM patients WHERE email = ?').get(email)
      : db.prepare('SELECT id FROM patients WHERE lower(email) = lower(?)').get(email);
    if (dup) return fail(res, 409, 'duplicate_email', 'A patient with this email already exists.', 'email');
    const r = db.prepare('INSERT INTO patients (first_name, last_name, email, dob, phone, created_at) VALUES (?,?,?,?,?,?)')
      .run(b.firstName.trim(), b.lastName.trim(), email, b.dob, b.phone.replace(/\D/g, ''), new Date().toISOString());
    return json(res, 201, { id: Number(r.lastInsertRowid) });
  }

  if (m === 'GET' && parts[1] === 'patients' && parts[2] && !parts[3]) {
    const p = db.prepare('SELECT id, first_name AS firstName, last_name AS lastName, email, dob, phone FROM patients WHERE id = ?').get(Number(parts[2]));
    return p ? json(res, 200, p) : fail(res, 404, 'not_found', 'Patient not found.');
  }

  if (m === 'GET' && parts[1] === 'patients' && parts[3] === 'appointments') {
    const rows = db.prepare(`SELECT a.id, a.status, a.reason, s.starts_at AS startsAt, pr.name AS provider
      FROM appointments a JOIN slots s ON s.id = a.slot_id JOIN providers pr ON pr.id = s.provider_id
      WHERE a.patient_id = ? ORDER BY s.starts_at`).all(Number(parts[2]));
    return json(res, 200, rows);
  }

  if (m === 'POST' && url.pathname === '/api/appointments') {
    const b = await readBody(req);
    if (!b) return fail(res, 400, 'invalid_json', 'Request body must be valid JSON.');
    const reason = typeof b.reason === 'string' ? b.reason.trim() : '';
    // D2 (seeded): off-by-one — the limit is 200 characters but 201 is accepted.
    const max = SEEDED ? 201 : 200;
    if (!reason || reason.length > max) return fail(res, 400, 'validation_error', 'Reason for visit is required (1–200 characters).', 'reason');
    const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(Number(b.patientId));
    if (!patient) return fail(res, 404, 'patient_not_found', 'Patient not found.', 'patientId');
    const slot = db.prepare('SELECT id, starts_at, is_open FROM slots WHERE id = ?').get(Number(b.slotId));
    if (!slot) return fail(res, 404, 'slot_not_found', 'Time slot not found.', 'slotId');
    if (new Date(slot.starts_at) <= new Date()) return fail(res, 422, 'slot_in_past', 'This time slot has already passed.', 'slotId');
    if (!slot.is_open) return fail(res, 409, 'slot_taken', 'This time slot is no longer available.', 'slotId');
    const clash = db.prepare(`SELECT a.id FROM appointments a JOIN slots s ON s.id = a.slot_id
      WHERE a.patient_id = ? AND a.status = 'booked' AND s.starts_at = ?`).get(patient.id, slot.starts_at);
    if (clash) return fail(res, 409, 'patient_double_booked', 'You already have an appointment at this time.', 'slotId');

    db.exec('BEGIN');
    try {
      const now = new Date().toISOString();
      const a = db.prepare(`INSERT INTO appointments (patient_id, slot_id, reason, status, created_at) VALUES (?,?,?, 'booked', ?)`)
        .run(patient.id, slot.id, reason, now);
      const apptId = Number(a.lastInsertRowid);
      db.prepare('UPDATE slots SET is_open = 0 WHERE id = ?').run(slot.id);
      const remindAt = new Date(new Date(slot.starts_at).getTime() - DAY).toISOString();
      const insN = db.prepare(`INSERT INTO notifications (appointment_id, kind, send_at, status) VALUES (?,?,?, 'scheduled')`);
      insN.run(apptId, 'confirmation', now);
      insN.run(apptId, 'reminder_24h', remindAt);
      db.exec('COMMIT');
      return json(res, 201, { id: apptId, status: 'booked', startsAt: slot.starts_at });
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  if (m === 'POST' && parts[1] === 'appointments' && parts[3] === 'cancel') {
    const appt = db.prepare(`SELECT a.id, a.status, a.slot_id, s.starts_at FROM appointments a JOIN slots s ON s.id = a.slot_id WHERE a.id = ?`).get(Number(parts[2]));
    if (!appt) return fail(res, 404, 'not_found', 'Appointment not found.');
    if (appt.status !== 'booked') return fail(res, 409, 'not_cancellable', 'Only booked appointments can be cancelled.');
    if (new Date(appt.starts_at).getTime() - Date.now() < DAY) {
      return fail(res, 422, 'inside_cancellation_window', 'Appointments can only be cancelled online more than 24 hours ahead. Please call the clinic.');
    }
    db.exec('BEGIN');
    db.prepare(`UPDATE appointments SET status = 'cancelled' WHERE id = ?`).run(appt.id);
    // D1 (seeded): the slot is never reopened, so cancelled times are lost from the schedule.
    if (!SEEDED) db.prepare('UPDATE slots SET is_open = 1 WHERE id = ?').run(appt.slot_id);
    db.prepare(`UPDATE notifications SET status = 'cancelled' WHERE appointment_id = ? AND status = 'scheduled' AND kind = 'reminder_24h'`).run(appt.id);
    db.exec('COMMIT');
    return json(res, 200, { id: appt.id, status: 'cancelled' });
  }

  // ---- test-only hooks (TEST_HOOKS=1). Never enabled in a real deployment. ----
  if (TEST_HOOKS && m === 'POST' && url.pathname === '/api/test/slots') {
    const b = await readBody(req);
    const r = db.prepare('INSERT INTO slots (provider_id, starts_at, is_open) VALUES (?,?,1)')
      .run(Number(b.providerId || 1), b.startsAt || new Date(Date.now() + Number(b.hoursFromNow) * HOUR).toISOString());
    return json(res, 201, { id: Number(r.lastInsertRowid) });
  }
  if (TEST_HOOKS && m === 'POST' && url.pathname === '/api/test/reset') { seed(); return json(res, 200, { ok: true }); }

  return fail(res, 404, 'not_found', 'Route not found.');
}

function page(res) {
  let html = readFileSync(join(here, 'public', 'index.html'), 'utf8');
  // D4 (seeded): the "Reason for visit" field loses its <label>, so screen readers announce an unnamed text box.
  if (SEEDED) html = html.replace('<label for="reason">Reason for visit</label>', '<span class="label">Reason for visit</span>');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/' || url.pathname === '/index.html') return page(res);
    if (url.pathname === '/app.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      return res.end(readFileSync(join(here, 'public', 'app.js')));
    }
    if (url.pathname === '/style.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      return res.end(readFileSync(join(here, 'public', 'style.css')));
    }
    fail(res, 404, 'not_found', 'Not found.');
  } catch (e) {
    console.error(e);
    fail(res, 500, 'server_error', 'Something went wrong.');
  }
}).listen(PORT, () => console.log(`Maple Ridge demo on http://localhost:${PORT} (seeded defects: ${SEEDED ? 'ON' : 'OFF'})`));
