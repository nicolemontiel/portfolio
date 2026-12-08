import { test, expect } from '@playwright/test';
import { createPatient, createSlot, book } from '../helpers';

// R4 slot search · R5 booking rules · R6 reason length · R7 cancellation

test.describe('Slot search API', () => {
  test('TC-API-10 lists only open future slots for a provider and date @positive @R4', async ({ request }) => {
    const d = new Date(Date.now() + 2 * 86400000);
    const date = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const res = await request.get(`/api/slots?providerId=1&date=${date}`);
    expect(res.status()).toBe(200);
    const slots = await res.json();
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      expect(s.providerId).toBe(1);
      expect(new Date(s.startsAt).getTime()).toBeGreaterThan(Date.now());
    }
  });

  for (const date of ['12/09/2026', 'tomorrow', '2026-13-01']) {
    test(`TC-API-11 invalid date "${date}" returns 400 validation error, not a server error @negative @R4 @D5`, async ({ request }) => {
      const res = await request.get(`/api/slots?providerId=1&date=${encodeURIComponent(date)}`);
      expect(res.status(), 'Bad input is a client error (400). A 500 means the server crashed on it.').toBe(400);
    });
  }
});

test.describe('Booking API', () => {
  test('TC-API-12 books an open slot @positive @R5', async ({ request }) => {
    const pid = await createPatient(request);
    const sid = await createSlot(request, 72);
    const res = await book(request, pid, sid);
    expect(res.status()).toBe(201);
    expect((await res.json()).status).toBe('booked');
  });

  test('TC-API-13 rejects a slot someone else already booked @negative @R5', async ({ request }) => {
    const sid = await createSlot(request, 73);
    expect((await book(request, await createPatient(request), sid)).status()).toBe(201);
    const second = await book(request, await createPatient(request), sid);
    expect(second.status()).toBe(409);
    expect((await second.json()).error.code).toBe('slot_taken');
  });

  test('TC-API-14 rejects a slot in the past @negative @R5', async ({ request }) => {
    const res = await book(request, await createPatient(request), await createSlot(request, -2));
    expect(res.status()).toBe(422);
  });

  test('TC-API-15 stops a patient double-booking the same time with two providers @negative @R5', async ({ request }) => {
    const pid = await createPatient(request);
    // Same start time, different providers (one timestamp, so the times match to the millisecond)
    const at = new Date(Date.now() + 96 * 3600_000).toISOString();
    const a = await createSlot(request, 0, 1, at);
    const b = await createSlot(request, 0, 2, at);
    expect((await book(request, pid, a)).status()).toBe(201);
    const res = await book(request, pid, b);
    expect(res.status()).toBe(409);
    expect((await res.json()).error.code).toBe('patient_double_booked');
  });

  test('TC-API-16 rejects unknown patient and unknown slot with 404 @negative @R5', async ({ request }) => {
    expect((await book(request, 999999, await createSlot(request, 74))).status()).toBe(404);
    expect((await book(request, await createPatient(request), 999999)).status()).toBe(404);
  });

  // Boundary-value analysis on reason length (rule: 1–200 characters)
  for (const [len, expected] of [[0, 400], [1, 201], [199, 201], [200, 201], [201, 400]] as const) {
    const tags = len === 201 ? '@boundary @R6 @D2' : '@boundary @R6';
    test(`TC-API-17 reason of ${len} characters returns ${expected} ${tags}`, async ({ request }) => {
      const res = await book(request, await createPatient(request), await createSlot(request, 100 + len / 1000), 'x'.repeat(len));
      expect(res.status()).toBe(expected);
    });
  }
});

test.describe('Cancellation API', () => {
  test('TC-API-18 cancels more than 24 hours ahead and frees the time slot @positive @R7 @D1', async ({ request }) => {
    const pid = await createPatient(request);
    const sid = await createSlot(request, 48);
    const appt = await (await book(request, pid, sid)).json();
    const res = await request.post(`/api/appointments/${appt.id}/cancel`);
    expect(res.status()).toBe(200);
    // The freed slot must be bookable again by another patient
    const rebook = await book(request, await createPatient(request), sid);
    expect(rebook.status(), 'A cancelled time should go back on the schedule').toBe(201);
  });

  // Boundary: online cancellation allowed only when the visit is more than 24 hours away
  for (const [hours, expected] of [[23.9, 422], [24.1, 200]] as const) {
    test(`TC-API-19 cancelling ${hours} hours ahead returns ${expected} @boundary @R7`, async ({ request }) => {
      const appt = await (await book(request, await createPatient(request), await createSlot(request, hours))).json();
      expect((await request.post(`/api/appointments/${appt.id}/cancel`)).status()).toBe(expected);
    });
  }

  test('TC-API-20 cannot cancel the same appointment twice @negative @R7', async ({ request }) => {
    const appt = await (await book(request, await createPatient(request), await createSlot(request, 50))).json();
    expect((await request.post(`/api/appointments/${appt.id}/cancel`)).status()).toBe(200);
    expect((await request.post(`/api/appointments/${appt.id}/cancel`)).status()).toBe(409);
  });

  test('TC-API-21 returns 404 when cancelling an unknown appointment @negative @R7', async ({ request }) => {
    expect((await request.post('/api/appointments/999999/cancel')).status()).toBe(404);
  });
});
