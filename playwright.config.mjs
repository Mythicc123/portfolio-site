import { defineConfig, devices } from '@playwright/test'

const builds = { passing: 4611, failing: 4612, stale: 4613, launched: 4614 }

export default defineConfig({
  testDir: 'test/page',
  workers: 1,
  reporter: 'list',
  use: { baseURL: `http://localhost:${builds.passing}` },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: Object.entries(builds).map(([state, port]) => ({
    command: `node test/page/serve.mjs dist-test/${state} ${port}`,
    port,
    reuseExistingServer: false,
  })),
})
