import { clerkSetup } from "@clerk/testing/playwright";
import { test as setup } from "@playwright/test";

const missing = ["CLERK_SECRET_KEY", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "E2E_OWNER_EMAIL"].filter(
  (name) => !process.env[name],
);

// Fetches a Clerk testing token once, so the signed-in tests get past Clerk's bot protection.
// In CI a missing secret is a failure (green CI must mean the flow ran); locally the signed-in tests skip.
setup("clerk", async () => {
  if (missing.length && process.env.CI) throw new Error(`Set these repo secrets for E2E: ${missing.join(", ")}`);
  setup.skip(missing.length > 0, `Not set: ${missing.join(", ")}`);
  await clerkSetup();
});
