-- v34: the courier Android app signing key, read only by the edge function "android-signing" (service role),
-- which hands it to this repo's own build workflow after checking GitHub's signed OIDC token.
create or replace function public.android_signing_keys()
returns jsonb language sql security definer set search_path to 'public', 'vault' as $$
  select jsonb_build_object(
    'ks', (select decrypted_secret from vault.decrypted_secrets where name = 'android_keystore_b64'),
    'pass', (select decrypted_secret from vault.decrypted_secrets where name = 'android_keystore_pass'));
$$;
revoke all on function public.android_signing_keys() from public, anon, authenticated;
grant execute on function public.android_signing_keys() to service_role;
