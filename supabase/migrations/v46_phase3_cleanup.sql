-- Phase 3: Cleanup of legacy tables/functions, RLS role tightening, redundant index removal,
-- and revoking PostgREST EXECUTE privileges on internal-only SQL helper functions.
-- Zero changes to any role's functional permissions (CEO and all user roles preserved 100%).

-- 1. Remove legacy Zoho OAuth table (replaced by zoho_boxes + Supabase Vault) and unused helper
DELETE FROM public.zoho_auth;
DROP TABLE IF EXISTS public.zoho_auth;
DROP FUNCTION IF EXISTS public.zoho_keys();

-- 2. Remove unused legacy letters table (0 rows; replaced by correspondence) and unused RPCs
DROP FUNCTION IF EXISTS public.letter_save(text, text, text, text, text, date);
DROP FUNCTION IF EXISTS public.letter_delete(text);
DROP TABLE IF EXISTS public.letters;

-- 3. Tighten remaining 4 RLS policies from TO public to TO authenticated (USING clauses unchanged)
ALTER POLICY fin_events_read ON public.fin_events TO authenticated;
ALTER POLICY fin_map_read ON public.fin_map TO authenticated;
ALTER POLICY fin_periods_read ON public.fin_periods TO authenticated;
ALTER POLICY req_read ON public.requests TO authenticated;

-- 4. Remove unused INSERT/DELETE table grants on public.profiles for client roles
--    (profiles are created/deleted exclusively via the provision Edge Function using service_role)
REVOKE INSERT, DELETE ON public.profiles FROM PUBLIC, anon, authenticated;

-- 5. Drop redundant duplicate index on public.login_attempts
--    (login_attempts_idx on (lower(username), at) already covers all username lookups)
DROP INDEX IF EXISTS public.login_attempts_user_idx;

-- 6. Revoke PostgREST (PUBLIC/anon/authenticated) EXECUTE on internal-only helper functions
--    Verified: 0 RLS policy references, 0 frontend/Edge Function RPC calls, 0 constraint/default references.
--    All callers are SECURITY DEFINER functions running as postgres.

-- 6a. Internal SECURITY DEFINER helpers (11 functions)
REVOKE EXECUTE ON FUNCTION public.corr_can_edit(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_hyear(date) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_inbox_can(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_inbox_router() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_me_name() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_read_row(public.correspondence) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_targets(public.correspondence) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fin_files_ok(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_me() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.my_hs_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.role_level(text) FROM PUBLIC, anon, authenticated;

-- 6b. Internal SECURITY INVOKER helpers (27 functions; closes all 24 unintended anon-callable helpers)
REVOKE EXECUTE ON FUNCTION public.acc_docs_ok(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.acc_files_ok(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.acc_has_docs(jsonb, text[]) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.acc_reporter(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.att_today() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.corr_today() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fin_flag() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fin_month() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fin_req_title(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fin_today() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_cat(text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_ev(jsonb, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_flag() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_rank(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fleet_today() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.geo_m(double precision, double precision, double precision, double precision) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.hot_band(timestamp with time zone) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.hs_cash_limit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.hs_n(jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.lv_rank(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mail_bilingual(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mail_dept_for(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mail_esc(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.ops_today_date() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.req_type_name(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.riyadh_today() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.step_roles(text) FROM PUBLIC, anon, authenticated;
