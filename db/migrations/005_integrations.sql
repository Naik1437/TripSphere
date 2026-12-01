ALTER TABLE properties ADD COLUMN description text NOT NULL DEFAULT 'Synthetic demonstration property. Inventory and prices are managed by the assigned property team.';
ALTER TABLE properties ADD COLUMN inventory_source text NOT NULL DEFAULT 'MOCK synthetic hotel inventory';
ALTER TABLE notifications ADD COLUMN provider_id text;
CREATE FUNCTION booking_notification() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE job uuid;
BEGIN
 IF NEW.state IS DISTINCT FROM OLD.state AND NEW.state IN ('CONFIRMED','CANCELLED','REFUND_PENDING','PAYMENT_REVIEW') THEN
 INSERT INTO outbox_jobs(kind,dedupe_key,payload) VALUES('email',NEW.id::text||':'||NEW.state,jsonb_build_object('reservation_id',NEW.id,'reference',NEW.reference,'state',NEW.state)) ON CONFLICT(dedupe_key) DO NOTHING RETURNING id INTO job;
 IF job IS NOT NULL THEN INSERT INTO notifications(user_id,reservation_id,outbox_id) VALUES(NEW.traveler_id,NEW.id,job); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER booking_notification AFTER UPDATE OF state ON reservations FOR EACH ROW EXECUTE FUNCTION booking_notification();
