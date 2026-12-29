import { defineConfig, devices } from '@playwright/test';
// Importar o ambiente aqui aplica a guarda anti-produção antes de qualquer teste.
import { ambiente } from './src/support/ambiente.ts';
import { runId } from './src/support/runId.ts';
import { sessaoAdmin } from './src/support/sessao.ts';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // Paralelismo só depois de comprovado o isolamento (spec §5).
  workers: 1,
  fullyParallel: false,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // Passar apenas no retry conta como falha a investigar.
  failOnFlakyTests: ci,
  metadata: { runId },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: ambiente.baseUrl,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'sessao', testMatch: /sessao\.setup\.ts/ },
    {
      name: 'chromium',
      dependencies: ['sessao'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: sessaoAdmin },
    },
  ],
});
