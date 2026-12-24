CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "camera_view" (
	"part" text PRIMARY KEY NOT NULL,
	"dir" jsonb NOT NULL,
	"zoom" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "car" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"short" text NOT NULL,
	"code" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "car_variant" (
	"slug" text PRIMARY KEY NOT NULL,
	"car" text NOT NULL,
	"name" text NOT NULL,
	"engine_tune" text,
	"main" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"part" text NOT NULL,
	"text" text NOT NULL,
	"url" text NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"reply" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" text
);
--> statement-breakpoint
CREATE TABLE "engine" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"layout" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "engine_tune" (
	"slug" text PRIMARY KEY NOT NULL,
	"engine" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fact" (
	"id" text PRIMARY KEY NOT NULL,
	"part" text NOT NULL,
	"label" text NOT NULL,
	"value" text NOT NULL,
	"si" jsonb,
	"variant" text NOT NULL,
	"market" text NOT NULL,
	"year" text NOT NULL,
	"note" text,
	"position" integer NOT NULL,
	"state" text DEFAULT 'approved' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "fact_source" (
	"fact" text NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "fact_source_fact_source_pk" PRIMARY KEY("fact","source")
);
--> statement-breakpoint
CREATE TABLE "garage_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"ref" text NOT NULL,
	"name" text NOT NULL,
	"query" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "model_package" (
	"name" text PRIMARY KEY NOT NULL,
	"file" text NOT NULL,
	"bytes" integer NOT NULL,
	"triangles" integer NOT NULL,
	"licence" text DEFAULT 'Original work of this project' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "node_binding" (
	"node" text PRIMARY KEY NOT NULL,
	"part" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "note" (
	"user_id" text NOT NULL,
	"part" text NOT NULL,
	"text" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "note_user_id_part_pk" PRIMARY KEY("user_id","part")
);
--> statement-breakpoint
CREATE TABLE "outbox" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"what" text NOT NULL,
	"does" text NOT NULL,
	"simple" text NOT NULL,
	"engineer" text NOT NULL,
	"why_text" text,
	"why_source" text,
	"synonyms" jsonb NOT NULL,
	"materials" jsonb,
	"old_slugs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"state" text DEFAULT 'approved' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "part_link" (
	"from_part" text NOT NULL,
	"to_part" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "part_link_from_part_to_part_pk" PRIMARY KEY("from_part","to_part")
);
--> statement-breakpoint
CREATE TABLE "part_placement" (
	"car" text NOT NULL,
	"part" text NOT NULL,
	"system" text NOT NULL,
	"parent" text,
	"position" integer NOT NULL,
	"explode" jsonb NOT NULL,
	"geometry" text NOT NULL,
	"variant" text,
	"label" jsonb,
	CONSTRAINT "part_placement_car_part_pk" PRIMARY KEY("car","part")
);
--> statement-breakpoint
CREATE TABLE "passkey" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"public_key" text NOT NULL,
	"user_id" text NOT NULL,
	"credential_id" text NOT NULL,
	"counter" integer NOT NULL,
	"device_type" text NOT NULL,
	"backed_up" boolean NOT NULL,
	"transports" text,
	"created_at" timestamp with time zone,
	"aaguid" text
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "release" (
	"id" serial PRIMARY KEY NOT NULL,
	"snapshot" jsonb NOT NULL,
	"note" text NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"published_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_doc" (
	"release" integer NOT NULL,
	"kind" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"words" text NOT NULL,
	"body" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"publisher" text NOT NULL,
	"official" boolean NOT NULL,
	"url" text NOT NULL,
	"published" text NOT NULL,
	"checked" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"position" integer NOT NULL,
	"flows" jsonb NOT NULL,
	"packages" jsonb NOT NULL,
	"explode" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tour" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tour_step" (
	"tour" text NOT NULL,
	"position" integer NOT NULL,
	"step" jsonb NOT NULL,
	CONSTRAINT "tour_step_tour_position_pk" PRIMARY KEY("tour","position")
);
--> statement-breakpoint
CREATE TABLE "two_factor" (
	"id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"backup_codes" text NOT NULL,
	"user_id" text NOT NULL,
	"verified" boolean DEFAULT true,
	"failed_verification_count" integer DEFAULT 0,
	"locked_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "upload" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"max_bytes" integer NOT NULL,
	"bytes" integer,
	"state" text DEFAULT 'waiting' NOT NULL,
	"report" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "upload_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text DEFAULT 'member' NOT NULL,
	"two_factor_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "camera_view" ADD CONSTRAINT "camera_view_part_part_slug_fk" FOREIGN KEY ("part") REFERENCES "public"."part"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "car_variant" ADD CONSTRAINT "car_variant_car_car_slug_fk" FOREIGN KEY ("car") REFERENCES "public"."car"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "car_variant" ADD CONSTRAINT "car_variant_engine_tune_engine_tune_slug_fk" FOREIGN KEY ("engine_tune") REFERENCES "public"."engine_tune"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correction" ADD CONSTRAINT "correction_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correction" ADD CONSTRAINT "correction_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engine_tune" ADD CONSTRAINT "engine_tune_engine_engine_slug_fk" FOREIGN KEY ("engine") REFERENCES "public"."engine"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact" ADD CONSTRAINT "fact_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_source" ADD CONSTRAINT "fact_source_fact_fact_id_fk" FOREIGN KEY ("fact") REFERENCES "public"."fact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_source" ADD CONSTRAINT "fact_source_source_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "garage_item" ADD CONSTRAINT "garage_item_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_binding" ADD CONSTRAINT "node_binding_part_part_slug_fk" FOREIGN KEY ("part") REFERENCES "public"."part"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note" ADD CONSTRAINT "note_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part" ADD CONSTRAINT "part_why_source_source_id_fk" FOREIGN KEY ("why_source") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part" ADD CONSTRAINT "part_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_link" ADD CONSTRAINT "part_link_from_part_part_slug_fk" FOREIGN KEY ("from_part") REFERENCES "public"."part"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_link" ADD CONSTRAINT "part_link_to_part_part_slug_fk" FOREIGN KEY ("to_part") REFERENCES "public"."part"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_placement" ADD CONSTRAINT "part_placement_car_car_slug_fk" FOREIGN KEY ("car") REFERENCES "public"."car"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_placement" ADD CONSTRAINT "part_placement_part_part_slug_fk" FOREIGN KEY ("part") REFERENCES "public"."part"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_placement" ADD CONSTRAINT "part_placement_system_system_slug_fk" FOREIGN KEY ("system") REFERENCES "public"."system"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "passkey_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release" ADD CONSTRAINT "release_published_by_user_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "search_doc" ADD CONSTRAINT "search_doc_release_release_id_fk" FOREIGN KEY ("release") REFERENCES "public"."release"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tour_step" ADD CONSTRAINT "tour_step_tour_tour_slug_fk" FOREIGN KEY ("tour") REFERENCES "public"."tour"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "upload" ADD CONSTRAINT "upload_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_created" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "correction_state" ON "correction" USING btree ("state");--> statement-breakpoint
CREATE INDEX "correction_user" ON "correction" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "fact_part" ON "fact" USING btree ("part");--> statement-breakpoint
CREATE INDEX "garage_user" ON "garage_item" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "garage_part_once" ON "garage_item" USING btree ("user_id","ref") WHERE "garage_item"."kind" = 'part';--> statement-breakpoint
CREATE INDEX "node_part" ON "node_binding" USING btree ("part");--> statement-breakpoint
CREATE INDEX "outbox_open" ON "outbox" USING btree ("id") WHERE "outbox"."sent_at" is null;--> statement-breakpoint
CREATE INDEX "part_link_to" ON "part_link" USING btree ("to_part");--> statement-breakpoint
CREATE INDEX "placement_system" ON "part_placement" USING btree ("system");--> statement-breakpoint
CREATE INDEX "passkey_user" ON "passkey" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "passkey_credential" ON "passkey" USING btree ("credential_id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_release" ON "release" USING btree ("active") WHERE "release"."active";--> statement-breakpoint
CREATE INDEX "search_release" ON "search_doc" USING btree ("release");--> statement-breakpoint
CREATE INDEX "search_text" ON "search_doc" USING gin (to_tsvector('english', "title" || ' ' || "words" || ' ' || "body"));--> statement-breakpoint
CREATE INDEX "search_trigram" ON "search_doc" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "session_user" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "two_factor_user" ON "two_factor" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier" ON "verification" USING btree ("identifier");