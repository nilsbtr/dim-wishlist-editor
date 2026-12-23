import { defineConfig, devices } from '@playwright/test'

import { CREDENTIALS, FAKE_GITHUB } from './e2e/fake-github.ts'

const port = 3101
const syncPort = 3103

// Tests run against the production build, because that is what users get.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    // Recording takes a fifth of the time. To look into a failure, run its test with "--trace on".
    trace: process.env.CI ? 'on-first-retry' : 'off',
    actionTimeout: 10_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node .output/server/index.mjs',
      env: {
        PORT: String(port),
        GITHUB_CLIENT_ID: CREDENTIALS.id,
        GITHUB_CLIENT_SECRET: CREDENTIALS.secret,
        SESSION_SECRET: 'only-for-tests',
        GITHUB_URL: FAKE_GITHUB,
        GITHUB_API_URL: FAKE_GITHUB,
      },
      port,
      reuseExistingServer: false,
    },
    {
      command: 'node e2e/fake-github.ts',
      url: `${FAKE_GITHUB}/test-account`,
      reuseExistingServer: false,
    },
    // The real sync server, on this computer. The address is built into the app by "build:e2e".
    {
      command: [
        `wrangler dev --config sync/wrangler.jsonc --port ${syncPort}`,
        `--var STORAGE:local --var ORIGINS:http://localhost:${port}`,
        '--persist-to test-results/.wrangler --log-level warn --show-interactive-dev-session=false',
      ].join(' '),
      env: { WRANGLER_HIDE_BANNER: 'true' },
      port: syncPort,
      reuseExistingServer: false,
    },
  ],
})
