CREATE TABLE "ai_consent" (
	"org" text NOT NULL,
	"uid" text NOT NULL,
	"version" integer NOT NULL,
	"permitted" boolean NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_consent_org_uid_pk" PRIMARY KEY("org","uid")
);
--> statement-breakpoint
CREATE TABLE "ai_policy" (
	"org" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"settings" jsonb NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"task" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"pricing" text NOT NULL,
	"policy" integer NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL,
	"reserved" bigint NOT NULL,
	"estimate" bigint,
	"input" integer,
	"output" integer,
	"latency" integer,
	"request" text,
	CONSTRAINT "nonnegative_usage" CHECK ("ai_usage"."reserved">=0 and ("ai_usage"."estimate" is null or "ai_usage"."estimate">=0))
);
--> statement-breakpoint
ALTER TABLE "capability_revision" ADD COLUMN "dna" jsonb;--> statement-breakpoint
ALTER TABLE "passport" ADD COLUMN "dna" jsonb;--> statement-breakpoint
ALTER TABLE "revision" ADD COLUMN "dna" jsonb;--> statement-breakpoint
ALTER TABLE "ai_consent" ADD CONSTRAINT "ai_consent_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_consent" ADD CONSTRAINT "ai_consent_uid_user_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_consent" ADD CONSTRAINT "ai_consent_org_uid_membership_org_uid_fk" FOREIGN KEY ("org","uid") REFERENCES "public"."membership"("org","uid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_policy" ADD CONSTRAINT "ai_policy_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_org_created_index" ON "ai_usage" USING btree ("org","created");--> statement-breakpoint
CREATE INDEX "ai_usage_created_index" ON "ai_usage" USING btree ("created");--> statement-breakpoint
CREATE INDEX "ai_usage_actor_created_index" ON "ai_usage" USING btree ("actor","created");