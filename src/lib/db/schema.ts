import { sql } from "drizzle-orm";
import { check, date, index, integer, pgTable, primaryKey, real, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Allowed values are enforced twice: zod at the server boundary and CHECK constraints here (OWASP A03).
export const PLANT_SOILS = ["peat", "standard", "chunky", "cactus"] as const;
export const DB_WINDOW_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export const DB_WINDOW_DISTANCES = ["sill", "near", "mid", "far"] as const;
export const DB_CARE_EVENT_KINDS = ["water", "soil_wet", "fertilize", "repot"] as const;
/** Pot diameter bounds in cm, enforced by the plants CHECK constraint below. */
export const MIN_POT_DIAMETER_CM = 5;
export const MAX_POT_DIAMETER_CM = 60;
export const ACTOR_ROLES = ["owner", "sitter"] as const;

const inList = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(", "));

/** A plant belongs to exactly one owner (a Clerk user id). */
export const plants = pgTable(
  "plants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    nickname: text("nickname").notNull(),
    speciesId: text("species_id"),
    categoryId: text("category_id").notNull(),
    windowDirection: text("window_direction"),
    windowDistance: text("window_distance"),
    luxReading: integer("lux_reading"),
    potDiameterCm: real("pot_diameter_cm").notNull(),
    soil: text("soil").notNull(),
    tempC: real("temp_c").notNull().default(21),
    rhPct: real("rh_pct").notNull().default(45),
    latitudeDeg: real("latitude_deg").notNull().default(37.4),
    arrivedOn: date("arrived_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("plants_owner_idx").on(t.ownerId),
    check("plants_soil_check", sql`${t.soil} in (${inList(PLANT_SOILS)})`),
    check(
      "plants_window_direction_check",
      sql`${t.windowDirection} is null or ${t.windowDirection} in (${inList(DB_WINDOW_DIRECTIONS)})`,
    ),
    check(
      "plants_window_distance_check",
      sql`${t.windowDistance} is null or ${t.windowDistance} in (${inList(DB_WINDOW_DISTANCES)})`,
    ),
    check("plants_pot_check", sql`${t.potDiameterCm} between 5 and 60`),
    check("plants_lux_check", sql`${t.luxReading} is null or ${t.luxReading} between 0 and 200000`),
  ],
);

/** Something done to a plant: watered, soil still wet, fertilized, repotted. Keeps the prediction made at the time. */
export const careEvents = pgTable(
  "care_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    on: date("on", { mode: "string" }).notNull(),
    actorId: text("actor_id").notNull(),
    actorRole: text("actor_role").notNull(),
    newPotDiameterCm: real("new_pot_diameter_cm"),
    predictedEarliestDays: integer("predicted_earliest_days"),
    predictedLatestDays: integer("predicted_latest_days"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("care_events_plant_idx").on(t.plantId, t.on),
    check("care_events_kind_check", sql`${t.kind} in (${inList(DB_CARE_EVENT_KINDS)})`),
    check("care_events_role_check", sql`${t.actorRole} in (${inList(ACTOR_ROLES)})`),
  ],
);

/** An invite from an owner to a plant sitter. Only a hash of the link's token is stored. */
export const shares = pgTable(
  "shares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    sitterId: text("sitter_id"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("shares_owner_idx").on(t.ownerId),
    index("shares_sitter_idx").on(t.sitterId),
    check("shares_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
  ],
);

export const sharePlants = pgTable(
  "share_plants",
  {
    shareId: uuid("share_id")
      .notNull()
      .references(() => shares.id, { onDelete: "cascade" }),
    plantId: uuid("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.shareId, t.plantId] })],
);

export type Plant = typeof plants.$inferSelect;
export type NewPlant = Omit<typeof plants.$inferInsert, "id" | "ownerId" | "createdAt">;
export type CareEventRow = typeof careEvents.$inferSelect;
export type Share = typeof shares.$inferSelect;
