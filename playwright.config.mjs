import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Use an explicit browser when supplied, or the installed Windows Chrome.
// CI and other platforms use Playwright's downloaded Chromium.
const windowsChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (!process.env.CI && process.platform === 'win32' && existsSync(windowsChrome) ? windowsChrome : undefined);

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  workers: 2,
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:4189',
    browserName: 'chromium',
    launchOptions: executablePath ? { executablePath } : {},
    locale: 'ko-KR',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node cloudflare/preview.mjs',
    env: { ...process.env, PORT: '4189' },
    url: 'http://127.0.0.1:4189/',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
