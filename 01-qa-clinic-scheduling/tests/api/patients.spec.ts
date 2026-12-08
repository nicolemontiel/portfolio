import { test, expect } from '@playwright/test';
import { newPatient } from '../helpers';

// R1 registration · R2 duplicate prevention · R3 phone/date rules
// Tag guide: @positive @negative @boundary @R<n> requirement · @D<n> seeded defect this test is designed to catch

test.describe('Patient registration API', () => {
  test('TC-API-01 registers a valid patient @positive @R1', async ({ request }) => {
    const res = await request.post('/api/patients', { data: newPatient() });
    expect(res.status()).toBe(201);
    expect((await res.json()).id).toBeGreaterThan(0);
  });

  for (const field of ['firstName', 'lastName', 'email', 'dob', 'phone']) {
    test(`TC-API-02 rejects a missing ${field} @negative @R1`, async ({ request }) => {
      const res = await request.post('/api/patients', { data: newPatient({ [field]: '' }) });
      expect(res.status()).toBe(400);
      expect((await res.json()).error.field).toBe(field);
    });
  }

  for (const bad of ['plainaddress', 'a@b', 'name @example.test']) {
    test(`TC-API-03 rejects malformed email "${bad}" @negative @R1`, async ({ request }) => {
      const res = await request.post('/api/patients', { data: newPatient({ email: bad }) });
      expect(res.status()).toBe(400);
    });
  }

  test('TC-API-04 rejects invalid JSON with 400, not 500 @negative @R1', async ({ request }) => {
    const res = await request.post('/api/patients', { headers: { 'Content-Type': 'application/json' }, data: '{"firstName":' });
    expect(res.status()).toBe(400);
  });

  test('TC-API-05 rejects an exact duplicate email @negative @R2', async ({ request }) => {
    const p = newPatient();
    expect((await request.post('/api/patients', { data: p })).status()).toBe(201);
    const again = await request.post('/api/patients', { data: newPatient({ email: p.email }) });
    expect(again.status()).toBe(409);
  });

  test('TC-API-06 rejects a duplicate email that differs only by letter case @negative @R2 @D3', async ({ request }) => {
    const p = newPatient();
    expect((await request.post('/api/patients', { data: p })).status()).toBe(201);
    const again = await request.post('/api/patients', { data: newPatient({ email: p.email.toUpperCase() }) });
    expect(again.status(), 'Same person, different capitalization, should not create a second record').toBe(409);
  });

  // Boundary-value analysis: phone must be exactly 10 digits (formatting characters ignored)
  for (const [phone, expected] of [['404555014', 400], ['4045550142', 201], ['40455501421', 400], ['(404) 555-0142', 201]] as const) {
    test(`TC-API-07 phone "${phone}" returns ${expected} @boundary @R3`, async ({ request }) => {
      const res = await request.post('/api/patients', { data: newPatient({ phone }) });
      expect(res.status()).toBe(expected);
    });
  }

  // Boundary-value analysis: date of birth from 1900-01-01 up to today
  const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const today = iso(new Date());
  const tomorrow = iso(new Date(Date.now() + 86400000));
  for (const [dob, expected] of [['1899-12-31', 400], ['1900-01-01', 201], [today, 201], [tomorrow, 400], ['2023-02-30', 400]] as const) {
    test(`TC-API-08 date of birth ${dob} returns ${expected} @boundary @R3`, async ({ request }) => {
      const res = await request.post('/api/patients', { data: newPatient({ dob }) });
      expect(res.status()).toBe(expected);
    });
  }

  test('TC-API-09 returns 404 for an unknown patient @negative @R1', async ({ request }) => {
    expect((await request.get('/api/patients/999999')).status()).toBe(404);
  });
});
