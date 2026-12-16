"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId } from "@/lib/auth/session";
import { acceptShare, getDb } from "@/lib/db";
import { todayIn } from "@/lib/plants/today";
import { hashInviteToken } from "@/lib/sharing/invite-token";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** Accept an invite as the signed-in user. The data layer runs the invite checks and records the sitter once. */
export async function acceptInvite(formData: FormData): Promise<void> {
  const sitterId = await requireUserId();
  const token = tokenSchema.safeParse(formData.get("token"));
  if (!token.success) redirect("/home");
  const check = await acceptShare(await getDb(), sitterId, hashInviteToken(token.data), todayIn());
  // Joined: straight to today's tasks. Otherwise back to the invite page, which shows why in generic words.
  redirect(check.ok ? "/sitter" : `/invite/${token.data}`);
}
