CREATE FUNCTION check_reservation_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.state=NEW.state THEN RETURN NEW; END IF;
 IF NOT ((OLD.state='PENDING' AND NEW.state IN ('CONFIRMED','CANCELLED','PAYMENT_REVIEW')) OR
 (OLD.state='CONFIRMED' AND NEW.state IN ('CANCELLED','REFUND_PENDING')) OR
 (OLD.state='PAYMENT_REVIEW' AND NEW.state IN ('CANCELLED','REFUND_PENDING')) OR
 (OLD.state='REFUND_PENDING' AND NEW.state='CANCELLED')) THEN
 RAISE EXCEPTION 'Invalid reservation transition' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reservation_transition BEFORE UPDATE OF state ON reservations FOR EACH ROW EXECUTE FUNCTION check_reservation_transition();
