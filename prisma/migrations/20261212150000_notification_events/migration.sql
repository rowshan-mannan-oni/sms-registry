-- Hand-written: tells listening app servers whose bell changed (a notification arrived or
-- was read), for the live stream at /api/notifications/stream. Postgres delivers NOTIFY only
-- when the transaction commits, so a refused or rolled-back change rings nobody's bell, and
-- repeats for the same user in one transaction are delivered once.
CREATE FUNCTION "notification_changed"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('notification_changed', NEW."userId");
  RETURN NULL;
END;
$$;

CREATE TRIGGER "Notification_changed"
AFTER INSERT OR UPDATE OF "readAt" ON "Notification"
FOR EACH ROW EXECUTE FUNCTION "notification_changed"();
