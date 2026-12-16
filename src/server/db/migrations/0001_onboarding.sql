CREATE FUNCTION relay_onboard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE workspace text;
BEGIN
  INSERT INTO organization(name,personal) VALUES ('Personal',NEW.id) RETURNING id INTO workspace;
  INSERT INTO membership(org,uid,role) VALUES (workspace,NEW.id,'OWNER');
  INSERT INTO preferences(uid,active,home) VALUES (NEW.id,workspace,workspace);
  INSERT INTO activity(org,actor,kind) VALUES (workspace,NEW.id,'Workspace created');
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER new_workspace AFTER INSERT ON "user" FOR EACH ROW EXECUTE FUNCTION relay_onboard();
--> statement-breakpoint
INSERT INTO organization(name,personal) SELECT 'Personal',id FROM "user" ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO membership(org,uid,role) SELECT id,personal,'OWNER' FROM organization WHERE personal IS NOT NULL ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO preferences(uid,active,home) SELECT personal,id,id FROM organization WHERE personal IS NOT NULL ON CONFLICT DO NOTHING;
