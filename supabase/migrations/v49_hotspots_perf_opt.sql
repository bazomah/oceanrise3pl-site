-- v49: Hotspots performance optimization (10WH Option B)
-- 1. Partial index for unprocessed ended shifts so hotspots_run() never scans the whole shifts table
CREATE INDEX IF NOT EXISTS shifts_ended_stops_todo_idx
  ON public.shifts (ended_at)
  WHERE status = 'ended' AND NOT stops_done;

-- 2. Skip full 28-day hotspots_rebuild() when no new shifts ended, no old stops expired,
--    and the Riyadh calendar day has not rolled over since the last rebuild.
CREATE OR REPLACE FUNCTION public.hotspots_run()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r record;
  v_done integer := 0;
  v_del integer := 0;
  v_today date := (now() at time zone 'Asia/Riyadh')::date;
  v_last_d date;
  v_cnt integer := 0;
begin
  for r in
    select id from public.shifts
    where status = 'ended' and not stops_done
    order by ended_at
    limit 500
  loop
    perform public.loc_detect_stops(r.id);
    v_done := v_done + 1;
  end loop;

  delete from public.loc_stops where d < v_today - 90;
  get diagnostics v_del = row_count;

  select max((updated_at at time zone 'Asia/Riyadh')::date), count(*)::int
    into v_last_d, v_cnt
    from public.hotspots;

  if v_done > 0 or v_del > 0 or v_cnt = 0 or v_last_d is null or v_last_d < v_today then
    return public.hotspots_rebuild();
  end if;

  return v_cnt;
end $function$;

-- 3. Reduce pg_cron frequency for 28-day rolling hotspots from hourly (24x/day) to every 6 hours (4x/day)
SELECT cron.alter_job(
  job_id := j.jobid,
  schedule := '41 */6 * * *'
)
FROM cron.job j
WHERE j.jobname = 'hotspots';
