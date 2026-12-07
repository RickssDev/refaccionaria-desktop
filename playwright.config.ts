import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Un solo worker: las ventanas de Electron compiten por el foco en Windows.
  workers: 1,
  // Plan → Riesgos: un reintento solo en CI; Playwright lo reporta como "flaky", no lo oculta.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { trace: 'retain-on-failure' }
})
