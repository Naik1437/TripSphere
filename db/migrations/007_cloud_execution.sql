CREATE TABLE cloud_kv(key text PRIMARY KEY,value text NOT NULL,expires_at timestamptz);
ALTER TABLE outbox_jobs ADD COLUMN cloud_published_at timestamptz;
GRANT SELECT,INSERT,UPDATE,DELETE ON cloud_kv TO tripsphere_app;
