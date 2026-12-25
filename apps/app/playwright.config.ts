import { defineConfig, devices } from '@playwright/test';

// Outra porta quando a 4173 está ocupada por outro projeto ou worktree.
const port = process.env.PONTE_E2E_PORT ?? '4173';
const url = `http://localhost:${port}/ponte/`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Com mais, os browsers atrasam-se uns aos outros: demora o dobro e há testes que falham por tempo.
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // O fuso conta: é ele que diz em que dia se está.
  use: {
    baseURL: url,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  // Testa a versão compilada, a única com service worker.
  webServer: {
    command: `pnpm build && pnpm preview --port ${port} --strictPort`,
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
