CREATE TABLE "negotiation_run" (
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"inquiry" text NOT NULL,
	"response" integer NOT NULL,
	"session" text NOT NULL,
	"revision" integer NOT NULL,
	"request" text NOT NULL,
	"digest" text NOT NULL,
	"stamp" text NOT NULL,
	"body" jsonb NOT NULL,
	CONSTRAINT "negotiation_run_org_actor_session_revision_unique" UNIQUE("org","actor","session","revision"),
	CONSTRAINT "negotiation_run_org_request_unique" UNIQUE("org","request"),
	CONSTRAINT "negotiation_positive" CHECK ("negotiation_run"."revision" between 1 and 100 and "negotiation_run"."response">0)
);
--> statement-breakpoint
ALTER TABLE "negotiation_run" ADD CONSTRAINT "negotiation_run_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negotiation_run" ADD CONSTRAINT "negotiation_run_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negotiation_run" ADD CONSTRAINT "negotiation_run_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "negotiation_run" ADD CONSTRAINT "negotiation_response_fk" FOREIGN KEY ("inquiry","response") REFERENCES "public"."inquiry_response"("inquiry","number") ON DELETE cascade ON UPDATE no action;