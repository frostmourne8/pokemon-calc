import { defineConfig } from '@playwright/test';

/**
 * Locally the tests use the installed Microsoft Edge; CI uses Playwright's bundled Chromium.
 * They run on their own port so they never collide with `pnpm dev`.
 */
const isCI = Boolean(process.env.CI);
const PORT = 5175;
const BASE_URL = `http://localhost:${PORT}`;
/** The columns only sit side by side on wide windows. */
const WIDE_ONLY = '**/wide.spec.ts';
const browserChannel = isCI ? {} : { channel: 'msedge' };

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/.output',
  fullyParallel: true,
  forbidOnly: isCI,
  reporter: 'list',
  use: { baseURL: BASE_URL, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'phone',
      testIgnore: WIDE_ONLY,
      use: {
        ...browserChannel,
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'tablet',
      testIgnore: WIDE_ONLY,
      use: { ...browserChannel, viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    {
      name: 'desktop',
      testIgnore: WIDE_ONLY,
      use: { ...browserChannel, viewport: { width: 1280, height: 800 } },
    },
    { name: 'wide', use: { ...browserChannel, viewport: { width: 1600, height: 900 } } },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
  },
});
