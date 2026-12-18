CREATE TABLE "alternative_run" (
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"plan" integer NOT NULL,
	"revision" integer NOT NULL,
	"request" text NOT NULL,
	"stamp" text NOT NULL,
	"digest" text NOT NULL,
	"body" jsonb NOT NULL,
	CONSTRAINT "alternative_run_org_brief_number_plan_actor_revision_unique" UNIQUE("org","brief","number","plan","actor","revision"),
	CONSTRAINT "alternative_run_org_request_unique" UNIQUE("org","request"),
	CONSTRAINT "alternative_positive" CHECK ("alternative_run"."revision">0 and "alternative_run"."plan">0)
);
--> statement-breakpoint
ALTER TABLE "alternative_run" ADD CONSTRAINT "alternative_run_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alternative_run" ADD CONSTRAINT "alternative_run_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alternative_run" ADD CONSTRAINT "alternative_plan_fk" FOREIGN KEY ("org","brief","number","plan") REFERENCES "public"."coalition_plan"("org","brief","number","revision") ON DELETE cascade ON UPDATE no action;