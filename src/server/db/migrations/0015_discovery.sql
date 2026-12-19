CREATE TABLE "discovery_objective" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text NOT NULL,
	"revision" integer NOT NULL,
	"request" text NOT NULL,
	"digest" text NOT NULL,
	"body" jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "discovery_objective_org_brief_number_actor_id_revision_unique" UNIQUE("org","brief","number","actor","id","revision"),
	CONSTRAINT "discovery_objective_org_actor_request_unique" UNIQUE("org","actor","request"),
	CONSTRAINT "discovery_objective_org_brief_number_actor_revision_unique" UNIQUE("org","brief","number","actor","revision"),
	CONSTRAINT "discovery_objective_positive" CHECK ("discovery_objective"."revision" between 1 and 1000000)
);
--> statement-breakpoint
CREATE TABLE "discovery_run" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text NOT NULL,
	"objective" text NOT NULL,
	"objectiveRevision" integer NOT NULL,
	"revision" integer NOT NULL,
	"request" text NOT NULL,
	"stamp" text NOT NULL,
	"digest" text NOT NULL,
	"body" jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "discovery_run_org_actor_request_unique" UNIQUE("org","actor","request"),
	CONSTRAINT "discovery_run_org_objective_objectiveRevision_revision_unique" UNIQUE("org","objective","objectiveRevision","revision"),
	CONSTRAINT "discovery_run_positive" CHECK ("discovery_run"."objectiveRevision">0 and "discovery_run"."revision" between 1 and 1000000)
);
--> statement-breakpoint
ALTER TABLE "discovery_objective" ADD CONSTRAINT "discovery_objective_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_objective" ADD CONSTRAINT "discovery_objective_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_objective" ADD CONSTRAINT "discovery_objective_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_run" ADD CONSTRAINT "discovery_run_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_run" ADD CONSTRAINT "discovery_run_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_run" ADD CONSTRAINT "discovery_run_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_run" ADD CONSTRAINT "discovery_run_objective_fk" FOREIGN KEY ("org","brief","number","actor","objective","objectiveRevision") REFERENCES "public"."discovery_objective"("org","brief","number","actor","id","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "discovery_objective_org_brief_number_actor_created_index" ON "discovery_objective" USING btree ("org","brief","number","actor","created");--> statement-breakpoint
CREATE INDEX "discovery_run_org_brief_number_actor_created_index" ON "discovery_run" USING btree ("org","brief","number","actor","created");