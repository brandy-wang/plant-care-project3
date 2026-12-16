import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashInviteToken, inviteTokenMatches, newInviteToken } from "./invite-token";

describe("AC1 — invite tokens (only the hash is stored)", () => {
  it("makes a 32-byte base64url token and its SHA-256 hex hash", () => {
    const { token, tokenHash } = newInviteToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes → 43 base64url chars, no padding
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
  });

  it("hashes a token the same way every time", () => {
    const { token, tokenHash } = newInviteToken();
    expect(hashInviteToken(token)).toBe(tokenHash);
    // Reference value: sha256("abc")
    expect(hashInviteToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("never repeats a token", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => newInviteToken().token));
    expect(tokens.size).toBe(200);
  });

  it("matches only the right token", () => {
    const { token, tokenHash } = newInviteToken();
    expect(inviteTokenMatches(token, tokenHash)).toBe(true);
    expect(inviteTokenMatches(newInviteToken().token, tokenHash)).toBe(false);
  });

  it("is false for a malformed hash instead of throwing", () => {
    const { token } = newInviteToken();
    expect(inviteTokenMatches(token, "not-a-hash")).toBe(false);
    expect(inviteTokenMatches(token, "")).toBe(false);
  });
});
