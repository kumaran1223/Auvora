import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env['CI'],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'https://dummy.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'dummy-anon-key',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'dummy-publishable-key',
      SUPABASE_SERVICE_ROLE_KEY: 'dummy-service-role-key',
      SUPABASE_SECRET_KEY: 'dummy-secret-key',
      RAZORPAY_KEY_ID: 'dummy-razorpay-key-id',
      NEXT_PUBLIC_RAZORPAY_KEY_ID: 'dummy-public-razorpay-key-id',
      RAZORPAY_KEY_SECRET: 'dummy-razorpay-secret',
      RAZORPAY_WEBHOOK_SECRET: 'dummy-webhook-secret',
      RAZORPAY_PRO_PLAN_ID: 'dummy-pro-plan',
      RAZORPAY_BUSINESS_PLAN_ID: 'dummy-business-plan',
      STRIPE_SECRET_KEY: 'dummy-stripe-secret',
      STRIPE_WEBHOOK_SECRET: 'dummy-stripe-webhook',
      OPENAI_API_KEY: 'dummy-openai-key',
      GEMINI_API_KEY: 'dummy-gemini-key',
      GEMINI_MODEL: 'dummy-gemini-model',
      AUVORA_GEMINI_DAILY_REQUEST_LIMIT: '10',
    },
  },
});

