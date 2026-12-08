-- v27: a shift lasts at most 11 hours. Once it reaches 11 hours the server closes it (end time = start + 11h,
-- end point = the courier's last location in that shift) and the courier gets an in-app + push notice.
alter table public.shifts add column if not exists auto_closed boolean not null default false;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'circular','admin','general','task_new','task_update','schedule','loc_stale','cash_limit','request_update','notice','maint_update','shift_closed']));

create or replace function public.shift_autoclose() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare s public.shifts; lp record; n integer := 0; st text; en text; lim interval := interval '11 hours';
begin
  for s in select * from public.shifts where status = 'active' and started_at <= now() - lim order by started_at for update skip locked loop
    select lat, lng, acc into lp from public.location_log where shift_id = s.id and at <= s.started_at + lim order by at desc limit 1;
    update public.shifts set status = 'ended', ended_at = s.started_at + lim, auto_closed = true,
           end_lat = lp.lat, end_lng = lp.lng, end_acc = lp.acc
     where id = s.id;
    update public.courier_locations set state = 'off', shift_id = null, updated_at = now() where user_id = s.user_id and shift_id = s.id;
    st := to_char(s.started_at at time zone 'Asia/Riyadh', 'HH12:MI AM');
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'أُغلقت مناوبتك تلقائياً',
      format('وصلت مناوبتك الحد الأعلى 11 ساعة فأُغلقت تلقائياً. البداية %s والنهاية %s.', replace(replace(st, 'AM', 'ص'), 'PM', 'م'), replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      'Your shift was closed automatically',
      format('Your shift reached the 11-hour limit and was closed automatically. Started %s, ended %s.', st, en),
      jsonb_build_object('key', 'shift_closed:' || s.id, 'shift_id', s.id));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.shift_autoclose() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'shift-autoclose';
select cron.schedule('shift-autoclose', '* * * * *', 'select public.shift_autoclose()');
