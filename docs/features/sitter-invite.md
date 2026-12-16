# Feature: share with a plant sitter: invite link with expiry (#35), built with strict TDD

> As an owner, I want to share selected plants with a sitter while I travel, so that someone else can care for them
> without long instructions. (PRD story 4)

Mockups: `docs/mockups/share-invite/v1`, `docs/mockups/sitter-join/v1`. Tables `shares` and `share_plants` exist
since the data-layer PR (#39). Code: `src/lib/sharing/` (pure), `src/lib/db/shares.ts` (data), `src/app/share/`,
`src/app/invite/[token]/`.

## Acceptance criteria
| # | Criterion | Test file |
|---|---|---|
| AC1 | `newInviteToken()` returns a 32-byte random token (base64url, 43 chars) and its SHA-256 hex hash; `hashInviteToken(token)` gives the same hash; two tokens never repeat; `inviteTokenMatches(token, hash)` compares in constant time and is false for a wrong or malformed token. | `invite-token.test.ts` |
| AC2 | `checkInvite(share, { userId, today })` is a pure function: `unknown` (no share), `revoked`, `expired` (today after `endsOn`), `used` (accepted by another user), `own-invite` (the owner opening their own link, the "wrong owner" case); otherwise ok. The same sitter reopening an accepted invite is ok. | `invite-check.test.ts` |
| AC3 | `parseShareForm(raw, { today, ownedPlantIds })` (zod): at least one plant, every plant id the owner's own, `from`/`until` real dates, `from` not before today, `until` not before `from`, at most 60 days. | `share-form.test.ts` |
| AC4 | Data layer, scoped by the signed-in user: `createShare` stores only the hash and only the owner's plants; `findShareByTokenHash` returns the share with its plant names; `acceptShare` records the sitter once (checked with AC2); `revokeShare` works only for the share's owner; `listOwnerShares` lists the owner's shares, newest first. | `src/lib/db/shares.test.ts` |
| AC5 | `/share`: owner picks plants and dates, gets the link once with a copy button, sees current shares and can stop sharing. `/invite/[token]`: shows the plants and dates; signed out it offers sign up / sign in and returns to the link; signed in it accepts and goes on. | running app (+ #36 E2E) |

## Planned public signatures
```ts
// src/lib/sharing/invite-token.ts
export const INVITE_TOKEN_BYTES = 32;
export function newInviteToken(): { token: string; tokenHash: string };
export function hashInviteToken(token: string): string;
export function inviteTokenMatches(token: string, tokenHash: string): boolean;

// src/lib/sharing/invite-check.ts
export type InviteProblem = "unknown" | "revoked" | "expired" | "used" | "own-invite";
export type InviteCheck = { ok: true } | { ok: false; problem: InviteProblem };
export function checkInvite(
  share: Pick<Share, "ownerId" | "sitterId" | "endsOn" | "revokedAt"> | null,
  ctx: { userId: string | null; today: string },
): InviteCheck;

// src/lib/sharing/share-form.ts
export const MAX_SHARE_DAYS = 60;
export function parseShareForm(
  raw: { plantIds: unknown; from: unknown; until: unknown },
  ctx: { today: string; ownedPlantIds: readonly string[] },
): { ok: true; share: { plantIds: string[]; startsOn: string; endsOn: string } } | { ok: false; errors: Partial<Record<string, string>> };

// src/lib/db/shares.ts
export function createShare(db, ownerId, input: { plantIds: string[]; startsOn: string; endsOn: string; tokenHash: string }): Promise<Share | null>;
export function findShareByTokenHash(db, tokenHash): Promise<(Share & { plants: { id: string; nickname: string }[] }) | null>;
export function acceptShare(db, sitterId, tokenHash, today): Promise<InviteCheck>;
export function revokeShare(db, ownerId, shareId): Promise<boolean>;
export function listOwnerShares(db, ownerId): Promise<(Share & { plants: { id: string; nickname: string }[] })[]>;
```

## Notes
- Signed-out sitters use Clerk's sign-up/sign-in pages (with a redirect back to the invite) instead of the mockup's
  own name/email/password form, because all sign-in already goes through Clerk.
- A wrong or unknown token, a revoked and an expired invite all show the same generic page, so the page doesn't
  reveal which tokens exist.
