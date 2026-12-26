import { defineConfig, devices } from '@playwright/test';
import { port, samplePort, sampleUrl, url } from './e2e/servers.ts';

const server = { reuseExistingServer: !process.env.CI, timeout: 120_000 };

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
  webServer: [
    { ...server, command: `pnpm build && pnpm preview --port ${port} --strictPort`, url },
    // A mesma app com um curso pequeno que acaba com um exame de nível (`exam.spec.ts`).
    {
      ...server,
      command: `pnpm build:sample && pnpm preview --mode e2e --port ${samplePort} --strictPort`,
      url: sampleUrl,
    },
  ],
});
