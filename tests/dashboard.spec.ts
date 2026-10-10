import { test, expect } from '@playwright/test';

test.describe('Protected Route Unauthenticated Access', () => {
  test('navigating to /dashboard unauthenticated redirects to /login', async ({ page }) => {
    // Attempt to access the main dashboard
    await page.goto('/dashboard');
    
    // Middleware should intercept and redirect to /login
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('navigating to /admin unauthenticated redirects to /login', async ({ page }) => {
    // Attempt to access the admin portal
    await page.goto('/admin');
    
    // AdminLayout redirects unauthorized users to /dashboard, 
    // which the middleware then intercepts and redirects to /login
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('navigating to /decisions/<test-id> unauthenticated redirects to /login', async ({ page }) => {
    // Attempt to access a specific decision using a synthetic, harmless ID
    await page.goto('/decisions/synthetic-test-id-12345');
    
    // The decision page explicitly checks for a user and calls redirect("/login")
    await expect(page).toHaveURL(/.*\/login/);
  });
});

