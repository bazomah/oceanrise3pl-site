-- =====================================================================
-- v21: remind a courier whose location has not reached us for 30 minutes during a shift
--   * every 5 minutes pg_cron calls the loc-watch edge function with a random token kept in Vault
--   * loc_stale_claim (token checked here) picks active shifts whose last location point is 30+ minutes old
--     (or, with no point yet, whose start was 30+ minutes ago), writes one inbox notification per courier
--     and returns them; the edge function then sends the Web Push to the courier's devices
--   * while the location stays silent the reminder repeats every 60 minutes; a new point starts afresh
--   * every reminder is kept in loc_alerts (who, which shift, the silence, when)
-- =====================================================================
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind = any (array['circular', 'admin', 'general', 'task_new', 'task_update', 'schedule', 'loc_stale']));

create table if not exists public.loc_alerts (
  id bigserial primary key, shift_id uuid not null, user_id uuid not null, notification_id uuid,
  last_point_at timestamptz, silent_min int not null, sent_at timestamptz not null default now(),
  push_ok int not null default 0, push_fail int not null default 0
);
create index if not exists loc_alerts_shift_idx on public.loc_alerts (shift_id, sent_at desc);
alter table public.loc_alerts enable row level security;
revoke all on public.loc_alerts from anon, authenticated;
grant select on public.loc_alerts to authenticated;
drop policy if exists loc_alerts_read on public.loc_alerts;
create policy loc_alerts_read on public.loc_alerts for select to authenticated using (user_id = (select auth.uid()) or (select public.can_do('ops', 'view')));

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'loc_watch_token') then
    perform vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'loc_watch_token', 'token the 5-minute job sends to the loc-watch edge function');
  end if;
end $$;

create or replace function public.loc_stale_claim(p_token text, p_after_min int default 30, p_repeat_min int default 60)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s record; lastp timestamptz; quiet int; prev public.loc_alerts; nid uuid; out jsonb := '[]'::jsonb; ttl text; bdy text;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'loc_watch_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  for s in select sh.* from public.shifts sh join public.profiles p on p.id = sh.user_id
            where sh.status = 'active' and p.status = 'active' and p.role = 'courier' loop
    select max(at) into lastp from public.location_log where shift_id = s.id;
    quiet := floor(extract(epoch from now() - coalesce(lastp, s.started_at)) / 60)::int;
    continue when quiet < p_after_min;
    select * into prev from public.loc_alerts where shift_id = s.id order by sent_at desc limit 1;
    -- one reminder per silence, then one every p_repeat_min while it lasts
    continue when prev.id is not null and prev.last_point_at is not distinct from lastp and prev.sent_at > now() - make_interval(mins => p_repeat_min);
    ttl := 'حدّث موقعك · Update your location';
    bdy := 'لم يصلنا موقعك منذ ' || quiet || ' دقيقة وأنت في الشفت. افتح التطبيق ليتحدّث موقعك تلقائياً، وتأكد أن الموقع مفعّل.' || E'\n\n' ||
           'We have not received your location for ' || quiet || ' minutes during your shift. Open the app so your location updates, and make sure location is on.';
    insert into public.notifications (kind, title, body, audience, sender_name, target_count)
    values ('loc_stale', ttl, bdy, 'one', 'النظام · System', 1) returning id into nid;
    insert into public.notification_recipients (notification_id, user_id) values (nid, s.user_id);
    insert into public.loc_alerts (shift_id, user_id, notification_id, last_point_at, silent_min) values (s.id, s.user_id, nid, lastp, quiet);
    out := out || jsonb_build_object('nid', nid, 'user_id', s.user_id, 'title', ttl, 'body', bdy);
  end loop;
  return out;
end $$;
create or replace function public.loc_stale_done(p_token text, p_nid uuid, p_ok int, p_fail int, p_devices int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'loc_watch_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.notifications set device_count = p_devices, sent_ok = p_ok, sent_fail = p_fail where id = p_nid and kind = 'loc_stale';
  update public.notification_recipients set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
  update public.loc_alerts set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
end $$;
revoke all on function public.loc_stale_claim(text, int, int), public.loc_stale_done(text, uuid, int, int, int) from public, anon, authenticated;
grant execute on function public.loc_stale_claim(text, int, int), public.loc_stale_done(text, uuid, int, int, int) to service_role;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'loc-watch') then perform cron.unschedule('loc-watch'); end if;
  perform cron.schedule('loc-watch', '*/5 * * * *', $job$
    select net.http_post(
      url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/loc-watch',
      headers := jsonb_build_object('Content-Type', 'application/json',
                   'x-loc-token', (select decrypted_secret from vault.decrypted_secrets where name = 'loc_watch_token')),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000)
  $job$);
end $$;
