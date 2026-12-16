import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

const ownerEmail = process.env.E2E_OWNER_EMAIL;
const sitterEmail = process.env.E2E_SITTER_EMAIL;

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

test("#36 owner shares, sitter accepts and marks Done, owner sees 'by your sitter'", async ({ page, browser }) => {
  test.skip(
    !process.env.CLERK_SECRET_KEY || !ownerEmail || !sitterEmail,
    "Clerk keys, E2E_OWNER_EMAIL or E2E_SITTER_EMAIL are not set",
  );
  const nickname = `Sit ${Date.now().toString(36)}`;

  // Owner: a plant last watered 30 days ago, so watering is due today.
  await setupClerkTestingToken({ page });
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: ownerEmail! });
  await page.goto("/plants/new");
  await page.selectOption("#speciesId", "golden-pothos");
  await page.getByLabel("Nickname").fill(nickname);
  await page.locator("input[name=windowDirection][value=E]").check({ force: true });
  await page.locator("#arrivedOn").fill(isoDaysAgo(30));
  await page.getByRole("button", { name: "Add plant" }).click();
  await page.waitForURL(/\/plants\/[0-9a-f-]{36}$/);
  const plantUrl = page.url();
  await page.locator("label", { hasText: "Watered" }).click();
  await page.locator("#on").fill(isoDaysAgo(30));
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved. The prediction is updated.")).toBeVisible();

  // Owner shares it for 3 days and copies the link.
  await page.goto("/share");
  await page.getByRole("checkbox", { name: new RegExp(nickname) }).check();
  const from = await page.locator("#from").inputValue();
  await page
    .locator("#until")
    .fill(new Date(Date.parse(`${from}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Create invite link" }).click();
  const linkText = page.getByText(/\/invite\/[A-Za-z0-9_-]{43}$/);
  await expect(linkText).toBeVisible();
  const inviteUrl = (await linkText.textContent())!.trim();

  // Sitter, in a separate browser: accept, land on today's tasks, mark the watering done.
  const sitterContext = await browser.newContext();
  const sitter = await sitterContext.newPage();
  await setupClerkTestingToken({ page: sitter });
  await sitter.goto("/");
  await clerk.signIn({ page: sitter, emailAddress: sitterEmail! });
  await sitter.goto(inviteUrl);
  await sitter.getByRole("button", { name: "Accept invite" }).click();
  await sitter.waitForURL(/\/sitter$/);
  const task = sitter.getByRole("listitem").filter({ hasText: `Water ${nickname}` });
  await expect(task).toBeVisible();
  await task.getByRole("button", { name: "Done" }).click();
  await expect(sitter.getByRole("listitem").filter({ hasText: `Water ${nickname}` })).toHaveCount(0);

  // The sitter can't open the owner's plant page.
  // (The page streams inside Suspense, so notFound() answers 200 with the not-found UI; check the content.)
  await sitter.goto(plantUrl);
  await expect(sitter.getByText(/could not be found|not found/i).first()).toBeVisible();
  await expect(sitter.getByRole("heading", { name: nickname })).toHaveCount(0);
  await expect(sitter.getByRole("button", { name: "Delete plant" })).toHaveCount(0);
  await sitterContext.close();

  // Owner sees who watered.
  await page.goto(plantUrl);
  await expect(page.getByText("by your sitter")).toBeVisible();

  // Clean up (deleting the plant also removes it from the share).
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete plant" }).click();
  await page.waitForURL(/\/home$/);
});
