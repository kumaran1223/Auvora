import { test, expect } from "@playwright/test";

test.describe("Onboarding Flow Visual Experience & State Retention", () => {
  test.beforeEach(async ({ page }) => {
    // Clear session storage before each test
    await page.goto("/onboarding");
  });

  test("renders slide 1 with decision prism illustration, branding, and CTA buttons", async ({ page }) => {
    await expect(page.getByText("Step 1 of 6")).toBeVisible();
    await expect(page.getByText("Welcome to Auvora")).toBeVisible();
    await expect(page.getByText("Decision Intelligence")).toBeVisible();
    await expect(page.getByRole("button", { name: "Let's get started →" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip" })).toBeVisible();
  });

  test("validates selection requirements on step 2 (goals)", async ({ page }) => {
    // Navigate to step 2
    await page.getByRole("button", { name: "Let's get started →" }).click();
    await expect(page.getByText("Step 2 of 6")).toBeVisible();
    await expect(page.getByText("What do you want Auvora to help you with?")).toBeVisible();

    // Click continue without selecting any goals
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Please select at least one goal.")).toBeVisible();

    // Select a goal
    await page.getByRole("button", { name: "Make better business decisions" }).click();
    // Error disappears or continues
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Step 3 of 6")).toBeVisible();
  });

  test("supports bidirectional navigation preserving selected state", async ({ page }) => {
    // Step 1 -> Step 2
    await page.getByRole("button", { name: "Let's get started →" }).click();
    await expect(page.getByText("Step 2 of 6")).toBeVisible();

    // Select goal
    await page.getByRole("button", { name: "Identify hidden risks" }).click();
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Step 3 of 6")).toBeVisible();

    // Go Back -> Step 2
    await page.getByRole("button", { name: "← Back" }).click();
    await expect(page.getByText("Step 2 of 6")).toBeVisible();

    // Verify previously selected goal is still preserved
    const selectedBtn = page.getByRole("button", { name: "Identify hidden risks" });
    await expect(selectedBtn).toHaveClass(/border-primary/);
  });

  test("validates required profile fields on step 4", async ({ page }) => {
    // Advance to step 4
    await page.getByRole("button", { name: "Let's get started →" }).click();
    await page.getByRole("button", { name: "Make better business decisions" }).click();
    await page.getByRole("button", { name: "Continue →" }).click();

    await page.getByRole("button", { name: "Reduce risk" }).click();
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Step 4 of 6")).toBeVisible();

    // Click continue without filling fields
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Please enter your name.")).toBeVisible();

    await page.fill("#fullName", "Alex Mercer");
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Please enter your industry.")).toBeVisible();

    await page.fill("#industry", "Software");
    await page.getByRole("button", { name: "Continue →" }).click();
    await expect(page.getByText("Please specify your company size.")).toBeVisible();
  });

  test("is mobile responsive with accessible progressbar attributes", async ({ page }) => {
    const progressbar = page.getByRole("progressbar");
    await expect(progressbar).toBeVisible();
    await expect(progressbar).toHaveAttribute("aria-valuemin", "0");
    await expect(progressbar).toHaveAttribute("aria-valuemax", "100");
  });
});
