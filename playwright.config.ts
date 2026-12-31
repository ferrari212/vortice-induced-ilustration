import { defineConfig } from '@playwright/test'

// Runs against the built site, in the folder it has on GitHub Pages. Run "npm run build" first.
// The tests use a browser that is already installed: Edge by default, or the one in PLAYWRIGHT_CHANNEL
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/vortice-induced-ilustration/',
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/vortice-induced-ilustration/',
    reuseExistingServer: false,
  },
})
