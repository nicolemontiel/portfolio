// Optional: screenshot dashboard/index.html to docs/dashboard.png and check the phone layout (390 px).
// Borrows Playwright from Project 01 so this project needs no Node install of its own.
// Usage (from this folder, after `npm ci` and `npx playwright install chromium` in ../01-qa-clinic-scheduling):
//   node scripts/screenshot.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, '..', '01-qa-clinic-scheduling', 'package.json'));
const { chromium } = require('@playwright/test');

const url = pathToFileURL(join(root, 'dashboard', 'index.html')).href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await page.goto(url);
await page.screenshot({ path: join(root, 'docs', 'dashboard.png'), fullPage: true });

const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
await phone.goto(url);
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const smallest = await phone.evaluate(() => Math.min(...[...document.querySelectorAll('body *')]
  .filter((e) => e.offsetParent !== null && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
  .map((e) => parseFloat(getComputedStyle(e).fontSize))));
await browser.close();
console.log(`screenshot: docs/dashboard.png; at 390 px wide: horizontal overflow ${overflow}px, smallest visible text ${smallest}px`);
if (overflow > 0) process.exitCode = 1;
