-- MoMo Access M1: table privileges for the server-side service role.
-- This project does not grant DML on new public tables to the API roles by
-- default (only REFERENCES/TRIGGER/TRUNCATE were present). The app reaches the
-- database only through the service role on the server, so grant it DML and
-- take every table privilege away from the browser-facing roles.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

revoke all on all tables in schema public from anon, authenticated;

-- Future tables (later milestones' migrations) get the same treatment.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
