import { test, expect } from '@playwright/test';
import { ClinicApp } from './pages';

// Cross-browser: runs in Chromium, Firefox, WebKit (Safari engine) and a mobile Chrome viewport.

test.describe('Registration screen', () => {
  test('TC-UI-01 new patient can create an account and reach booking @positive @R1', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    const p = await app.register();
    await expect(page.getByRole('heading', { name: 'Book an appointment' })).toBeVisible();
    await expect(page.getByText(`Welcome, ${p.firstName}.`)).toBeVisible();
  });

  test('TC-UI-02 shows a clear error for a malformed email and stays on the form @negative @R1', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register({ email: 'not-an-email' });
    await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.');
    await expect(page.getByRole('heading', { name: 'Create your patient account' })).toBeVisible();
  });
});
