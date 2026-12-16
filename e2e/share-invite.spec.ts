import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

const ownerEmail = process.env.E2E_OWNER_EMAIL;

test("a made-up invite link shows the generic 'doesn't work' page", async ({ page }) => {
  test.skip(!process.env.CLERK_SECRET_KEY, "Clerk keys are not set");
  await page.goto(`/invite/${"A".repeat(43)}`);
  await expect(page.getByRole("heading", { name: "This invite link doesn't work" })).toBeVisible();
  await page.goto("/invite/not-a-token");
  await expect(page.getByRole("heading", { name: "This invite link doesn't work" })).toBeVisible();
});

test("#35 owner shares a plant; a signed-out visitor sees the invite; stop sharing kills the link", async ({
  page,
  browser,
}) => {
  test.skip(!process.env.CLERK_SECRET_KEY || !ownerEmail, "Clerk keys or E2E_OWNER_EMAIL are not set");
  const nickname = `Share ${Date.now().toString(36)}`;

  await setupClerkTestingToken({ page });
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: ownerEmail! });

  // A plant to share.
  await page.goto("/plants/new");
  await page.selectOption("#speciesId", "golden-pothos");
  await page.getByLabel("Nickname").fill(nickname);
  await page.locator("input[name=windowDirection][value=E]").check({ force: true });
  await page.getByRole("button", { name: "Add plant" }).click();
  await page.waitForURL(/\/plants\/[0-9a-f-]{36}$/);
  const plantUrl = page.url();

  // Share it from today for 3 days; the link appears once.
  await page.goto("/share");
  await page.getByRole("checkbox", { name: new RegExp(nickname) }).check();
  const from = await page.locator("#from").inputValue();
  const until = new Date(Date.parse(`${from}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);
  await page.locator("#until").fill(until);
  await page.getByRole("button", { name: "Create invite link" }).click();
  const linkText = page.getByText(/\/invite\/[A-Za-z0-9_-]{43}$/);
  await expect(linkText).toBeVisible();
  const inviteUrl = new URL((await linkText.textContent())!.trim());
  await expect(page.getByRole("button", { name: "Copy invite link" })).toBeVisible();

  // A signed-out visitor sees the plant and the sign-up / sign-in links back to the invite.
  const visitor = await browser.newContext();
  const guest = await visitor.newPage();
  await guest.goto(inviteUrl.toString());
  await expect(guest.getByRole("heading", { name: "You're invited to look after 1 plant" })).toBeVisible();
  await expect(guest.getByText(nickname)).toBeVisible();
  const signUp = guest.getByRole("link", { name: "Create an account to accept" });
  await expect(signUp).toHaveAttribute("href", `/sign-up?redirect_url=${encodeURIComponent(inviteUrl.pathname)}`);

  // The owner opening their own link is told to send it on.
  await page.goto(inviteUrl.pathname);
  await expect(page.getByRole("heading", { name: "This is your own invite link" })).toBeVisible();

  // Stop sharing: the link no longer works.
  await page.goto("/share");
  const row = page.getByRole("listitem").filter({ hasText: nickname });
  await row.getByRole("button", { name: "Stop sharing" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: nickname })).toHaveCount(0);
  await guest.reload();
  await expect(guest.getByRole("heading", { name: "This invite link doesn't work" })).toBeVisible();
  await visitor.close();

  // Clean up.
  await page.goto(plantUrl);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete plant" }).click();
  await page.waitForURL(/\/home$/);
});
