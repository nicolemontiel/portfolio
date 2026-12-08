// Takes docs/dashboard.png and checks the dashboard fits a 390px-wide phone screen without sideways scrolling.
// Optional step. Borrows Playwright from Project 01 (run `npm install` and `npx playwright install chromium` there first).
// Usage: node scripts/screenshot.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try {
  ({ chromium } = createRequire(join(root, '..', '01-qa-clinic-scheduling', 'package.json'))('playwright'));
} catch {
  console.error('Playwright not found. In ../01-qa-clinic-scheduling run: npm install && npx playwright install chromium');
  process.exit(1);
}
const url = pathToFileURL(join(root, 'dashboard', 'index.html')).href;
const browser = await chromium.launch();
try {
  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await desk.goto(url);
  await desk.screenshot({ path: join(root, 'docs', 'dashboard.png'), fullPage: true });
  console.log('Wrote docs/dashboard.png (1280px wide, full page)');

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await phone.goto(url);
  const { scrollWidth, clientWidth } = await phone.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  const ok = scrollWidth <= clientWidth;
  console.log(`390px check: page width ${scrollWidth}px in a ${clientWidth}px viewport -> ${ok ? 'PASS (no sideways page scroll; wide tables scroll inside their own box)' : 'FAIL'}`);
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
}
