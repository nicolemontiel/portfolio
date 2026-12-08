import { APIRequestContext, expect } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

let counter = 0;
/** Synthetic patient. Every value is made up; emails use the reserved example.test domain. */
export function newPatient(overrides: Record<string, unknown> = {}) {
  counter += 1;
  const tag = `${Date.now().toString(36)}${counter}`;
  return {
    firstName: 'Test',
    lastName: `Patient${tag}`,
    email: `patient.${tag}@example.test`,
    dob: '1990-04-15',
    phone: '(404) 555-0142',
    ...overrides,
  };
}

export async function createPatient(request: APIRequestContext, overrides = {}) {
  const res = await request.post('/api/patients', { data: newPatient(overrides) });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).id as number;
}

/** Test hook: creates an open slot N hours from now (lets us test the 24-hour rule at its edges). */
export async function createSlot(request: APIRequestContext, hoursFromNow: number, providerId = 1, startsAt?: string) {
  const res = await request.post('/api/test/slots', { data: { hoursFromNow, providerId, startsAt } });
  expect(res.status()).toBe(201);
  return (await res.json()).id as number;
}

export async function book(request: APIRequestContext, patientId: number, slotId: number, reason = 'Annual physical') {
  return request.post('/api/appointments', { data: { patientId, slotId, reason } });
}

/** Read-only connection to the app's SQLite file, for data validation. */
export function openDb() {
  const build = process.env.BUILD === 'fixed' ? 'fixed' : 'seeded';
  return new DatabaseSync(`.data/test-${build}.db`, { readOnly: true });
}
