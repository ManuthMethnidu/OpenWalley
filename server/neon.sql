-- Run once as the database administrator on a new Neon database.
-- Grant openwalley_runtime to the dedicated non-owner, non-BYPASSRLS app login.
CREATE ROLE openwalley_runtime NOLOGIN;
CREATE SCHEMA openwalley;
SET search_path TO openwalley;
CREATE TABLE users(email text PRIMARY KEY, salt bytea, password bytea);
CREATE TABLE sessions(token bytea PRIMARY KEY,email text NOT NULL REFERENCES users ON DELETE CASCADE,expires double precision NOT NULL);
CREATE INDEX sessions_email ON sessions(email);
CREATE TABLE google_accounts(subject text PRIMARY KEY,email text UNIQUE NOT NULL REFERENCES users ON DELETE CASCADE);
CREATE TABLE usage_counts(day text,event text,total bigint NOT NULL,PRIMARY KEY(day,event));
CREATE TABLE vaults(email text PRIMARY KEY REFERENCES users ON DELETE CASCADE,revision integer NOT NULL DEFAULT 0,vault bytea);
ALTER TABLE vaults ENABLE ROW LEVEL SECURITY;
ALTER TABLE vaults FORCE ROW LEVEL SECURITY;
CREATE POLICY own_ledger ON vaults TO openwalley_runtime
 USING(email=current_setting('openwalley.email',true))
 WITH CHECK(email=current_setting('openwalley.email',true));
GRANT USAGE ON SCHEMA openwalley TO openwalley_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA openwalley TO openwalley_runtime;
