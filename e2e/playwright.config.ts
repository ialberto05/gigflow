import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the production bundle (npm run build first):
 * the API serving the built web app, with a fresh in-memory database.
 * Runs in Chromium and WebKit (Safari's engine), desktop and phone. Locally,
 * installed Google Chrome can replace Chromium (PW_CHANNEL=chrome); WebKit
 * needs `npx playwright install webkit` once.
 */
const PORT = 3200;
const channel = process.env.PW_CHANNEL;
const browser = channel ? { channel } : {};
const DEMO_STATE = 'test-results/.auth/demo.json';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure'
  },
  projects: [
    // Starts one demo session that the other projects reuse.
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], ...browser }
    },
    {
      name: 'desktop',
      dependencies: ['setup'],
      grepInvert: /@phone/,
      use: {
        ...devices['Desktop Chrome'],
        ...browser,
        storageState: DEMO_STATE
      }
    },
    {
      name: 'phone',
      dependencies: ['setup'],
      grep: /@phone/,
      use: { ...devices['Pixel 7'], ...browser, storageState: DEMO_STATE }
    },
    // Safari's engine: catches WebKit-only behaviour that Chrome forgives
    // (e.g. upgrade-insecure-requests on http://localhost).
    {
      name: 'safari',
      dependencies: ['setup'],
      grepInvert: /@phone/,
      use: { ...devices['Desktop Safari'], storageState: DEMO_STATE }
    },
    {
      name: 'iphone',
      dependencies: ['setup'],
      grep: /@phone/,
      use: { ...devices['iPhone 14'], storageState: DEMO_STATE }
    }
  ],
  webServer: {
    command: 'node ../apps/api/dist/server.mjs',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PORT: String(PORT),
      WEB_DIST: '../apps/web/dist',
      NODE_ENV: 'development'
    }
  }
});
