-- v29: link to the company Zoho Mail box (info@oceanrise3pl.com) through the Zoho Mail REST API.
-- Secrets are NOT in this file: the client id/secret and the server call token live in Supabase Vault
-- (zoho_client_id, zoho_client_secret, zoho_admin_token); the refresh token lives in public.zoho_auth.
create table if not exists public.zoho_auth (
  id integer primary key default 1 check (id = 1),
  refresh_token text, account_id text, email text, display_name text,
  connected_at timestamptz, connected_by uuid);
alter table public.zoho_auth enable row level security;
revoke all on public.zoho_auth from anon, authenticated;
grant select, insert, update, delete on public.zoho_auth to service_role;

-- zoho_admin_token is created in Vault with a random value (see v29a in the project history)
create or replace function public.zoho_admin_ok(p text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select p is not null and p = (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_admin_token') $$;
revoke all on function public.zoho_admin_ok(text) from public, anon, authenticated;
grant execute on function public.zoho_admin_ok(text) to service_role;

create or replace function public.zoho_keys() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'id', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_id'),
    'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_secret')) $$;
revoke all on function public.zoho_keys() from public, anon, authenticated;
grant execute on function public.zoho_keys() to service_role;
