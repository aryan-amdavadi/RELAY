CREATE TYPE "public"."evidence_state" AS ENUM('SELF_DECLARED', 'DOCUMENT_SUPPORTED', 'INDEPENDENTLY_VERIFIED', 'HISTORICAL_FULFILLMENT', 'EXPIRED', 'DISPUTED', 'UNKNOWN');--> statement-breakpoint
CREATE TYPE "public"."lifecycle" AS ENUM('DRAFT', 'NEEDS_CLARIFICATION', 'READY_FOR_REVIEW', 'CONFIRMED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"userId" text NOT NULL,
	"providerId" text NOT NULL,
	"accountId" text NOT NULL,
	"password" text,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_providerId_accountId_unique" UNIQUE("providerId","accountId")
);
--> statement-breakpoint
CREATE TABLE "activity" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"actor" text,
	"kind" text NOT NULL,
	"resource" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"actor" text,
	"kind" text NOT NULL,
	"resource" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requirement" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"creator" text,
	"private" boolean DEFAULT true NOT NULL,
	"status" "lifecycle" DEFAULT 'DRAFT' NOT NULL,
	"prior" "lifecycle",
	"title" text NOT NULL,
	"category" text NOT NULL,
	"quantity" text NOT NULL,
	"budget" bigint,
	"deadline" text,
	"version" integer DEFAULT 1 NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"request" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "requirement_org_id_unique" UNIQUE("org","id"),
	CONSTRAINT "requirement_org_creator_request_unique" UNIQUE("org","creator","request"),
	CONSTRAINT "safe_paise" CHECK ("requirement"."budget" between 1 and 9007199254740991)
);
--> statement-breakpoint
CREATE TABLE "capability" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"profile" text NOT NULL,
	"process" text NOT NULL,
	"materials" text[] NOT NULL,
	"min" integer,
	"max" integer,
	"unit" text NOT NULL,
	"customization" text[] NOT NULL,
	"region" text NOT NULL,
	"lead" text NOT NULL,
	"capacity" text NOT NULL,
	"state" "evidence_state" DEFAULT 'UNKNOWN' NOT NULL,
	"observed" timestamp with time zone DEFAULT now() NOT NULL,
	"expires" timestamp with time zone,
	CONSTRAINT "capability_org_id_unique" UNIQUE("org","id"),
	CONSTRAINT "quantity_limits" CHECK ("capability"."min">0 and "capability"."max">0 and "capability"."min"<="capability"."max")
);
--> statement-breakpoint
CREATE TABLE "confirmation" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "confirmation_org_brief_number_unique" UNIQUE("org","brief","number")
);
--> statement-breakpoint
CREATE TABLE "draft" (
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"body" text NOT NULL,
	"updated" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "draft_org_brief_pk" PRIMARY KEY("org","brief")
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"capability" text NOT NULL,
	"kind" "evidence_state" NOT NULL,
	"source" text NOT NULL,
	"observed" timestamp with time zone DEFAULT now() NOT NULL,
	"method" text NOT NULL,
	"expires" timestamp with time zone,
	"metadata" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"email" text NOT NULL,
	"role" "role" NOT NULL,
	"sender" text,
	"expires" timestamp with time zone NOT NULL,
	"revoked" timestamp with time zone,
	"accepted" timestamp with time zone,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "no_owner_invites" CHECK ("invitation"."role"<>'OWNER')
);
--> statement-breakpoint
CREATE TABLE "membership" (
	"org" text NOT NULL,
	"uid" text NOT NULL,
	"role" "role" NOT NULL,
	"joined" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "membership_org_uid_pk" PRIMARY KEY("org","uid")
);
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"name" text NOT NULL,
	"personal" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_personal_unique" UNIQUE("personal")
);
--> statement-breakpoint
CREATE TABLE "preferences" (
	"uid" text PRIMARY KEY NOT NULL,
	"active" text,
	"home" text,
	"language" text DEFAULT 'English' NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"zone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"privateDefault" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"areas" text[] NOT NULL,
	"private" boolean DEFAULT true NOT NULL,
	"optIn" boolean DEFAULT false NOT NULL,
	"state" "evidence_state" DEFAULT 'UNKNOWN' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_org_id_unique" UNIQUE("org","id")
);
--> statement-breakpoint
CREATE TABLE "revision" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"org" text NOT NULL,
	"brief" text NOT NULL,
	"number" integer NOT NULL,
	"actor" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"schema" integer DEFAULT 1 NOT NULL,
	"snapshot" jsonb NOT NULL,
	"origin" text NOT NULL,
	"changed" text[] NOT NULL,
	"restored" integer,
	CONSTRAINT "revision_org_brief_number_unique" UNIQUE("org","brief","number")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"token" text NOT NULL,
	"userId" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"image" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit" ADD CONSTRAINT "audit_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit" ADD CONSTRAINT "audit_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement" ADD CONSTRAINT "requirement_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement" ADD CONSTRAINT "requirement_creator_user_id_fk" FOREIGN KEY ("creator") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capability" ADD CONSTRAINT "capability_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capability" ADD CONSTRAINT "capability_org_profile_supplier_org_id_fk" FOREIGN KEY ("org","profile") REFERENCES "public"."supplier"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confirmation" ADD CONSTRAINT "confirmation_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confirmation" ADD CONSTRAINT "confirmation_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "confirmation" ADD CONSTRAINT "confirmation_org_brief_number_revision_org_brief_number_fk" FOREIGN KEY ("org","brief","number") REFERENCES "public"."revision"("org","brief","number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft" ADD CONSTRAINT "draft_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft" ADD CONSTRAINT "draft_org_brief_requirement_org_id_fk" FOREIGN KEY ("org","brief") REFERENCES "public"."requirement"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_org_capability_capability_org_id_fk" FOREIGN KEY ("org","capability") REFERENCES "public"."capability"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_sender_user_id_fk" FOREIGN KEY ("sender") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_uid_user_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization" ADD CONSTRAINT "organization_personal_user_id_fk" FOREIGN KEY ("personal") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_uid_user_id_fk" FOREIGN KEY ("uid") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_active_organization_id_fk" FOREIGN KEY ("active") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_home_organization_id_fk" FOREIGN KEY ("home") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_actor_user_id_fk" FOREIGN KEY ("actor") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_org_brief_requirement_org_id_fk" FOREIGN KEY ("org","brief") REFERENCES "public"."requirement"("org","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_index" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "activity_org_created_index" ON "activity" USING btree ("org","created");--> statement-breakpoint
CREATE INDEX "audit_org_created_index" ON "audit" USING btree ("org","created");--> statement-breakpoint
CREATE INDEX "requirement_org_updatedAt_id_index" ON "requirement" USING btree ("org","updatedAt","id");--> statement-breakpoint
CREATE INDEX "requirement_org_status_index" ON "requirement" USING btree ("org","status");--> statement-breakpoint
CREATE INDEX "evidence_org_capability_index" ON "evidence" USING btree ("org","capability");--> statement-breakpoint
CREATE INDEX "invitation_email_index" ON "invitation" USING btree ("email");--> statement-breakpoint
CREATE INDEX "invitation_org_index" ON "invitation" USING btree ("org");--> statement-breakpoint
CREATE INDEX "membership_uid_index" ON "membership" USING btree ("uid");--> statement-breakpoint
CREATE UNIQUE INDEX "one_owner" ON "membership" USING btree ("org") WHERE "membership"."role"='OWNER';--> statement-breakpoint
CREATE INDEX "session_userId_index" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "verification_identifier_index" ON "verification" USING btree ("identifier");