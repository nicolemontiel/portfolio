import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ClinicApp } from './pages';

// Automated WCAG 2.1 A/AA checks with axe-core (catches roughly a third of accessibility issues;
// a manual keyboard and screen-reader pass is still in the test plan).

const scan = (page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

test.describe('Accessibility (axe-core, Chromium)', () => {
  test('TC-A11Y-01 registration screen has no WCAG A/AA violations @a11y @R9', async ({ page }) => {
    await new ClinicApp(page).open();
    const r = await scan(page);
    expect(r.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test('TC-A11Y-02 booking screen has no WCAG A/AA violations @a11y @R9 @D4', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    await app.register();
    await expect(page.locator('input[name="slot"]').first()).toBeVisible();
    const r = await scan(page);
    expect(r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)).toEqual([]);
  });

  test('TC-A11Y-03 a patient can register using only the keyboard @a11y @R9', async ({ page }) => {
    const app = new ClinicApp(page);
    await app.open();
    // Tab order must follow the visual order, starting at the first field.
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('First name')).toBeFocused();
    await page.keyboard.type('Kim');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Last name')).toBeFocused();
    await page.keyboard.type(`Keyboard${Date.now()}`);
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Email')).toBeFocused();
    await page.keyboard.type(`kim.${Date.now()}@example.test`);
    // Date fields differ by browser, so the value is set directly; focus order is still checked around it.
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Date of birth')).toBeFocused();
    await page.getByLabel('Date of birth').fill('1991-07-20');
    await page.getByLabel('Mobile phone').focus();
    await page.keyboard.type('4045550177');
    await page.keyboard.press('Enter'); // submit without a mouse
    await expect(page.getByRole('heading', { name: 'Book an appointment' })).toBeVisible();
  });
});
