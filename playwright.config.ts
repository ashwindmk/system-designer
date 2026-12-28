import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 1024, height: 768 };
const SPEED = 'speed.spec.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: SPEED,
      use: { ...devices['Desktop Chrome'], viewport: WIDE },
    },
    {
      name: 'firefox',
      testIgnore: SPEED,
      use: { ...devices['Desktop Firefox'], viewport: WIDE },
    },
    {
      name: 'webkit',
      testIgnore: SPEED,
      use: { ...devices['Desktop Safari'], viewport: WIDE },
    },
    {
      name: 'chromium-1024',
      testIgnore: SPEED,
      use: { ...devices['Desktop Chrome'], viewport: NARROW },
    },
    {
      name: 'speed',
      testMatch: SPEED,
      use: { ...devices['Desktop Chrome'], viewport: WIDE },
      // Runs after everything else, so other browsers do not slow it down.
      dependencies: ['chromium', 'firefox', 'webkit', 'chromium-1024'],
    },
  ],
});
