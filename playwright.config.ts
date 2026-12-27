import { defineConfig } from '@playwright/test';

/**
 * Locally the tests use the installed Microsoft Edge; CI uses Playwright's bundled Chromium.
 * They run on their own port so they never collide with `pnpm dev`.
 */
const isCI = Boolean(process.env.CI);
const PORT = 5175;
const BASE_URL = `http://localhost:${PORT}`;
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
      use: {
        ...browserChannel,
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'tablet',
      use: { ...browserChannel, viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    { name: 'desktop', use: { ...browserChannel, viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
  },
});
