ALTER TABLE outbox_jobs ADD COLUMN locked_at timestamptz;
ALTER TABLE outbox_jobs ADD COLUMN last_error text;
ALTER TABLE payments ADD COLUMN verified_at timestamptz;
ALTER TABLE refunds ADD COLUMN provider_id text;
CREATE INDEX allocations_hold ON room_allocations(hold_id);
CREATE INDEX rates_room_type ON rate_plans(room_type_id);
CREATE FUNCTION require_verified_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.state='CONFIRMED' AND (TG_OP='INSERT' OR OLD.state<>'CONFIRMED') AND NOT EXISTS
 (SELECT 1 FROM payments p JOIN holds h ON h.id=NEW.hold_id JOIN quotes q ON q.id=h.quote_id
 WHERE p.reservation_id=NEW.id AND p.state='SUCCEEDED' AND p.sandbox AND p.verified_at IS NOT NULL AND p.amount_minor=q.total_minor AND p.currency=q.currency) THEN
 RAISE EXCEPTION 'Verified payment required' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER verified_confirmation BEFORE INSERT OR UPDATE OF state ON reservations FOR EACH ROW EXECUTE FUNCTION require_verified_payment();
