import { defineConfig, devices } from '@playwright/test';

// BUILD=seeded (default) runs against the build with 5 planted defects.
// BUILD=fixed runs the same tests against the corrected build (regression check).
const build = process.env.BUILD === 'fixed' ? 'fixed' : 'seeded';
const port = build === 'fixed' ? 3201 : 3200;
export const DB_PATH = `.data/test-${build}.db`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1, // one shared database: run in order so tests never compete for the same time slot
  retries: 0, // a retry would hide flaky behavior; every result here is first-attempt
  reporter: [
    ['list'],
    ['json', { outputFile: `results/${build}.json` }],
    ['html', { outputFolder: `reports/${build}`, open: 'never' }],
  ],
  use: {
    baseURL: `http://localhost:${port}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node app/server.js',
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: false,
    env: { PORT: String(port), SEEDED_DEFECTS: build === 'fixed' ? '0' : '1', TEST_HOOKS: '1', DB_PATH },
  },
  projects: [
    { name: 'api', testMatch: /(api|db)\/.*\.spec\.ts/ },
    { name: 'chromium', testMatch: /ui\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: /ui\/(booking|registration)\.spec\.ts/, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: /ui\/(booking|registration)\.spec\.ts/, use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', testMatch: /ui\/(booking|registration)\.spec\.ts/, use: { ...devices['Pixel 7'] } },
  ],
});
