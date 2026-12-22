CREATE TABLE "watch_attempt" (
	"job" text NOT NULL,
	"fence" integer NOT NULL,
	"owner" text NOT NULL,
	"started" bigint NOT NULL,
	"beat" bigint NOT NULL,
	"finished" bigint,
	"reason" text,
	"units" integer NOT NULL,
	"reserved" integer NOT NULL,
	"epoch" integer NOT NULL,
	CONSTRAINT "watch_attempt_job_fence_pk" PRIMARY KEY("job","fence")
);
--> statement-breakpoint
CREATE TABLE "occurrence" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"intent" text NOT NULL,
	"revision" integer NOT NULL,
	"generation" integer NOT NULL,
	"kind" text NOT NULL,
	"slot" bigint NOT NULL,
	"identity" text NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"ready" bigint NOT NULL,
	"fence" integer DEFAULT 0 NOT NULL,
	"lease" bigint,
	"owner" text,
	"reason" text,
	"finished" bigint,
	"admitted" bigint NOT NULL,
	CONSTRAINT "occurrence_intent_identity_unique" UNIQUE("intent","identity")
);
--> statement-breakpoint
CREATE TABLE "watch_result" (
	"job" text PRIMARY KEY NOT NULL,
	"at" bigint NOT NULL,
	"run" text NOT NULL,
	"body" jsonb,
	"digest" text NOT NULL,
	"comparable" boolean NOT NULL,
	"baseline" text,
	"changes" jsonb,
	"notice" boolean NOT NULL,
	"ack" bigint,
	CONSTRAINT "watch_result_run_unique" UNIQUE("run")
);
--> statement-breakpoint
CREATE TABLE "watch_ops" (
	"id" text PRIMARY KEY NOT NULL,
	"stopped" boolean DEFAULT false NOT NULL,
	"epoch" integer DEFAULT 1 NOT NULL,
	"worker" bigint,
	"scheduler" bigint,
	"lasttenant" text,
	"lastclaim" text,
	"stale" integer DEFAULT 0 NOT NULL,
	"duplicates" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "watch_request" (
	"org" text NOT NULL,
	"actor" text NOT NULL,
	"request" text NOT NULL,
	"digest" text NOT NULL,
	"response" jsonb NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watch_request_org_actor_request_pk" PRIMARY KEY("org","actor","request")
);
--> statement-breakpoint
CREATE TABLE "watch_revision" (
	"intent" text NOT NULL,
	"revision" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"stamp" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watch_revision_intent_revision_pk" PRIMARY KEY("intent","revision")
);
--> statement-breakpoint
CREATE TABLE "watch" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"actor" text NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"revision" integer NOT NULL,
	"generation" integer NOT NULL,
	"approved" integer,
	"expiry" bigint NOT NULL,
	"due" bigint,
	"lastslot" bigint,
	"skipped" integer DEFAULT 0 NOT NULL,
	"reason" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watch_approval" CHECK (state in ('draft','active','paused','review','expired','archived') and (state<>'active' or (approved is not null and approved=revision)))
);
--> statement-breakpoint
ALTER TABLE "watch_attempt" ADD CONSTRAINT "watch_attempt_job_occurrence_id_fk" FOREIGN KEY ("job") REFERENCES "public"."occurrence"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occurrence" ADD CONSTRAINT "occurrence_intent_watch_id_fk" FOREIGN KEY ("intent") REFERENCES "public"."watch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "occurrence" ADD CONSTRAINT "occurrence_intent_revision_watch_revision_intent_revision_fk" FOREIGN KEY ("intent","revision") REFERENCES "public"."watch_revision"("intent","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_result" ADD CONSTRAINT "watch_result_job_occurrence_id_fk" FOREIGN KEY ("job") REFERENCES "public"."occurrence"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_request" ADD CONSTRAINT "watch_request_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_request" ADD CONSTRAINT "watch_request_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_revision" ADD CONSTRAINT "watch_revision_intent_watch_id_fk" FOREIGN KEY ("intent") REFERENCES "public"."watch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch" ADD CONSTRAINT "watch_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch" ADD CONSTRAINT "watch_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempt_window" ON "watch_attempt" USING btree ("started");--> statement-breakpoint
CREATE UNIQUE INDEX "one_open_occurrence" ON "occurrence" USING btree ("intent") WHERE state in ('queued','running','retry');--> statement-breakpoint
CREATE INDEX "queue_due" ON "occurrence" USING btree ("state","ready");--> statement-breakpoint
CREATE INDEX "queue_recovery" ON "occurrence" USING btree ("state","lease");--> statement-breakpoint
CREATE INDEX "queue_history" ON "occurrence" USING btree ("intent","admitted");--> statement-breakpoint
CREATE INDEX "watch_retention" ON "watch_result" USING btree ("at");--> statement-breakpoint
CREATE INDEX "watch_owner" ON "watch" USING btree ("org","actor","created");--> statement-breakpoint
CREATE INDEX "watch_due" ON "watch" USING btree ("state","due");