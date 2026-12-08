import { test, expect } from '@playwright/test';
import { createPatient, createSlot, book, openDb, newPatient } from '../helpers';

// R8 data integrity: what the API says must match what is stored.
// These tests query the SQLite database directly with SQL after each API action.

test.describe('Database validation (SQL)', () => {
  test('TC-DB-01 booking writes one appointment, closes the slot and schedules 2 notifications @positive @R8', async ({ request }) => {
    const pid = await createPatient(request);
    const sid = await createSlot(request, 80);
    const appt = await (await book(request, pid, sid, 'Flu symptoms')).json();
    const db = openDb();
    const row = db.prepare('SELECT patient_id, slot_id, reason, status FROM appointments WHERE id = ?').get(appt.id);
    expect(row).toEqual({ patient_id: pid, slot_id: sid, reason: 'Flu symptoms', status: 'booked' });
    expect(db.prepare('SELECT is_open FROM slots WHERE id = ?').get(sid)).toEqual({ is_open: 0 });
    const notes = db.prepare('SELECT kind, status FROM notifications WHERE appointment_id = ? ORDER BY kind').all(appt.id);
    expect(notes).toEqual([{ kind: 'confirmation', status: 'scheduled' }, { kind: 'reminder_24h', status: 'scheduled' }]);
    db.close();
  });

  test('TC-DB-02 reminder is scheduled exactly 24 hours before the visit @positive @R8', async ({ request }) => {
    const sid = await createSlot(request, 90);
    const appt = await (await book(request, await createPatient(request), sid)).json();
    const db = openDb();
    const { starts_at } = db.prepare('SELECT starts_at FROM slots WHERE id = ?').get(sid) as { starts_at: string };
    const { send_at } = db.prepare(`SELECT send_at FROM notifications WHERE appointment_id = ? AND kind = 'reminder_24h'`).get(appt.id) as { send_at: string };
    expect(Date.parse(starts_at) - Date.parse(send_at)).toBe(24 * 3600_000);
    db.close();
  });

  test('TC-DB-03 cancelling reopens the slot and cancels the pending reminder @positive @R8 @D1', async ({ request }) => {
    const sid = await createSlot(request, 60);
    const appt = await (await book(request, await createPatient(request), sid)).json();
    await request.post(`/api/appointments/${appt.id}/cancel`);
    const db = openDb();
    expect(db.prepare(`SELECT status FROM notifications WHERE appointment_id = ? AND kind = 'reminder_24h'`).get(appt.id)).toEqual({ status: 'cancelled' });
    expect(db.prepare('SELECT is_open FROM slots WHERE id = ?').get(sid), 'slot should be open again (is_open = 1)').toEqual({ is_open: 1 });
    db.close();
  });

  test('TC-DB-04 no two patients share an email address, ignoring case @negative @R2 @D3', async ({ request }) => {
    const p = newPatient();
    await request.post('/api/patients', { data: p });
    await request.post('/api/patients', { data: { ...newPatient(), email: p.email.toUpperCase() } });
    const db = openDb();
    const dups = db.prepare(`SELECT lower(email) AS email, COUNT(*) AS n FROM patients GROUP BY lower(email) HAVING COUNT(*) > 1`).all();
    expect(dups, 'duplicate patient records found').toEqual([]);
    db.close();
  });

  test('TC-DB-05 every booked appointment points at a closed slot (no double-sold times) @negative @R8', async ({ request }) => {
    await book(request, await createPatient(request), await createSlot(request, 81));
    const db = openDb();
    const bad = db.prepare(`SELECT a.id FROM appointments a JOIN slots s ON s.id = a.slot_id WHERE a.status = 'booked' AND s.is_open = 1`).all();
    expect(bad).toEqual([]);
    const orphans = db.prepare(`SELECT a.id FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id WHERE p.id IS NULL`).all();
    expect(orphans).toEqual([]);
    db.close();
  });

  test('TC-DB-06 phone numbers are stored as 10 digits only @positive @R3 @R8', async ({ request }) => {
    const pid = await createPatient(request, { phone: '(678) 555-0199' });
    const db = openDb();
    expect(db.prepare('SELECT phone FROM patients WHERE id = ?').get(pid)).toEqual({ phone: '6785550199' });
    db.close();
  });
});
