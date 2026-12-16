import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/**
 * The signed-in user's id, read from the Clerk session on the server. Use it for every data access;
 * never accept a user id from the client (OWASP A01). Redirects to sign-in when there is no session.
 */
export async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return userId;
}
