import { defineConfig, devices } from '@playwright/test';

try {
  process.loadEnvFile('.env.local');
} catch {
  // CI or Vercel: variables come from the environment.
}

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  globalTeardown: './tests/e2e/helpers/teardown.ts',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run start',
    url: 'http://localhost:3000',
    // Maps and Gemini answer from tests/fixtures: tests never call Google. Specs check /api/maps/health and /api/ai/health.
    env: { MAPS_FAKE: '1', AI_FAKE: '1', NOTIFY_FAKE: '1' },
    reuseExistingServer: true,
    timeout: 240_000,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testMatch: /(book|credits|staff-auth|staff-requests|staff-events|staff-orders|staff-menu|staff-malls|staff-device|notify-triggers)\.spec\.ts/,
    },
    {
      name: 'ipad',
      use: { browserName: 'webkit', viewport: { width: 820, height: 1180 }, hasTouch: true },
      testIgnore: /(book|credits|staff-auth|staff-reset|staff-requests|staff-events|staff-orders|staff-menu|staff-malls|staff-device|notify-triggers)\.spec\.ts/,
    },
    {
      name: 'kiosk-1080',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1080, height: 1920 } },
      testMatch: /(kiosk-shell|services|start-screen|discover|rides|malls)\.spec\.ts/,
    },
    {
      name: 'reset',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /staff-reset\.spec\.ts/,
      dependencies: ['desktop', 'ipad', 'kiosk-1080'],
    },
  ],
});
