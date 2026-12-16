import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

const ownerEmail = process.env.E2E_OWNER_EMAIL;

test("signed out, My plants sends you to sign in", async ({ page }) => {
  test.skip(!process.env.CLERK_SECRET_KEY, "Clerk keys are not set");
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("owner adds a plant, logs a watering, asks about it, then deletes it", async ({ page }) => {
  test.skip(!process.env.CLERK_SECRET_KEY || !ownerEmail, "Clerk keys or E2E_OWNER_EMAIL are not set");
  const nickname = `E2E ${Date.now().toString(36)}`;

  await setupClerkTestingToken({ page });
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: ownerEmail! });

  // Add a plant: the live preview shows a range before saving.
  await page.goto("/plants/new");
  await page.selectOption("#speciesId", "golden-pothos");
  await page.getByLabel("Nickname").fill(nickname);
  await page.locator("input[name=windowDirection][value=E]").check({ force: true });
  await expect(page.getByText(/Water in \d+–\d+ days/).first()).toBeVisible();
  await page.getByRole("button", { name: "Add plant" }).click();

  // Plant page: next care and the why.
  await page.waitForURL(/\/plants\/[0-9a-f-]{36}$/);
  const plantUrl = page.url();
  await expect(page.getByRole("heading", { level: 1, name: nickname })).toBeVisible();
  await expect(page.getByText(/in \d+–\d+ days/).first()).toBeVisible();

  // It's on home.
  await page.goto("/home");
  await expect(page.getByRole("link", { name: `${nickname}: more info` })).toBeVisible();
  await page.goto(plantUrl);

  // Log a watering for today.
  await page.locator("label", { hasText: "Watered" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved. The prediction is updated.")).toBeVisible();

  // Ask: E2E runs without a Gemini key, so the built-in explanation answers.
  await page.goto(`${plantUrl}/ask`);
  await page.getByRole("button", { name: "Why water in that many days?" }).click();
  await expect(page.getByText("Plantcast's built-in explanation")).toBeVisible();
  await expect(page.getByText(/Water in \d+–\d+ days\./)).toBeVisible();

  // Delete (also cleans up the test data).
  await page.goto(plantUrl);
  page.once("dialog", (dialog) => dialog.accept()); // "Delete … and its care log?"
  await page.getByRole("button", { name: "Delete plant" }).click();
  await page.waitForURL(/\/home$/);
  // getByRole skips hidden elements (Next keeps the previous page mounted but hidden).
  await expect(page.getByRole("link", { name: `${nickname}: more info` })).toHaveCount(0);
});
