import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * The signed-in user's id, read from the Clerk session on the server. Use it for every data access;
 * never accept a user id from the client (OWASP A01). Redirects to sign-in when there is no session.
 * Also marks the caller as request-time, so pages may read the clock (todayIn) after it.
 */
export async function requireUserId(): Promise<string> {
  await connection();
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return userId;
}
