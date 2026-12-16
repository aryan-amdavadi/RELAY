CREATE TABLE "inquiry_delivery" (
	"inquiry" text NOT NULL,
	"revision" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"recipient" text NOT NULL,
	"channel" text NOT NULL,
	"approval" text NOT NULL,
	"token" text NOT NULL,
	"status" text NOT NULL,
	"attempts" integer NOT NULL,
	"attempted" timestamp with time zone DEFAULT now() NOT NULL,
	"completed" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiry_delivery_token_unique" UNIQUE("token"),
	CONSTRAINT "inquiry_delivery_inquiry_revision_unique" UNIQUE("inquiry","revision"),
	CONSTRAINT "internal_delivery" CHECK ("inquiry_delivery"."channel"='INTERNAL_MARKETPLACE' and "inquiry_delivery"."status"='DELIVERED' and "inquiry_delivery"."attempts"=1)
);
--> statement-breakpoint
CREATE TABLE "inquiry" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"recipient" text NOT NULL,
	"profile" text NOT NULL,
	"publication" integer NOT NULL,
	"campaign" text NOT NULL,
	"target" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"sent" integer DEFAULT 0 NOT NULL,
	"state" text DEFAULT 'DRAFT' NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL,
	"draft" jsonb,
	"response" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"deadline" timestamp with time zone,
	"opened" timestamp with time zone,
	"blocked" boolean DEFAULT false NOT NULL,
	CONSTRAINT "inquiry_org_brief_number_recipient_unique" UNIQUE("org","brief","number","recipient"),
	CONSTRAINT "inquiry_id_recipient_unique" UNIQUE("id","recipient"),
	CONSTRAINT "different_participants" CHECK ("inquiry"."org"<>"inquiry"."recipient" and "inquiry"."sent"<="inquiry"."revision" and "inquiry"."sent">=0)
);
--> statement-breakpoint
CREATE TABLE "inquiry_approval" (
	"inquiry" text NOT NULL,
	"revision" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"digest" text NOT NULL,
	"disclosure" text NOT NULL,
	"recipient" text NOT NULL,
	"channel" text NOT NULL,
	CONSTRAINT "inquiry_approval_inquiry_revision_unique" UNIQUE("inquiry","revision"),
	CONSTRAINT "inquiry_approval_inquiry_revision_id_recipient_unique" UNIQUE("inquiry","revision","id","recipient")
);
--> statement-breakpoint
CREATE TABLE "inquiry_revision" (
	"inquiry" text NOT NULL,
	"revision" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"dna" jsonb NOT NULL,
	"digest" text NOT NULL,
	"disclosure" text NOT NULL,
	CONSTRAINT "inquiry_revision_inquiry_revision_pk" PRIMARY KEY("inquiry","revision")
);
--> statement-breakpoint
CREATE TABLE "scout_notice" (
	"event" text NOT NULL,
	"uid" text NOT NULL,
	"org" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"seen" timestamp with time zone,
	CONSTRAINT "scout_notice_event_uid_org_pk" PRIMARY KEY("event","uid","org")
);
--> statement-breakpoint
CREATE TABLE "inquiry_response" (
	"inquiry" text NOT NULL,
	"revision" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"number" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"request" text NOT NULL,
	CONSTRAINT "inquiry_response_inquiry_number_unique" UNIQUE("inquiry","number"),
	CONSTRAINT "inquiry_response_inquiry_request_unique" UNIQUE("inquiry","request")
);
--> statement-breakpoint
CREATE TABLE "scout_settings" (
	"org" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"settings" jsonb NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inquiry_event" (
	"inquiry" text NOT NULL,
	"revision" integer NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"kind" text NOT NULL,
	"side" text NOT NULL,
	"audience" text NOT NULL,
	"body" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inquiry_delivery" ADD CONSTRAINT "inquiry_delivery_inquiry_inquiry_id_fk" FOREIGN KEY ("inquiry") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_delivery" ADD CONSTRAINT "inquiry_delivery_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_delivery" ADD CONSTRAINT "inquiry_delivery_inquiry_revision_approval_recipient_inquiry_approval_inquiry_revision_id_recipient_fk" FOREIGN KEY ("inquiry","revision","approval","recipient") REFERENCES "public"."inquiry_approval"("inquiry","revision","id","recipient") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_org_brief_number_confirmation_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."confirmation"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_recipient_profile_publication_passport_org_profile_version_fk" FOREIGN KEY ("recipient","profile","publication") REFERENCES "public"."passport"("org","profile","version") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_approval" ADD CONSTRAINT "inquiry_approval_inquiry_inquiry_id_fk" FOREIGN KEY ("inquiry") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_approval" ADD CONSTRAINT "inquiry_approval_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_approval" ADD CONSTRAINT "inquiry_approval_inquiry_revision_inquiry_revision_inquiry_revision_fk" FOREIGN KEY ("inquiry","revision") REFERENCES "public"."inquiry_revision"("inquiry","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_approval" ADD CONSTRAINT "inquiry_approval_inquiry_recipient_inquiry_id_recipient_fk" FOREIGN KEY ("inquiry","recipient") REFERENCES "public"."inquiry"("id","recipient") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_revision" ADD CONSTRAINT "inquiry_revision_inquiry_inquiry_id_fk" FOREIGN KEY ("inquiry") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_revision" ADD CONSTRAINT "inquiry_revision_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_notice" ADD CONSTRAINT "scout_notice_event_inquiry_event_id_fk" FOREIGN KEY ("event") REFERENCES "public"."inquiry_event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_notice" ADD CONSTRAINT "scout_notice_uid_user_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_notice" ADD CONSTRAINT "scout_notice_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_notice" ADD CONSTRAINT "scout_notice_org_uid_membership_org_uid_fk" FOREIGN KEY ("org","uid") REFERENCES "public"."membership"("org","uid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_response" ADD CONSTRAINT "inquiry_response_inquiry_inquiry_id_fk" FOREIGN KEY ("inquiry") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_response" ADD CONSTRAINT "inquiry_response_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_response" ADD CONSTRAINT "inquiry_response_inquiry_revision_inquiry_revision_inquiry_revision_fk" FOREIGN KEY ("inquiry","revision") REFERENCES "public"."inquiry_revision"("inquiry","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_settings" ADD CONSTRAINT "scout_settings_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_event" ADD CONSTRAINT "inquiry_event_inquiry_inquiry_id_fk" FOREIGN KEY ("inquiry") REFERENCES "public"."inquiry"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_event" ADD CONSTRAINT "inquiry_event_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry_event" ADD CONSTRAINT "inquiry_event_inquiry_revision_inquiry_revision_inquiry_revision_fk" FOREIGN KEY ("inquiry","revision") REFERENCES "public"."inquiry_revision"("inquiry","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inquiry_delivery_recipient_created_index" ON "inquiry_delivery" USING btree ("recipient","created");--> statement-breakpoint
CREATE INDEX "inquiry_delivery_created_index" ON "inquiry_delivery" USING btree ("created");--> statement-breakpoint
CREATE INDEX "inquiry_org_updated_id_index" ON "inquiry" USING btree ("org","updated","id");--> statement-breakpoint
CREATE INDEX "inquiry_recipient_updated_id_index" ON "inquiry" USING btree ("recipient","updated","id");--> statement-breakpoint
CREATE INDEX "inquiry_org_brief_number_campaign_index" ON "inquiry" USING btree ("org","brief","number","campaign");--> statement-breakpoint
CREATE INDEX "scout_notice_org_uid_created_event_index" ON "scout_notice" USING btree ("org","uid","created","event");--> statement-breakpoint
CREATE INDEX "inquiry_event_inquiry_created_id_index" ON "inquiry_event" USING btree ("inquiry","created","id");