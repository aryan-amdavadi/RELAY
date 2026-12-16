CREATE TABLE "capability_revision" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"schema" integer DEFAULT 1 NOT NULL,
	"capability" text NOT NULL,
	CONSTRAINT "capability_revision_org_capability_version_unique" UNIQUE("org","capability","version")
);
--> statement-breakpoint
CREATE TABLE "supplier_review" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"proof" text,
	"capability" text,
	"decision" text NOT NULL,
	"reason" text NOT NULL,
	"scope" text NOT NULL,
	"expires" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "facility" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "facility_org_id_unique" UNIQUE("org","id")
);
--> statement-breakpoint
CREATE TABLE "production_resource" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"facility" text NOT NULL,
	"capability" text NOT NULL,
	"name" text NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "production_resource_org_id_unique" UNIQUE("org","id")
);
--> statement-breakpoint
CREATE TABLE "passport" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"schema" integer DEFAULT 1 NOT NULL,
	"publicView" jsonb NOT NULL,
	CONSTRAINT "passport_org_profile_version_unique" UNIQUE("org","profile","version")
);
--> statement-breakpoint
CREATE TABLE "capacity_entry" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"capability" text NOT NULL,
	"resource" text,
	"version" integer NOT NULL,
	"details" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier_revision" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"schema" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "supplier_revision_org_profile_version_unique" UNIQUE("org","profile","version")
);
--> statement-breakpoint
CREATE TABLE "process_edge" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"capability" text NOT NULL,
	"target" text NOT NULL,
	"relation" text NOT NULL,
	"version" integer NOT NULL,
	"details" jsonb NOT NULL,
	CONSTRAINT "process_edge_org_capability_target_relation_unique" UNIQUE("org","capability","target","relation"),
	CONSTRAINT "distinct_process" CHECK ("process_edge"."capability" <> "process_edge"."target")
);
--> statement-breakpoint
CREATE TABLE "review_grant" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"uid" text NOT NULL,
	"scope" text NOT NULL,
	CONSTRAINT "review_grant_uid_profile_scope_unique" UNIQUE("uid","profile","scope")
);
--> statement-breakpoint
CREATE TABLE "availability_window" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"capability" text NOT NULL,
	"version" integer NOT NULL,
	"details" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "capability" ADD COLUMN "version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "capability" ADD COLUMN "spec" jsonb;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "fileKey" text;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "digest" text;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "scope" text;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "revision" integer;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "review" text DEFAULT 'PENDING' NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "managed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "lifecycle" text DEFAULT 'DRAFT' NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "details" jsonb;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "published" integer;--> statement-breakpoint
ALTER TABLE "capability_revision" ADD CONSTRAINT "capability_revision_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capability_revision" ADD CONSTRAINT "capability_revision_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capability_revision" ADD CONSTRAINT "capability_revision_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capability_revision" ADD CONSTRAINT "capability_revision_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_review" ADD CONSTRAINT "supplier_review_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_review" ADD CONSTRAINT "supplier_review_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_review" ADD CONSTRAINT "supplier_review_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_org_id_unique" UNIQUE("org","id");--> statement-breakpoint
ALTER TABLE "supplier_review" ADD CONSTRAINT "supplier_review_org_proof_evidence_org_id_fk" FOREIGN KEY ("org","proof") REFERENCES "public"."evidence"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_review" ADD CONSTRAINT "supplier_review_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility" ADD CONSTRAINT "facility_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility" ADD CONSTRAINT "facility_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_resource" ADD CONSTRAINT "production_resource_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_resource" ADD CONSTRAINT "production_resource_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_resource" ADD CONSTRAINT "production_resource_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_resource" ADD CONSTRAINT "production_resource_org_facility_facility_org_id_fk" FOREIGN KEY ("org","facility") REFERENCES "public"."facility"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passport" ADD CONSTRAINT "passport_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passport" ADD CONSTRAINT "passport_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passport" ADD CONSTRAINT "passport_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capacity_entry" ADD CONSTRAINT "capacity_entry_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capacity_entry" ADD CONSTRAINT "capacity_entry_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capacity_entry" ADD CONSTRAINT "capacity_entry_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capacity_entry" ADD CONSTRAINT "capacity_entry_org_resource_production_resource_org_id_fk" FOREIGN KEY ("org","resource") REFERENCES "public"."production_resource"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_revision" ADD CONSTRAINT "supplier_revision_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_revision" ADD CONSTRAINT "supplier_revision_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_revision" ADD CONSTRAINT "supplier_revision_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_edge" ADD CONSTRAINT "process_edge_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_edge" ADD CONSTRAINT "process_edge_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_edge" ADD CONSTRAINT "process_edge_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_edge" ADD CONSTRAINT "process_edge_org_target_capability_org_id_fk" FOREIGN KEY ("org","target") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_grant" ADD CONSTRAINT "review_grant_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_grant" ADD CONSTRAINT "review_grant_uid_user_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_grant" ADD CONSTRAINT "review_grant_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_window" ADD CONSTRAINT "availability_window_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_window" ADD CONSTRAINT "availability_window_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_window" ADD CONSTRAINT "availability_window_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "supplier_review_org_profile_created_index" ON "supplier_review" USING btree ("org","profile","created");--> statement-breakpoint
CREATE INDEX "capacity_entry_org_capability_version_index" ON "capacity_entry" USING btree ("org","capability","version");--> statement-breakpoint
CREATE INDEX "availability_window_org_capability_version_index" ON "availability_window" USING btree ("org","capability","version");--> statement-breakpoint
CREATE UNIQUE INDEX "one_portal" ON "supplier" USING btree ("org") WHERE "supplier"."managed";--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_fileKey_unique" UNIQUE("fileKey");--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_life" CHECK ("supplier"."lifecycle" in ('DRAFT','ACTIVE_PRIVATE','PUBLISHED','SUSPENDED','ARCHIVED'));
