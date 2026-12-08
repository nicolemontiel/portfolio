import { test, expect } from '@playwright/test';
import { ClinicApp } from './pages';

test.describe('Booking and cancellation screens', () => {
  test('TC-UI-03 patient books a visit and sees it in My appointments @positive @R5', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register();
    await app.bookFirstTime('Sore throat');
    const row = page.locator('#my-appts tbody tr').first();
    await expect(row).toContainText('Sore throat');
    await expect(row).toContainText('booked');
  });

  test('TC-UI-04 booked time disappears from the list of open times @positive @R4 @R5', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register();
    const id = await app.bookFirstTime();
    await expect(page.locator(`input[name="slot"][value="${id}"]`)).toHaveCount(0);
  });

  test('TC-UI-05 cannot book without choosing a time @negative @R5', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register();
    await app.reasonBox().fill('Checkup');
    await page.getByRole('button', { name: 'Book appointment' }).click();
    await expect(page.locator('#book-error')).toHaveText('Choose a time.');
  });

  test('TC-UI-06 cancelled time is offered again on the schedule @positive @R7 @D1', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register();
    const id = await app.bookFirstTime();
    await page.getByRole('button', { name: /^Cancel/ }).first().click();
    await expect(page.locator('#my-appts tbody tr').first()).toContainText('cancelled');
    await expect(page.locator(`input[name="slot"][value="${id}"]`), 'the freed time should be bookable again').toHaveCount(1);
  });
});
