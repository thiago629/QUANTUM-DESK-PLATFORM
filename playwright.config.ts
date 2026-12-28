import { defineConfig, devices } from '@playwright/test'
const local = process.platform === 'win32' && !process.env.CI ? { channel: 'msedge' as const } : {}
export default defineConfig({
  testDir: '.', testMatch: 'apps/*/e2e/**/*.spec.ts', fullyParallel: true, workers: process.env.CI ? 2 : 4, retries: process.env.CI ? 1 : 0, timeout: 100000, expect: { timeout: 15000 }, reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'line', outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173', locale: 'es-ES', timezoneId: 'Europe/Madrid', screenshot: 'only-on-failure', trace: process.env.CI ? 'on-first-retry' : 'off', ...local },
  projects: [{ name: 'escritorio', use: { ...devices['Desktop Chrome'], ...local, viewport: { width: 1366, height: 860 } } }, { name: 'movil', use: { ...devices['Pixel 7'], ...local }, testMatch: '**/responsive.spec.ts' }],
  webServer: [{ command: 'npm run e2e:serve -w @qd/platform -- cloud', port: 4175, reuseExistingServer: !process.env.CI, timeout: 90000, stdout: 'pipe' }, { command: 'npm run e2e:serve -w @qd/platform', port: 4173, reuseExistingServer: !process.env.CI, timeout: 90000 }, { command: 'npm run build -w @qd/website && npm run preview -w @qd/website', port: 4174, reuseExistingServer: !process.env.CI, timeout: 90000 }],
})
