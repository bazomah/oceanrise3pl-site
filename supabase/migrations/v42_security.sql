-- v42: security tidy-up after the audits of 2026-12-19 and 2026-12-22
--   1) functions that anyone on the internet (anon, no sign-in) could call: closed to anon.
--      courier_location_ping_token stays open on purpose: the Android background service sends the
--      courier's location with a shift token and no sign-in.
--   2) internal helpers that only other database functions use (never the pages, never a policy):
--      closed to everyone, so no account can call them directly (e.g. to read an employee's name by number).
--   3) a fixed search_path on the 22 helper functions the advisor flagged.
--   4) indexes for the 6 foreign keys that had none.
--   5) accounts: nobody can change his own role or status, and only the CEO (or the server) can give the CEO role.
-- No table row, existing permission, role or account is changed.

-- 1) + 2) function access -------------------------------------------------------------------
do $$
declare
  f regprocedure;
  kind text;
begin
  for f, kind in
    select p.oid::regprocedure,
           case when p.prorettype = 'trigger'::regtype then 'trigger'
                when p.proname in ('dept_step', 'wf_route', 'wf_for', 'req_check', 'fin_req_claimant', 'fin_month_closed',
                                   'fin_check_open', 'fin_is_claimant', 'fin_name', 'acc_office_folder') then 'internal'
                else 'signed_in' end
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('acc_office_folder', 'corr_inbox_can', 'corr_inbox_file_ok', 'corr_inbox_router',
                        'dept_step', 'emp_mail_from_notice', 'fin_check_open', 'fin_is_claimant',
                        'fin_month_closed', 'fin_name', 'fin_req_claimant', 'fleet_me', 'guard_notice_text',
                        'mail_can_link', 'notify_maint_change', 'notify_request_change', 'req_check', 'wf_route', 'wf_for')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    if kind = 'signed_in' then
      execute format('grant execute on function %s to authenticated', f);
    else
      -- triggers run through their trigger; internal helpers run inside other functions
      execute format('revoke execute on function %s from authenticated', f);
    end if;
  end loop;
end $$;

-- 3) fixed search_path ----------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('acc_docs_ok', 'acc_files_ok', 'acc_has_docs', 'acc_reporter', 'fin_files_ok', 'fin_flag',
                        'fin_month', 'fin_req_title', 'fin_today', 'fleet_cat', 'fleet_ev', 'fleet_flag', 'fleet_rank',
                        'fleet_today', 'geo_m', 'hot_band', 'hs_cash_limit', 'mail_bilingual', 'mail_dept_for',
                        'mail_esc', 'ops_today_date', 'req_type_name')
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f);
  end loop;
end $$;

-- 4) foreign-key indexes --------------------------------------------------------------------
create index if not exists att_assign_schedule_idx        on public.att_assign (schedule_id);
create index if not exists att_assign_ramadan_sched_idx   on public.att_assign (ramadan_schedule_id);
create index if not exists corr_delegations_dept_idx      on public.corr_delegations (dept);
create index if not exists corr_delegations_to_user_idx   on public.corr_delegations (to_user);
create index if not exists corr_members_user_idx          on public.corr_members (user_id);
create index if not exists correspondence_prev_idx        on public.correspondence (prev_id);

-- 5) account guard --------------------------------------------------------------------------
-- auth.uid() is empty for the server (edge functions with the service key, cron): they pass as before.
create or replace function public.guard_profile_update()
 returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
declare me uuid := auth.uid();
begin
  if me is null then return new; end if;
  if old.id = me and (new.role is distinct from old.role or new.status is distinct from old.status) then
    raise exception 'you cannot change your own role or status' using errcode = '42501';
  end if;
  if new.role = 'ceo' and old.role is distinct from 'ceo' and public.app_role() is distinct from 'ceo' then
    raise exception 'only the CEO can give the CEO role' using errcode = '42501';
  end if;
  if old.role = 'ceo' and new.role is distinct from 'ceo' and public.app_role() is distinct from 'ceo' then
    raise exception 'only the CEO can change a CEO account' using errcode = '42501';
  end if;
  return new;
end $f$;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;
drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update before update on public.profiles
  for each row execute function public.guard_profile_update();
