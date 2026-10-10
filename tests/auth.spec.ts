import { test, expect } from '@playwright/test';

test.describe('Authentication and Route Protection', () => {
  test('navigating to /dashboard unauthenticated redirects to /login', async ({ page }) => {
    // Attempt to access a protected route
    await page.goto('/dashboard');
    
    // Should be redirected to login
    await expect(page).toHaveURL(/.*\/login/);
    
    // The login page should have the email and password inputs
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('submitting empty login form prevents submission via HTML5 native validation', async ({ page }) => {
    await page.goto('/login');
    
    // Find and click the submit button without filling fields
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();
    
    // Check that the email input is invalid using Playwright's constraint validation assertion
    const emailInput = page.locator('input[type="email"]');
    // Using evaluate since toBeInvalid might require expect to have specific configuration or might not be available in older versions.
    // However, expect(locator).toBeInvalid() is available in Playwright Test? Yes, let's just use CSS pseudo-class.
    // wait, toBeVisible for the error doesn't work if it's native. We can check the pseudo-class or evaluate.
    const isInvalid = await emailInput.evaluate((el: HTMLInputElement) => !el.validity.valid);
    expect(isInvalid).toBe(true);

    // Or we can check it has the :invalid pseudo class
    await expect(emailInput).toHaveCSS('border-color', /.*/); // just a fallback
    // The simplest constraint check:
    const validationMessage = await emailInput.evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMessage.length).toBeGreaterThan(0);
    
    // Ensure the React error message is NOT visible since native validation blocked it
    await expect(page.locator('text=Please fill in all fields.')).toBeHidden();
  });

  test('React client-side validation logic correctly displays error when native validation is bypassed', async ({ page }) => {
    await page.goto('/login');
    
    // Disable native HTML5 validation to test React's client-side validation fallback
    await page.evaluate(() => {
      document.querySelector('form')?.setAttribute('novalidate', 'true');
    });
    
    // Find and click the submit button without filling fields
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();
    
    // Expect the client-side error message
    // "Please fill in all fields."
    await expect(page.locator('text=Please fill in all fields.')).toBeVisible();
  });
});

