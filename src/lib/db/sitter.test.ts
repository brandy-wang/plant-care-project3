import { beforeAll, describe, expect, it } from "vitest";
import { newInviteToken } from "@/lib/sharing/invite-token";
import { listCareEvents, logOwnerCareEvent } from "./care-events";
import { createTestDb, type Db } from "./client";
import { createPlant, deletePlant, getPlant, updatePlant } from "./plants";
import type { NewPlant } from "./schema";
import { acceptShare, createShare, revokeShare } from "./shares";
import { listSitterPlants, logSitterCareEvent } from "./sitter";

const OWNER = "user_owner";
const SAM = "user_sam"; // the sitter
const OTHER = "user_other_sitter";
const TODAY = "2026-12-16";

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

/** Create a share of `plantIds` and, if `sitter` is given, accept it on its start date. */
async function share(db: Db, plantIds: string[], startsOn: string, endsOn: string, sitter: string | null = SAM) {
  const { tokenHash } = newInviteToken();
  const created = await createShare(db, OWNER, { tokenHash, plantIds, startsOn, endsOn });
  if (sitter) expect(await acceptShare(db, sitter, tokenHash, startsOn)).toEqual({ ok: true });
  return created!;
}

let db: Db;
const ids: Record<string, string> = {};
beforeAll(async () => {
  db = await createTestDb();
  for (const name of ["shared", "alsoShared", "notAccepted", "revoked", "future", "ended", "otherSitter", "private"]) {
    ids[name] = (await createPlant(db, OWNER, { ...pothos, nickname: name })).id;
  }
  await share(db, [ids.shared, ids.alsoShared], "2026-12-15", "2026-12-20");
  await share(db, [ids.shared], "2026-12-10", "2026-12-25"); // same plant on a second active share
  await share(db, [ids.notAccepted], "2026-12-15", "2026-12-20", null);
  const revoked = await share(db, [ids.revoked], "2026-12-15", "2026-12-20");
  await revokeShare(db, OWNER, revoked.id);
  await share(db, [ids.future], "2026-12-17", "2026-12-20");
  await share(db, [ids.ended], "2026-12-10", "2026-12-15");
  await share(db, [ids.otherSitter], "2026-12-15", "2026-12-20", OTHER);
  await logOwnerCareEvent(db, OWNER, ids.shared, { kind: "water", on: "2026-12-14" });
}, 30_000);

describe("AC1 — listSitterPlants: only plants on shares active for this sitter today", () => {
  it("returns each actively shared plant once, with the latest end date and its care events", async () => {
    const listed = await listSitterPlants(db, SAM, TODAY);
    expect(listed.map((s) => s.plant.nickname).sort()).toEqual(["alsoShared", "shared"]);
    const shared = listed.find((s) => s.plant.id === ids.shared)!;
    expect(shared.endsOn).toBe("2026-12-25");
    expect(shared.ownerId).toBe(OWNER);
    expect(shared.events.map((e) => [e.kind, e.on])).toEqual([["water", "2026-12-14"]]);
  });

  it("never returns not-accepted, revoked, not-started, ended, other sitters' or private plants", async () => {
    const names = (await listSitterPlants(db, SAM, TODAY)).map((s) => s.plant.nickname);
    for (const hidden of ["notAccepted", "revoked", "future", "ended", "otherSitter", "private"]) {
      expect(names).not.toContain(hidden);
    }
  });

  it("start and end dates are inclusive", async () => {
    expect((await listSitterPlants(db, SAM, "2026-12-17")).map((s) => s.plant.nickname)).toContain("future");
    expect((await listSitterPlants(db, SAM, "2026-12-15")).map((s) => s.plant.nickname)).toContain("ended");
  });

  it("returns nothing for someone with no shares, or for the owner", async () => {
    expect(await listSitterPlants(db, "user_nobody", TODAY)).toEqual([]);
    expect(await listSitterPlants(db, OWNER, TODAY)).toEqual([]);
  });
});

describe("AC2 — logSitterCareEvent: only on actively shared plants, as the sitter", () => {
  it("logs water, soil_wet and fertilize as the sitter", async () => {
    for (const kind of ["water", "soil_wet", "fertilize"] as const) {
      const row = await logSitterCareEvent(db, SAM, ids.alsoShared, { kind, on: TODAY });
      expect(row).toMatchObject({ kind, on: TODAY, actorId: SAM, actorRole: "sitter", plantId: ids.alsoShared });
    }
  });

  it("refuses repot, and plants that aren't actively shared with this sitter on that day; writes nothing", async () => {
    const before = (await listCareEvents(db, OWNER, ids.shared))!.length;
    expect(await logSitterCareEvent(db, SAM, ids.shared, { kind: "repot" as never, on: TODAY })).toBeNull();
    for (const name of ["notAccepted", "revoked", "future", "ended", "otherSitter", "private"]) {
      expect(await logSitterCareEvent(db, SAM, ids[name], { kind: "water", on: TODAY })).toBeNull();
    }
    expect(await logSitterCareEvent(db, SAM, ids.alsoShared, { kind: "water", on: "2026-12-21" })).toBeNull();
    expect(await logSitterCareEvent(db, OWNER, ids.shared, { kind: "water", on: TODAY })).toBeNull();
    expect(await logSitterCareEvent(db, SAM, "not-a-uuid", { kind: "water", on: TODAY })).toBeNull();
    expect((await listCareEvents(db, OWNER, ids.shared))!.length).toBe(before);
  });
});

describe("AC4 — a sitter can't use the owner functions on a shared plant", () => {
  it("can't open, edit, delete, read the log of, or log owner care on a plant shared with them", async () => {
    expect(await getPlant(db, SAM, ids.shared)).toBeNull();
    expect(await updatePlant(db, SAM, ids.shared, { nickname: "mine now" })).toBeNull();
    expect(await deletePlant(db, SAM, ids.shared)).toBe(false);
    expect(await listCareEvents(db, SAM, ids.shared)).toBeNull();
    expect(await logOwnerCareEvent(db, SAM, ids.shared, { kind: "repot", on: TODAY, newPotDiameterCm: 30 })).toBeNull();
    const plant = await getPlant(db, OWNER, ids.shared);
    expect(plant).toMatchObject({ nickname: "shared", potDiameterCm: 15 });
  });
});
