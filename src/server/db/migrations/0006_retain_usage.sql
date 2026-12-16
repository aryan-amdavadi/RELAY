ALTER TABLE "ai_usage" DROP CONSTRAINT "ai_usage_org_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "ai_usage" ALTER COLUMN "org" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_org_organization_id_fk" FOREIGN KEY ("org") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;