import { clerkSetup } from "@clerk/testing/playwright";
import { test as setup } from "@playwright/test";

// Fetches a Clerk testing token once, so the signed-in tests get past Clerk's bot protection.
setup("clerk", async () => {
  setup.skip(!process.env.CLERK_SECRET_KEY, "Clerk keys are not set");
  await clerkSetup();
});
