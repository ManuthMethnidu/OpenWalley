-- Existing installations. The unique slot also bounds concurrent registrations.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE ow_hosted.members
  DROP CONSTRAINT IF EXISTS members_slot_check,
  ADD CONSTRAINT members_slot_check CHECK (slot BETWEEN 1 AND 5000);
COMMIT;
