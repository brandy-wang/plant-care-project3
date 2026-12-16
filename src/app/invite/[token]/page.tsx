import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { shortDate } from "@/components/short-date";
import { currentUserId } from "@/lib/auth/session";
import { findShareByTokenHash, getDb } from "@/lib/db";
import { todayIn } from "@/lib/plants/today";
import { checkInvite } from "@/lib/sharing/invite-check";
import { hashInviteToken } from "@/lib/sharing/invite-token";
import { acceptInvite } from "./actions";

// Invite pages carry a secret in the URL: keep them out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

function names(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <>
      <h1 className="mt-6 text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-zinc-600">{body}</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center text-green-900 underline">
        Go to the app
      </Link>
    </>
  );
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const [userId, share] = await Promise.all([
    currentUserId(),
    TOKEN.test(token) ? getDb().then((db) => findShareByTokenHash(db, hashInviteToken(token))) : null,
  ]);
  const check = checkInvite(share, { userId, today: todayIn() });

  if (!check.ok || !share) {
    // One generic message: don't tell a stranger whether a link existed, expired or was revoked.
    if (!check.ok && check.problem === "own-invite") {
      return <Notice title="This is your own invite link" body="Send it to your plant sitter so they can join." />;
    }
    return (
      <Notice
        title="This invite link doesn't work"
        body="It may have expired, been used, or been stopped by the owner. Ask them for a new link."
      />
    );
  }

  const plantNames = names(share.plants.map((p) => p.nickname));
  const count = share.plants.length;
  const when = `from ${shortDate(share.startsOn)} until ${shortDate(share.endsOn)}`;
  const back = encodeURIComponent(`/invite/${token}`);
  // userId !== null matters: an unaccepted share has sitterId null, and so does a signed-out visitor.
  const isSitter = userId !== null && share.sitterId === userId;

  return (
    <>
      <h1 className="mt-6 text-2xl leading-tight font-bold">
        {isSitter
          ? `You're looking after ${count} plant${count === 1 ? "" : "s"}`
          : `You're invited to look after ${count} plant${count === 1 ? "" : "s"}`}
      </h1>
      <p className="mt-2 text-zinc-600">
        {plantNames}, {when}. You&apos;ll see only what they need each day.
      </p>

      {isSitter ? (
        <Link
          href="/sitter"
          className="mt-6 flex h-12 items-center justify-center rounded-full bg-green-900 font-semibold text-white"
        >
          See today&apos;s tasks
        </Link>
      ) : userId ? (
        <form action={acceptInvite} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button className="h-12 w-full rounded-full bg-green-900 font-semibold text-white">Accept invite</button>
        </form>
      ) : (
        <div className="mt-6 space-y-3">
          <Link
            href={`/sign-up?redirect_url=${back}`}
            className="flex h-12 items-center justify-center rounded-full bg-green-900 font-semibold text-white"
          >
            Create an account to accept
          </Link>
          <Link href={`/sign-in?redirect_url=${back}`} className="flex h-11 items-center justify-center text-green-900">
            I already have an account: sign in
          </Link>
        </div>
      )}
      <p className="mt-10 text-center text-sm text-zinc-500">
        You can&apos;t see the owner&apos;s other plants or change their settings.
      </p>
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-6 pb-12">
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <Invite params={params} />
      </Suspense>
    </main>
  );
}
