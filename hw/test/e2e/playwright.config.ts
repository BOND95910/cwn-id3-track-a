import { defineConfig } from '@playwright/test';

// D4: video on, results.json · D5: VIDEO=off RESULTS_JSON=../evidence/bughunt/results.json
const video = process.env.VIDEO === 'off' ? 'off' : 'on';

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts$/,
  workers: 1,
  retries: 0,
  fullyParallel: false,
  timeout: 120_000,
  reporter: [['list'], ['json', { outputFile: process.env.RESULTS_JSON || 'results.json' }]],
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:3430',
    viewport: { width: 1280, height: 720 },
    video: { mode: video, size: { width: 1280, height: 720 } },
    trace: 'off',
    screenshot: 'off',
  },
});
