import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { newInviteToken } from "@/lib/sharing/invite-token";
import { createTestDb, type Db } from "./client";
import { createPlant } from "./plants";
import { shares, type NewPlant } from "./schema";
import { acceptShare, createShare, findShareByTokenHash, listOwnerShares, revokeShare } from "./shares";

const ALICE = "user_alice";
const BOB = "user_bob";
const SAM = "user_sam";

const pothos: NewPlant = {
  nickname: "Planty",
  speciesId: "golden-pothos",
  categoryId: "tropical-foliage",
  windowDirection: "E",
  windowDistance: "near",
  potDiameterCm: 15,
  soil: "standard",
  arrivedOn: "2026-12-01",
};
const dates = { startsOn: "2026-12-16", endsOn: "2026-12-20" };
const TODAY = "2026-12-16";

let db: Db;
let alicePlants: string[];
let bobPlant: string;
beforeAll(async () => {
  db = await createTestDb();
  const a = await createPlant(db, ALICE, pothos);
  const b = await createPlant(db, ALICE, { ...pothos, nickname: "Fernando", categoryId: "ferns" });
  alicePlants = [a.id, b.id];
  bobPlant = (await createPlant(db, BOB, { ...pothos, nickname: "Bob's cactus" })).id;
}, 30_000);

describe("AC4 — shares data layer (scoped by the signed-in user)", () => {
  it("createShare stores only the token hash, never the token", async () => {
    const { token, tokenHash } = newInviteToken();
    const share = await createShare(db, ALICE, { tokenHash, plantIds: alicePlants, ...dates });
    expect(share).toMatchObject({ ownerId: ALICE, tokenHash, sitterId: null, ...dates });
    const rows = await db.select().from(shares);
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it("createShare refuses plants the owner doesn't own, and writes nothing", async () => {
    const { tokenHash } = newInviteToken();
    expect(await createShare(db, ALICE, { tokenHash, plantIds: [alicePlants[0], bobPlant], ...dates })).toBeNull();
    expect(await createShare(db, ALICE, { tokenHash, plantIds: ["not-a-uuid"], ...dates })).toBeNull();
    expect(await findShareByTokenHash(db, tokenHash)).toBeNull();
  });

  it("findShareByTokenHash returns the share with its plant names; unknown or malformed hash gives null", async () => {
    const { tokenHash } = newInviteToken();
    await createShare(db, ALICE, { tokenHash, plantIds: alicePlants, ...dates });
    const found = await findShareByTokenHash(db, tokenHash);
    expect(found?.plants.map((p) => p.nickname).sort()).toEqual(["Fernando", "Planty"]);
    expect(await findShareByTokenHash(db, newInviteToken().tokenHash)).toBeNull();
    expect(await findShareByTokenHash(db, "' or 1=1 --")).toBeNull();
  });

  it("acceptShare records the sitter once; the same sitter may accept again, another user may not", async () => {
    const { tokenHash } = newInviteToken();
    await createShare(db, ALICE, { tokenHash, plantIds: alicePlants, ...dates });
    expect(await acceptShare(db, SAM, tokenHash, TODAY)).toEqual({ ok: true });
    const accepted = await findShareByTokenHash(db, tokenHash);
    expect(accepted?.sitterId).toBe(SAM);
    expect(accepted?.acceptedAt).toBeInstanceOf(Date);
    expect(await acceptShare(db, SAM, tokenHash, TODAY)).toEqual({ ok: true });
    expect(await acceptShare(db, BOB, tokenHash, TODAY)).toEqual({ ok: false, problem: "used" });
    expect((await findShareByTokenHash(db, tokenHash))?.sitterId).toBe(SAM);
  });

  it("acceptShare applies the invite checks: unknown, expired, own-invite", async () => {
    const { tokenHash } = newInviteToken();
    await createShare(db, ALICE, { tokenHash, plantIds: alicePlants, ...dates });
    expect(await acceptShare(db, SAM, newInviteToken().tokenHash, TODAY)).toEqual({ ok: false, problem: "unknown" });
    expect(await acceptShare(db, SAM, tokenHash, "2026-12-21")).toEqual({ ok: false, problem: "expired" });
    expect(await acceptShare(db, ALICE, tokenHash, TODAY)).toEqual({ ok: false, problem: "own-invite" });
    expect((await findShareByTokenHash(db, tokenHash))?.sitterId).toBeNull();
  });

  it("revokeShare works only for the share's owner, and a revoked invite can't be accepted", async () => {
    const { tokenHash } = newInviteToken();
    const share = await createShare(db, ALICE, { tokenHash, plantIds: alicePlants, ...dates });
    expect(await revokeShare(db, BOB, share!.id)).toBe(false);
    expect(await revokeShare(db, ALICE, "not-a-uuid")).toBe(false);
    expect(await revokeShare(db, ALICE, share!.id)).toBe(true);
    expect(await acceptShare(db, SAM, tokenHash, TODAY)).toEqual({ ok: false, problem: "revoked" });
  });

  it("listOwnerShares lists only the owner's current (not revoked) shares, newest first, with plant names", async () => {
    const owner = "user_lister";
    const plant = await createPlant(db, owner, pothos);
    const first = await createShare(db, owner, {
      tokenHash: newInviteToken().tokenHash,
      plantIds: [plant.id],
      ...dates,
    });
    const second = await createShare(db, owner, {
      tokenHash: newInviteToken().tokenHash,
      plantIds: [plant.id],
      ...dates,
    });
    const gone = await createShare(db, owner, {
      tokenHash: newInviteToken().tokenHash,
      plantIds: [plant.id],
      ...dates,
    });
    await revokeShare(db, owner, gone!.id);
    // PGlite's clock can stamp back-to-back inserts with the same time; pin distinct times.
    await db
      .update(shares)
      .set({ createdAt: new Date("2026-12-01T00:00:00Z") })
      .where(eq(shares.id, first!.id));
    await db
      .update(shares)
      .set({ createdAt: new Date("2026-12-02T00:00:00Z") })
      .where(eq(shares.id, second!.id));
    const listed = await listOwnerShares(db, owner);
    expect(listed.map((s) => s.id)).toEqual([second!.id, first!.id]);
    expect(listed[0].plants).toEqual([{ id: plant.id, nickname: "Planty" }]);
    expect(await listOwnerShares(db, "user_nobody")).toEqual([]);
  });
});
