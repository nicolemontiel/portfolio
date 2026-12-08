import { Page, expect } from '@playwright/test';
import { newPatient } from '../helpers';

/** Page object: keeps selectors in one place so tests read like the user's steps. */
export class ClinicApp {
  constructor(readonly page: Page) {}

  /** Resets demo data (test hook) so each UI test starts with a full schedule. */
  async open() {
    await this.page.request.post('/api/test/reset');
    await this.page.goto('/');
  }

  async register(overrides = {}) {
    const p = newPatient(overrides);
    const f = this.page;
    await f.getByLabel('First name').fill(p.firstName);
    await f.getByLabel('Last name').fill(p.lastName);
    await f.getByLabel('Email').fill(p.email);
    await f.getByLabel('Date of birth').fill(p.dob);
    await f.getByLabel('Mobile phone').fill(p.phone);
    await f.getByRole('button', { name: 'Create account' }).click();
    return p;
  }

  /** Picks the first open time two days out, so it is always outside the 24-hour cancellation window. */
  async pickFirstTime() {
    const d = new Date(Date.now() + 2 * 86400000);
    const date = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    // Wait for the new list to load; reading the old list here caused a race (found in WebKit runs).
    const loaded = this.page.waitForResponse((r) => r.url().includes(`/api/slots?`) && r.url().includes(`date=${date}`));
    await this.page.locator('#date').fill(date);
    await loaded;
    const first = this.page.locator('input[name="slot"]').first();
    await expect(first).toBeVisible();
    const id = await first.getAttribute('value');
    await first.check();
    return id!;
  }

  reasonBox() { return this.page.locator('#reason'); }

  async bookFirstTime(reason = 'Follow-up visit') {
    const id = await this.pickFirstTime();
    await this.reasonBox().fill(reason);
    await this.page.getByRole('button', { name: 'Book appointment' }).click();
    await expect(this.page.getByRole('status')).toContainText('Booked for');
    return id;
  }
}
