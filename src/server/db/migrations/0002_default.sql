CREATE FUNCTION relay_default_workspace() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE preferences SET active=home WHERE uid=NEW."userId";
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER select_default AFTER INSERT ON session FOR EACH ROW EXECUTE FUNCTION relay_default_workspace();
