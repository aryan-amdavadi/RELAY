ALTER TABLE "discovery_objective" DROP CONSTRAINT "discovery_objective_pkey";--> statement-breakpoint
ALTER TABLE "discovery_objective" ADD CONSTRAINT "discovery_objective_id_revision_pk" PRIMARY KEY("id","revision");
