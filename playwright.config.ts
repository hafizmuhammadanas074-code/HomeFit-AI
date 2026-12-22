import { defineConfig } from '@playwright/test'

const publicSuite = '**/public-image-site.spec.ts'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 80000,
  webServer: [
    {
      command: 'npm run start -- --hostname 127.0.0.1 -p 3244',
      url: 'http://127.0.0.1:3244',
      env: { HOMEFIT_LOCAL_CLASSIC_DEMO: '0' },
      timeout: 65000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run start -- --hostname 127.0.0.1 -p 3245',
      url: 'http://127.0.0.1:3245',
      env: { HOMEFIT_LOCAL_CLASSIC_DEMO: '1' },
      timeout: 65000,
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: 'public image studio', testMatch: publicSuite, use: { baseURL: 'http://127.0.0.1:3244' } },
    {
      name: 'local fixtures',
      testMatch: '**/*.spec.ts',
      testIgnore: publicSuite,
      use: { baseURL: 'http://127.0.0.1:3245' },
    },
  ],
  use: {
    viewport: { width: 1440, height: 980 },
    launchOptions: process.env.CHROMIUM_PATH
      ? {
          executablePath: process.env.CHROMIUM_PATH,
          args: ['--no-sandbox', '--disable-gpu', '--no-zygote'],
        }
      : undefined,
  },
})
