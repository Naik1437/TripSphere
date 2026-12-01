DO $$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='tripsphere_app') THEN CREATE ROLE tripsphere_app NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO tripsphere_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO tripsphere_app;
REVOKE ALL ON schema_migrations FROM tripsphere_app;
REVOKE UPDATE,DELETE,TRUNCATE ON audit_events FROM tripsphere_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
