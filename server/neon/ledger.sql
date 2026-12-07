BEGIN;
CREATE SCHEMA IF NOT EXISTS ow_hosted;
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ow_ledger_runtime') THEN
    CREATE ROLE ow_ledger_runtime NOLOGIN;
  END IF;
END $$;
GRANT ow_ledger_runtime TO CURRENT_USER;
CREATE TABLE IF NOT EXISTS ow_hosted.members (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  slot integer UNIQUE NOT NULL CHECK (slot BETWEEN 1 AND 10000),
  revision integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS ow_hosted.vaults (
  user_id uuid PRIMARY KEY REFERENCES ow_hosted.members ON DELETE CASCADE,
  ciphertext bytea NOT NULL
);
ALTER TABLE ow_hosted.vaults ENABLE ROW LEVEL SECURITY;
ALTER TABLE ow_hosted.vaults FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own_vault ON ow_hosted.vaults;
CREATE POLICY own_vault ON ow_hosted.vaults TO ow_ledger_runtime
  USING (user_id = current_setting('ow.user_id', true)::uuid)
  WITH CHECK (user_id = current_setting('ow.user_id', true)::uuid);
GRANT USAGE ON SCHEMA ow_hosted TO ow_ledger_runtime;
GRANT SELECT, INSERT, UPDATE ON ow_hosted.vaults TO ow_ledger_runtime;
CREATE TABLE IF NOT EXISTS ow_hosted.usage (
  day date NOT NULL, event text NOT NULL, total bigint NOT NULL, PRIMARY KEY(day,event)
);
ALTER TABLE ow_hosted.members ADD COLUMN IF NOT EXISTS preferences jsonb;
CREATE TABLE IF NOT EXISTS ow_hosted.exchange_rates (
  base text PRIMARY KEY, rates jsonb NOT NULL, rate_date date NOT NULL, refreshed_at timestamptz NOT NULL
);
COMMIT;
