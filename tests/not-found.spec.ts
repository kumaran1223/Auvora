import { test, expect } from "@playwright/test";

test.describe("Custom 404 Not Found Page", () => {
  test("renders branded 404 page with dashboard and home links for non-existent public route", async ({ page }) => {
    // Navigate to a completely non-existent route
    const response = await page.goto("/some-completely-non-existent-page-xyz-404");
    expect(response?.status()).toBe(404);

    // Verify branded 404 elements
    await expect(page.locator("h1")).toContainText("Decision not found.");
    await expect(page.getByText("Error 404")).toBeVisible();

    // Verify navigation links
    const homeLink = page.getByRole("link", { name: "Back to Home" });
    await expect(homeLink).toBeVisible();
    await expect(homeLink).toHaveAttribute("href", "/");

    const dashboardLink = page.getByRole("link", { name: "Go to Dashboard" });
    await expect(dashboardLink).toBeVisible();
    await expect(dashboardLink).toHaveAttribute("href", "/dashboard");
  });
});
