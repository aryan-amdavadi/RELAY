CREATE TABLE "coalition_plan" (
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"revision" integer NOT NULL,
	"lifecycle" text NOT NULL,
	"digest" text NOT NULL,
	"body" jsonb NOT NULL,
	CONSTRAINT "coalition_plan_org_brief_number_revision_unique" UNIQUE("org","brief","number","revision"),
	CONSTRAINT "coalition_revision" CHECK ("coalition_plan"."revision">0 and "coalition_plan"."lifecycle" in ('reviewed','archived'))
);
--> statement-breakpoint
ALTER TABLE "inquiry" DROP CONSTRAINT "inquiry_org_brief_number_recipient_unique";--> statement-breakpoint
ALTER TABLE "inquiry" ADD COLUMN "scope" text DEFAULT 'whole' NOT NULL;--> statement-breakpoint
ALTER TABLE "coalition_plan" ADD CONSTRAINT "coalition_plan_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coalition_plan" ADD CONSTRAINT "coalition_plan_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coalition_plan" ADD CONSTRAINT "coalition_plan_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_org_brief_number_recipient_scope_unique" UNIQUE("org","brief","number","recipient","scope");