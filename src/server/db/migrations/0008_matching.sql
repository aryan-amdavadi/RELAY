CREATE TABLE "match_run" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"signature" text NOT NULL,
	"cap" integer NOT NULL,
	"state" text NOT NULL,
	"report" jsonb NOT NULL,
	CONSTRAINT "match_run_org_brief_number_actor_signature_unique" UNIQUE("org","brief","number","actor","signature"),
	CONSTRAINT "match_cap" CHECK ("match_run"."cap" in (50,150,500))
);
--> statement-breakpoint
CREATE TABLE "shortlist" (
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"supplier" text NOT NULL,
	"publication" integer NOT NULL,
	CONSTRAINT "shortlist_org_brief_number_supplier_pk" PRIMARY KEY("org","brief","number","supplier"),
	CONSTRAINT "shortlist_publication" CHECK ("shortlist"."publication">0)
);
--> statement-breakpoint
ALTER TABLE "match_run" ADD CONSTRAINT "match_run_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_run" ADD CONSTRAINT "match_run_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_run" ADD CONSTRAINT "match_run_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shortlist" ADD CONSTRAINT "shortlist_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shortlist" ADD CONSTRAINT "shortlist_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shortlist" ADD CONSTRAINT "shortlist_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "match_run_org_brief_created_index" ON "match_run" USING btree ("org","brief","created");