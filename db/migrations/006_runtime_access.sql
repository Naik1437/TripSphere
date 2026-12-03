-- Apply the existing application-role policy to tables added after 002_access.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tripsphere_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO tripsphere_app;
REVOKE ALL ON schema_migrations FROM tripsphere_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM tripsphere_app;
