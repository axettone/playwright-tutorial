// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
dotenv.config();

export default defineConfig({
  reporter: [['html', { open: 'never' }]], // 'never' è meglio in CI; in locale puoi passare --open
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
    // iPhone su WebKit (engine di Safari) → più vicino al rendering iOS
    { name: 'iPhone 14 (WebKit)', use: { ...devices['iPhone 14'] } },
  ],
});