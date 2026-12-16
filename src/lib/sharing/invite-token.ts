import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Bytes of randomness in an invite link's token (256 bits; OWASP A02). */
export const INVITE_TOKEN_BYTES = 32;
const SHA256_HEX = /^[0-9a-f]{64}$/;

/** A fresh invite token for the link, and the SHA-256 hash that is the only thing stored. */
export function newInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
}

/** SHA-256 of a token, as lowercase hex. Look shares up by this, never by the token itself. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** True when `token` hashes to `tokenHash`, compared in constant time. False for a malformed hash. */
export function inviteTokenMatches(token: string, tokenHash: string): boolean {
  if (!SHA256_HEX.test(tokenHash)) return false;
  return timingSafeEqual(Buffer.from(hashInviteToken(token), "hex"), Buffer.from(tokenHash, "hex"));
}
