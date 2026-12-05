import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // PW_CHANNEL=chrome pour utiliser le Chrome installé plutôt que le navigateur téléchargé par Playwright
  use: { baseURL: 'http://localhost:3100', channel: process.env.PW_CHANNEL },
  webServer: { command: 'pnpm start -p 3100', port: 3100, reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
});
