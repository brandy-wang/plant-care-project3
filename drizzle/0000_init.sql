CREATE TABLE "care_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"on" date NOT NULL,
	"actor_id" text NOT NULL,
	"actor_role" text NOT NULL,
	"new_pot_diameter_cm" real,
	"predicted_earliest_days" integer,
	"predicted_latest_days" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "care_events_kind_check" CHECK ("care_events"."kind" in ('water', 'soil_wet', 'fertilize', 'repot')),
	CONSTRAINT "care_events_role_check" CHECK ("care_events"."actor_role" in ('owner', 'sitter'))
);
--> statement-breakpoint
CREATE TABLE "plants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"nickname" text NOT NULL,
	"species_id" text,
	"category_id" text NOT NULL,
	"window_direction" text,
	"window_distance" text,
	"lux_reading" integer,
	"pot_diameter_cm" real NOT NULL,
	"soil" text NOT NULL,
	"temp_c" real DEFAULT 21 NOT NULL,
	"rh_pct" real DEFAULT 45 NOT NULL,
	"latitude_deg" real DEFAULT 37.4 NOT NULL,
	"arrived_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plants_soil_check" CHECK ("plants"."soil" in ('peat', 'standard', 'chunky', 'cactus')),
	CONSTRAINT "plants_window_direction_check" CHECK ("plants"."window_direction" is null or "plants"."window_direction" in ('N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW')),
	CONSTRAINT "plants_window_distance_check" CHECK ("plants"."window_distance" is null or "plants"."window_distance" in ('sill', 'near', 'mid', 'far')),
	CONSTRAINT "plants_pot_check" CHECK ("plants"."pot_diameter_cm" between 5 and 60),
	CONSTRAINT "plants_lux_check" CHECK ("plants"."lux_reading" is null or "plants"."lux_reading" between 0 and 200000)
);
--> statement-breakpoint
CREATE TABLE "share_plants" (
	"share_id" uuid NOT NULL,
	"plant_id" uuid NOT NULL,
	CONSTRAINT "share_plants_share_id_plant_id_pk" PRIMARY KEY("share_id","plant_id")
);
--> statement-breakpoint
CREATE TABLE "shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"sitter_id" text,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "shares_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "shares_dates_check" CHECK ("shares"."ends_on" >= "shares"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "care_events" ADD CONSTRAINT "care_events_plant_id_plants_id_fk" FOREIGN KEY ("plant_id") REFERENCES "public"."plants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_plants" ADD CONSTRAINT "share_plants_share_id_shares_id_fk" FOREIGN KEY ("share_id") REFERENCES "public"."shares"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_plants" ADD CONSTRAINT "share_plants_plant_id_plants_id_fk" FOREIGN KEY ("plant_id") REFERENCES "public"."plants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "care_events_plant_idx" ON "care_events" USING btree ("plant_id","on");--> statement-breakpoint
CREATE INDEX "plants_owner_idx" ON "plants" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "shares_owner_idx" ON "shares" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "shares_sitter_idx" ON "shares" USING btree ("sitter_id");