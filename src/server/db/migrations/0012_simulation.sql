CREATE TABLE "simulation_run" (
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
	CONSTRAINT "simulation_run_org_brief_number_plan_revision_unique" UNIQUE("org","brief","number","plan","revision"),
	CONSTRAINT "simulation_run_org_request_unique" UNIQUE("org","request"),
	CONSTRAINT "simulation_positive" CHECK ("simulation_run"."revision">0 and "simulation_run"."plan">0)
);
--> statement-breakpoint
ALTER TABLE "simulation_run" ADD CONSTRAINT "simulation_run_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_run" ADD CONSTRAINT "simulation_run_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_run" ADD CONSTRAINT "simulation_plan_fk" FOREIGN KEY ("org","brief","number","plan") REFERENCES "public"."coalition_plan"("org","brief","number","revision") ON DELETE cascade ON UPDATE no action;