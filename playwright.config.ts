import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: process.env.CHROMIUM_EXECUTABLE ? {
      executablePath: process.env.CHROMIUM_EXECUTABLE,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    } : undefined,
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    // Test-only placeholders. All provider requests are intercepted by e2e/mockBackend.ts.
    env: {
      VITE_SUPABASE_URL: 'https://student-voice-test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-public-key',
      VITE_TURNSTILE_SITE_KEY: 'test-site-key',
    },
  },
});
