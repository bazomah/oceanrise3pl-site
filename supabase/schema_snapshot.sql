-- ============================================================================
-- OceanRise 3PL · Canonical PostgreSQL Schema Snapshot (Reference Baseline)
-- Generated: 2026-12-26
-- PostgreSQL: PostgreSQL 17.12
-- Latest Migration: 20261226110116_v47_verification_fixes
-- Summary: 56 tables | 62 extra indexes | 74 RLS policies | 263 functions | 28 triggers
-- NOTE: Read-only architectural reference extracted from live catalogs.
--       Contains ZERO production data and ZERO secrets.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Installed Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA "pg_catalog"; -- v1.6.4
CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA "extensions"; -- v0.20.4
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions"; -- v1.11
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions"; -- v1.3
CREATE EXTENSION IF NOT EXISTS "plpgsql" WITH SCHEMA "pg_catalog"; -- v1.0
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault"; -- v0.3.2
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions"; -- v1.1

-- ----------------------------------------------------------------------------
-- 2. Tables (public schema)
-- ----------------------------------------------------------------------------
CREATE TABLE public.accidents (
  id text NOT NULL,
  emp_id text DEFAULT ''::text NOT NULL,
  data jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT accidents_pkey PRIMARY KEY (id)
);

CREATE TABLE public.att_adjust (
  id bigint DEFAULT nextval('att_adjust_id_seq'::regclass) NOT NULL,
  emp_id text NOT NULL,
  d date NOT NULL,
  kind text NOT NULL,
  value jsonb DEFAULT '{}'::jsonb NOT NULL,
  before jsonb,
  reason text NOT NULL,
  source text DEFAULT 'hr'::text NOT NULL,
  by_user uuid,
  by_name text DEFAULT ''::text NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT att_adjust_pkey PRIMARY KEY (id),
  CONSTRAINT att_adjust_kind_check CHECK ((kind = ANY (ARRAY['set_in'::text, 'set_out'::text, 'status'::text, 'void'::text])))
);

CREATE TABLE public.att_assign (
  id integer DEFAULT nextval('att_assign_id_seq'::regclass) NOT NULL,
  emp_id text NOT NULL,
  schedule_id integer NOT NULL,
  ramadan_schedule_id integer,
  valid_from date NOT NULL,
  reason text DEFAULT ''::text NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT att_assign_pkey PRIMARY KEY (id)
);

CREATE TABLE public.att_audit (
  id bigint DEFAULT nextval('att_audit_id_seq'::regclass) NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  actor uuid,
  actor_name text DEFAULT ''::text NOT NULL,
  action text NOT NULL,
  emp_id text,
  d date,
  data jsonb DEFAULT '{}'::jsonb NOT NULL,
  prev_hash text,
  hash text,
  CONSTRAINT att_audit_pkey PRIMARY KEY (id)
);

CREATE TABLE public.att_calendar (
  id integer DEFAULT nextval('att_calendar_id_seq'::regclass) NOT NULL,
  kind text NOT NULL,
  name text DEFAULT ''::text NOT NULL,
  d_from date NOT NULL,
  d_to date NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  cancelled_at timestamp with time zone,
  cancelled_by uuid,
  cancel_reason text,
  CONSTRAINT att_calendar_pkey PRIMARY KEY (id),
  CONSTRAINT att_calendar_check CHECK ((d_to >= d_from)),
  CONSTRAINT att_calendar_kind_check CHECK ((kind = ANY (ARRAY['holiday'::text, 'ramadan'::text])))
);

CREATE TABLE public.att_days (
  emp_id text NOT NULL,
  d date NOT NULL,
  status text NOT NULL,
  sched jsonb,
  first_in timestamp with time zone,
  last_out timestamp with time zone,
  worked_min integer DEFAULT 0 NOT NULL,
  expected_min integer DEFAULT 0 NOT NULL,
  late_min integer DEFAULT 0 NOT NULL,
  early_min integer DEFAULT 0 NOT NULL,
  ot_min integer DEFAULT 0 NOT NULL,
  open boolean DEFAULT false NOT NULL,
  missing_out boolean DEFAULT false NOT NULL,
  leave_kind text,
  holiday text,
  adjusted boolean DEFAULT false NOT NULL,
  final boolean DEFAULT false NOT NULL,
  computed_at timestamp with time zone DEFAULT now() NOT NULL,
  auto_out boolean DEFAULT false NOT NULL,
  CONSTRAINT att_days_pkey PRIMARY KEY (emp_id, d)
);

CREATE TABLE public.att_emp (
  emp_id text NOT NULL,
  ramadan boolean DEFAULT true NOT NULL,
  tracked boolean DEFAULT true NOT NULL,
  updated_by uuid,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT att_emp_pkey PRIMARY KEY (emp_id)
);

CREATE TABLE public.att_punches (
  id bigint DEFAULT nextval('att_punches_id_seq'::regclass) NOT NULL,
  emp_id text NOT NULL,
  user_id uuid NOT NULL,
  kind text NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  work_date date NOT NULL,
  client_at timestamp with time zone,
  skew_s integer,
  lat double precision,
  lng double precision,
  acc integer,
  loc text DEFAULT 'off'::text NOT NULL,
  ip text,
  ua text,
  device text,
  idem text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  auto boolean DEFAULT false NOT NULL,
  CONSTRAINT att_punches_pkey PRIMARY KEY (id),
  CONSTRAINT att_punches_kind_check CHECK ((kind = ANY (ARRAY['in'::text, 'out'::text])))
);

CREATE TABLE public.att_rules (
  id integer DEFAULT nextval('att_rules_id_seq'::regclass) NOT NULL,
  schedule_id integer NOT NULL,
  valid_from date NOT NULL,
  grace_min integer DEFAULT 15 NOT NULL,
  early_min integer DEFAULT 0 NOT NULL,
  break_min integer DEFAULT 0 NOT NULL,
  break_paid boolean DEFAULT false NOT NULL,
  days jsonb NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT att_rules_pkey PRIMARY KEY (id),
  CONSTRAINT att_rules_schedule_id_valid_from_key UNIQUE (schedule_id, valid_from),
  CONSTRAINT att_rules_break_min_check CHECK (((break_min >= 0) AND (break_min <= 240))),
  CONSTRAINT att_rules_early_min_check CHECK (((early_min >= 0) AND (early_min <= 240))),
  CONSTRAINT att_rules_grace_min_check CHECK (((grace_min >= 0) AND (grace_min <= 240)))
);

CREATE TABLE public.att_schedules (
  id integer DEFAULT nextval('att_schedules_id_seq'::regclass) NOT NULL,
  name text NOT NULL,
  kind text DEFAULT 'normal'::text NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT att_schedules_pkey PRIMARY KEY (id),
  CONSTRAINT att_schedules_kind_check CHECK ((kind = ANY (ARRAY['normal'::text, 'ramadan'::text])))
);

CREATE TABLE public.att_settings (
  key text NOT NULL,
  value jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_by uuid,
  CONSTRAINT att_settings_pkey PRIMARY KEY (key)
);

CREATE TABLE public.audit_log (
  id bigint DEFAULT nextval('audit_log_id_seq'::regclass) NOT NULL,
  at timestamp with time zone DEFAULT now(),
  user_id uuid,
  user_name text,
  role text,
  tbl text,
  row_id text,
  action text,
  reason text,
  fields text[],
  old_vals jsonb,
  new_vals jsonb,
  CONSTRAINT audit_log_pkey PRIMARY KEY (id)
);

CREATE TABLE public.corr_attachments (
  id bigint DEFAULT nextval('corr_attachments_id_seq'::regclass) NOT NULL,
  corr_id uuid NOT NULL,
  path text NOT NULL,
  name text NOT NULL,
  size integer DEFAULT 0 NOT NULL,
  mime text DEFAULT ''::text NOT NULL,
  uploaded_by uuid,
  uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT corr_attachments_pkey PRIMARY KEY (id)
);

CREATE TABLE public.corr_delegations (
  id bigint DEFAULT nextval('corr_delegations_id_seq'::regclass) NOT NULL,
  dept text NOT NULL,
  from_user uuid NOT NULL,
  to_user uuid NOT NULL,
  starts date NOT NULL,
  ends date NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  ended_at timestamp with time zone,
  CONSTRAINT corr_delegations_pkey PRIMARY KEY (id),
  CONSTRAINT corr_delegations_check CHECK ((ends >= starts))
);

CREATE TABLE public.corr_depts (
  code text NOT NULL,
  letter text NOT NULL,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  sort integer DEFAULT 0 NOT NULL,
  CONSTRAINT corr_depts_pkey PRIMARY KEY (code),
  CONSTRAINT corr_depts_letter_key UNIQUE (letter)
);

CREATE TABLE public.corr_hijri (
  year_h integer NOT NULL,
  starts date NOT NULL,
  CONSTRAINT corr_hijri_pkey PRIMARY KEY (year_h),
  CONSTRAINT corr_hijri_starts_key UNIQUE (starts)
);

CREATE TABLE public.corr_inbox (
  id bigint DEFAULT nextval('corr_inbox_id_seq'::regclass) NOT NULL,
  box text NOT NULL,
  box_email text NOT NULL,
  dept text,
  zoho_id text NOT NULL,
  from_email text,
  from_name text,
  to_emails text,
  cc_emails text,
  subject text DEFAULT ''::text NOT NULL,
  summary text,
  body_html text,
  received_at timestamp with time zone NOT NULL,
  pulled_at timestamp with time zone DEFAULT now() NOT NULL,
  atts jsonb DEFAULT '[]'::jsonb NOT NULL,
  status text DEFAULT 'new'::text NOT NULL,
  routed_by uuid,
  routed_name text,
  routed_at timestamp with time zone,
  done_by uuid,
  done_name text,
  done_at timestamp with time zone,
  done_note text,
  seen jsonb DEFAULT '[]'::jsonb NOT NULL,
  CONSTRAINT corr_inbox_pkey PRIMARY KEY (id),
  CONSTRAINT corr_inbox_box_zoho_id_key UNIQUE (box, zoho_id),
  CONSTRAINT corr_inbox_status_check CHECK ((status = ANY (ARRAY['new'::text, 'done'::text])))
);

CREATE TABLE public.corr_log (
  id bigint DEFAULT nextval('corr_log_id_seq'::regclass) NOT NULL,
  corr_id uuid NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  user_id uuid,
  user_name text DEFAULT ''::text NOT NULL,
  action text NOT NULL,
  detail text DEFAULT ''::text NOT NULL,
  CONSTRAINT corr_log_pkey PRIMARY KEY (id)
);

CREATE TABLE public.corr_mail (
  id bigint DEFAULT nextval('corr_mail_id_seq'::regclass) NOT NULL,
  corr_id uuid NOT NULL,
  dept text NOT NULL,
  from_email text NOT NULL,
  to_emails text NOT NULL,
  cc_emails text,
  subject text,
  mode text NOT NULL,
  files integer DEFAULT 0 NOT NULL,
  sent_by uuid,
  sent_name text,
  sent_at timestamp with time zone DEFAULT now() NOT NULL,
  zoho_id text,
  CONSTRAINT corr_mail_pkey PRIMARY KEY (id),
  CONSTRAINT corr_mail_mode_check CHECK ((mode = ANY (ARRAY['pdf'::text, 'html'::text])))
);

CREATE TABLE public.corr_members (
  dept text NOT NULL,
  user_id uuid NOT NULL,
  added_by uuid,
  added_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT corr_members_pkey PRIMARY KEY (dept, user_id)
);

CREATE TABLE public.corr_receipts (
  corr_id uuid NOT NULL,
  dept text NOT NULL,
  received_by uuid,
  received_name text,
  received_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT corr_receipts_pkey PRIMARY KEY (corr_id, dept)
);

CREATE TABLE public.corr_referrals (
  id bigint DEFAULT nextval('corr_referrals_id_seq'::regclass) NOT NULL,
  corr_id uuid NOT NULL,
  dept text NOT NULL,
  to_user uuid NOT NULL,
  to_name text DEFAULT ''::text NOT NULL,
  instruction text NOT NULL,
  note text DEFAULT ''::text NOT NULL,
  by_user uuid NOT NULL,
  by_name text DEFAULT ''::text NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  response text,
  responded_at timestamp with time zone,
  CONSTRAINT corr_referrals_pkey PRIMARY KEY (id),
  CONSTRAINT corr_referrals_instruction_check CHECK ((instruction = ANY (ARRAY['info'::text, 'action'::text, 'reply'::text])))
);

CREATE TABLE public.corr_seq (
  dept text NOT NULL,
  year_h integer NOT NULL,
  n integer DEFAULT 0 NOT NULL,
  CONSTRAINT corr_seq_pkey PRIMARY KEY (dept, year_h)
);

CREATE TABLE public.corr_settings (
  key text NOT NULL,
  value jsonb DEFAULT '{}'::jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT corr_settings_pkey PRIMARY KEY (key)
);

CREATE TABLE public.corr_signs (
  user_id uuid NOT NULL,
  path text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT corr_signs_pkey PRIMARY KEY (user_id)
);

CREATE TABLE public.correspondence (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kind text NOT NULL,
  dept text NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  priority text DEFAULT 'normal'::text NOT NULL,
  lang text DEFAULT 'ar'::text NOT NULL,
  subject text DEFAULT ''::text NOT NULL,
  body text DEFAULT ''::text NOT NULL,
  to_external text DEFAULT ''::text NOT NULL,
  to_depts text[] DEFAULT '{}'::text[] NOT NULL,
  circular boolean DEFAULT false NOT NULL,
  letter_date date DEFAULT ((now() AT TIME ZONE 'Asia/Riyadh'::text))::date NOT NULL,
  due_date date,
  replied_at timestamp with time zone,
  replied_by uuid,
  reply_to uuid,
  number text,
  year_h integer,
  seq integer,
  version integer DEFAULT 1 NOT NULL,
  root_id uuid,
  prev_id uuid,
  superseded_by uuid,
  writer uuid NOT NULL,
  writer_name text DEFAULT ''::text NOT NULL,
  writer_role text DEFAULT ''::text NOT NULL,
  submitted_at timestamp with time zone,
  approved_by uuid,
  approved_name text,
  approved_role text,
  approved_at timestamp with time zone,
  sent_at timestamp with time zone,
  sent_by uuid,
  archived_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  stamped_at timestamp with time zone,
  stamped_by uuid,
  stamped_name text,
  CONSTRAINT correspondence_pkey PRIMARY KEY (id),
  CONSTRAINT correspondence_kind_check CHECK ((kind = ANY (ARRAY['out'::text, 'int'::text]))),
  CONSTRAINT correspondence_lang_check CHECK ((lang = ANY (ARRAY['ar'::text, 'en'::text]))),
  CONSTRAINT correspondence_priority_check CHECK ((priority = ANY (ARRAY['normal'::text, 'urgent'::text]))),
  CONSTRAINT correspondence_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending'::text, 'approved'::text, 'sent'::text, 'archived'::text])))
);

CREATE TABLE public.courier_locations (
  user_id uuid NOT NULL,
  emp_id text DEFAULT ''::text NOT NULL,
  shift_id uuid,
  lat double precision,
  lng double precision,
  acc integer,
  state text DEFAULT 'off'::text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  app text,
  app_ready boolean,
  app_info jsonb,
  app_at timestamp with time zone,
  CONSTRAINT courier_locations_pkey PRIMARY KEY (user_id),
  CONSTRAINT courier_locations_state_check CHECK ((state = ANY (ARRAY['on'::text, 'off'::text, 'denied'::text])))
);

CREATE TABLE public.emp_mail (
  id bigint DEFAULT nextval('emp_mail_id_seq'::regclass) NOT NULL,
  key text NOT NULL,
  emp_id text,
  to_email text NOT NULL,
  dept text NOT NULL,
  subject text NOT NULL,
  body_html text NOT NULL,
  kind text NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  tries integer DEFAULT 0 NOT NULL,
  error text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  sent_at timestamp with time zone,
  zoho_id text,
  CONSTRAINT emp_mail_pkey PRIMARY KEY (id),
  CONSTRAINT emp_mail_key_key UNIQUE (key),
  CONSTRAINT emp_mail_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sending'::text, 'sent'::text, 'failed'::text, 'expired'::text])))
);

CREATE TABLE public.employees (
  id text NOT NULL,
  data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT employees_pkey PRIMARY KEY (id)
);

CREATE TABLE public.file_links (
  path text NOT NULL,
  tbl text NOT NULL,
  row_id text NOT NULL,
  scope text DEFAULT 'normal'::text NOT NULL,
  CONSTRAINT file_links_pkey PRIMARY KEY (path, tbl, row_id),
  CONSTRAINT file_links_scope_check CHECK ((scope = ANY (ARRAY['normal'::text, 'company_doc'::text]))),
  CONSTRAINT file_links_tbl_check CHECK ((tbl = ANY (ARRAY['requests'::text, 'maint'::text, 'accidents'::text])))
);

CREATE TABLE public.fin_events (
  id bigint DEFAULT nextval('fin_events_id_seq'::regclass) NOT NULL,
  ref text GENERATED ALWAYS AS (('FE-'::text || lpad((id)::text, 6, '0'::text))) STORED,
  kind text NOT NULL,
  src text NOT NULL,
  src_id text NOT NULL,
  src_type text NOT NULL,
  emp_id text DEFAULT ''::text NOT NULL,
  party text DEFAULT ''::text NOT NULL,
  vehicle_id text DEFAULT ''::text NOT NULL,
  maint_id text DEFAULT ''::text NOT NULL,
  category text DEFAULT ''::text NOT NULL,
  dept text DEFAULT ''::text NOT NULL,
  method text DEFAULT ''::text NOT NULL,
  amount numeric(14,2) NOT NULL,
  period text NOT NULL,
  event_date date NOT NULL,
  voucher_no text DEFAULT ''::text NOT NULL,
  description text DEFAULT ''::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  created_name text DEFAULT ''::text NOT NULL,
  export_status text DEFAULT 'pending'::text NOT NULL,
  batch text,
  exported_at timestamp with time zone,
  exported_by uuid,
  CONSTRAINT fin_events_pkey PRIMARY KEY (id),
  CONSTRAINT fin_events_src_src_id_src_type_kind_key UNIQUE (src, src_id, src_type, kind),
  CONSTRAINT fin_events_amount_check CHECK ((amount > (0)::numeric)),
  CONSTRAINT fin_events_export_status_check CHECK ((export_status = ANY (ARRAY['pending'::text, 'exported'::text]))),
  CONSTRAINT fin_events_kind_check CHECK ((kind = ANY (ARRAY['pay'::text, 'collect'::text, 'deduction'::text, 'clear'::text]))),
  CONSTRAINT fin_events_src_check CHECK ((src = ANY (ARRAY['request'::text, 'maint'::text])))
);

CREATE TABLE public.fin_map (
  key text NOT NULL,
  account text DEFAULT ''::text NOT NULL,
  cost_center text DEFAULT ''::text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_by uuid,
  CONSTRAINT fin_map_pkey PRIMARY KEY (key),
  CONSTRAINT fin_map_key_check CHECK ((key ~ '^(type|kind|cat|veh|dept):[A-Za-z0-9_-]+$'::text))
);

CREATE TABLE public.fin_periods (
  month text NOT NULL,
  status text NOT NULL,
  closed_by uuid,
  closed_name text,
  closed_at timestamp with time zone,
  reopened_by uuid,
  reopened_name text,
  reopened_at timestamp with time zone,
  CONSTRAINT fin_periods_pkey PRIMARY KEY (month),
  CONSTRAINT fin_periods_month_check CHECK ((month ~ '^\d{4}-(0[1-9]|1[0-2])$'::text)),
  CONSTRAINT fin_periods_status_check CHECK ((status = ANY (ARRAY['closed'::text, 'open'::text])))
);

CREATE TABLE public.hotspots (
  scope text NOT NULL,
  id integer NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  radius integer NOT NULL,
  stops integer NOT NULL,
  couriers integer NOT NULL,
  days integer NOT NULL,
  bands jsonb NOT NULL,
  prod numeric,
  test_only boolean NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT hotspots_pkey PRIMARY KEY (scope, id)
);

CREATE TABLE public.hs_follow (
  rider_id text NOT NULL,
  rep_date date NOT NULL,
  k text DEFAULT ''::text NOT NULL,
  note text,
  closed_by uuid,
  closed_name text,
  closed_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT hs_follow_pkey PRIMARY KEY (rider_id, rep_date, k)
);

CREATE TABLE public.hs_reports (
  kind text NOT NULL,
  rep_date date NOT NULL,
  rider_id text NOT NULL,
  k text DEFAULT ''::text NOT NULL,
  data jsonb DEFAULT '{}'::jsonb NOT NULL,
  imported_at timestamp with time zone DEFAULT now() NOT NULL,
  imported_by uuid DEFAULT auth.uid(),
  CONSTRAINT hs_reports_pkey PRIMARY KEY (kind, rep_date, rider_id, k),
  CONSTRAINT hs_reports_data_check CHECK ((jsonb_typeof(data) = 'object'::text)),
  CONSTRAINT hs_reports_kind_check CHECK ((kind = ANY (ARRAY['perf'::text, 'quality'::text, 'wallet'::text, 'distance'::text, 'actions'::text]))),
  CONSTRAINT hs_reports_rider_id_check CHECK ((rider_id ~ '^[0-9]{1,15}$'::text))
);

CREATE TABLE public.id_counters (
  kind text NOT NULL,
  last_val bigint DEFAULT 0 NOT NULL,
  CONSTRAINT id_counters_pkey PRIMARY KEY (kind)
);

CREATE TABLE public.licenses (
  id text NOT NULL,
  data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT licenses_pkey PRIMARY KEY (id)
);

CREATE TABLE public.loc_alerts (
  id bigint DEFAULT nextval('loc_alerts_id_seq'::regclass) NOT NULL,
  shift_id uuid NOT NULL,
  user_id uuid NOT NULL,
  notification_id uuid,
  last_point_at timestamp with time zone,
  silent_min integer NOT NULL,
  sent_at timestamp with time zone DEFAULT now() NOT NULL,
  push_ok integer DEFAULT 0 NOT NULL,
  push_fail integer DEFAULT 0 NOT NULL,
  CONSTRAINT loc_alerts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.loc_stops (
  id bigint DEFAULT nextval('loc_stops_id_seq'::regclass) NOT NULL,
  shift_id uuid NOT NULL,
  user_id uuid NOT NULL,
  emp_id text,
  is_test boolean DEFAULT false NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  started_at timestamp with time zone NOT NULL,
  ended_at timestamp with time zone NOT NULL,
  d date NOT NULL,
  band text NOT NULL,
  CONSTRAINT loc_stops_pkey PRIMARY KEY (id),
  CONSTRAINT loc_stops_shift_id_started_at_key UNIQUE (shift_id, started_at)
);

CREATE TABLE public.location_log (
  id bigint DEFAULT nextval('location_log_id_seq'::regclass) NOT NULL,
  user_id uuid NOT NULL,
  emp_id text DEFAULT ''::text NOT NULL,
  shift_id uuid,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  acc integer,
  at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT location_log_pkey PRIMARY KEY (id)
);

CREATE TABLE public.login_attempts (
  id bigint DEFAULT nextval('login_attempts_id_seq'::regclass) NOT NULL,
  username text NOT NULL,
  at timestamp with time zone DEFAULT now(),
  ip text,
  CONSTRAINT login_attempts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.maint (
  id text NOT NULL,
  emp_id text DEFAULT ''::text,
  data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  created_by uuid,
  CONSTRAINT maint_pkey PRIMARY KEY (id)
);

CREATE TABLE public.notification_recipients (
  notification_id uuid NOT NULL,
  user_id uuid NOT NULL,
  read_at timestamp with time zone,
  push_ok integer DEFAULT 0 NOT NULL,
  push_fail integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT notification_recipients_pkey PRIMARY KEY (notification_id, user_id)
);

CREATE TABLE public.notifications (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kind text DEFAULT 'admin'::text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  audience text NOT NULL,
  sender_id uuid,
  sender_name text,
  ref_type text,
  ref_id text,
  meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  target_count integer DEFAULT 0 NOT NULL,
  device_count integer DEFAULT 0 NOT NULL,
  sent_ok integer DEFAULT 0 NOT NULL,
  sent_fail integer DEFAULT 0 NOT NULL,
  expired_count integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_audience_check CHECK ((audience = ANY (ARRAY['one'::text, 'group'::text, 'all'::text]))),
  CONSTRAINT notifications_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 1000))),
  CONSTRAINT notifications_kind_check CHECK ((kind = ANY (ARRAY['circular'::text, 'admin'::text, 'general'::text, 'task_new'::text, 'task_update'::text, 'schedule'::text, 'loc_stale'::text, 'cash_limit'::text, 'request_update'::text, 'notice'::text, 'maint_update'::text, 'shift_closed'::text]))),
  CONSTRAINT notifications_ref_id_check CHECK ((char_length(ref_id) <= 40)),
  CONSTRAINT notifications_ref_type_check CHECK ((ref_type = ANY (ARRAY['request'::text, 'maint'::text]))),
  CONSTRAINT notifications_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 120)))
);

CREATE TABLE public.perm_grants (
  id bigint DEFAULT nextval('perm_grants_id_seq'::regclass) NOT NULL,
  user_id uuid NOT NULL,
  page text NOT NULL,
  level text NOT NULL,
  starts date DEFAULT CURRENT_DATE NOT NULL,
  ends date NOT NULL,
  reason text DEFAULT ''::text NOT NULL,
  granted_by uuid DEFAULT auth.uid(),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT perm_grants_pkey PRIMARY KEY (id),
  CONSTRAINT perm_grants_check CHECK ((ends >= starts)),
  CONSTRAINT perm_grants_level_check CHECK ((level = ANY (ARRAY['view'::text, 'edit'::text, 'approve'::text, 'full'::text]))),
  CONSTRAINT perm_grants_page_check CHECK ((page = ANY (ARRAY['overview'::text, 'people'::text, 'fleet'::text, 'ops'::text, 'licenses'::text, 'approvals'::text, 'finance'::text, 'attendance'::text, 'reports'::text, 'alerts'::text, 'portal'::text, 'users'::text, 'settings'::text])))
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  username text,
  name text DEFAULT ''::text,
  email text DEFAULT ''::text,
  role text,
  status text DEFAULT 'active'::text,
  emp_id text DEFAULT ''::text,
  must_change boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['ceo'::text, 'hr_manager'::text, 'hr_officer'::text, 'gov_relations'::text, 'ops_manager'::text, 'ops_supervisor'::text, 'fleet_manager'::text, 'fleet_supervisor'::text, 'finance_manager'::text, 'accountant'::text, 'cashier'::text, 'employee'::text, 'courier'::text, 'technician'::text]))),
  CONSTRAINT profiles_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))
);

CREATE TABLE public.push_subscriptions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  status text DEFAULT 'active'::text NOT NULL,
  fail_count integer DEFAULT 0 NOT NULL,
  last_error text,
  last_success_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id),
  CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint),
  CONSTRAINT push_subscriptions_auth_check CHECK (((char_length(auth) >= 16) AND (char_length(auth) <= 30))),
  CONSTRAINT push_subscriptions_endpoint_check CHECK (((endpoint ~ '^https://'::text) AND (char_length(endpoint) <= 1000))),
  CONSTRAINT push_subscriptions_p256dh_check CHECK (((char_length(p256dh) >= 80) AND (char_length(p256dh) <= 100))),
  CONSTRAINT push_subscriptions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'expired'::text]))),
  CONSTRAINT push_subscriptions_user_agent_check CHECK ((char_length(user_agent) <= 300))
);

CREATE TABLE public.requests (
  id text NOT NULL,
  emp_id text DEFAULT ''::text,
  data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  created_by uuid,
  CONSTRAINT requests_pkey PRIMARY KEY (id)
);

CREATE TABLE public.settings (
  key text NOT NULL,
  value jsonb DEFAULT 'null'::jsonb,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT settings_pkey PRIMARY KEY (key)
);

CREATE TABLE public.shift_events (
  id bigint DEFAULT nextval('shift_events_id_seq'::regclass) NOT NULL,
  shift_id uuid NOT NULL,
  user_id uuid NOT NULL,
  emp_id text DEFAULT ''::text NOT NULL,
  kind text NOT NULL,
  at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT shift_events_pkey PRIMARY KEY (id),
  CONSTRAINT shift_events_kind_check CHECK ((kind = ANY (ARRAY['loc_off'::text, 'loc_on'::text])))
);

CREATE TABLE public.shift_photos (
  id bigint DEFAULT nextval('shift_photos_id_seq'::regclass) NOT NULL,
  shift_id uuid NOT NULL,
  user_id uuid NOT NULL,
  emp_id text NOT NULL,
  vehicle_id text NOT NULL,
  kind text NOT NULL,
  side text NOT NULL,
  path text NOT NULL,
  taken_at timestamp with time zone NOT NULL,
  lat double precision,
  lng double precision,
  acc integer,
  bytes integer,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  removed_at timestamp with time zone,
  CONSTRAINT shift_photos_pkey PRIMARY KEY (id),
  CONSTRAINT shift_photos_path_key UNIQUE (path),
  CONSTRAINT shift_photos_kind_check CHECK ((kind = ANY (ARRAY['start'::text, 'end'::text]))),
  CONSTRAINT shift_photos_side_check CHECK ((side = ANY (ARRAY['front'::text, 'right'::text, 'back'::text, 'left'::text])))
);

CREATE TABLE public.shifts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  emp_id text NOT NULL,
  vehicle_id text NOT NULL,
  vehicle_label text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'active'::text NOT NULL,
  started_at timestamp with time zone DEFAULT now() NOT NULL,
  ended_at timestamp with time zone,
  start_lat double precision NOT NULL,
  start_lng double precision NOT NULL,
  start_acc integer,
  end_lat double precision,
  end_lng double precision,
  end_acc integer,
  is_test boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  emp_name text DEFAULT ''::text NOT NULL,
  auto_closed boolean DEFAULT false NOT NULL,
  warned_at timestamp with time zone,
  stops_done boolean DEFAULT false NOT NULL,
  track_hash text,
  ack_at timestamp with time zone,
  ack_ver integer,
  photos_state text,
  photos_at timestamp with time zone,
  photos_by text,
  photos_note text,
  CONSTRAINT shifts_pkey PRIMARY KEY (id),
  CONSTRAINT shifts_photos_state_check CHECK ((photos_state = ANY (ARRAY['due'::text, 'late'::text, 'covered'::text, 'waived'::text]))),
  CONSTRAINT shifts_status_check CHECK ((status = ANY (ARRAY['active'::text, 'ended'::text])))
);

CREATE TABLE public.vehicles (
  id text NOT NULL,
  data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT vehicles_pkey PRIMARY KEY (id)
);

CREATE TABLE public.zoho_boxes (
  dept text NOT NULL,
  email text NOT NULL,
  client text DEFAULT 'web'::text NOT NULL,
  account_id text,
  display_name text,
  refresh_token text,
  connected_at timestamp with time zone,
  connected_by uuid,
  connected_name text,
  last_pull timestamp with time zone,
  inbox_folder text,
  refresh_secret_id uuid,
  CONSTRAINT zoho_boxes_pkey PRIMARY KEY (dept),
  CONSTRAINT zoho_boxes_client_check CHECK ((client = ANY (ARRAY['self'::text, 'web'::text]))),
  CONSTRAINT zoho_boxes_dept_check CHECK ((dept = ANY (ARRAY['general'::text, 'exec'::text, 'hr'::text, 'ops'::text, 'fin'::text])))
);

CREATE TABLE public.zoho_oauth_state (
  state text NOT NULL,
  dept text NOT NULL,
  user_id uuid NOT NULL,
  user_name text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT zoho_oauth_state_pkey PRIMARY KEY (state)
);

-- ----------------------------------------------------------------------------
-- 3. Foreign Key Constraints
-- ----------------------------------------------------------------------------
ALTER TABLE ONLY public.att_assign ADD CONSTRAINT att_assign_emp_id_fkey FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.att_assign ADD CONSTRAINT att_assign_ramadan_schedule_id_fkey FOREIGN KEY (ramadan_schedule_id) REFERENCES att_schedules(id);
ALTER TABLE ONLY public.att_assign ADD CONSTRAINT att_assign_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES att_schedules(id);
ALTER TABLE ONLY public.att_emp ADD CONSTRAINT att_emp_emp_id_fkey FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.att_rules ADD CONSTRAINT att_rules_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES att_schedules(id);
ALTER TABLE ONLY public.corr_attachments ADD CONSTRAINT corr_attachments_corr_id_fkey FOREIGN KEY (corr_id) REFERENCES correspondence(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_delegations ADD CONSTRAINT corr_delegations_dept_fkey FOREIGN KEY (dept) REFERENCES corr_depts(code);
ALTER TABLE ONLY public.corr_delegations ADD CONSTRAINT corr_delegations_to_user_fkey FOREIGN KEY (to_user) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_log ADD CONSTRAINT corr_log_corr_id_fkey FOREIGN KEY (corr_id) REFERENCES correspondence(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_mail ADD CONSTRAINT corr_mail_corr_id_fkey FOREIGN KEY (corr_id) REFERENCES correspondence(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_members ADD CONSTRAINT corr_members_dept_fkey FOREIGN KEY (dept) REFERENCES corr_depts(code);
ALTER TABLE ONLY public.corr_members ADD CONSTRAINT corr_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_receipts ADD CONSTRAINT corr_receipts_corr_id_fkey FOREIGN KEY (corr_id) REFERENCES correspondence(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.corr_referrals ADD CONSTRAINT corr_referrals_corr_id_fkey FOREIGN KEY (corr_id) REFERENCES correspondence(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.correspondence ADD CONSTRAINT correspondence_dept_fkey FOREIGN KEY (dept) REFERENCES corr_depts(code);
ALTER TABLE ONLY public.correspondence ADD CONSTRAINT correspondence_prev_id_fkey FOREIGN KEY (prev_id) REFERENCES correspondence(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.correspondence ADD CONSTRAINT correspondence_reply_to_fkey FOREIGN KEY (reply_to) REFERENCES correspondence(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.notification_recipients ADD CONSTRAINT notification_recipients_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notification_recipients ADD CONSTRAINT notification_recipients_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.perm_grants ADD CONSTRAINT perm_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.push_subscriptions ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.shift_events ADD CONSTRAINT shift_events_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.shift_photos ADD CONSTRAINT shift_photos_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.shifts ADD CONSTRAINT shifts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 4. Indexes (excluding PK/UNIQUE constraint backing indexes)
-- ----------------------------------------------------------------------------
CREATE INDEX accidents_emp_id_idx ON public.accidents USING btree (emp_id);
CREATE INDEX att_adjust_emp_idx ON public.att_adjust USING btree (emp_id, d);
CREATE INDEX att_assign_emp_idx ON public.att_assign USING btree (emp_id, valid_from DESC, id DESC);
CREATE INDEX att_assign_ramadan_sched_idx ON public.att_assign USING btree (ramadan_schedule_id);
CREATE INDEX att_assign_schedule_idx ON public.att_assign USING btree (schedule_id);
CREATE INDEX att_days_d_idx ON public.att_days USING btree (d);
CREATE INDEX att_punch_emp_idx ON public.att_punches USING btree (emp_id, work_date, at);
CREATE UNIQUE INDEX att_punch_idem_idx ON public.att_punches USING btree (user_id, idem) WHERE (idem IS NOT NULL);
CREATE INDEX audit_log_at ON public.audit_log USING btree (at DESC);
CREATE INDEX corr_att_idx ON public.corr_attachments USING btree (corr_id);
CREATE INDEX corr_delegations_dept_idx ON public.corr_delegations USING btree (dept);
CREATE INDEX corr_delegations_to_user_idx ON public.corr_delegations USING btree (to_user);
CREATE INDEX corr_inbox_recv ON public.corr_inbox USING btree (received_at DESC);
CREATE INDEX corr_log_idx ON public.corr_log USING btree (corr_id, at);
CREATE INDEX corr_mail_corr ON public.corr_mail USING btree (corr_id);
CREATE INDEX corr_members_user_idx ON public.corr_members USING btree (user_id);
CREATE INDEX corr_ref_corr_idx ON public.corr_referrals USING btree (corr_id);
CREATE INDEX corr_ref_to_idx ON public.corr_referrals USING btree (to_user);
CREATE INDEX corr_dept_idx ON public.correspondence USING btree (dept, created_at DESC);
CREATE UNIQUE INDEX corr_number_idx ON public.correspondence USING btree (number, version) WHERE (number IS NOT NULL);
CREATE INDEX corr_reply_idx ON public.correspondence USING btree (reply_to);
CREATE INDEX correspondence_prev_idx ON public.correspondence USING btree (prev_id);
CREATE INDEX emp_mail_pending ON public.emp_mail USING btree (status, created_at);
CREATE INDEX employees_rider_idx ON public.employees USING btree (btrim((data ->> 'rider'::text))) WHERE (NULLIF(btrim((data ->> 'rider'::text)), ''::text) IS NOT NULL);
CREATE INDEX employees_vehicle_id_idx ON public.employees USING btree (((data ->> 'vehicleId'::text))) WHERE (NULLIF((data ->> 'vehicleId'::text), ''::text) IS NOT NULL);
CREATE INDEX file_links_tbl_row_idx ON public.file_links USING btree (tbl, row_id);
CREATE INDEX fin_events_period ON public.fin_events USING btree (period);
CREATE INDEX hs_reports_date ON public.hs_reports USING btree (rep_date);
CREATE INDEX hs_reports_rider ON public.hs_reports USING btree (rider_id, rep_date);
CREATE INDEX loc_alerts_shift_idx ON public.loc_alerts USING btree (shift_id, sent_at DESC);
CREATE INDEX loc_stops_d ON public.loc_stops USING btree (d);
CREATE INDEX location_log_at ON public.location_log USING btree (at);
CREATE INDEX location_log_shift ON public.location_log USING btree (shift_id, at);
CREATE INDEX location_log_user_at ON public.location_log USING btree (user_id, at DESC);
CREATE INDEX login_attempts_idx ON public.login_attempts USING btree (lower(username), at);
CREATE INDEX login_attempts_ip_idx ON public.login_attempts USING btree (ip, at);
CREATE INDEX maint_emp_id_idx ON public.maint USING btree (emp_id);
CREATE INDEX maint_status_idx ON public.maint USING btree (((data ->> 'status'::text)));
CREATE INDEX maint_updated_at_idx ON public.maint USING btree (updated_at DESC);
CREATE INDEX maint_vehicle_id_idx ON public.maint USING btree (((data ->> 'vehicleId'::text)));
CREATE INDEX notification_recipients_user_idx ON public.notification_recipients USING btree (user_id, created_at DESC);
CREATE INDEX notifications_created_idx ON public.notifications USING btree (created_at DESC);
CREATE INDEX notifications_sender_idx ON public.notifications USING btree (sender_id, created_at DESC);
CREATE INDEX perm_grants_user_idx ON public.perm_grants USING btree (user_id);
CREATE UNIQUE INDEX profiles_emp_unique ON public.profiles USING btree (emp_id) WHERE (COALESCE(emp_id, ''::text) <> ''::text);
CREATE UNIQUE INDEX profiles_username_key ON public.profiles USING btree (lower(username));
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id) WHERE (status = 'active'::text);
CREATE INDEX requests_created_by_idx ON public.requests USING btree (created_by);
CREATE INDEX requests_emp_id_idx ON public.requests USING btree (emp_id);
CREATE INDEX requests_type_status_idx ON public.requests USING btree (((data ->> 'type'::text)), ((data ->> 'status'::text)));
CREATE INDEX requests_updated_at_idx ON public.requests USING btree (updated_at DESC);
CREATE INDEX shift_events_at ON public.shift_events USING btree (at DESC);
CREATE INDEX shift_events_shift ON public.shift_events USING btree (shift_id, at);
CREATE INDEX shift_photos_emp_idx ON public.shift_photos USING btree (emp_id, taken_at DESC);
CREATE UNIQUE INDEX shift_photos_one_side ON public.shift_photos USING btree (shift_id, kind, side);
CREATE INDEX shifts_emp_idx ON public.shifts USING btree (emp_id, started_at DESC);
CREATE UNIQUE INDEX shifts_one_active ON public.shifts USING btree (user_id) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX shifts_one_active_vehicle ON public.shifts USING btree (vehicle_id) WHERE (status = 'active'::text);
CREATE INDEX shifts_photos_due_idx ON public.shifts USING btree (user_id) WHERE (photos_state = 'due'::text);
CREATE INDEX shifts_started_idx ON public.shifts USING btree (started_at DESC);
CREATE INDEX shifts_track_hash ON public.shifts USING btree (track_hash) WHERE (track_hash IS NOT NULL);
CREATE INDEX shifts_vehicle_idx ON public.shifts USING btree (vehicle_id, started_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Database Functions (263 functions in public schema)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._shift_photo_rows(p jsonb, p_kind text, p_shift uuid, p_emp text, p_vehicle text)
 RETURNS SETOF shift_photos
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); x jsonb; o record; n int := 0; r public.shift_photos;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 4 then raise exception 'four photos required' using errcode = '22023'; end if;
  if (select count(distinct x2->>'side') from jsonb_array_elements(p) x2 where x2->>'side' in ('front', 'right', 'back', 'left')) <> 4 then
    raise exception 'four photos required' using errcode = '22023';
  end if;
  for x in select * from jsonb_array_elements(p) loop
    if split_part(coalesce(x->>'path', ''), '/', 1) <> p_emp then raise exception 'bad photo path' using errcode = '42501'; end if;
    select ob.created_at, coalesce((ob.metadata->>'size')::int, 0) as bytes into o
      from storage.objects ob
     where ob.bucket_id = 'shift-photos' and ob.name = x->>'path' and ob.owner_id = me::text and ob.created_at > now() - interval '3 hours';
    if not found then raise exception 'photo not uploaded' using errcode = '22023'; end if;
    r := null;
    r.shift_id := p_shift; r.user_id := me; r.emp_id := p_emp; r.vehicle_id := p_vehicle; r.kind := p_kind;
    r.side := x->>'side'; r.path := x->>'path';
    r.taken_at := least(now(), greatest(o.created_at - interval '3 hours', coalesce(nullif(x->>'at', '')::timestamptz, o.created_at)));
    r.lat := case when jsonb_typeof(x->'lat') = 'number' and (x->>'lat')::float8 between -90 and 90 then (x->>'lat')::float8 end;
    r.lng := case when jsonb_typeof(x->'lng') = 'number' and (x->>'lng')::float8 between -180 and 180 then (x->>'lng')::float8 end;
    r.acc := case when jsonb_typeof(x->'acc') = 'number' and (x->>'acc')::float8 between 0 and 100000 then round((x->>'acc')::float8)::int end;
    r.bytes := o.bytes; r.created_at := now();
    return next r;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_arrived(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents := public.acc_take(p_id, array['enroute']); me jsonb := public.fleet_me(); d jsonb;
begin
  d := public.fleet_ev(a.data || jsonb_build_object('stage', 'arrived', 'arrivedAt', now()), 'arrived');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.acc_notify(public.acc_reporter(d), d, 'وصل الفنيّ',
    'وصل الفنيّ ' || (me->>'name') || ' إلى موقع الحادث ' || p_id || ' وبدأ المعاينة.',
    'The technician has arrived', 'Technician ' || (me->>'name') || ' has reached the accident ' || p_id || ' and started the inspection.');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_company_docs()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.can_do('people', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select value from public.settings where key = 'company_docs');
end $function$;

CREATE OR REPLACE FUNCTION public.acc_docs_ok(p_docs jsonb, p_folder text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select not exists (
    select 1 from jsonb_each(coalesce(p_docs, '{}'::jsonb)) e
    where not public.acc_files_ok(e.value, p_folder)
  )
$function$;

CREATE OR REPLACE FUNCTION public.acc_enroute(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents := public.acc_take(p_id, array['new','enroute']); me jsonb := public.fleet_me(); d jsonb;
begin
  d := public.fleet_ev(a.data || jsonb_build_object('stage', 'enroute', 'enrouteAt', now(), 'tech', me), 'enroute');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.acc_notify(public.acc_reporter(d), d, 'الفنيّ في طريقه إليك',
    'توجّه الفنيّ ' || (me->>'name') || ' إلى موقع الحادث ' || p_id || '. ابقَ في مكان آمن بالقرب من المركبة.',
    'The technician is on the way',
    'Technician ' || (me->>'name') || ' is heading to the accident ' || p_id || '. Please wait somewhere safe near the vehicle.');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_files_ok(p_files jsonb, p_folder text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare i int;
begin
  if p_files is null then return true; end if;
  if jsonb_typeof(p_files) <> 'array' then return false; end if;
  if jsonb_array_length(p_files) > 20 then return false; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from p_folder then return false; end if;
  end loop;
  return public.jsonb_paths_ok(p_files, '{}'::jsonb);
end
$function$;

CREATE OR REPLACE FUNCTION public.acc_finance(p_id text, p_amount numeric, p_ref text, p_date date, p_files jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents := public.acc_office_take(p_id, 'finance', 'finance'); me jsonb := public.fleet_me(); d jsonb;
begin
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'amount required' using errcode = '22023'; end if;
  if not public.acc_files_ok(coalesce(p_files, '[]'), public.acc_office_folder()) then raise exception 'bad file' using errcode = '42501'; end if;
  d := a.data || jsonb_build_object('fin', jsonb_build_object('amount', p_amount, 'ref', left(btrim(coalesce(p_ref, '')), 60), 'date', coalesce(p_date, public.fleet_today()),
          'files', coalesce(p_files, '[]'::jsonb), 'at', now(), 'by', me->>'name'),
        'stage', 'closed', 'status', 'closed', 'closed', public.fleet_today(), 'outcome', 'compensated');
  d := public.fleet_ev(d, 'compensated');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (استُلم التعويض)');
  perform public.acc_notify(public.fleet_managers() || public.acc_users('people', 'edit'), d, 'استُلم تعويض الحادث ' || p_id,
    'سجّلت المالية تعويض الحادث ' || p_id || ' وأُغلق الملف.', 'Compensation received for accident ' || p_id, 'Finance recorded the compensation for accident ' || p_id || ' and closed the file.');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_fleet(p_id text, p_docs jsonb, p_report_type text, p_report_no text, p_estimate numeric, p_fault integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents := public.acc_office_take(p_id, 'fleet', 'fleet'); me jsonb := public.fleet_me(); d jsonb; closed boolean;
begin
  if not public.acc_has_docs(p_docs, array['registration','license','report','estimate']) then raise exception 'documents required' using errcode = '22023'; end if;
  if not public.acc_docs_ok(p_docs, public.acc_office_folder()) then raise exception 'bad file' using errcode = '42501'; end if;
  if p_report_type not in ('najm','traffic') then raise exception 'report type required' using errcode = '22023'; end if;
  if p_fault not in (0, 25, 50, 75, 100) then raise exception 'fault share required' using errcode = '22023'; end if;
  if p_estimate is not null and (p_estimate < 0 or p_estimate > 10000000) then raise exception 'bad amount' using errcode = '22023'; end if;
  closed := p_fault = 100;
  d := a.data || jsonb_build_object('fleet', jsonb_build_object('docs', p_docs, 'reportType', p_report_type, 'reportNo', left(btrim(coalesce(p_report_no, '')), 40),
          'estimate', p_estimate, 'fault', p_fault, 'at', now(), 'by', me->>'name'),
        'stage', case when closed then 'closed' else 'hr' end);
  if closed then d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today(), 'outcome', 'company_fault'); end if;
  d := public.fleet_ev(d, case when closed then 'closed' else 'fleet_done' end, jsonb_build_object('fault', p_fault));
  update public.accidents set data = d, updated_at = now() where id = p_id;
  if closed then
    perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (الخطأ 100% على سائق الشركة)');
    perform public.acc_notify(public.acc_reporter(d), d, 'أُغلق ملف الحادث ' || p_id, 'أُغلق ملف الحادث ' || p_id || '.', 'Accident ' || p_id || ' closed', 'The file of accident ' || p_id || ' was closed.');
  else
    perform public.acc_notify(public.acc_users('people', 'edit'), d, 'مطالبة حادث بانتظار الموارد البشرية ' || p_id,
      'أكمل الأسطول أوراق الحادث ' || p_id || ' (نسبة خطأ سائق الشركة ' || p_fault || '%). المطلوب: السجل التجاري والشهادة الضريبية وخطاب الآيبان والعنوان الوطني، ثم تأكيد رفع المطالبة.',
      'Accident claim waiting for HR ' || p_id,
      'The fleet completed the papers of accident ' || p_id || ' (company driver at fault ' || p_fault || '%). Needed: commercial registration, VAT certificate, IBAN letter, national address, then confirm the claim.');
  end if;
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_has_docs(p_docs jsonb, p_keys text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select p_docs is not null and jsonb_typeof(p_docs) = 'object'
     and not exists (select 1 from unnest(p_keys) k where jsonb_typeof(p_docs->k) is distinct from 'array' or jsonb_array_length(p_docs->k) = 0) $function$;

CREATE OR REPLACE FUNCTION public.acc_hr(p_id text, p_docs jsonb, p_claim_no text, p_insurer text, p_compensation boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a public.accidents := public.acc_office_take(p_id, 'people', 'hr');
  me jsonb := public.fleet_me();
  d jsonb;
  comp boolean := coalesce(p_compensation, true);
  v_saved jsonb := coalesce((select value->'docs' from public.settings where key = 'company_docs'), '{}'::jsonb);
  v_folder text := public.acc_office_folder();
  v_rec record;
  i int;
  v_seg text;
begin
  if not public.acc_has_docs(p_docs, array['cr','vat','iban','address']) then
    raise exception 'documents required' using errcode = '22023';
  end if;
  for v_rec in select key, value from jsonb_each(coalesce(p_docs, '{}'::jsonb)) loop
    if jsonb_typeof(v_rec.value) <> 'array' or jsonb_array_length(v_rec.value) > 10 then
      raise exception 'bad file' using errcode = '42501';
    end if;
    for i in 0 .. jsonb_array_length(v_rec.value) - 1 loop
      v_seg := split_part(coalesce(v_rec.value->i->>'path', ''), '/', 1);
      if v_seg is distinct from v_folder and v_seg is distinct from 'staff' then
        raise exception 'bad file' using errcode = '42501';
      end if;
    end loop;
  end loop;
  if not public.jsonb_paths_ok(p_docs, v_saved) then
    raise exception 'bad file' using errcode = '42501';
  end if;

  d := a.data || jsonb_build_object(
        'hr', jsonb_build_object(
          'docs', p_docs,
          'claimNo', left(btrim(coalesce(p_claim_no, '')), 60),
          'insurer', left(btrim(coalesce(p_insurer, '')), 80),
          'compensation', comp,
          'at', now(),
          'by', me->>'name'
        ),
        'stage', case when comp then 'finance' else 'closed' end
      );
  if not comp then
    d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today(), 'outcome', 'no_compensation');
  end if;
  d := public.fleet_ev(d, case when comp then 'claimed' else 'closed' end);
  update public.accidents set data = d, updated_at = now() where id = p_id;
  insert into public.settings (key, value)
  values ('company_docs', jsonb_build_object('docs', p_docs, 'at', now(), 'by', me->>'name'))
  on conflict (key) do update set value = excluded.value;

  if comp then
    perform public.acc_notify(public.acc_users('finance', 'edit'), d, 'تعويض حادث بانتظار المالية ' || p_id,
      'رفعت الموارد البشرية مطالبة الحادث ' || p_id || coalesce(' (رقم المطالبة ' || nullif(btrim(p_claim_no), '') || ')', '') || '. سجّل مبلغ التعويض عند استلامه لإغلاق الملف.',
      'Accident compensation waiting for finance ' || p_id,
      'HR filed the claim for accident ' || p_id || coalesce(' (claim ' || nullif(btrim(p_claim_no), '') || ')', '') || '. Record the compensation when it arrives to close the file.');
  else
    perform public.fleet_vlog(d->>'vehicleId', 'أُغلق ملف الحادث ' || p_id || ' (بلا تعويض)');
    perform public.acc_notify(public.acc_reporter(d), d, 'أُغلق ملف الحادث ' || p_id, 'أُغلق ملف الحادث ' || p_id || '.', 'Accident ' || p_id || ' closed', 'The file of accident ' || p_id || ' was closed.');
  end if;
  return d;
end
$function$;

CREATE OR REPLACE FUNCTION public.acc_next_id()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select 'A-' || lpad((coalesce(max(nullif(regexp_replace(id, '\D', '', 'g'), '')::int), 0) + 1)::text, 3, '0') from public.accidents $function$;

CREATE OR REPLACE FUNCTION public.acc_notify(p_users uuid[], d jsonb, ar_t text, ar_b text, en_t text, en_b text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.notify_users(p_users, 'maint_update', ar_t, ar_b, en_t, en_b, jsonb_build_object('ref', d->>'id', 'ref_kind', 'accident'));
end $function$;

CREATE OR REPLACE FUNCTION public.acc_office_folder()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.is_staff() then 'staff' else coalesce(public.app_emp(), '-') end $function$;

CREATE OR REPLACE FUNCTION public.acc_office_take(p_id text, p_page text, p_stage text)
 RETURNS accidents
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents;
begin
  if not public.can_do(p_page, 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.accidents where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if coalesce(a.data->>'stage', '') <> p_stage then raise exception 'wrong step' using errcode = '22023'; end if;
  return a;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_reporter(d jsonb)
 RETURNS uuid[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case when coalesce(d->>'byUser', '') ~ '^[0-9a-f-]{36}$' then array[(d->>'byUser')::uuid] else '{}'::uuid[] end $function$;

CREATE OR REPLACE FUNCTION public.acc_take(p_id text, p_stages text[])
 RETURNS accidents
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.accidents where id = p_id for update;
  if a.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if coalesce(a.data->>'stage', '') <> all (p_stages) then raise exception 'wrong step' using errcode = '22023'; end if;
  if a.data->'tech'->>'uid' is not null and a.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  return a;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_triage(p_id text, p_corrected text, p_drivable boolean, p_tow boolean, p_notes text, p_photos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.accidents := public.acc_take(p_id, array['arrived']); me jsonb := public.fleet_me(); d jsonb;
begin
  if btrim(coalesce(p_corrected, '')) = '' then raise exception 'description required' using errcode = '22023'; end if;
  if btrim(coalesce(p_notes, '')) = '' then raise exception 'notes required' using errcode = '22023'; end if;
  if not public.acc_files_ok(coalesce(p_photos, '[]'), me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  d := a.data || jsonb_build_object('stage', 'fleet', 'tri', jsonb_build_object(
      'corrected', left(btrim(p_corrected), 1500), 'drivable', coalesce(p_drivable, true), 'tow', coalesce(p_tow, false),
      'notes', left(btrim(p_notes), 1000), 'photos', coalesce(p_photos, '[]'::jsonb), 'at', now(), 'by', me->>'name'));
  d := public.fleet_ev(d, 'referred');
  update public.accidents set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'معاينة الفني للحادث ' || p_id || ': ' || case when coalesce(p_tow, false) then 'تحتاج إلى سحب' when coalesce(p_drivable, true) then 'صالحة للسير' else 'غير صالحة للسير' end,
    case when coalesce(p_tow, false) or not coalesce(p_drivable, true) then 'maintenance' end);
  perform public.acc_notify(public.acc_reporter(d), d, 'وصف الحادث جاهز',
    'راجع الفنيّ وصف الحادث ' || p_id || ' واعتمده. افتح البلاغ واعرض الوصف على المرور أو نجم.',
    'The accident description is ready', 'The technician reviewed and approved the description of accident ' || p_id || '. Open the report and show it to the traffic police or Najm.');
  perform public.acc_notify(public.fleet_managers() || public.acc_users('fleet', 'edit') || public.acc_users('people', 'edit'), d,
    'حادث محال إليكم ' || p_id,
    'أحال الفنيّ ' || (me->>'name') || ' الحادث ' || p_id || ' (المركبة ' || coalesce(nullif(d->>'plate', ''), '—') || '). المطلوب الآن من الأسطول: الاستمارة والرخصة وتقرير الحادث وتقدير المركبة ونسبة الخطأ.',
    'Accident referred to you ' || p_id,
    'Technician ' || (me->>'name') || ' referred accident ' || p_id || ' (vehicle ' || coalesce(nullif(d->>'plate', ''), '—') || '). Next, the fleet: registration, licence, accident report, repair estimate and fault share.');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.acc_users(p_page text, p_lvl text)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(p.id), '{}') from public.profiles p
  where p.status = 'active' and public.lv_rank(((select value from public.settings where key = 'perms') -> p.role) ->> p_page) >= public.lv_rank(p_lvl) $function$;

CREATE OR REPLACE FUNCTION public.admin_revoke_user_sessions(p_user uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'auth', 'public'
AS $function$
declare n int := 0;
begin
  if p_user is null then return 0; end if;
  update auth.refresh_tokens set revoked = true where user_id = p_user::text and not coalesce(revoked, false);
  delete from auth.sessions where user_id = p_user;
  get diagnostics n = row_count;
  return n;
end
$function$;

CREATE OR REPLACE FUNCTION public.android_signing_keys()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
  select jsonb_build_object(
    'ks', (select decrypted_secret from vault.decrypted_secrets where name = 'android_keystore_b64'),
    'pass', (select decrypted_secret from vault.decrypted_secrets where name = 'android_keystore_pass'));
$function$;

CREATE OR REPLACE FUNCTION public.app_emp()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select nullif(p.emp_id, '')
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active'
    and not p.must_change
    and (
      nullif(auth.jwt() ->> 'session_id', '') is null
      or (
        (auth.jwt() ->> 'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1
          from auth.sessions s
          where s.id = (auth.jwt() ->> 'session_id')::uuid
            and s.user_id = auth.uid()
            and (s.not_after is null or s.not_after > now())
        )
      )
    )
$function$;

CREATE OR REPLACE FUNCTION public.app_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active'
    and not p.must_change
    and (
      nullif(auth.jwt() ->> 'session_id', '') is null
      or (
        (auth.jwt() ->> 'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and exists (
          select 1
          from auth.sessions s
          where s.id = (auth.jwt() ->> 'session_id')::uuid
            and s.user_id = auth.uid()
            and (s.not_after is null or s.not_after > now())
        )
      )
    )
$function$;

CREATE OR REPLACE FUNCTION public.att_adjust_add(p_emp text, p_d date, p_kind text, p_value jsonb, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bf public.att_days; ad public.att_adjust; t timestamptz; dy public.att_days;
begin
  if not public.att_lvl('edit') then perform public.att_deny(); end if;
  if p_emp = public.att_my_emp() and public.app_role() <> 'ceo' then perform public.att_deny('own record'); end if;
  if not exists (select 1 from public.employees where id = p_emp) or not public.att_tracked(p_emp) then perform public.att_bad('employee'); end if;
  if p_d is null or p_d > public.att_today() or p_d < public.att_today() - 400 then perform public.att_bad('date'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 or length(p_reason) > 500 then perform public.att_bad('reason'); end if;
  if p_kind in ('set_in', 'set_out') then
    begin t := (p_value->>'at')::timestamptz; exception when others then perform public.att_bad('time'); end;
    if t is null or t < (p_d::timestamp at time zone 'Asia/Riyadh') - interval '12 hours' or t > (p_d::timestamp at time zone 'Asia/Riyadh') + interval '36 hours' or t > now() then perform public.att_bad('time'); end if;
    p_value := jsonb_build_object('at', t);
  elsif p_kind = 'status' then
    if coalesce(p_value->>'status', '') not in ('absent', 'excused', 'mission', 'clear') then perform public.att_bad('status'); end if;
    p_value := jsonb_build_object('status', p_value->>'status');
  else perform public.att_bad('kind');
  end if;
  bf := public.att_compute(p_emp, p_d);
  insert into public.att_adjust (emp_id, d, kind, value, before, reason, source, by_user, by_name)
  values (p_emp, p_d, p_kind, p_value, to_jsonb(bf), btrim(p_reason), 'hr', auth.uid(), coalesce(public.att_name(), '')) returning * into ad;
  dy := public.att_compute(p_emp, p_d);
  perform public.att_log('adjust', p_emp, p_d, jsonb_build_object('id', ad.id, 'kind', p_kind, 'value', p_value, 'reason', btrim(p_reason), 'before', to_jsonb(bf), 'after', to_jsonb(dy)));
  return jsonb_build_object('adjust', to_jsonb(ad), 'day', to_jsonb(dy));
end $function$;

CREATE OR REPLACE FUNCTION public.att_adjust_void(p_id bigint, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.att_adjust; ad public.att_adjust; dy public.att_days;
begin
  if not public.att_lvl('edit') then perform public.att_deny(); end if;
  select * into a from public.att_adjust where id = p_id and kind <> 'void';
  if a.id is null then perform public.att_bad('not found'); end if;
  if a.emp_id = public.att_my_emp() and public.app_role() <> 'ceo' then perform public.att_deny('own record'); end if;
  if exists (select 1 from public.att_adjust v where v.kind = 'void' and (v.value->>'id')::bigint = p_id) then perform public.att_bad('already'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 or length(p_reason) > 500 then perform public.att_bad('reason'); end if;
  insert into public.att_adjust (emp_id, d, kind, value, before, reason, source, by_user, by_name)
  values (a.emp_id, a.d, 'void', jsonb_build_object('id', p_id), (select to_jsonb(x) from public.att_days x where x.emp_id = a.emp_id and x.d = a.d), btrim(p_reason), 'hr', auth.uid(), coalesce(public.att_name(), ''))
  returning * into ad;
  dy := public.att_compute(a.emp_id, a.d);
  perform public.att_log('void', a.emp_id, a.d, jsonb_build_object('id', ad.id, 'voids', p_id, 'reason', btrim(p_reason), 'after', to_jsonb(dy)));
  return jsonb_build_object('adjust', to_jsonb(ad), 'day', to_jsonb(dy));
end $function$;

CREATE OR REPLACE FUNCTION public.att_assign_set(p_emp text, p_schedule integer, p_ramadan integer, p_from date, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.att_assign; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if not exists (select 1 from public.employees where id = p_emp) then perform public.att_bad('employee'); end if;
  if not exists (select 1 from public.att_schedules where id = p_schedule and active) or (p_ramadan is not null and not exists (select 1 from public.att_schedules where id = p_ramadan)) then perform public.att_bad('schedule'); end if;
  if p_from is null or p_from < public.att_today() - 92 then perform public.att_bad('date'); end if;
  old := (select to_jsonb(x) from public.att_assign x where x.emp_id = p_emp and x.valid_from <= p_from order by x.valid_from desc, x.id desc limit 1);
  insert into public.att_assign (emp_id, schedule_id, ramadan_schedule_id, valid_from, reason, created_by)
  values (p_emp, p_schedule, p_ramadan, p_from, left(coalesce(p_reason, ''), 300), auth.uid()) returning * into a;
  perform public.att_log('assign', p_emp, p_from, jsonb_build_object('assign', to_jsonb(a), 'before', old));
  if p_from <= public.att_today() then perform public.att_recompute(p_emp, p_from, public.att_today()); end if;
  return to_jsonb(a);
end $function$;

CREATE OR REPLACE FUNCTION public.att_audit_chain()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare prev text;
begin
  perform pg_advisory_xact_lock(hashtext('att_audit_chain'));
  select hash into prev from public.att_audit order by id desc limit 1;
  new.prev_hash := prev;
  new.hash := public.att_hash(prev, new.at, new.actor, new.action, new.emp_id, new.d, new.data);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.att_audit_check()
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x record; prev text;
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  for x in select * from public.att_audit order by id loop
    if x.prev_hash is distinct from prev or x.hash is distinct from public.att_hash(prev, x.at, x.actor, x.action, x.emp_id, x.d, x.data) then return x.id; end if;
    prev := x.hash;
  end loop;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.att_audit_list(p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'actor_name', a.actor_name, 'action', a.action, 'emp_id', a.emp_id,
      'emp_name', (select e.data->>'name' from public.employees e where e.id = a.emp_id), 'd', a.d, 'reason', a.data->>'reason', 'kind', a.data->>'kind',
      'value', a.data->'value', 'key', a.data->>'key') order by a.id desc)
    from (select * from public.att_audit order by id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) a), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.att_autoclose()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x record; r jsonb; s_start timestamptz; s_end timestamptz; k int := 0; cap int; t_out timestamptz; why text; tm text;
begin
  cap := public.att_set_num('max_work_min', 480);
  for x in select distinct on (emp_id) * from public.att_punches where work_date >= public.att_today() - 2 order by emp_id, at desc, id desc loop
    continue when x.kind <> 'in' or not public.att_tracked(x.emp_id);
    r := public.att_rule(x.emp_id, x.work_date);
    s_end := null;
    if r is not null and coalesce((r->>'work')::boolean, false) and public.att_hhmm(r->>'start') and public.att_hhmm(r->>'end') then
      s_start := (x.work_date + (r->>'start')::time) at time zone 'Asia/Riyadh';
      s_end := (x.work_date + (r->>'end')::time) at time zone 'Asia/Riyadh';
      if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
    end if;
    t_out := x.at + make_interval(mins => greatest(0, cap - public.att_closed_min(x.emp_id, x.work_date, x.at)));
    why := 'max_hours';
    if s_end is not null and x.at < s_end and s_end > t_out then t_out := s_end; why := 'schedule'; end if;
    continue when now() < t_out;
    insert into public.att_punches (emp_id, user_id, kind, at, work_date, loc, device, auto)
    values (x.emp_id, x.user_id, 'out', t_out, x.work_date, 'off', 'auto', true);
    perform public.att_compute(x.emp_id, x.work_date);
    perform public.att_log('auto_out', x.emp_id, x.work_date, jsonb_build_object('at', t_out, 'why', why));
    tm := to_char(t_out at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[x.user_id], 'notice',
      'سُجّل انصرافك تلقائياً',
      case when why = 'schedule'
        then format('انتهى دوامك ولم تسجّل انصرافك، فسجّله النظام تلقائياً الساعة %s.', replace(replace(tm, 'AM', 'ص'), 'PM', 'م'))
        else format('أكملت %s ساعات عمل، فسجّل النظام انصرافك تلقائياً الساعة %s.', cap / 60, replace(replace(tm, 'AM', 'ص'), 'PM', 'م')) end,
      'You were checked out automatically',
      case when why = 'schedule'
        then format('Your working day ended and you did not check out, so the system checked you out at %s.', tm)
        else format('You completed %s working hours, so the system checked you out at %s.', cap / 60, tm) end,
      jsonb_build_object('key', 'att_out:' || x.emp_id || ':' || x.work_date || ':' || extract(epoch from t_out)::bigint));
    k := k + 1;
  end loop;
  return k;
end $function$;

CREATE OR REPLACE FUNCTION public.att_bad(msg text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin raise exception '%', msg using errcode = '22023'; end $function$;

CREATE OR REPLACE FUNCTION public.att_board(p_d date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare res jsonb;
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  if p_d is null or p_d > public.att_today() then perform public.att_bad('date'); end if;
  perform public.att_ensure(null, p_d, p_d);
  select coalesce(jsonb_agg(jsonb_build_object('emp_id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job', 'day', to_jsonb(d))
           order by e.data->>'name'), '[]'::jsonb) into res
    from public.employees e left join public.att_days d on d.emp_id = e.id and d.d = p_d
   where public.att_tracked(e.id);
  return jsonb_build_object('d', p_d, 'rows', res);
end
$function$;

CREATE OR REPLACE FUNCTION public.att_calendar_add(p_kind text, p_name text, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.att_calendar;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if p_kind not in ('holiday', 'ramadan') or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 60 then perform public.att_bad('dates'); end if;
  insert into public.att_calendar (kind, name, d_from, d_to, created_by) values (p_kind, left(coalesce(p_name, ''), 100), p_from, p_to, auth.uid()) returning * into c;
  perform public.att_log('calendar_add', null, p_from, to_jsonb(c));
  if p_from <= public.att_today() then perform public.att_recompute(null, greatest(p_from, public.att_today() - 92), least(p_to, public.att_today())); end if;
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.att_calendar_cancel(p_id integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.att_calendar;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then perform public.att_bad('reason'); end if;
  update public.att_calendar set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(btrim(p_reason), 300) where id = p_id and cancelled_at is null returning * into c;
  if c.id is null then perform public.att_bad('not found'); end if;
  perform public.att_log('calendar_cancel', null, c.d_from, to_jsonb(c));
  if c.d_from <= public.att_today() then perform public.att_recompute(null, greatest(c.d_from, public.att_today() - 92), least(c.d_to, public.att_today())); end if;
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.att_closed_min(p_emp text, p_d date, p_before timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(sum(extract(epoch from o - i) / 60), 0)::int from (
    select at i, (select min(q.at) from public.att_punches q where q.emp_id = p.emp_id and q.work_date = p.work_date and q.kind = 'out' and q.at > p.at) o
      from public.att_punches p where p.emp_id = p_emp and p.work_date = p_d and p.kind = 'in' and p.at < p_before) z
  where o is not null and o <= p_before and o > i
$function$;

CREATE OR REPLACE FUNCTION public.att_compute(p_emp text, p_d date)
 RETURNS att_days
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r jsonb; v_today date := public.att_today(); s_start timestamptz; s_end timestamptz; ins timestamptz[] := '{}'; outs timestamptz[] := '{}'; aut boolean[] := '{}';
  p record; a record; n int; i int; worked int := 0; net int := 0; expd int := 0; late int := 0; early int := 0; ot int := 0;
  v_status text; man text; hol text; lv text; is_open boolean := false; miss boolean := false; adj boolean := false; v_auto boolean := false;
  absent_after int := public.att_set_num('absent_after_min', 60); v_otmin int := public.att_set_num('ot_min', 15); res public.att_days;
  f_in timestamptz; l_out timestamptz;
begin
  r := public.att_rule(p_emp, p_d);
  if r is not null and coalesce((r->>'work')::boolean, false) and public.att_hhmm(r->>'start') and public.att_hhmm(r->>'end') then
    s_start := (p_d + (r->>'start')::time) at time zone 'Asia/Riyadh';
    s_end := (p_d + (r->>'end')::time) at time zone 'Asia/Riyadh';
    if s_end <= s_start then s_end := s_end + interval '1 day'; end if;
  end if;
  for p in select kind, at, auto from public.att_punches where emp_id = p_emp and work_date = p_d order by at, id loop
    if p.kind = 'in' then ins := ins || p.at; outs := outs || null::timestamptz; aut := aut || false;
    else
      n := coalesce(array_length(ins, 1), 0);
      -- the employee's own check-out replaces an automatic one
      if n > 0 and (outs[n] is null or (aut[n] and not p.auto)) then outs[n] := p.at; aut[n] := p.auto; end if;
    end if;
  end loop;
  for a in select x.* from public.att_adjust x where x.emp_id = p_emp and x.d = p_d and x.kind <> 'void'
             and not exists (select 1 from public.att_adjust v where v.kind = 'void' and v.emp_id = p_emp and (v.value->>'id')::bigint = x.id)
           order by case x.kind when 'set_in' then 1 when 'set_out' then 2 else 3 end, x.id loop
    adj := true;
    if a.kind = 'set_in' then
      if coalesce(array_length(ins, 1), 0) > 0 then ins[1] := (a.value->>'at')::timestamptz; else ins := array[(a.value->>'at')::timestamptz]; outs := array[null::timestamptz]; aut := array[false]; end if;
    elsif a.kind = 'set_out' then
      n := coalesce(array_length(ins, 1), 0); if n > 0 then outs[n] := (a.value->>'at')::timestamptz; aut[n] := false; end if;
    elsif a.kind = 'status' then
      man := nullif(a.value->>'status', 'clear');
    end if;
  end loop;
  n := coalesce(array_length(ins, 1), 0);
  for i in 1..n loop
    if outs[i] is not null and outs[i] > ins[i] then worked := worked + (extract(epoch from outs[i] - ins[i]) / 60)::int; end if;
  end loop;
  if n > 0 then f_in := ins[1]; l_out := outs[n]; is_open := outs[n] is null; v_auto := outs[n] is not null and coalesce(aut[n], false); end if;
  net := worked;
  if r is not null and not coalesce((r->>'paid')::boolean, false) and worked >= 300 then net := greatest(0, worked - coalesce((r->>'brk')::int, 0)); end if;
  if s_start is not null then expd := greatest(0, (extract(epoch from s_end - s_start) / 60)::int - case when coalesce((r->>'paid')::boolean, false) then 0 else coalesce((r->>'brk')::int, 0) end); end if;
  hol := public.att_holiday(p_d); lv := public.att_leave(p_emp, p_d);
  if man is not null then v_status := man;
  elsif hol is not null then v_status := 'holiday';
  elsif lv is not null then v_status := 'leave';
  elsif r is null then v_status := case when n > 0 then 'present' else 'unscheduled' end;
  elsif s_start is null then v_status := 'rest';
  elsif n > 0 then v_status := 'present';
  elsif p_d < v_today or now() > s_end + make_interval(mins => absent_after) then v_status := 'absent';
  else v_status := 'pending';
  end if;
  if v_status = 'present' and s_start is not null then
    if f_in > s_start + make_interval(mins => coalesce((r->>'grace')::int, 0)) then late := (extract(epoch from f_in - s_start) / 60)::int; end if;
    if l_out is not null and l_out < s_end - make_interval(mins => coalesce((r->>'early')::int, 0)) then early := (extract(epoch from s_end - l_out) / 60)::int; end if;
    if net - expd >= v_otmin then ot := net - expd; end if;
  elsif v_status in ('holiday', 'rest') or (v_status = 'present' and s_start is null and r is not null) then
    ot := net;
  end if;
  if v_status = 'mission' then net := greatest(net, expd); end if;
  miss := is_open and (p_d < v_today or (s_end is not null and now() > s_end + interval '4 hours'));
  insert into public.att_days as t (emp_id, d, status, sched, first_in, last_out, worked_min, expected_min, late_min, early_min, ot_min, open, missing_out, leave_kind, holiday, adjusted, final, computed_at, auto_out)
  values (p_emp, p_d, v_status, r, f_in, l_out, net, expd, late, early, ot, is_open and not miss, miss, lv, hol, adj, p_d < v_today, now(), v_auto)
  on conflict (emp_id, d) do update set status = excluded.status, sched = excluded.sched, first_in = excluded.first_in, last_out = excluded.last_out,
    worked_min = excluded.worked_min, expected_min = excluded.expected_min, late_min = excluded.late_min, early_min = excluded.early_min,
    ot_min = excluded.ot_min, open = excluded.open, missing_out = excluded.missing_out, leave_kind = excluded.leave_kind, holiday = excluded.holiday,
    adjusted = excluded.adjusted, final = excluded.final, computed_at = excluded.computed_at, auto_out = excluded.auto_out
  returning * into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.att_day(p_emp text, p_d date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_emp text := coalesce(nullif(p_emp, ''), public.att_my_emp()); dy public.att_days;
begin
  if v_emp is null then perform public.att_bad('employee'); end if;
  if not (v_emp = public.att_my_emp() or public.att_lvl('view')) then perform public.att_deny(); end if;
  if p_d is null or p_d > public.att_today() then perform public.att_bad('date'); end if;
  if public.att_tracked(v_emp) then dy := public.att_compute(v_emp, p_d); else select * into dy from public.att_days where emp_id = v_emp and d = p_d; end if;
  return jsonb_build_object('emp', (select jsonb_build_object('id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job') from public.employees e where e.id = v_emp),
    'day', to_jsonb(dy), 'own', v_emp = public.att_my_emp(),
    'punches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at, x.id) from public.att_punches x where x.emp_id = v_emp and x.work_date = p_d), '[]'::jsonb),
    'adjust', coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.att_adjust x where x.emp_id = v_emp and x.d = p_d), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.att_days_ok(p jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare i int; x jsonb;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 7 then return false; end if;
  for i in 0..6 loop
    x := p -> i;
    if jsonb_typeof(x) <> 'object' then return false; end if;
    if coalesce((x->>'work')::boolean, false) and not (public.att_hhmm(x->>'start') and public.att_hhmm(x->>'end') and x->>'start' <> x->>'end') then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $function$;

CREATE OR REPLACE FUNCTION public.att_deny(msg text DEFAULT 'not allowed'::text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin raise exception '%', msg using errcode = '42501'; end $function$;

CREATE OR REPLACE FUNCTION public.att_emp_set(p_emp text, p_ramadan boolean, p_tracked boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x public.att_emp; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if not exists (select 1 from public.employees where id = p_emp) then perform public.att_bad('employee'); end if;
  old := (select to_jsonb(z) from public.att_emp z where z.emp_id = p_emp);
  insert into public.att_emp (emp_id, ramadan, tracked, updated_by) values (p_emp, coalesce(p_ramadan, true), coalesce(p_tracked, true), auth.uid())
  on conflict (emp_id) do update set ramadan = excluded.ramadan, tracked = excluded.tracked, updated_by = excluded.updated_by, updated_at = now()
  returning * into x;
  perform public.att_log('employee_flags', p_emp, null, jsonb_build_object('after', to_jsonb(x), 'before', old));
  return to_jsonb(x);
end $function$;

CREATE OR REPLACE FUNCTION public.att_ensure(p_emp text, p_from date, p_to date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  e text;
  dd date;
  n int := 0;
  top date := least(p_to, public.att_today());
begin
  if p_from is null or top < p_from or top - p_from > 92 then return 0; end if;
  for e in select x.id from public.employees x where (p_emp is null or x.id = p_emp) and public.att_tracked(x.id) loop
    dd := p_from;
    while dd <= top loop
      if not exists (select 1 from public.att_days d where d.emp_id = e and d.d = dd and d.final) then
        perform public.att_compute(e, dd);
        n := n + 1;
      end if;
      dd := dd + 1;
    end loop;
  end loop;
  return n;
end
$function$;

CREATE OR REPLACE FUNCTION public.att_hash(prev text, p_at timestamp with time zone, p_actor uuid, p_action text, p_emp text, p_d date, p_data jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select encode(sha256(convert_to(coalesce(prev, '') || '|' || to_char(extract(epoch from p_at), 'FM9999999999999.999999') || '|' || coalesce(p_actor::text, '') || '|' ||
         p_action || '|' || coalesce(p_emp, '') || '|' || coalesce(to_char(p_d, 'YYYY-MM-DD'), '') || '|' || p_data::text, 'UTF8')), 'hex') $function$;

CREATE OR REPLACE FUNCTION public.att_hhmm(t text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select coalesce(t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', false) $function$;

CREATE OR REPLACE FUNCTION public.att_holiday(p_d date)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(nullif(name, ''), 'holiday') from public.att_calendar where kind = 'holiday' and cancelled_at is null and p_d between d_from and d_to order by id limit 1 $function$;

CREATE OR REPLACE FUNCTION public.att_leave(p_emp text, p_d date)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(nullif(r.data->>'leaveKind', ''), 'leave') from public.requests r
   where (r.emp_id = p_emp or r.data->>'empId' = p_emp) and r.data->>'type' = 'leave' and r.data->>'status' = 'approved'
     and coalesce(r.data->>'fromDate', '') ~ '^\d{4}-\d{2}-\d{2}$' and coalesce(r.data->>'to', '') ~ '^\d{4}-\d{2}-\d{2}$'
     and p_d between (r.data->>'fromDate')::date and (r.data->>'to')::date
   order by r.id limit 1 $function$;

CREATE OR REPLACE FUNCTION public.att_log(p_action text, p_emp text, p_d date, p_data jsonb)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.att_audit (actor, actor_name, action, emp_id, d, data) values (auth.uid(), coalesce(public.att_name(), 'system'), p_action, p_emp, p_d, coalesce(p_data, '{}'::jsonb)) $function$;

CREATE OR REPLACE FUNCTION public.att_lvl(lvl text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() is not null and public.app_role() <> 'courier' and public.can_do('attendance', lvl), false) $function$;

CREATE OR REPLACE FUNCTION public.att_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_emp text := public.att_my_emp(); t date := public.att_today(); dy public.att_days; op public.att_punches; e jsonb;
begin
  if coalesce(public.app_role(), 'courier') = 'courier' then return jsonb_build_object('ok', false); end if;
  if v_emp is not null and public.att_tracked(v_emp) then
    select * into op from public.att_punches where emp_id = v_emp order by at desc, id desc limit 1;
    if op.kind = 'in' and op.work_date < t then perform public.att_compute(v_emp, op.work_date); end if;
    if op.kind = 'in' and op.at <= now() - interval '16 hours' then op := null; end if;
    dy := public.att_compute(v_emp, t);
    select jsonb_build_object('id', x.id, 'name', x.data->>'name', 'job', x.data->>'job', 'dept', x.data->>'dept') into e from public.employees x where x.id = v_emp;
  end if;
  return jsonb_build_object('ok', true, 'emp', e, 'linked', v_emp is not null, 'tracked', v_emp is not null and public.att_tracked(v_emp),
    'today', t, 'day', to_jsonb(dy), 'open', case when op.kind = 'in' then to_jsonb(op) end, 'auto', case when op.kind = 'out' and op.auto and op.at > now() - interval '16 hours' then to_jsonb(op) end, 'rule', case when v_emp is not null then public.att_rule(v_emp, t) end,
    'view', public.att_lvl('view'), 'edit', public.att_lvl('edit'), 'full', public.att_lvl('full'),
    'location', (select value #>> '{}' from public.att_settings where key = 'location'), 'now', now());
end $function$;

CREATE OR REPLACE FUNCTION public.att_month(p_emp text, p_month date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_emp text := coalesce(nullif(p_emp, ''), public.att_my_emp()); m1 date; m2 date;
begin
  if v_emp is null then perform public.att_bad('employee'); end if;
  if not (v_emp = public.att_my_emp() or public.att_lvl('view')) then perform public.att_deny(); end if;
  if p_month is null then perform public.att_bad('date'); end if;
  m1 := date_trunc('month', p_month)::date; m2 := (m1 + interval '1 month')::date - 1;
  if m1 <= public.att_today() and public.att_tracked(v_emp) then perform public.att_ensure(v_emp, m1, m2); end if;
  return jsonb_build_object('emp', v_emp, 'month', m1,
    'days', coalesce((select jsonb_agg(to_jsonb(x) order by x.d) from public.att_days x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb),
    'punches', coalesce((select jsonb_agg(to_jsonb(x) order by x.at, x.id) from public.att_punches x where x.emp_id = v_emp and x.work_date between m1 and m2), '[]'::jsonb),
    'adjust', coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from public.att_adjust x where x.emp_id = v_emp and x.d between m1 and m2), '[]'::jsonb));
end
$function$;

CREATE OR REPLACE FUNCTION public.att_my_emp()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select e.id from public.employees e where e.id = public.app_emp() and coalesce(public.app_role(), 'courier') <> 'courier' $function$;

CREATE OR REPLACE FUNCTION public.att_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(nullif(btrim(name), ''), username, '') from public.profiles where id = auth.uid() $function$;

CREATE OR REPLACE FUNCTION public.att_nightly()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.att_recompute(null, public.att_today() - 2, public.att_today() - 1) $function$;

CREATE OR REPLACE FUNCTION public.att_no_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin raise exception 'attendance records cannot be changed or deleted' using errcode = '42501'; end $function$;

CREATE OR REPLACE FUNCTION public.att_people()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.att_lvl('view') then perform public.att_deny(); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('emp_id', e.id, 'name', e.data->>'name', 'dept', e.data->>'dept', 'job', e.data->>'job',
      'linked', exists (select 1 from public.profiles p where p.emp_id = e.id and p.status = 'active' and p.role <> 'courier'),
      'courier', exists (select 1 from public.profiles p where p.emp_id = e.id and p.role = 'courier'),
      'tracked', coalesce(ae.tracked, true), 'ramadan', coalesce(ae.ramadan, true),
      'assign', (select to_jsonb(a) from public.att_assign a where a.emp_id = e.id and a.valid_from <= public.att_today() order by a.valid_from desc, a.id desc limit 1),
      'next', (select to_jsonb(a) from public.att_assign a where a.emp_id = e.id and a.valid_from > public.att_today() order by a.valid_from, a.id limit 1))
    order by e.data->>'name') from public.employees e left join public.att_emp ae on ae.emp_id = e.id
    where not exists (select 1 from public.profiles p where p.emp_id = e.id and p.role = 'courier')), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.att_punch(p_kind text, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid := auth.uid(); v_emp text := public.att_my_emp(); v_idem text := nullif(left(coalesce(p->>'idem', ''), 64), '');
  lastp public.att_punches; np public.att_punches; wd date := public.att_today(); yr jsonb; ye timestamptz;
  hdr jsonb; v_ip text; v_ua text; v_loc text := 'off'; v_lat double precision; v_lng double precision; v_acc int; v_client timestamptz; locmode text;
  v_day public.att_days;
begin
  if me is null or coalesce(public.app_role(), 'courier') = 'courier' then perform public.att_deny(); end if;
  if v_emp is null then perform public.att_bad('no_employee'); end if;
  if not public.att_tracked(v_emp) then perform public.att_bad('not_tracked'); end if;
  if p_kind not in ('in', 'out') then perform public.att_bad('kind'); end if;
  perform pg_advisory_xact_lock(hashtext('att:' || v_emp));
  if v_idem is not null then
    select * into np from public.att_punches where user_id = me and idem = v_idem;
    if np.id is not null then
      select * into v_day from public.att_days where emp_id = v_emp and d = np.work_date;
      return jsonb_build_object('punch', to_jsonb(np), 'day', to_jsonb(v_day), 'repeat', true);
    end if;
  end if;
  select * into lastp from public.att_punches where emp_id = v_emp order by at desc, id desc limit 1;
  if p_kind = 'in' and lastp.kind = 'in' and lastp.at > now() - interval '16 hours' then perform public.att_bad('open'); end if;
  if p_kind = 'out' and (lastp.id is null or (lastp.kind = 'out' and not lastp.auto)) then perform public.att_bad('not_open'); end if;
  if p_kind = 'out' and lastp.at <= now() - interval '16 hours' then perform public.att_bad('stale'); end if;
  if lastp.id is not null and lastp.at > now() - interval '60 seconds' then perform public.att_bad('too_soon'); end if;
  if p_kind = 'out' then wd := lastp.work_date;
  else
    yr := public.att_rule(v_emp, wd - 1);
    if yr is not null and coalesce((yr->>'work')::boolean, false) and public.att_hhmm(yr->>'start') and public.att_hhmm(yr->>'end') and (yr->>'end')::time <= (yr->>'start')::time then
      ye := ((wd - 1) + (yr->>'end')::time) at time zone 'Asia/Riyadh' + interval '1 day';
      if now() < ye then wd := wd - 1; end if;
    end if;
  end if;
  begin hdr := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then hdr := null; end;
  v_ip := left(coalesce(hdr->>'cf-connecting-ip', btrim(split_part(coalesce(hdr->>'x-forwarded-for', ''), ',', 1)), ''), 64);
  v_ua := left(coalesce(hdr->>'user-agent', ''), 300);
  select value #>> '{}' into locmode from public.att_settings where key = 'location';
  if coalesce(locmode, 'off') <> 'off' then
    v_loc := coalesce(nullif(p->>'loc', ''), 'unavailable');
    if v_loc not in ('ok', 'denied', 'unavailable', 'timeout', 'unsupported') then v_loc := 'unavailable'; end if;
    if v_loc = 'ok' then
      begin
        v_lat := (p->>'lat')::double precision; v_lng := (p->>'lng')::double precision; v_acc := round((p->>'acc')::numeric)::int;
        if v_lat not between -90 and 90 or v_lng not between -180 and 180 then v_lat := null; v_lng := null; v_loc := 'unavailable'; end if;
      exception when others then v_lat := null; v_lng := null; v_acc := null; v_loc := 'unavailable'; end;
    end if;
  end if;
  begin v_client := (p->>'client_at')::timestamptz; exception when others then v_client := null; end;
  insert into public.att_punches (emp_id, user_id, kind, work_date, client_at, skew_s, lat, lng, acc, loc, ip, ua, device, idem)
  values (v_emp, me, p_kind, wd, v_client, case when v_client is null then null else (extract(epoch from now() - v_client))::int end,
          v_lat, v_lng, v_acc, v_loc, nullif(v_ip, ''), nullif(v_ua, ''), nullif(left(coalesce(p->>'device', ''), 64), ''), v_idem)
  returning * into np;
  v_day := public.att_compute(v_emp, wd);
  return jsonb_build_object('punch', to_jsonb(np), 'day', to_jsonb(v_day));
end $function$;

CREATE OR REPLACE FUNCTION public.att_recompute(p_emp text, p_from date, p_to date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text; dd date; n int := 0; top date := least(p_to, public.att_today());
begin
  if p_from is null or top < p_from or top - p_from > 92 then return 0; end if;
  for e in select x.id from public.employees x where (p_emp is null or x.id = p_emp) and public.att_tracked(x.id) loop
    dd := p_from;
    while dd <= top loop perform public.att_compute(e, dd); n := n + 1; dd := dd + 1; end loop;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.att_rule(p_emp text, p_d date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.att_assign; sid int; ru public.att_rules; dy jsonb; nm text;
begin
  select * into a from public.att_assign where emp_id = p_emp and valid_from <= p_d order by valid_from desc, id desc limit 1;
  if a.id is null then return null; end if;
  sid := a.schedule_id;
  if exists (select 1 from public.att_calendar where kind = 'ramadan' and cancelled_at is null and p_d between d_from and d_to)
     and coalesce((select ramadan from public.att_emp where emp_id = p_emp), true) then
    sid := coalesce(a.ramadan_schedule_id, (select (value #>> '{}')::int from public.att_settings where key = 'ramadan_schedule' and jsonb_typeof(value) = 'number'), sid);
  end if;
  select * into ru from public.att_rules where schedule_id = sid and valid_from <= p_d order by valid_from desc limit 1;
  if ru.id is null then return null; end if;
  select name into nm from public.att_schedules where id = sid;
  dy := ru.days -> extract(dow from p_d)::int;
  return jsonb_build_object('schedule_id', sid, 'rule_id', ru.id, 'name', nm, 'work', coalesce((dy->>'work')::boolean, false),
    'start', dy->>'start', 'end', dy->>'end', 'grace', ru.grace_min, 'early', ru.early_min, 'brk', ru.break_min, 'paid', ru.break_paid);
end $function$;

CREATE OR REPLACE FUNCTION public.att_schedule_save(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s public.att_schedules; ru public.att_rules; vf date; old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if length(btrim(coalesce(p->>'name', ''))) < 2 or length(p->>'name') > 80 then perform public.att_bad('name'); end if;
  if not public.att_days_ok(p->'days') then perform public.att_bad('days'); end if;
  vf := coalesce(nullif(p->>'valid_from', '')::date, public.att_today());
  if p_id is null then
    insert into public.att_schedules (name, kind, created_by) values (btrim(p->>'name'), case when p->>'kind' = 'ramadan' then 'ramadan' else 'normal' end, auth.uid()) returning * into s;
  else
    select * into s from public.att_schedules where id = p_id;
    if s.id is null then perform public.att_bad('not found'); end if;
    old := (select to_jsonb(r) from public.att_rules r where r.schedule_id = p_id and r.valid_from <= vf order by r.valid_from desc limit 1);
    if exists (select 1 from public.att_rules where schedule_id = p_id and valid_from = vf) and vf < public.att_today() then perform public.att_bad('past'); end if;
    update public.att_schedules set name = btrim(p->>'name'), active = coalesce((p->>'active')::boolean, true) where id = p_id returning * into s;
  end if;
  insert into public.att_rules (schedule_id, valid_from, grace_min, early_min, break_min, break_paid, days, created_by)
  values (s.id, vf, coalesce((p->>'grace_min')::int, 15), coalesce((p->>'early_min')::int, 0), coalesce((p->>'break_min')::int, 0), coalesce((p->>'break_paid')::boolean, false), p->'days', auth.uid())
  on conflict (schedule_id, valid_from) do update set grace_min = excluded.grace_min, early_min = excluded.early_min, break_min = excluded.break_min,
    break_paid = excluded.break_paid, days = excluded.days, created_by = excluded.created_by, created_at = now()
  returning * into ru;
  perform public.att_log(case when p_id is null then 'schedule_new' else 'schedule_change' end, null, vf, jsonb_build_object('schedule', to_jsonb(s), 'rule', to_jsonb(ru), 'before', old));
  if vf <= public.att_today() then perform public.att_recompute(e.emp_id, vf, public.att_today()) from (select distinct emp_id from public.att_assign where schedule_id = s.id or ramadan_schedule_id = s.id) e; end if;
  return jsonb_build_object('schedule', to_jsonb(s), 'rule', to_jsonb(ru));
end $function$;

CREATE OR REPLACE FUNCTION public.att_set_num(k text, def integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select (value #>> '{}')::int from public.att_settings where key = k and jsonb_typeof(value) = 'number'), def) $function$;

CREATE OR REPLACE FUNCTION public.att_setting_set(p_key text, p_value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare old jsonb;
begin
  if not public.att_lvl('full') then perform public.att_deny(); end if;
  if p_key not in ('location', 'ot_min', 'absent_after_min', 'ramadan_schedule') then perform public.att_bad('key'); end if;
  if p_key = 'location' and coalesce(p_value #>> '{}', '') not in ('off', 'ask') then perform public.att_bad('value'); end if;
  if p_key in ('ot_min', 'absent_after_min') and (jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::int not between 0 and 600) then perform public.att_bad('value'); end if;
  if p_key = 'ramadan_schedule' and not (p_value = 'null'::jsonb or (jsonb_typeof(p_value) = 'number' and exists (select 1 from public.att_schedules where id = (p_value #>> '{}')::int))) then perform public.att_bad('value'); end if;
  old := (select value from public.att_settings where key = p_key);
  insert into public.att_settings (key, value, updated_by) values (p_key, p_value, auth.uid())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform public.att_log('setting', null, null, jsonb_build_object('key', p_key, 'value', p_value, 'before', old));
  return p_value;
end $function$;

CREATE OR REPLACE FUNCTION public.att_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select (now() at time zone 'Asia/Riyadh')::date $function$;

CREATE OR REPLACE FUNCTION public.att_tracked(p_emp text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.profiles p where p.emp_id = p_emp and p.status = 'active' and p.role <> 'courier')
     and coalesce((select tracked from public.att_emp where emp_id = p_emp), true) $function$;

CREATE OR REPLACE FUNCTION public.audit_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  od jsonb; nd jsonb; act text := lower(tg_op); ch text[]; nm text; rl text; ov jsonb; nv jsonb;
begin
  od := coalesce(o->'data', o, '{}'::jsonb) || coalesce(o - 'data', '{}'::jsonb);
  nd := coalesce(n->'data', n, '{}'::jsonb) || coalesce(n - 'data', '{}'::jsonb);
  select array_agg(k order by k) into ch from (
    select k from jsonb_object_keys(od || nd) k
    where k not in ('updated_at','created_at','_delReason') and (od->k) is distinct from (nd->k)) x;
  if tg_op = 'UPDATE' and ch is null then return null; end if;
  if tg_table_name = 'requests' and tg_op = 'UPDATE' then
    if (nd->>'status') is distinct from (od->>'status') and nd->>'status' in ('approved','rejected') then act := nd->>'status';
    elsif (nd->'workflow') is distinct from (od->'workflow') then act := 'step';
    elsif (nd->'pay') is distinct from (od->'pay') then act := 'payment';
    elsif (nd->'ded') is distinct from (od->'ded') then act := 'deduction';
    elsif (nd->'clear') is distinct from (od->'clear') or (nd->'settle') is distinct from (od->'settle') then act := 'settlement'; end if;
  end if;
  if tg_table_name = 'maint' and tg_op = 'UPDATE' then
    if (nd->>'status') is distinct from (od->>'status') then act := 'status:' || coalesce(nd->>'status','');
    elsif (nd->'settle') is distinct from (od->'settle') then act := 'settlement'; end if;
  end if;
  if tg_op = 'UPDATE' and tg_table_name in ('requests', 'maint', 'settings') and not (tg_table_name = 'settings' and coalesce(nd->>'key', od->>'key') = 'ops') then
    select jsonb_object_agg(k, case when length(coalesce(od->k, 'null'::jsonb)::text) > 20000 then '"(large)"'::jsonb else od->k end),
           jsonb_object_agg(k, case when length(coalesce(nd->k, 'null'::jsonb)::text) > 20000 then '"(large)"'::jsonb else nd->k end)
      into ov, nv from unnest(ch) k;
  end if;
  select coalesce(nullif(name,''), username), role into nm, rl from public.profiles where id = auth.uid();
  insert into public.audit_log(user_id, user_name, role, tbl, row_id, action, reason, fields, old_vals, new_vals)
  values (auth.uid(), coalesce(nm, case when auth.uid() is null then 'system' else '' end), rl, tg_table_name,
          coalesce(nd->>'id', od->>'id', nd->>'key', od->>'key'), act,
          case when tg_op = 'DELETE' then od->>'_delReason' end, ch, ov, nv);
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.can_do(page text, lvl text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.app_role() is not null and greatest(
    public.role_level(page),
    coalesce((select max(public.lv_rank(g.level)) from public.perm_grants g
              where g.user_id = auth.uid() and g.page = can_do.page and public.riyadh_today() between g.starts and g.ends), 0)
  ) >= greatest(public.lv_rank(lvl), 1)
$function$;

CREATE OR REPLACE FUNCTION public.can_do_role(page text, lvl text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.app_role() is not null and public.role_level(page) >= greatest(public.lv_rank(lvl), 1) $function$;

CREATE OR REPLACE FUNCTION public.can_read_file(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.file_links fl
    where fl.path = p
  )
$function$;

CREATE OR REPLACE FUNCTION public.corr_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  return jsonb_build_object(
    'depts', coalesce((select jsonb_agg(jsonb_build_object('code', d.code, 'letter', d.letter, 'name_ar', d.name_ar, 'name_en', d.name_en,
               'members', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(btrim(p.name), ''), p.username), 'role', p.role, 'status', p.status))
                                    from public.corr_members m join public.profiles p on p.id = m.user_id where m.dept = d.code), '[]'::jsonb)) order by d.sort)
               from public.corr_depts d), '[]'::jsonb),
    'stamp', (select value->>'path' from public.corr_settings where key = 'stamp'));
end $function$;

CREATE OR REPLACE FUNCTION public.corr_approve(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; root public.correspondence; dl text; y int; v_n int; num text;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('draft', 'pending') or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  perform public.corr_complete(c);
  if c.root_id is not null then
    select * into root from public.correspondence where id = c.root_id;
    num := root.number; y := root.year_h; v_n := root.seq;
  end if;
  if num is null then
    select letter into dl from public.corr_depts where code = c.dept;
    y := public.corr_hyear(public.corr_today());
    insert into public.corr_seq (dept, year_h, n) values (c.dept, y, 1)
      on conflict (dept, year_h) do update set n = public.corr_seq.n + 1 returning public.corr_seq.n into v_n;
    num := dl || '/' || y || '/' || lpad(v_n::text, 4, '0');
  end if;
  update public.correspondence set status = 'approved', number = num, year_h = y, seq = v_n, approved_by = auth.uid(), approved_name = coalesce(public.corr_me_name(), ''),
    approved_role = public.app_role(), approved_at = now(), updated_at = now() where id = p_id returning * into c;
  if c.prev_id is not null then update public.correspondence set superseded_by = c.id where id = c.prev_id; perform public.corr_log_add(c.prev_id, 'superseded', c.version::text); end if;
  perform public.corr_log_add(p_id, 'approve', num);
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_archive(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'sent' or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  update public.correspondence set status = 'archived', archived_at = now(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'archive');
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_attach(p_id uuid, p_path text, p_name text, p_size integer, p_mime text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare att public.corr_attachments;
begin
  if not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  if p_path is null or position(p_id::text || '/' in p_path) <> 1 or length(p_path) > 300 then perform public.corr_bad('path'); end if;
  if (select count(*) from public.corr_attachments where corr_id = p_id) >= 20 then perform public.corr_bad('too many'); end if;
  insert into public.corr_attachments (corr_id, path, name, size, mime, uploaded_by) values (p_id, p_path, left(coalesce(p_name, 'file'), 200), coalesce(p_size, 0), left(coalesce(p_mime, ''), 120), auth.uid())
  returning * into att;
  perform public.corr_log_add(p_id, 'attach', att.name);
  return to_jsonb(att);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_bad(msg text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin raise exception '%', msg using errcode = '22023'; end $function$;

CREATE OR REPLACE FUNCTION public.corr_can_edit(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select c.status in ('draft', 'pending') and (c.dept = any(public.corr_my_depts()) or (c.writer = auth.uid() and c.status = 'draft'))
                   from public.correspondence c where c.id = p_id), false) and public.corr_ok() $function$;

CREATE OR REPLACE FUNCTION public.corr_can_edit_txt(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin return public.corr_can_edit(p::uuid); exception when others then return false; end $function$;

CREATE OR REPLACE FUNCTION public.corr_can_read(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select public.corr_read_row(c) from public.correspondence c where c.id = p_id), false) $function$;

CREATE OR REPLACE FUNCTION public.corr_can_read_txt(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin return public.corr_can_read(p::uuid); exception when others then return false; end $function$;

CREATE OR REPLACE FUNCTION public.corr_ceo()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() = 'ceo', false) $function$;

CREATE OR REPLACE FUNCTION public.corr_complete(c correspondence)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if btrim(c.subject) = '' then perform public.corr_bad('subject'); end if;
  if c.kind = 'out' and btrim(c.to_external) = '' then perform public.corr_bad('recipient'); end if;
  if c.kind = 'int' and not c.circular and cardinality(c.to_depts) = 0 then perform public.corr_bad('recipient'); end if;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_dele_list()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'dept', d.dept, 'starts', d.starts, 'ends', d.ends, 'ended', d.ended_at is not null,
           'from', coalesce(nullif(btrim(f.name), ''), f.username), 'to', coalesce(nullif(btrim(t.name), ''), t.username)) order by d.starts desc), '[]'::jsonb)
  from public.corr_delegations d left join public.profiles f on f.id = d.from_user left join public.profiles t on t.id = d.to_user
  where public.corr_ok() and (public.corr_ceo() or d.from_user = auth.uid() or d.to_user = auth.uid() or d.dept = any(public.corr_own_depts()))
    and (d.ended_at is null and d.ends >= public.corr_today()) $function$;

CREATE OR REPLACE FUNCTION public.corr_delegate(p_dept text, p_to uuid, p_starts date, p_ends date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d public.corr_delegations;
begin
  if not public.corr_ok() or not (public.corr_ceo() or p_dept = any(public.corr_own_depts())) then perform public.corr_deny(); end if;
  if p_starts is null or p_ends is null or p_ends < p_starts or p_ends > p_starts + 120 or p_ends < public.corr_today() then perform public.corr_bad('dates'); end if;
  if p_to = auth.uid() or not exists (select 1 from public.profiles where id = p_to and status = 'active' and role <> 'courier') then perform public.corr_bad('person'); end if;
  insert into public.corr_delegations (dept, from_user, to_user, starts, ends, created_by) values (p_dept, auth.uid(), p_to, p_starts, p_ends, auth.uid()) returning * into d;
  return to_jsonb(d);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_delegate_end(p_id bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_n int;
begin
  update public.corr_delegations set ended_at = now()
   where id = p_id and ended_at is null and (from_user = auth.uid() or public.corr_ceo() or dept = any(public.corr_own_depts()));
  get diagnostics v_n = row_count;
  if v_n = 0 then perform public.corr_deny(); end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_delete(p_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'draft' or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  delete from public.correspondence where id = p_id;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_deny(msg text DEFAULT 'not allowed'::text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin raise exception '%', msg using errcode = '42501'; end $function$;

CREATE OR REPLACE FUNCTION public.corr_detach(p_att bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare att public.corr_attachments; shared boolean;
begin
  select * into att from public.corr_attachments where id = p_att;
  if att.id is null or not public.corr_can_edit(att.corr_id) then perform public.corr_deny(); end if;
  delete from public.corr_attachments where id = p_att;
  perform public.corr_log_add(att.corr_id, 'detach', att.name);
  shared := exists (select 1 from public.corr_attachments where path = att.path);
  return case when shared then null else att.path end;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_hyear(d date)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select year_h from public.corr_hijri where starts <= d order by starts desc limit 1 $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_can(p_dept text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.corr_ok() and (public.corr_ceo() or (p_dept is not null and p_dept = any(public.corr_my_depts()))
    or (p_dept is null and 'exec' = any(public.corr_my_depts()))) $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_done(p_id bigint, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.corr_inbox;
begin
  select * into r from public.corr_inbox where id = p_id for update;
  if r.id is null or r.dept is null or not public.corr_inbox_can(r.dept) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.corr_inbox set status = 'done', done_by = auth.uid(), done_name = public.corr_me_name(), done_at = now(), done_note = left(nullif(btrim(p_note), ''), 1000)
   where id = p_id returning * into r;
  return to_jsonb(r) - 'body_html' - 'seen';
end $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_file_ok(p_folder text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p_folder ~ '^\d+$' and exists (select 1 from public.corr_inbox r where r.id = p_folder::bigint and public.corr_inbox_can(r.dept)) $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_list()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'box', box, 'box_email', box_email, 'dept', dept, 'from_email', from_email, 'from_name', from_name,
    'subject', subject, 'summary', left(summary, 200), 'received_at', received_at, 'files', jsonb_array_length(atts), 'status', status,
    'routed_name', routed_name, 'done_name', done_name, 'seen', seen ? auth.uid()::text) order by received_at desc), '[]'::jsonb)
  from (select * from public.corr_inbox where public.corr_inbox_can(dept) order by received_at desc limit 500) x $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_open(p_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.corr_inbox;
begin
  select * into r from public.corr_inbox where id = p_id;
  if r.id is null or not public.corr_inbox_can(r.dept) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not r.seen ? auth.uid()::text then update public.corr_inbox set seen = seen || to_jsonb(auth.uid()::text) where id = p_id; end if;
  return to_jsonb(r) - 'seen' || jsonb_build_object('can_route', public.corr_inbox_router(), 'can_done', r.status = 'new' and r.dept is not null and public.corr_inbox_can(r.dept));
end $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_route(p_id bigint, p_dept text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.corr_inbox; nm text := public.corr_me_name();
begin
  select * into r from public.corr_inbox where id = p_id for update;
  if r.id is null or not public.corr_inbox_router() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_dept not in ('exec', 'hr', 'ops', 'fleet', 'fin') then raise exception 'bad department' using errcode = '22023'; end if;
  update public.corr_inbox set dept = p_dept, routed_by = auth.uid(), routed_name = nm, routed_at = now() where id = p_id returning * into r;
  return to_jsonb(r) - 'body_html' - 'seen';
end $function$;

CREATE OR REPLACE FUNCTION public.corr_inbox_router()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.corr_ok() and (public.corr_ceo() or 'exec' = any(public.corr_my_depts())) $function$;

CREATE OR REPLACE FUNCTION public.corr_log_add(p_id uuid, p_action text, p_detail text DEFAULT ''::text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, auth.uid(), coalesce(public.corr_me_name(), ''), p_action, left(coalesce(p_detail, ''), 500)) $function$;

CREATE OR REPLACE FUNCTION public.corr_mail_check(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; b public.zoho_boxes; g public.zoho_boxes; last record; via text;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_ok() then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  if c.kind <> 'out' then return jsonb_build_object('ok', false, 'why', 'kind'); end if;
  if c.status not in ('approved', 'sent', 'archived') then return jsonb_build_object('ok', false, 'why', 'status'); end if;
  if not (c.dept = any(public.corr_my_depts())) then return jsonb_build_object('ok', false, 'why', 'denied'); end if;
  select * into b from public.zoho_boxes where dept = c.dept;
  if b.dept is null or (b.refresh_secret_id is null and b.refresh_token is null) then
    select * into g from public.zoho_boxes where dept = 'general';
    if g.refresh_secret_id is null and g.refresh_token is null then
      return jsonb_build_object('ok', false, 'why', case when b.dept is null then 'nobox' else 'unlinked' end, 'from', b.email);
    end if;
    b := g; via := 'general';
  end if;
  select to_emails, cc_emails into last from public.corr_mail where corr_id = p_id order by sent_at desc limit 1;
  return jsonb_build_object('ok', true, 'from', b.email, 'box', b.dept, 'via_general', via is not null, 'dept', c.dept, 'status', c.status, 'lang', c.lang, 'number', c.number, 'subject', c.subject,
    'to_external', c.to_external, 'last_to', last.to_emails, 'last_cc', last.cc_emails,
    'files', (select count(*) from public.corr_attachments a where a.corr_id = p_id));
end
$function$;

CREATE OR REPLACE FUNCTION public.corr_mail_record(p_id uuid, p_user uuid, p_from text, p_to text, p_cc text, p_subject text, p_mode text, p_files integer, p_zoho text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; nm text;
begin
  select coalesce(nullif(btrim(name), ''), username, '') into nm from public.profiles where id = p_user;
  select * into c from public.correspondence where id = p_id for update;
  insert into public.corr_mail (corr_id, dept, from_email, to_emails, cc_emails, subject, mode, files, sent_by, sent_name, zoho_id)
  values (p_id, c.dept, p_from, p_to, nullif(p_cc, ''), p_subject, p_mode, coalesce(p_files, 0), p_user, nm, p_zoho);
  insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, p_user, coalesce(nm, ''), 'email', left(p_to, 500));
  if c.status = 'approved' then
    update public.correspondence set status = 'sent', sent_at = now(), sent_by = p_user, updated_at = now() where id = p_id;
    insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (p_id, p_user, coalesce(nm, ''), 'send', '');
    if c.reply_to is not null then
      update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, p_user) where id = c.reply_to;
      insert into public.corr_log (corr_id, user_id, user_name, action, detail) values (c.reply_to, p_user, coalesce(nm, ''), 'replied', coalesce(c.number, ''));
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_mails(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.corr_can_read(p_id) then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object(
    'from', from_email, 'to', to_emails, 'cc', cc_emails, 'mode', mode, 'files', files, 'by', sent_name, 'at', sent_at) order by sent_at desc)
    from public.corr_mail where corr_id = p_id), '[]'::jsonb) end $function$;

CREATE OR REPLACE FUNCTION public.corr_mark_replied(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('sent', 'archived') or not public.corr_ok()
     or not (c.dept = any(public.corr_my_depts()) or public.corr_targets(c) && public.corr_my_depts()) then perform public.corr_deny(); end if;
  update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, auth.uid()) where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'replied', 'manual');
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); my text[]; t date := public.corr_today(); res jsonb;
begin
  if not public.corr_ok() then return jsonb_build_object('ok', false); end if;
  my := public.corr_my_depts();
  select jsonb_build_object(
    'ok', true, 'uid', me, 'name', public.corr_me_name(), 'role', public.app_role(), 'ceo', public.corr_ceo(),
    'depts', to_jsonb(public.corr_own_depts()),
    'dele', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'dept', d.dept, 'starts', d.starts, 'ends', d.ends)) from public.corr_delegations d
                      where d.to_user = me and d.ended_at is null and t between d.starts and d.ends), '[]'::jsonb),
    'refs', exists (select 1 from public.corr_referrals where to_user = me),
    'counts', jsonb_build_object(
      'inbox', (select count(*) from public.correspondence c cross join lateral unnest(public.corr_targets(c)) x(dept)
                 where c.kind = 'int' and c.status in ('sent', 'archived') and x.dept = any(my)
                   and not exists (select 1 from public.corr_receipts r where r.corr_id = c.id and r.dept = x.dept)),
      'refs', (select count(*) from public.corr_referrals where to_user = me and response is null),
      'pending', (select count(*) from public.correspondence where status = 'pending' and dept = any(my)),
      'overdue', (select count(*) from public.correspondence c where c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null
                   and (public.corr_ceo() or c.dept = any(my) or public.corr_targets(c) && my))
    ),
    'mail', (select jsonb_build_object(
        'gen', count(*) filter (where m.dept is null and m.status = 'new' and not (m.seen ? me::text)),
        'dept', count(*) filter (where m.dept is not null and m.status = 'new' and not (m.seen ? me::text)),
        'last', coalesce(max(m.id), 0))
      from public.corr_inbox m where public.corr_inbox_can(m.dept))
  ) into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_me_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(nullif(btrim(name), ''), username, '') from public.profiles where id = auth.uid() $function$;

CREATE OR REPLACE FUNCTION public.corr_my_depts()
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.corr_ok() then '{}'::text[] else coalesce(array(
    select dept from public.corr_members where user_id = auth.uid()
    union
    select dept from public.corr_delegations where to_user = auth.uid() and ended_at is null and public.corr_today() between starts and ends
  ), '{}'::text[]) end $function$;

CREATE OR REPLACE FUNCTION public.corr_new_version(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; nw public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status not in ('approved', 'sent', 'archived') or c.superseded_by is not null or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  if exists (select 1 from public.correspondence where prev_id = p_id and status in ('draft', 'pending')) then perform public.corr_bad('open version'); end if;
  insert into public.correspondence (kind, dept, lang, priority, subject, body, to_external, to_depts, circular, letter_date, due_date, reply_to, version, root_id, prev_id, writer, writer_name, writer_role)
  values (c.kind, c.dept, c.lang, c.priority, c.subject, c.body, c.to_external, c.to_depts, c.circular, public.corr_today(), c.due_date, c.reply_to, c.version + 1,
          coalesce(c.root_id, c.id), c.id, auth.uid(), coalesce(public.corr_me_name(), ''), public.app_role())
  returning * into nw;
  insert into public.corr_attachments (corr_id, path, name, size, mime, uploaded_by, uploaded_at)
    select nw.id, path, name, size, mime, uploaded_by, uploaded_at from public.corr_attachments where corr_id = p_id;
  perform public.corr_log_add(nw.id, 'create', 'v' || nw.version);
  perform public.corr_log_add(p_id, 'new_version', 'v' || nw.version);
  return to_jsonb(nw);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_ok()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() is not null and public.app_role() <> 'courier', false) $function$;

CREATE OR REPLACE FUNCTION public.corr_open(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; my text[] := public.corr_my_depts(); issuer boolean; tg text[]; rcv text[]; res jsonb; has_stamp boolean;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or not public.corr_read_row(c) then perform public.corr_deny(); end if;
  if not exists (select 1 from public.corr_log where corr_id = p_id and user_id = auth.uid() and action = 'view' and at > now() - interval '10 minutes') then
    perform public.corr_log_add(p_id, 'view');
  end if;
  issuer := c.dept = any(my); tg := public.corr_targets(c);
  rcv := array(select y from unnest(tg) y where y = any(my) and c.status in ('sent', 'archived'));
  has_stamp := exists (select 1 from public.corr_settings where key = 'stamp' and coalesce(value->>'path', '') <> '');
  res := jsonb_build_object(
    'row', to_jsonb(c),
    'targets', to_jsonb(tg),
    'atts', coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from public.corr_attachments a where a.corr_id = p_id), '[]'::jsonb),
    'receipts', coalesce((select jsonb_agg(to_jsonb(r) order by r.received_at) from public.corr_receipts r where r.corr_id = p_id), '[]'::jsonb),
    'refs', coalesce((select jsonb_agg(to_jsonb(f) order by f.at) from public.corr_referrals f where f.corr_id = p_id
                       and (f.to_user = auth.uid() or public.corr_ceo() or issuer or f.dept = any(my))), '[]'::jsonb),
    'log', case when public.corr_ceo() or issuer then coalesce((select jsonb_agg(to_jsonb(l) order by l.at) from public.corr_log l where l.corr_id = p_id), '[]'::jsonb) else null end,
    'parent', (select jsonb_build_object('id', p.id, 'number', p.number, 'subject', p.subject, 'dept', p.dept, 'date', p.letter_date) from public.correspondence p where p.id = c.reply_to and public.corr_read_row(p)),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number, 'subject', p.subject, 'dept', p.dept, 'status', p.status, 'date', p.letter_date) order by p.created_at)
                          from public.correspondence p where p.reply_to = p_id and public.corr_read_row(p)), '[]'::jsonb),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'version', p.version, 'status', p.status, 'superseded', p.superseded_by is not null) order by p.version)
                           from public.correspondence p where coalesce(p.root_id, p.id) = coalesce(c.root_id, c.id) and public.corr_read_row(p)), '[]'::jsonb),
    'sign', case when c.approved_by is not null then (select path from public.corr_signs where user_id = c.approved_by) end,
    'stamp', case when c.stamped_at is not null then (select value->>'path' from public.corr_settings where key = 'stamp') end,
    'ceo_sign', case when c.stamped_at is not null and c.stamped_by is distinct from c.approved_by then (select path from public.corr_signs where user_id = c.stamped_by) end,
    'can', jsonb_build_object(
      'edit', public.corr_can_edit(p_id),
      'approve', c.status in ('draft', 'pending') and issuer,
      'send', c.status = 'approved' and issuer,
      'archive', c.status = 'sent' and issuer,
      'version', c.status in ('approved', 'sent', 'archived') and c.superseded_by is null and issuer
                 and not exists (select 1 from public.correspondence x where x.prev_id = p_id and x.status in ('draft', 'pending')),
      'receive', cardinality(array(select y from unnest(rcv) y where not exists (select 1 from public.corr_receipts r where r.corr_id = p_id and r.dept = y))) > 0,
      'refer', cardinality(rcv) > 0,
      'reply', c.status in ('sent', 'archived') and (issuer or cardinality(rcv) > 0) and cardinality(my) > 0,
      'replied', c.status in ('sent', 'archived') and c.replied_at is null and c.due_date is not null and (issuer or cardinality(rcv) > 0),
      'log', public.corr_ceo() or issuer,
      'stamp', public.corr_ceo() and c.stamped_at is null and c.status in ('approved', 'sent', 'archived') and c.superseded_by is null,
      'unstamp', public.corr_ceo() and c.stamped_at is not null and c.status = 'approved',
      'has_stamp', public.corr_ceo() and has_stamp)
  );
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_own_depts()
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.corr_ok() then '{}'::text[] else coalesce(array(select dept from public.corr_members where user_id = auth.uid()), '{}'::text[]) end $function$;

CREATE OR REPLACE FUNCTION public.corr_people()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.corr_ok() and (public.corr_ceo() or cardinality(public.corr_my_depts()) > 0) then
    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', coalesce(nullif(btrim(name), ''), username), 'role', role) order by name)
              from public.profiles where status = 'active' and role <> 'courier'), '[]'::jsonb)
  else '[]'::jsonb end $function$;

CREATE OR REPLACE FUNCTION public.corr_read_row(c correspondence)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.corr_ok() and (
    public.corr_ceo()
    or c.dept = any(public.corr_my_depts())
    or c.writer = auth.uid()
    or (c.kind = 'int' and c.status in ('sent', 'archived') and public.corr_targets(c) && public.corr_my_depts())
    or public.corr_ref_to_me(c.id)
  ) $function$;

CREATE OR REPLACE FUNCTION public.corr_receive(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; ds text[]; x text; v_n int := 0;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or c.kind <> 'int' or c.status not in ('sent', 'archived') or not public.corr_ok() then perform public.corr_deny(); end if;
  ds := array(select y from unnest(public.corr_targets(c)) y where y = any(public.corr_my_depts()));
  if cardinality(ds) = 0 then perform public.corr_deny(); end if;
  foreach x in array ds loop
    insert into public.corr_receipts (corr_id, dept, received_by, received_name) values (p_id, x, auth.uid(), coalesce(public.corr_me_name(), '')) on conflict do nothing;
    get diagnostics v_n = row_count;
    if v_n > 0 then perform public.corr_log_add(p_id, 'receive', x); end if;
  end loop;
  return jsonb_build_object('ok', true, 'depts', to_jsonb(ds));
end $function$;

CREATE OR REPLACE FUNCTION public.corr_ref_to_me(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.corr_referrals where corr_id = p_id and to_user = auth.uid()) $function$;

CREATE OR REPLACE FUNCTION public.corr_refer(p_id uuid, p_to uuid, p_instruction text, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence; ds text[]; tn text; rf public.corr_referrals;
begin
  select * into c from public.correspondence where id = p_id;
  if c.id is null or c.kind <> 'int' or c.status not in ('sent', 'archived') or not public.corr_ok() then perform public.corr_deny(); end if;
  ds := array(select y from unnest(public.corr_targets(c)) y where y = any(public.corr_my_depts()));
  if cardinality(ds) = 0 then perform public.corr_deny(); end if;
  if p_instruction not in ('info', 'action', 'reply') or length(coalesce(p_note, '')) > 2000 then perform public.corr_bad('referral'); end if;
  select coalesce(nullif(btrim(name), ''), username) into tn from public.profiles where id = p_to and status = 'active' and role <> 'courier';
  if tn is null then perform public.corr_bad('person'); end if;
  insert into public.corr_receipts (corr_id, dept, received_by, received_name) values (p_id, ds[1], auth.uid(), coalesce(public.corr_me_name(), '')) on conflict do nothing;
  insert into public.corr_referrals (corr_id, dept, to_user, to_name, instruction, note, by_user, by_name)
  values (p_id, ds[1], p_to, tn, p_instruction, coalesce(p_note, ''), auth.uid(), coalesce(public.corr_me_name(), '')) returning * into rf;
  perform public.corr_log_add(p_id, 'refer', tn || ' · ' || p_instruction);
  return to_jsonb(rf);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_report(p_month date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ta timestamptz; tb timestamptz; t date := public.corr_today();
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  ta := (date_trunc('month', p_month)::date)::timestamp at time zone 'Asia/Riyadh';
  tb := ((date_trunc('month', p_month) + interval '1 month')::date)::timestamp at time zone 'Asia/Riyadh';
  return jsonb_build_object('from', ta, 'to', tb, 'depts', (select jsonb_agg(jsonb_build_object(
      'dept', d.code,
      'out', (select count(*) from public.correspondence c where c.dept = d.code and c.kind = 'out' and c.version = 1 and c.sent_at >= ta and c.sent_at < tb),
      'int', (select count(*) from public.correspondence c where c.dept = d.code and c.kind = 'int' and c.version = 1 and c.sent_at >= ta and c.sent_at < tb),
      'received', (select count(*) from public.corr_receipts r where r.dept = d.code and r.received_at >= ta and r.received_at < tb),
      'replies', (select count(*) from public.correspondence r join public.correspondence o on o.id = r.reply_to where r.dept = d.code and r.sent_at >= ta and r.sent_at < tb),
      'avg_hours', (select round(avg(extract(epoch from (r.sent_at - o.sent_at)) / 3600)::numeric, 1) from public.correspondence r join public.correspondence o on o.id = r.reply_to
                    where r.dept = d.code and r.sent_at >= ta and r.sent_at < tb and o.sent_at is not null),
      'owes', (select count(*) from public.correspondence c where c.kind = 'int' and c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null and d.code = any(public.corr_targets(c))),
      'waiting', (select count(*) from public.correspondence c where c.dept = d.code and c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null)
    ) order by d.sort) from public.corr_depts d),
    'overdue', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'subject', c.subject, 'dept', c.dept, 'kind', c.kind, 'due', c.due_date,
                     'to', case when c.kind = 'out' then c.to_external else array_to_string(public.corr_targets(c), ',') end) order by c.due_date)
                  from public.correspondence c where c.status in ('sent', 'archived') and c.due_date < t and c.replied_at is null and c.superseded_by is null), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.corr_respond(p_ref bigint, p_text text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rf public.corr_referrals;
begin
  select * into rf from public.corr_referrals where id = p_ref for update;
  if rf.id is null or rf.to_user <> auth.uid() or rf.response is not null or not public.corr_ok() then perform public.corr_deny(); end if;
  if btrim(coalesce(p_text, '')) = '' or length(p_text) > 5000 then perform public.corr_bad('response'); end if;
  update public.corr_referrals set response = btrim(p_text), responded_at = now() where id = p_ref returning * into rf;
  perform public.corr_log_add(rf.corr_id, 'respond');
  return to_jsonb(rf);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_return(p_id uuid, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'pending' or not (c.dept = any(public.corr_my_depts())) then perform public.corr_deny(); end if;
  update public.correspondence set status = 'draft', updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'return', p_note);
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_save(p_id uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); my text[] := public.corr_my_depts(); c public.correspondence; d text; k text; tos text[]; rt uuid; dd date; ld date;
begin
  if not public.corr_ok() then perform public.corr_deny(); end if;
  k := coalesce(p->>'kind', 'out'); if k not in ('out', 'int') then perform public.corr_bad('kind'); end if;
  if coalesce(p->>'lang', 'ar') not in ('ar', 'en') then perform public.corr_bad('lang'); end if;
  if coalesce(p->>'priority', 'normal') not in ('normal', 'urgent') then perform public.corr_bad('priority'); end if;
  if length(coalesce(p->>'subject', '')) > 500 or length(coalesce(p->>'to_external', '')) > 1000 or length(coalesce(p->>'body', '')) > 300000 then perform public.corr_bad('too long'); end if;
  tos := array(select distinct x from jsonb_array_elements_text(coalesce(p->'to_depts', '[]'::jsonb)) x where x in (select code from public.corr_depts));
  rt := nullif(p->>'reply_to', '')::uuid;
  if rt is not null and not public.corr_can_read(rt) then perform public.corr_bad('reply_to'); end if;
  dd := nullif(p->>'due_date', '')::date; ld := coalesce(nullif(p->>'letter_date', '')::date, public.corr_today());
  if p_id is null then
    d := p->>'dept';
    if d is null or not (d = any(my)) then perform public.corr_deny('department'); end if;
    tos := array(select x from unnest(tos) x where x <> d);
    insert into public.correspondence (kind, dept, lang, priority, subject, body, to_external, to_depts, circular, letter_date, due_date, reply_to, writer, writer_name, writer_role)
    values (k, d, coalesce(p->>'lang', 'ar'), coalesce(p->>'priority', 'normal'), coalesce(p->>'subject', ''), coalesce(p->>'body', ''), coalesce(p->>'to_external', ''),
            tos, coalesce((p->>'circular')::boolean, false), ld, dd, rt, me, coalesce(public.corr_me_name(), ''), public.app_role())
    returning * into c;
    perform public.corr_log_add(c.id, 'create');
  else
    select * into c from public.correspondence where id = p_id for update;
    if c.id is null or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
    if rt = c.id then perform public.corr_bad('reply_to'); end if;
    d := coalesce(p->>'dept', c.dept);
    if d <> c.dept and (c.prev_id is not null or not (d = any(my))) then perform public.corr_deny('department'); end if;
    tos := array(select x from unnest(tos) x where x <> d);
    update public.correspondence set kind = case when prev_id is null then k else kind end, dept = d, lang = coalesce(p->>'lang', 'ar'), priority = coalesce(p->>'priority', 'normal'),
      subject = coalesce(p->>'subject', ''), body = coalesce(p->>'body', ''), to_external = coalesce(p->>'to_external', ''), to_depts = tos,
      circular = coalesce((p->>'circular')::boolean, false), letter_date = ld, due_date = dd, reply_to = rt, updated_at = now()
    where id = p_id returning * into c;
    perform public.corr_log_add(c.id, 'edit');
  end if;
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_send(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'approved' or not (c.dept = any(public.corr_my_depts())) or not public.corr_ok() then perform public.corr_deny(); end if;
  update public.correspondence set status = 'sent', sent_at = now(), sent_by = auth.uid(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'send');
  if c.reply_to is not null then
    update public.correspondence set replied_at = coalesce(replied_at, now()), replied_by = coalesce(replied_by, auth.uid()) where id = c.reply_to;
    perform public.corr_log_add(c.reply_to, 'replied', coalesce(c.number, ''));
  end if;
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_set_member(p_dept text, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  if not exists (select 1 from public.corr_depts where code = p_dept) then perform public.corr_bad('department'); end if;
  if p_user is not null and not exists (select 1 from public.profiles where id = p_user and status = 'active' and role <> 'courier') then perform public.corr_bad('person'); end if;
  delete from public.corr_members where dept = p_dept;
  if p_user is not null then insert into public.corr_members (dept, user_id, added_by) values (p_dept, p_user, auth.uid()); end if;
  return public.corr_admin();
end $function$;

CREATE OR REPLACE FUNCTION public.corr_set_sign(p_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.corr_ok() or (cardinality(public.corr_my_depts()) = 0 and not public.corr_ceo()) then perform public.corr_deny(); end if;
  if p_path is null then delete from public.corr_signs where user_id = auth.uid(); return true; end if;
  if position('user/' || auth.uid()::text || '/' in p_path) <> 1 or length(p_path) > 200 then perform public.corr_bad('path'); end if;
  insert into public.corr_signs (user_id, path) values (auth.uid(), p_path) on conflict (user_id) do update set path = excluded.path, updated_at = now();
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_set_stamp(p_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  if p_path is null then delete from public.corr_settings where key = 'stamp'; return true; end if;
  if position('stamp/' in p_path) <> 1 or length(p_path) > 200 then perform public.corr_bad('path'); end if;
  insert into public.corr_settings (key, value) values ('stamp', jsonb_build_object('path', p_path)) on conflict (key) do update set value = excluded.value, updated_at = now();
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.corr_stamp(p_id uuid, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  if not public.corr_ceo() then perform public.corr_deny(); end if;
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null then perform public.corr_bad('not found'); end if;
  if coalesce(p_on, true) then
    if not exists (select 1 from public.corr_settings where key = 'stamp' and coalesce(value->>'path', '') <> '') then perform public.corr_bad('no stamp'); end if;
    if c.status not in ('approved', 'sent', 'archived') or c.superseded_by is not null then perform public.corr_bad('not approved'); end if;
    if c.stamped_at is not null then return to_jsonb(c); end if;
    update public.correspondence set stamped_at = now(), stamped_by = auth.uid(), stamped_name = coalesce(public.corr_me_name(), '') where id = p_id returning * into c;
    perform public.corr_log_add(p_id, 'stamp');
  else
    if c.stamped_at is null then return to_jsonb(c); end if;
    if c.status <> 'approved' then perform public.corr_bad('already sent'); end if;
    update public.correspondence set stamped_at = null, stamped_by = null, stamped_name = null where id = p_id returning * into c;
    perform public.corr_log_add(p_id, 'unstamp');
  end if;
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_submit(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.correspondence;
begin
  select * into c from public.correspondence where id = p_id for update;
  if c.id is null or c.status <> 'draft' or not public.corr_can_edit(p_id) then perform public.corr_deny(); end if;
  perform public.corr_complete(c);
  update public.correspondence set status = 'pending', submitted_at = now(), updated_at = now() where id = p_id returning * into c;
  perform public.corr_log_add(p_id, 'submit');
  return to_jsonb(c);
end $function$;

CREATE OR REPLACE FUNCTION public.corr_targets(c correspondence)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when c.kind <> 'int' then '{}'::text[]
              when c.circular then array(select code from public.corr_depts where code <> c.dept order by sort)
              else array(select x from unnest(c.to_depts) x where x <> c.dept) end $function$;

CREATE OR REPLACE FUNCTION public.corr_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select (now() at time zone 'Asia/Riyadh')::date $function$;

CREATE OR REPLACE FUNCTION public.courier_accident_report(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me jsonb := public.fleet_me(); r text := public.app_role(); nid text; d jsonb; v jsonb; plate text; i int; side text; sides text[] := '{}';
  zones jsonb; injury boolean := coalesce((p->>'injury')::boolean, false); lat double precision := (p->>'lat')::double precision; lng double precision := (p->>'lng')::double precision;
begin
  if auth.uid() is null or r is null or r not in ('courier','employee') then raise exception 'not allowed' using errcode = '42501'; end if;
  zones := coalesce(p->'zones', '[]'::jsonb);
  if jsonb_typeof(zones) <> 'array' or jsonb_array_length(zones) = 0
     or exists (select 1 from jsonb_array_elements_text(zones) z where z not in ('front','back','right','left','roof','under')) then
    raise exception 'zones required' using errcode = '22023'; end if;
  if coalesce(p->>'severity', '') not in ('light','medium','severe') then raise exception 'severity required' using errcode = '22023'; end if;
  if coalesce(p->>'how', '') not in ('rear','front','side','junction','object','reversing','parked','other') then raise exception 'how required' using errcode = '22023'; end if;
  if btrim(coalesce(p->>'desc', '')) = '' then raise exception 'description required' using errcode = '22023'; end if;
  if lat is not null and (lat not between -90 and 90 or lng is null or lng not between -180 and 180) then raise exception 'bad point' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p->'photos', 'null')) <> 'array' then raise exception 'photos required' using errcode = '22023'; end if;
  if not public.acc_files_ok(p->'photos', me->>'empId') or not public.acc_files_ok(coalesce(p->'extra', '[]'), me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  for i in 0 .. jsonb_array_length(p->'photos') - 1 loop
    side := p->'photos'->i->>'side'; if side in ('front','back','right','left') then sides := array_append(sides, side); end if;
  end loop;
  if not (sides @> array['front','back','right','left']) then raise exception 'four photos required' using errcode = '22023'; end if;
  if jsonb_array_length(coalesce(p->'extra', '[]')) > 6 then raise exception 'too many files' using errcode = '22023'; end if;
  select data into v from public.vehicles where id = nullif(p->>'vehicleId', '');
  plate := coalesce(nullif(v->>'plate', ''), left(btrim(coalesce(p->>'plate', '')), 20));
  if v is null and plate = '' then raise exception 'vehicle required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('accident-id'));
  nid := public.acc_next_id();
  d := jsonb_build_object('id', nid, 'kind', 'accident', 'rank', 1, 'priority', 'high', 'status', 'open', 'stage', 'new',
    'opened', public.fleet_today(), 'reportedAt', now(), 'by', me->>'name', 'byUser', auth.uid(), 'empId', me->>'empId',
    'vehicleId', coalesce(v->>'id', ''), 'plate', plate,
    'injury', injury, 'injuryNote', left(btrim(coalesce(p->>'injuryNote', '')), 300),
    'damage', jsonb_build_object('zones', zones, 'severity', p->>'severity', 'drivable', coalesce((p->>'drivable')::boolean, true)),
    'how', jsonb_build_object('type', p->>'how', 'parties', greatest(0, least(9, coalesce((p->>'parties')::int, 1))), 'otherPlate', left(btrim(coalesce(p->>'otherPlate', '')), 30)),
    'desc', left(btrim(p->>'desc'), 1500), 'photos', p->'photos', 'extra', coalesce(p->'extra', '[]'::jsonb),
    'loc', case when lat is null then null else jsonb_build_object('lat', lat, 'lng', lng, 'acc', (p->>'acc')::int, 'at', now()) end);
  d := public.fleet_ev(d, 'reported');
  insert into public.accidents (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if v is not null then
    perform public.fleet_vlog(v->>'id', 'حادث ' || nid || ' (' || case p->>'severity' when 'light' then 'خفيف' when 'medium' then 'متوسط' else 'شديد' end || ')',
      case when coalesce((p->>'drivable')::boolean, true) then null else 'maintenance' end);
  end if;
  perform public.acc_notify(public.fleet_techs() || public.fleet_managers() || case when injury then public.acc_users('people', 'edit') else '{}'::uuid[] end, d,
    'حادث مروري ' || nid || case when injury then ' · توجد إصابة' else '' end,
    'أبلغ ' || (me->>'name') || ' عن حادث بالمركبة ' || coalesce(nullif(plate, ''), '—') || '.' || E'\n' || left(btrim(p->>'desc'), 300),
    'Traffic accident ' || nid || case when injury then ' · injury reported' else '' end,
    (me->>'name') || ' reported an accident with vehicle ' || coalesce(nullif(plate, ''), '—') || '.' || E'\n' || left(btrim(p->>'desc'), 300));
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_app_report(p_app text, p_ready boolean, p_info jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := coalesce(public.app_emp(), ''); info jsonb;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_app not in ('android', 'web') then raise exception 'bad app' using errcode = '22023'; end if;
  -- keep only the known keys (small, no free text from the phone beyond these)
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into info
    from jsonb_each(coalesce(p_info, '{}'::jsonb)) as e(k, v)
   where k in ('location', 'gps', 'notifications', 'battery', 'maker', 'android', 'version') and length(v::text) <= 40;
  insert into public.courier_locations (user_id, emp_id, app, app_ready, app_info, app_at)
  values (me, emp, p_app, p_ready, info, now())
  on conflict (user_id) do update set app = excluded.app, app_ready = excluded.app_ready, app_info = excluded.app_info, app_at = excluded.app_at;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_fault_report(p_kind text, p_cat text, p_issue text, p_vehicle text, p_plate text, p_files jsonb, p_lat double precision, p_lng double precision, p_acc integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me jsonb := public.fleet_me(); r text := public.app_role(); nid text; d jsonb; v jsonb; plate text; i int;
begin
  if auth.uid() is null or r is null or r not in ('courier','employee') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('breakdown','mechanical') then raise exception 'bad kind' using errcode = '22023'; end if;
  p_issue := left(btrim(coalesce(p_issue, '')), 500);
  if p_issue = '' then raise exception 'issue required' using errcode = '22023'; end if;
  if p_lat is not null and (p_lat not between -90 and 90 or p_lng is null or p_lng not between -180 and 180) then raise exception 'bad point' using errcode = '22023'; end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  if jsonb_array_length(p_files) > 8 then raise exception 'too many files' using errcode = '22023'; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  end loop;
  select data into v from public.vehicles where id = nullif(p_vehicle, '');
  plate := coalesce(nullif(v->>'plate', ''), left(btrim(coalesce(p_plate, '')), 20));
  if v is null and plate = '' then raise exception 'vehicle required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('maint-id'));
  nid := public.fleet_next_id();
  d := jsonb_build_object('id', nid, 'kind', p_kind, 'cat', coalesce(nullif(p_cat, ''), 'other'), 'issue', p_issue,
    'vehicleId', coalesce(v->>'id', ''), 'plate', plate, 'priority', case p_kind when 'breakdown' then 'high' else 'medium' end,
    'rank', public.fleet_rank(p_kind), 'status', 'open', 'stage', 'new', 'source', 'app', 'opened', public.fleet_today(), 'accepted', public.fleet_today(),
    'by', me->>'name', 'byUser', auth.uid(), 'empId', me->>'empId', 'files', p_files, 'reportedAt', now(),
    'loc', case when p_lat is null then null else jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc, 'at', now()) end);
  d := public.fleet_ev(d, 'reported');
  insert into public.maint (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if v is not null then
    perform public.fleet_vlog(v->>'id', 'بلاغ ' || case p_kind when 'breakdown' then 'تعطل على الطريق' else 'عطل ميكانيكي' end || ': ' || left(p_issue, 80), 'maintenance');
  end if;
  perform public.notify_users(public.fleet_techs(), 'maint_update',
    case p_kind when 'breakdown' then 'بلاغ تعطّل على الطريق ' else 'بلاغ عطل ميكانيكي ' end || nid,
    'أبلغ ' || (me->>'name') || ' عن ' || case p_kind when 'breakdown' then 'تعطّل مركبته على الطريق' else 'عطل ميكانيكي في مركبته' end
      || ' (' || public.fleet_cat(p_kind, p_cat, false) || ').' || E'\n' || 'المركبة: ' || coalesce(nullif(plate, ''), '—') || E'\n' || p_issue,
    case p_kind when 'breakdown' then 'Road breakdown ' else 'Mechanical fault ' end || nid,
    (me->>'name') || ' reported ' || case p_kind when 'breakdown' then 'a breakdown on the road' else 'a mechanical fault' end
      || ' (' || public.fleet_cat(p_kind, p_cat, true) || ').' || E'\n' || 'Vehicle: ' || coalesce(nullif(plate, ''), '—') || E'\n' || p_issue,
    jsonb_build_object('ref', nid, 'ref_kind', 'maint'));
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_hotspots()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); tst boolean; b text := public.hot_band(now());
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select is_test into tst from public.shifts where user_id = me and status = 'active' order by started_at desc limit 1;
  return jsonb_build_object('band', b, 'test', coalesce(tst, false),
    'spots', coalesce((select jsonb_agg(jsonb_build_object('lat', round(lat::numeric, 5), 'lng', round(lng::numeric, 5), 'r', radius, 'level', level, 'test', test_only))
                       from public.hotspots_rows(case when tst then 'all' else 'real' end, b)
                       where eligible and level in ('high', 'mid')), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.courier_location_ping(p_lat double precision, p_lng double precision, p_acc integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := public.app_emp(); sid uuid;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad point' using errcode = '22023'; end if;
  if exists (select 1 from public.courier_locations where user_id = me and state = 'on' and updated_at > now() - interval '20 seconds') then return true; end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (me, coalesce(emp, ''), sid, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, coalesce(emp, ''), sid, p_lat, p_lng, p_acc);
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_location_ping_token(p_token text, p_lat double precision, p_lng double precision, p_acc integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare s record;
begin
  if p_token is null or length(p_token) <> 48 then return 'ended'; end if;
  select sh.id, sh.user_id, sh.emp_id, sh.status
    into s
  from public.shifts sh
  join public.profiles p on p.id = sh.user_id
  where sh.track_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and sh.status = 'active'
    and p.status = 'active'
    and not p.must_change;
  if s.id is null then return 'ended'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'bad point' using errcode = '22023';
  end if;
  if exists (select 1 from public.courier_locations where user_id = s.user_id and state = 'on' and updated_at > now() - interval '20 seconds') then
    return 'ok';
  end if;
  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update
    set shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng, acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc)
  values (s.user_id, coalesce(s.emp_id, ''), s.id, p_lat, p_lng, p_acc);
  return 'ok';
end
$function$;

CREATE OR REPLACE FUNCTION public.courier_location_state(p_state text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := coalesce(public.app_emp(), ''); sid uuid; prev text;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_state not in ('on', 'denied') then raise exception 'bad state' using errcode = '22023'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return false; end if;
  select state into prev from public.courier_locations where user_id = me;
  insert into public.courier_locations (user_id, emp_id, shift_id, state, updated_at) values (me, emp, sid, p_state, now())
  on conflict (user_id) do update set shift_id = excluded.shift_id, state = excluded.state,
     updated_at = case when excluded.state = 'denied' then now() else courier_locations.updated_at end;
  if p_state = 'denied' and prev is distinct from 'denied' then
    insert into public.shift_events (shift_id, user_id, emp_id, kind) values (sid, me, emp, 'loc_off');
  elsif p_state = 'on' and prev = 'denied' then
    insert into public.shift_events (shift_id, user_id, emp_id, kind) values (sid, me, emp, 'loc_on');
  end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_shift_ack(p_ver integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.shifts set ack_at = coalesce(ack_at, now()), ack_ver = coalesce(ack_ver, greatest(1, coalesce(p_ver, 1)))
   where user_id = auth.uid() and status = 'active';
  return found;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_shift_current()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select to_jsonb(s) from public.shifts s
  where s.user_id = auth.uid() and s.status = 'active' and public.app_role() = 'courier' limit 1
$function$;

CREATE OR REPLACE FUNCTION public.courier_shift_due()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('id', s.id, 'vehicle_id', s.vehicle_id, 'vehicle_label', s.vehicle_label, 'started_at', s.started_at, 'ended_at', s.ended_at)
  from public.shifts s
  where s.user_id = auth.uid() and s.photos_state = 'due' and public.app_role() = 'courier'
  order by s.ended_at desc limit 1
$function$;

CREATE OR REPLACE FUNCTION public.courier_shift_end(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := public.app_emp(); s public.shifts; okpos boolean;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.shifts where user_id = me and status = 'active' for update;
  if s.id is null then raise exception 'no active shift' using errcode = '22023'; end if;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'end', s.id, emp, s.vehicle_id);
  okpos := p_lat is not null and p_lng is not null and p_lat between -90 and 90 and p_lng between -180 and 180;
  update public.shifts set status = 'ended', ended_at = now(),
         end_lat = case when okpos then p_lat end, end_lng = case when okpos then p_lng end, end_acc = case when okpos then p_acc end
   where id = s.id returning * into s;
  if okpos then insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, emp, s.id, p_lat, p_lng, p_acc); end if;
  update public.courier_locations set state = 'off', shift_id = null,
         lat = case when okpos then p_lat else lat end, lng = case when okpos then p_lng else lng end,
         acc = case when okpos then p_acc else acc end, updated_at = now()
   where user_id = me;
  return to_jsonb(s);
end $function$;

CREATE OR REPLACE FUNCTION public.courier_shift_late_photos(p_photos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := public.app_emp(); s public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.shifts where user_id = me and photos_state = 'due' order by ended_at desc limit 1 for update;
  if s.id is null then raise exception 'no photos due' using errcode = '22023'; end if;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'end', s.id, emp, s.vehicle_id);
  update public.shifts set photos_state = 'late', photos_at = now(), photos_by = s.emp_name where id = s.id;
  return jsonb_build_object('id', s.id, 'photos_state', 'late');
end $function$;

CREATE OR REPLACE FUNCTION public.courier_shift_start(p_photos jsonb, p_lat double precision, p_lng double precision, p_acc integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); emp text := public.app_emp(); vid text; ename text; v record; s public.shifts;
begin
  if me is null or public.app_role() is distinct from 'courier' or emp is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'location required' using errcode = '22023';
  end if;
  select nullif(btrim(e.data->>'vehicleId'), ''), coalesce(nullif(btrim(e.data->>'name'), ''), '') into vid, ename from public.employees e where e.id = emp;
  if ename = '' then select coalesce(p.name, '') into ename from public.profiles p where p.id = me; end if;
  select x.id, x.data into v from public.vehicles x where x.id = vid;
  if vid is null or v.id is null then raise exception 'no vehicle' using errcode = '22023'; end if;
  if exists (select 1 from public.shifts where user_id = me and status = 'active') then raise exception 'shift already active' using errcode = '22023'; end if;
  if exists (select 1 from public.shifts where user_id = me and photos_state = 'due') then raise exception 'late photos required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('shift-vehicle:' || v.id));
  if exists (select 1 from public.shifts where vehicle_id = v.id and status = 'active') then raise exception 'vehicle in use' using errcode = '22023'; end if;

  insert into public.shifts (user_id, emp_id, emp_name, vehicle_id, vehicle_label, start_lat, start_lng, start_acc, is_test)
  values (me, emp, coalesce(ename, ''), v.id, concat_ws(' · ', nullif(v.data->>'type', ''), nullif(v.data->>'plate', '')), p_lat, p_lng, p_acc,
          coalesce((v.data->>'_test')::boolean, false))
  returning * into s;
  insert into public.shift_photos (shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes)
    select shift_id, user_id, emp_id, vehicle_id, kind, side, path, taken_at, lat, lng, acc, bytes from public._shift_photo_rows(p_photos, 'start', s.id, emp, v.id);
  update public.shifts set photos_state = 'covered', photos_at = now(), photos_by = s.emp_name where vehicle_id = v.id and photos_state = 'due';

  insert into public.courier_locations (user_id, emp_id, shift_id, lat, lng, acc, state, updated_at)
  values (me, emp, s.id, p_lat, p_lng, p_acc, 'on', now())
  on conflict (user_id) do update set emp_id = excluded.emp_id, shift_id = excluded.shift_id, lat = excluded.lat, lng = excluded.lng,
     acc = excluded.acc, state = 'on', updated_at = now();
  insert into public.location_log (user_id, emp_id, shift_id, lat, lng, acc) values (me, emp, s.id, p_lat, p_lng, p_acc);
  return to_jsonb(s);
end $function$;

CREATE OR REPLACE FUNCTION public.courier_top3()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with b as (
    select * from public.hs_reports
    where rep_date >= date_trunc('month', public.riyadh_today())::date
      and rep_date <= public.riyadh_today()
  ),
  perf as (select rider_id, sum(public.hs_n(data, 'completed_deliveries')) completed from b where kind = 'perf' group by rider_id),
  dist as (select rider_id, sum(public.hs_n(data, 'total_km')) km from b where kind = 'distance' group by rider_id),
  q as (select distinct on (rider_id) rider_id, upper(coalesce(data->>'segment', '')) seg from b where kind = 'quality' order by rider_id, rep_date desc),
  r as (
    select e.data->>'name' as name, p.completed, coalesce(d.km, 0) km,
           case q.seg when 'A' then 1 when 'B' then 2 when 'C' then 3 when 'D' then 4 when 'F' then 5 else 9 end seg_rank
    from perf p
    join public.employees e on btrim(e.data->>'rider') = p.rider_id
    left join dist d using (rider_id) left join q using (rider_id)
    where coalesce(p.completed, 0) > 0
  ),
  top as (select name, row_number() over (order by completed desc, seg_rank asc, km desc, name) rk from r)
  select case when public.app_role() is null then null else jsonb_build_object(
    'day', (select max(rep_date) from b),
    'list', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name) order by rk) from top where rk <= 3), '[]'::jsonb)) end
$function$;

CREATE OR REPLACE FUNCTION public.courier_track_token()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare me uuid := auth.uid(); sid uuid; tok text;
begin
  if me is null or public.app_role() is distinct from 'courier' then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into sid from public.shifts where user_id = me and status = 'active';
  if sid is null then return null; end if;
  tok := encode(extensions.gen_random_bytes(24), 'hex');
  update public.shifts set track_hash = encode(extensions.digest(tok, 'sha256'), 'hex') where id = sid;
  return tok;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_vehicle_free()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.app_role() is distinct from 'courier' then null else not exists (
    select 1 from public.shifts s
    where s.status = 'active' and s.user_id <> auth.uid()
      and s.vehicle_id = (select nullif(btrim(e.data->>'vehicleId'), '') from public.employees e where e.id = public.app_emp())) end
$function$;

CREATE OR REPLACE FUNCTION public.data_stamp()
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.app_role() is null then null
              else coalesce((select max(id) from public.audit_log), 0) end
$function$;

CREATE OR REPLACE FUNCTION public.data_stamp_tables()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.app_role() is null then null else jsonb_build_object(
    'employees', (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.employees),
    'vehicles',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.vehicles),
    'licenses',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.licenses),
    'requests',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.requests),
    'maint',     (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.maint),
    'settings',  (select count(*)::text || ':' || coalesce(max(updated_at)::text, '') from public.settings),
    'profiles',  (select md5(coalesce(string_agg(id::text || '|' || coalesce(name,'') || '|' || role || '|' || status || '|' || coalesce(emp_id,''), ';' order by id), '')) from public.profiles),
    'grants',    (select count(*)::text || ':' || coalesce(max(id)::text, '') from public.perm_grants)
  ) end
$function$;

CREATE OR REPLACE FUNCTION public.dept_step(p_emp text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case public.emp_dept(p_emp) when 'operations' then 'opm' when 'fleet' then 'flm' when 'hr' then 'hrm' when 'admin' then 'ceo' else null end
$function$;

CREATE OR REPLACE FUNCTION public.emp_dept(p_emp text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select data ->> 'dept' from public.employees where id = p_emp $function$;

CREATE OR REPLACE FUNCTION public.emp_email(p_emp text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select nullif(lower(btrim(data->>'email')), '') from public.employees where id = p_emp and coalesce(data->>'email', '') ~ '^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$' $function$;

CREATE OR REPLACE FUNCTION public.emp_mail_claim(p_limit integer)
 RETURNS SETOF emp_mail
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.emp_mail set status = 'expired', error = coalesce(error, 'mailbox not linked within 7 days')
   where status = 'pending' and created_at < now() - interval '7 days';
  update public.emp_mail set status = 'pending' where status = 'sending' and sent_at is null and created_at < now() - interval '15 minutes' and tries < 3;
  return query update public.emp_mail m set status = 'sending', tries = tries + 1
    where m.id in (select x.id from public.emp_mail x
                   where x.status = 'pending'
                     and (exists (select 1 from public.zoho_boxes b where b.dept = x.dept and (b.refresh_secret_id is not null or b.refresh_token is not null))
                          or exists (select 1 from public.zoho_boxes g where g.dept = 'general' and (g.refresh_secret_id is not null or g.refresh_token is not null)))
                   order by x.created_at limit p_limit for update of x skip locked)
    returning m.*;
end
$function$;

CREATE OR REPLACE FUNCTION public.emp_mail_docs()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e record; d record; td date := (now() at time zone 'Asia/Riyadh')::date; left_ int; n int := 0; nm_ar text; nm_en text;
begin
  for e in select id, data, public.emp_email(id) em from public.employees where public.emp_email(id) is not null loop
    for d in select * from (values ('iqamaExpiry', 'الإقامة', 'Iqama (residence permit)'), ('driverExpiry', 'رخصة القيادة', 'Driving licence'), ('ajeerExpiry', 'عقد أجير', 'Ajeer contract')) v(k, ar, en) loop
      if coalesce(e.data->>d.k, '') !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
      left_ := (e.data->>d.k)::date - td;
      if left_ not in (30, 7) then continue; end if;
      nm_ar := coalesce(nullif(e.data->>'name', ''), e.id); nm_en := coalesce(nullif(e.data->>'nameEn', ''), nm_ar);
      insert into public.emp_mail (key, emp_id, to_email, dept, subject, body_html, kind)
      values ('doc:' || e.id || ':' || d.k || ':' || (e.data->>d.k) || ':' || left_, e.id, e.em, 'hr',
        'تنبيه انتهاء ' || d.ar || ' · ' || d.en || ' expiry reminder',
        public.mail_bilingual('تنبيه: ' || d.ar || ' تنتهي بعد ' || left_ || ' يوم',
          'مرحباً ' || nm_ar || '،' || E'\n' || d.ar || ' الخاصة بك تنتهي بتاريخ ' || (e.data->>d.k) || ' (بعد ' || left_ || ' يوم).' || E'\n' || 'نرجو التواصل مع الموارد البشرية لتجديدها قبل الانتهاء.',
          'Reminder: your ' || d.en || ' expires in ' || left_ || ' days',
          'Hello ' || nm_en || ',' || E'\n' || 'Your ' || d.en || ' expires on ' || (e.data->>d.k) || ' (in ' || left_ || ' days).' || E'\n' || 'Please contact Human Resources to renew it before it expires.'),
        'doc_expiry')
      on conflict (key) do nothing;
      if found then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.emp_mail_done(p_id bigint, p_ok boolean, p_error text, p_zoho text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update public.emp_mail set status = case when p_ok then 'sent' when tries >= 3 then 'failed' else 'pending' end,
         sent_at = case when p_ok then now() end, error = case when p_ok then null else left(p_error, 500) end, zoho_id = p_zoho
   where id = p_id $function$;

CREATE OR REPLACE FUNCTION public.emp_mail_from_notice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n public.notifications; emp text; em text; typ text;
begin
  select * into n from public.notifications where id = new.notification_id;
  if n.id is null or n.kind not in ('notice', 'request_update', 'maint_update') then return new; end if;
  select emp_id into emp from public.profiles where id = new.user_id;
  em := public.emp_email(emp);
  if em is null then return new; end if;
  if coalesce(n.meta->>'ref_kind', '') = 'request' then select data->>'type' into typ from public.requests where id = n.meta->>'ref'; end if;
  if n.kind = 'notice' then typ := 'notice'; end if;
  insert into public.emp_mail (key, emp_id, to_email, dept, subject, body_html, kind)
  values ('n:' || n.id || ':' || new.user_id, emp, em, public.mail_dept_for(n.kind, typ),
          n.title || ' · ' || coalesce(n.meta->>'title_en', ''),
          public.mail_bilingual(n.title, n.body, coalesce(n.meta->>'title_en', n.title), coalesce(n.meta->>'body_en', n.body)), n.kind)
  on conflict (key) do nothing;
  return new;
exception when others then
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.employees_directory()
 RETURNS TABLE(id text, data jsonb, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_role text := public.app_role();
  v_emp  text := public.app_emp();
  v_hr   boolean := public.can_do('people', 'view');
  v_flt  boolean := public.can_do('fleet', 'view');
  v_dir  boolean := false;
begin
  if v_role is null then
    return;
  end if;

  if v_hr then
    return query
      select e.id, e.data, e.created_at, e.updated_at
      from public.employees e
      order by e.created_at asc, e.id asc;
    return;
  end if;

  v_dir := public.is_staff() and (
    v_role in ('ops_manager', 'ops_supervisor', 'fleet_manager', 'fleet_supervisor', 'finance_manager', 'accountant', 'cashier')
    or public.can_do('ops', 'view')
    or v_flt
    or public.can_do('finance', 'view')
  );

  if not v_dir then
    return query
      select e.id, e.data, e.created_at, e.updated_at
      from public.employees e
      where e.id = v_emp
      order by e.created_at asc, e.id asc;
    return;
  end if;

  return query
    select
      e.id,
      case
        when e.id = v_emp then e.data
        else jsonb_strip_nulls(
          jsonb_build_object(
            'id', e.id,
            'name', e.data->'name',
            'nameEn', e.data->'nameEn',
            'dept', e.data->'dept',
            'job', e.data->'job',
            'kind', e.data->'kind',
            'phone', e.data->'phone',
            'rider', e.data->'rider',
            'vehicleId', e.data->'vehicleId',
            'status', e.data->'status',
            'nationality', e.data->'nationality'
          ) || case when v_flt then jsonb_build_object(
            'iqamaNo', e.data->'iqamaNo',
            'iqamaExpiry', e.data->'iqamaExpiry',
            'driverNo', e.data->'driverNo',
            'driverExpiry', e.data->'driverExpiry',
            'ajeerNo', e.data->'ajeerNo',
            'ajeerExpiry', e.data->'ajeerExpiry'
          ) else '{}'::jsonb end
        )
      end as data,
      e.created_at,
      e.updated_at
    from public.employees e
    order by e.created_at asc, e.id asc;
end
$function$;

CREATE OR REPLACE FUNCTION public.fin_ack(p_id text, p_note text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; d jsonb; p jsonb; v jsonb; c jsonb; amt numeric; nd jsonb; veh text; nm text := public.fin_name();
begin
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; p := d->'pay';
  if coalesce(p->>'status', '') <> 'sent' then raise exception 'nothing to confirm' using errcode = '22023'; end if;
  c := public.fin_req_claimant(d, r.emp_id);
  if not public.fin_is_claimant(r.emp_id, '', c->>'name') then raise exception 'only the receiver confirms' using errcode = '42501'; end if;
  perform public.fin_check_open(public.fin_month());
  amt := round(coalesce(nullif(p->>'amount', '')::numeric, nullif(d->>'amount', '')::numeric, 0), 2);
  p := p || jsonb_build_object('status', 'done', 'ackBy', nm, 'ackAt', now()) || case when coalesce(p_note, '') <> '' then jsonb_build_object('ackNote', left(p_note, 200)) else '{}'::jsonb end;
  v := coalesce(p->'voucher', public.fin_voucher('pay', amt, 'oceanrise', c->>'name', public.fin_req_title(d), p_id, p->>'method', p->>'ref'));
  v := v || jsonb_build_object('status', 'issued', 'ackBy', nm, 'ackAt', p->'ackAt');
  p := p || jsonb_build_object('voucher', v);
  nd := d || jsonb_build_object('pay', p);
  if d->>'type' = 'advance' and not (d ? 'ded') then
    nd := nd || jsonb_build_object('ded', jsonb_build_object('status', 'due', 'amount', amt, 'at', public.fin_today(), 'kind', 'advance'));
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = nd, updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  select data->>'vehicleId' into veh from public.maint where id = d->>'maintId';
  perform public.fin_add_event(jsonb_build_object('kind', 'pay', 'src', 'request', 'src_id', p_id, 'src_type', d->>'type',
    'emp_id', r.emp_id, 'party', c->>'name', 'vehicle_id', coalesce(veh, ''), 'maint_id', coalesce(d->>'maintId', ''),
    'category', coalesce(d->>'category', ''), 'dept', coalesce(d->>'dept', public.emp_dept(r.emp_id), ''), 'method', p->>'method',
    'amount', amt, 'period', public.fin_month(), 'voucher_no', v->>'no', 'description', public.fin_req_title(d)));
  return p;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_ack_settle(p_src text, p_id text, p_note text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d jsonb; s jsonb; v jsonb; amt numeric; col boolean; ttl text; nm text := public.fin_name(); emp text;
begin
  if p_src = 'maint' then select data, emp_id into d, emp from public.maint where id = p_id for update;
  elsif p_src = 'request' then select data, emp_id into d, emp from public.requests where id = p_id and data->>'type' = 'custody' for update;
  else raise exception 'bad input' using errcode = '22023'; end if;
  if d is null then raise exception 'not found' using errcode = 'P0002'; end if;
  s := d->'settle';
  if s is null or coalesce(s->>'status', '') <> 'sent' then raise exception 'nothing to confirm' using errcode = '22023'; end if;
  if not public.fin_is_claimant(s->>'empId', s->>'userId', s->>'holder') then raise exception 'only the receiver confirms' using errcode = '42501'; end if;
  perform public.fin_check_open(public.fin_month());
  amt := round((s->>'amount')::numeric, 2); col := s->>'dir' = 'return';
  ttl := p_id || ' · ' || case when p_src = 'maint' then coalesce(d->>'issue', '') else public.fin_req_title(d) end;
  s := s || jsonb_build_object('status', 'settled', 'ackBy', nm, 'ackAt', now()) || case when coalesce(p_note, '') <> '' then jsonb_build_object('ackNote', left(p_note, 200)) else '{}'::jsonb end;
  v := coalesce(s->'voucher', public.fin_voucher(case when col then 'collect' else 'pay' end, amt,
         case when col then s->>'holder' else 'oceanrise' end, case when col then 'oceanrise' else s->>'holder' end, ttl, p_id, s->>'method', s->>'ref'));
  v := v || jsonb_build_object('status', 'issued', 'ackBy', nm, 'ackAt', s->'ackAt');
  s := s || jsonb_build_object('voucher', v);
  perform set_config('app.fin', 'on', true);
  if p_src = 'maint' then update public.maint set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id;
  else update public.requests set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id; end if;
  perform set_config('app.fin', '', true);
  perform public.fin_add_event(jsonb_build_object('kind', case when col then 'collect' else 'pay' end, 'src', p_src, 'src_id', p_id,
    'src_type', case when p_src = 'maint' then 'maint_settle' else 'custody_clear' end, 'emp_id', coalesce(s->>'empId', ''), 'party', coalesce(s->>'holder', ''),
    'vehicle_id', case when p_src = 'maint' then coalesce(d->>'vehicleId', '') else '' end, 'maint_id', case when p_src = 'maint' then p_id else '' end,
    'dept', coalesce(public.emp_dept(s->>'empId'), ''), 'method', s->>'method', 'amount', amt, 'period', public.fin_month(), 'voucher_no', v->>'no', 'description', ttl));
  return s;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_add_event(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.fin_events(kind, src, src_id, src_type, emp_id, party, vehicle_id, maint_id, category, dept, method, amount,
                                period, event_date, voucher_no, description, created_by, created_name)
  values (p->>'kind', p->>'src', p->>'src_id', p->>'src_type', coalesce(p->>'emp_id', ''), coalesce(p->>'party', ''),
          coalesce(p->>'vehicle_id', ''), coalesce(p->>'maint_id', ''), coalesce(p->>'category', ''), coalesce(p->>'dept', ''),
          coalesce(p->>'method', ''), (p->>'amount')::numeric, p->>'period', public.fin_today(), coalesce(p->>'voucher_no', ''),
          coalesce(p->>'description', ''), auth.uid(), public.fin_name())
  on conflict (src, src_id, src_type, kind) do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_calc_settle(p_id text, n jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare issued numeric; spent numeric; diff numeric; h record; emp text := ''; uid text := ''; nm text := ''; pr record;
begin
  select coalesce(sum(nullif(data->>'amount', '')::numeric), 0) into issued from public.requests
   where data->>'maintId' = p_id and data->>'type' in ('custody_maint', 'parts') and data->>'status' = 'approved';
  spent := coalesce(nullif(nullif(n->'invoice'->>'amount', '')::numeric, 0), nullif(n->>'cost', '')::numeric, 0);
  diff := round(issued - spent, 2);
  if issued = 0 or diff = 0 then return null; end if;
  select emp_id, data->>'holderName' hn into h from public.requests
   where data->>'maintId' = p_id and data->>'type' in ('custody_maint', 'parts') and data->>'status' = 'approved'
     and (coalesce(emp_id, '') <> '' or coalesce(data->>'holderName', '') <> '')
   order by created_at desc, id desc limit 1;
  if found then
    emp := coalesce(h.emp_id, '');
    nm := coalesce(nullif((select e.data->>'name' from public.employees e where e.id = h.emp_id), ''), h.hn, '');
  elsif coalesce(n->>'assignedTo', '') <> '' then
    select * into pr from public.profiles where id::text = n->>'assignedTo';
    if found then
      emp := coalesce(pr.emp_id, ''); uid := pr.id::text;
      nm := coalesce(nullif((select e.data->>'name' from public.employees e where e.id = pr.emp_id), ''), nullif(pr.name, ''), pr.username, '');
    end if;
  else
    nm := coalesce(n->>'assignedName', '');
  end if;
  return jsonb_build_object('issued', issued, 'spent', spent, 'amount', abs(diff), 'dir', case when diff > 0 then 'return' else 'reimburse' end,
    'empId', emp, 'userId', uid, 'holder', nm, 'status', 'due', 'at', public.fin_today());
end $function$;

CREATE OR REPLACE FUNCTION public.fin_check_open(m text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if m is null or m !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'bad month' using errcode = '22023'; end if;
  if public.fin_month_closed(m) then raise exception 'period closed' using errcode = '22023'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_clear_decide(p_id text, p_ok boolean, p_note text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; d jsonb; cl jsonb; c jsonb; amt numeric; sp numeric; diff numeric; nd jsonb;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; cl := d->'clear';
  if coalesce(cl->>'status', '') <> 'review' then raise exception 'nothing to decide' using errcode = '22023'; end if;
  if cl->>'byId' = auth.uid()::text then raise exception 'you cannot approve your own clearance' using errcode = '42501'; end if;
  cl := cl || jsonb_build_object('status', case when p_ok then 'approved' else 'rejected' end, 'decidedBy', public.fin_name(), 'decidedAt', now(), 'decisionNote', left(coalesce(p_note, ''), 200));
  nd := d || jsonb_build_object('clear', cl);
  if p_ok then
    perform public.fin_check_open(public.fin_month());
    c := public.fin_req_claimant(d, r.emp_id);
    amt := round(coalesce(nullif(d->'pay'->>'amount', '')::numeric, nullif(d->>'amount', '')::numeric, 0), 2);
    sp := round((cl->>'spent')::numeric, 2); diff := amt - sp;
    if diff <> 0 then
      nd := nd || jsonb_build_object('settle', jsonb_build_object('issued', amt, 'spent', sp, 'amount', abs(diff), 'dir', case when diff > 0 then 'return' else 'reimburse' end,
              'empId', r.emp_id, 'userId', '', 'holder', c->>'name', 'status', 'due', 'at', public.fin_today()));
    end if;
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = nd, updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  if p_ok and sp > 0 then
    perform public.fin_add_event(jsonb_build_object('kind', 'clear', 'src', 'request', 'src_id', p_id, 'src_type', 'custody',
      'emp_id', r.emp_id, 'party', c->>'name', 'dept', coalesce(public.emp_dept(r.emp_id), ''), 'amount', sp, 'period', public.fin_month(),
      'description', public.fin_req_title(d)));
  end if;
  return cl;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_clear_submit(p_id text, p_spent numeric, p_files jsonb DEFAULT '[]'::jsonb, p_note text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; d jsonb; c jsonb; cl jsonb; sp numeric := round(coalesce(p_spent, -1), 2);
begin
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data;
  if d->>'type' <> 'custody' or coalesce(d->>'status', '') <> 'approved' or coalesce(d->'pay'->>'status', '') <> 'done' then
    raise exception 'nothing to clear' using errcode = '22023'; end if;
  if coalesce(d->'clear'->>'status', '') in ('review', 'approved') or d ? 'settle' then raise exception 'already submitted' using errcode = '22023'; end if;
  c := public.fin_req_claimant(d, r.emp_id);
  if not public.fin_is_claimant(r.emp_id, '', c->>'name') then raise exception 'only the holder clears' using errcode = '42501'; end if;
  if sp < 0 or sp > 10000000 or not public.fin_files_ok(p_files) then raise exception 'bad input' using errcode = '22023'; end if;
  if sp > 0 and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then raise exception 'invoices required' using errcode = '22023'; end if;
  cl := jsonb_build_object('status', 'review', 'spent', sp, 'files', coalesce(p_files, '[]'::jsonb), 'note', left(coalesce(p_note, ''), 300),
        'at', public.fin_today(), 'by', public.fin_name(), 'byId', auth.uid()::text);
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('clear', cl), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  return cl;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_close_month(p_month text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.app_role() not in ('finance_manager', 'ceo') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' or p_month > public.fin_month() then raise exception 'bad month' using errcode = '22023'; end if;
  insert into public.fin_periods(month, status, closed_by, closed_name, closed_at) values (p_month, 'closed', auth.uid(), public.fin_name(), now())
  on conflict (month) do update set status = 'closed', closed_by = auth.uid(), closed_name = public.fin_name(), closed_at = now();
end $function$;

CREATE OR REPLACE FUNCTION public.fin_deduct(p_id text, p_month text, p_note text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; d jsonb; x jsonb; amt numeric;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; x := d->'ded';
  if d->>'type' not in ('notice', 'advance') or coalesce(d->>'status', '') <> 'approved' or coalesce(x->>'status', '') <> 'due' then
    raise exception 'nothing to deduct' using errcode = '22023'; end if;
  perform public.fin_check_open(p_month);
  amt := round((x->>'amount')::numeric, 2);
  x := x || jsonb_build_object('status', 'done', 'month', p_month, 'by', public.fin_name(), 'doneAt', public.fin_today(), 'note', left(coalesce(p_note, ''), 200));
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('ded', x), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  if amt > 0 then
    perform public.fin_add_event(jsonb_build_object('kind', 'deduction', 'src', 'request', 'src_id', p_id, 'src_type', d->>'type',
      'emp_id', r.emp_id, 'party', coalesce(nullif(d->>'subjectName', ''), public.fin_req_claimant(d, r.emp_id)->>'name'),
      'dept', coalesce(public.emp_dept(r.emp_id), ''), 'amount', amt, 'period', p_month, 'description', public.fin_req_title(d)));
  end if;
  return x;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_export(p_month text, p_mark boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare out jsonb; b text;
begin
  if not public.can_do('finance', 'view') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'bad month' using errcode = '22023'; end if;
  if p_mark then
    if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
    if not public.fin_month_closed(p_month) then raise exception 'close the month first' using errcode = '22023'; end if;
    b := 'EXP-' || replace(p_month, '-', '') || '-' || to_char(now() at time zone 'Asia/Riyadh', 'DDHH24MISS');
    update public.fin_events set export_status = 'exported', batch = b, exported_at = now(), exported_by = auth.uid()
     where period = p_month and export_status = 'pending';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'ref', e.ref, 'date', e.event_date, 'period', e.period, 'kind', e.kind, 'type', e.src_type, 'source', e.src_id,
      'account', coalesce(nullif(mc.account, ''), nullif(mt.account, ''), nullif(mk.account, ''), ''),
      'cost_center', coalesce(nullif(mv.cost_center, ''), nullif(md.cost_center, ''), nullif(mt.cost_center, ''), ''),
      'amount', e.amount, 'emp_id', e.emp_id, 'party', e.party, 'vehicle_id', e.vehicle_id, 'maint_id', e.maint_id,
      'category', e.category, 'dept', e.dept, 'method', e.method, 'voucher', e.voucher_no, 'description', e.description,
      'status', e.export_status, 'batch', e.batch) order by e.id), '[]'::jsonb) into out
    from public.fin_events e
    left join public.fin_map mc on mc.key = 'cat:' || e.category
    left join public.fin_map mt on mt.key = 'type:' || e.src_type
    left join public.fin_map mk on mk.key = 'kind:' || e.kind
    left join public.fin_map mv on mv.key = 'veh:' || e.vehicle_id
    left join public.fin_map md on md.key = 'dept:' || e.dept
   where e.period = p_month;
  return out;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_files_ok(f jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_typeof(coalesce(f, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(f, '[]'::jsonb)) <= 10
     and public.jsonb_paths_ok(coalesce(f, '[]'::jsonb), '{}'::jsonb)
$function$;

CREATE OR REPLACE FUNCTION public.fin_flag()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select coalesce(current_setting('app.fin', true), '') = 'on' $function$;

CREATE OR REPLACE FUNCTION public.fin_is_claimant(p_emp text, p_user text, p_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.app_role() is null then return false; end if;
  if coalesce(p_user, '') <> '' then return coalesce(p_user = auth.uid()::text, false); end if;
  if coalesce(p_emp, '') <> '' and exists (select 1 from public.profiles where emp_id = p_emp and status = 'active') then
    return coalesce(p_emp = public.app_emp(), false);
  end if;
  if coalesce(p_emp, '') = '' and coalesce(p_name, '') <> ''
     and exists (select 1 from public.profiles where coalesce(nullif(name, ''), username) = p_name and status = 'active') then
    return coalesce(public.is_staff() and public.fin_name() = p_name, false);
  end if;
  return coalesce(public.app_role() = 'ceo', false);
end $function$;

CREATE OR REPLACE FUNCTION public.fin_map_set(p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x jsonb; n int := 0;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad rows' using errcode = '22023'; end if;
  for x in select * from jsonb_array_elements(p_rows) loop
    if coalesce(btrim(x->>'account'), '') = '' and coalesce(btrim(x->>'cost_center'), '') = '' then
      delete from public.fin_map where key = x->>'key';
    else
      insert into public.fin_map(key, account, cost_center, updated_at, updated_by)
      values (x->>'key', left(btrim(coalesce(x->>'account', '')), 40), left(btrim(coalesce(x->>'cost_center', '')), 40), now(), auth.uid())
      on conflict (key) do update set account = excluded.account, cost_center = excluded.cost_center, updated_at = now(), updated_by = auth.uid();
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_month()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select to_char(now() at time zone 'Asia/Riyadh', 'YYYY-MM') $function$;

CREATE OR REPLACE FUNCTION public.fin_month_closed(m text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select exists (select 1 from public.fin_periods where month = m and status = 'closed') $function$;

CREATE OR REPLACE FUNCTION public.fin_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select coalesce((select coalesce(nullif(name, ''), username) from public.profiles where id = auth.uid()), '') $function$;

CREATE OR REPLACE FUNCTION public.fin_pay(p_id text, p_method text, p_ref text DEFAULT ''::text, p_note text DEFAULT ''::text, p_files jsonb DEFAULT '[]'::jsonb, p_doc text DEFAULT 'proof'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; d jsonb; amt numeric; c jsonb; p jsonb;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  d := r.data; amt := round(coalesce(nullif(d->>'amount', '')::numeric, 0), 2);
  if coalesce(d->>'type', '') not in ('custody', 'advance', 'parts', 'custody_maint', 'expense', 'supplies', 'doc_renew')
     or coalesce(d->>'status', '') <> 'approved' or amt <= 0 then
    raise exception 'not payable' using errcode = '22023';
  end if;
  if coalesce(d->'pay'->>'status', 'due') <> 'due' then raise exception 'already paid' using errcode = '22023'; end if;
  if p_method not in ('transfer', 'cash', 'cheque') or p_doc not in ('proof', 'voucher', 'both') or not public.fin_files_ok(p_files) then
    raise exception 'bad input' using errcode = '22023';
  end if;
  if p_doc <> 'voucher' and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then raise exception 'proof required' using errcode = '22023'; end if;
  perform public.fin_check_open(public.fin_month());
  c := public.fin_req_claimant(d, r.emp_id);
  p := jsonb_build_object('status', 'sent', 'method', p_method, 'ref', left(coalesce(p_ref, ''), 80), 'note', left(coalesce(p_note, ''), 200),
         'files', coalesce(p_files, '[]'::jsonb), 'doc', p_doc, 'by', public.fin_name(), 'at', public.fin_today(), 'sentAt', now(), 'amount', amt);
  if p_doc <> 'proof' then
    p := p || jsonb_build_object('voucher', public.fin_voucher('pay', amt, 'oceanrise', c->>'name', public.fin_req_title(d), p_id, p_method, p->>'ref'));
  end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('pay', p), updated_at = now() where id = p_id;
  perform set_config('app.fin', '', true);
  return p;
end
$function$;

CREATE OR REPLACE FUNCTION public.fin_reopen_month(p_month text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.app_role() <> 'ceo' then raise exception 'only the CEO reopens a month' using errcode = '42501'; end if;
  update public.fin_periods set status = 'open', reopened_by = auth.uid(), reopened_name = public.fin_name(), reopened_at = now() where month = p_month and status = 'closed';
  if not found then raise exception 'month is not closed' using errcode = '22023'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_req_claimant(d jsonb, p_emp text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('empId', coalesce(p_emp, ''), 'name',
    coalesce(nullif((select e.data->>'name' from public.employees e where e.id = p_emp), ''), nullif(d->>'holderName', ''), d->>'from', ''))
$function$;

CREATE OR REPLACE FUNCTION public.fin_req_title(d jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select left(case when d->>'type' = 'task' then coalesce(d->>'title', '') else coalesce(nullif(d->>'details', ''), d->>'type', '') end, 90) $function$;

CREATE OR REPLACE FUNCTION public.fin_settle(p_src text, p_id text, p_method text, p_ref text DEFAULT ''::text, p_note text DEFAULT ''::text, p_files jsonb DEFAULT '[]'::jsonb, p_doc text DEFAULT 'proof'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d jsonb; s jsonb; dir text; amt numeric; ttl text; col boolean;
begin
  if not public.can_do('finance', 'edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_src = 'maint' then select data into d from public.maint where id = p_id for update;
  elsif p_src = 'request' then select data into d from public.requests where id = p_id and data->>'type' = 'custody' for update;
  else raise exception 'bad input' using errcode = '22023'; end if;
  if d is null then raise exception 'not found' using errcode = 'P0002'; end if;
  s := d->'settle';
  if s is null or coalesce(s->>'status', '') <> 'due' then raise exception 'nothing to settle' using errcode = '22023'; end if;
  dir := s->>'dir'; amt := round((s->>'amount')::numeric, 2); col := dir = 'return';
  if (col and p_method not in ('cash', 'transfer', 'salary', 'carry')) or (not col and p_method not in ('reimb', 'transfer'))
     or p_doc not in ('proof', 'voucher', 'both') or not public.fin_files_ok(p_files) then raise exception 'bad input' using errcode = '22023'; end if;
  if p_method not in ('salary', 'carry') and p_doc <> 'voucher' and jsonb_array_length(coalesce(p_files, '[]'::jsonb)) = 0 then
    raise exception 'proof required' using errcode = '22023'; end if;
  perform public.fin_check_open(public.fin_month());
  ttl := p_id || ' · ' || case when p_src = 'maint' then coalesce(d->>'issue', '') else public.fin_req_title(d) end;
  s := s || jsonb_build_object('status', 'sent', 'method', p_method, 'ref', left(coalesce(p_ref, ''), 80), 'note', left(coalesce(p_note, ''), 200),
       'files', coalesce(p_files, '[]'::jsonb), 'sentAt', now(), 'settledAt', public.fin_today(), 'settledBy', public.fin_name());
  if p_doc <> 'proof' or p_method in ('salary', 'carry') then
    s := s || jsonb_build_object('voucher', public.fin_voucher(case when col then 'collect' else 'pay' end, amt,
           case when col then s->>'holder' else 'oceanrise' end, case when col then 'oceanrise' else s->>'holder' end, ttl, p_id, p_method, s->>'ref'));
  end if;
  perform set_config('app.fin', 'on', true);
  if p_src = 'maint' then update public.maint set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id;
  else update public.requests set data = data || jsonb_build_object('settle', s), updated_at = now() where id = p_id; end if;
  perform set_config('app.fin', '', true);
  return s;
end $function$;

CREATE OR REPLACE FUNCTION public.fin_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select (now() at time zone 'Asia/Riyadh')::date $function$;

CREATE OR REPLACE FUNCTION public.fin_voucher(p_dir text, p_amount numeric, p_from text, p_to text, p_purpose text, p_ref text, p_method text, p_reference text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('no', 'RV-' || lpad(nextval('public.fin_voucher_seq')::text, 5, '0'),
    'issuedAt', public.fin_today(), 'issuedBy', public.fin_name(), 'status', 'draft', 'dir', p_dir,
    'amount', p_amount, 'from', coalesce(p_from, ''), 'to', coalesce(p_to, ''), 'purpose', left(coalesce(p_purpose, ''), 120),
    'ref', p_ref, 'method', coalesce(p_method, ''), 'reference', coalesce(p_reference, ''))
$function$;

CREATE OR REPLACE FUNCTION public.fleet_cat(k text, c text, en boolean)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case when en then case c
      when 'no_start' then 'does not start' when 'battery' then 'battery' when 'tire' then 'tyre' when 'overheat' then 'overheating'
      when 'fuel' then 'out of fuel' when 'engine' then 'engine' when 'brakes' then 'brakes' when 'ac' then 'air conditioning'
      when 'electrical' then 'electrical' when 'noise' then 'strange noise' when 'leak' then 'oil or water leak' else 'other' end
    else case c
      when 'no_start' then 'لا تعمل' when 'battery' then 'البطارية' when 'tire' then 'الإطار' when 'overheat' then 'ارتفاع الحرارة'
      when 'fuel' then 'نفاد الوقود' when 'engine' then 'المحرك' when 'brakes' then 'المكابح' when 'ac' then 'التكييف'
      when 'electrical' then 'الكهرباء' when 'noise' then 'صوت غير طبيعي' when 'leak' then 'تسريب زيت أو ماء' else 'أخرى' end end $function$;

CREATE OR REPLACE FUNCTION public.fleet_ev(d jsonb, ev text, extra jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select d || jsonb_build_object('timeline', coalesce(d->'timeline', '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object('at', now(), 'ev', ev, 'by', public.fleet_me()->>'name') || extra)) $function$;

CREATE OR REPLACE FUNCTION public.fleet_flag()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select coalesce(current_setting('app.fleet', true), '') = 'on' $function$;

CREATE OR REPLACE FUNCTION public.fleet_managers()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(id), '{}') from public.profiles where role in ('fleet_manager','fleet_supervisor') and status = 'active' $function$;

CREATE OR REPLACE FUNCTION public.fleet_me()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('uid', p.id, 'name', coalesce(nullif(e.data->>'name',''), nullif(p.name,''), p.username), 'empId', coalesce(p.emp_id, ''))
  from public.profiles p left join public.employees e on e.id = nullif(p.emp_id, '') where p.id = auth.uid() $function$;

CREATE OR REPLACE FUNCTION public.fleet_next_id()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select 'M-' || lpad((coalesce(max(nullif(regexp_replace(id, '\D', '', 'g'), '')::int), 0) + 1)::text, 3, '0') from public.maint $function$;

CREATE OR REPLACE FUNCTION public.fleet_rank(k text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case k when 'accident' then 1 when 'breakdown' then 2 when 'mechanical' then 3 when 'service' then 4 else 3 end $function$;

CREATE OR REPLACE FUNCTION public.fleet_set_emp_vehicle(p_emp text, p_vehicle text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_veh text := coalesce(btrim(p_vehicle), '');
begin
  if not (public.can_do('fleet', 'edit') or public.can_do('people', 'edit')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(btrim(p_emp), '') = '' or not exists (select 1 from public.employees where id = p_emp) then
    raise exception 'employee not found' using errcode = 'P0002';
  end if;
  if v_veh <> '' and not exists (select 1 from public.vehicles where id = v_veh) then
    raise exception 'vehicle not found' using errcode = 'P0002';
  end if;

  update public.employees
  set data = jsonb_set(coalesce(data, '{}'::jsonb), '{vehicleId}', to_jsonb(v_veh), true),
      updated_at = now()
  where id = p_emp;
  return true;
end
$function$;

CREATE OR REPLACE FUNCTION public.fleet_techs()
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(array_agg(id), '{}') from public.profiles where role = 'technician' and status = 'active' $function$;

CREATE OR REPLACE FUNCTION public.fleet_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select (now() at time zone 'Asia/Riyadh')::date $function$;

CREATE OR REPLACE FUNCTION public.fleet_vlog(p_vid text, p_text text, p_status text DEFAULT NULL::text, p_last boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(p_vid, '') = '' then return; end if;
  update public.vehicles set
    data = data
      || jsonb_build_object('log', coalesce(data->'log', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('date', public.fleet_today(), 'text', p_text)))
      || case when p_status is null then '{}'::jsonb else jsonb_build_object('status', p_status) end
      || case when p_last then jsonb_build_object('lastMaintenance', public.fleet_today()) else '{}'::jsonb end,
    updated_at = now()
  where id = p_vid;
end $function$;

CREATE OR REPLACE FUNCTION public.fleet_vready(p_vid text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(p_vid, '') = '' then return; end if;
  if not exists (select 1 from public.maint where data->>'vehicleId' = p_vid and data->>'status' in ('open','purchased')) then
    update public.vehicles set data = data || '{"status":"ready"}'::jsonb, updated_at = now() where id = p_vid and data->>'status' = 'maintenance';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.geo_m(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
 RETURNS double precision
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select 2 * 6371000 * asin(sqrt(power(sin(radians(b_lat - a_lat) / 2), 2)
       + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2))) $function$;

CREATE OR REPLACE FUNCTION public.guard_employee_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  if can_do('people','edit') then return new; end if;
  if (old.data - 'vehicleId') is distinct from (new.data - 'vehicleId') then
    raise exception 'only the vehicle assignment can change' using errcode = '42501';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.guard_maint_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  new.created_by := auth.uid();
  new.data := new.data - 'settle';
  if not public.jsonb_paths_ok(new.data, '{}'::jsonb) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.guard_maint_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o jsonb := old.data; n jsonb := new.data; st jsonb;
begin
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  if not fleet_flag() and not public.jsonb_paths_ok(n, o) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  if coalesce(o->>'status','') <> 'closed' and coalesce(n->>'status','') = 'closed' then
    if o->'settle' is null or o->'settle'->>'status' = 'due' then
      st := fin_calc_settle(new.id, n);
      new.data := case when st is null then n - 'settle' else n || jsonb_build_object('settle', st) end;
    elsif o ? 'settle' then
      new.data := n || jsonb_build_object('settle', o->'settle');
    end if;
    n := new.data;
  elsif (o->'settle') is distinct from (n->'settle') then
    raise exception 'the settlement is changed only by finance' using errcode = '42501';
  end if;
  if fleet_flag() then return new; end if;
  if coalesce(o->>'status','') = 'requested' and coalesce(n->>'status','') <> 'requested' then
    if coalesce(n->>'status','') not in ('open','declined') then raise exception 'a reported fault is accepted or declined first' using errcode = '42501'; end if;
    if not can_do('fleet','approve') then raise exception 'only the fleet manager decides' using errcode = '42501'; end if;
    if old.created_by = auth.uid() then raise exception 'you cannot approve your own request' using errcode = '42501'; end if;
  end if;
  if can_do('fleet','edit') then return new; end if;
  if (o - '_delReason') is distinct from (n - '_delReason') or new.emp_id is distinct from old.emp_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.guard_notice_text()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(old.data->>'type', '') <> 'notice' then return new; end if;
  if (old.data->'details') is distinct from (new.data->'details') then
    raise exception 'the reason of a notice is fixed' using errcode = '42501'; end if;
  if (old.data->'detailsEn') is distinct from (new.data->'detailsEn') then
    if coalesce(old.data->>'detailsEn', '') <> '' or not public.can_do('people', 'edit')
       or length(btrim(coalesce(new.data->>'detailsEn', ''))) = 0 or length(new.data->>'detailsEn') > 250 then
      raise exception 'the English reason is added once, by HR' using errcode = '42501'; end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.guard_profile_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid();
begin
  if me is not null then
    if old.id = me and (new.role is distinct from old.role or new.status is distinct from old.status) then
      raise exception 'you cannot change your own role or status' using errcode = '42501';
    end if;
    if new.role = 'ceo' and old.role is distinct from 'ceo' and public.app_role() is distinct from 'ceo' then
      raise exception 'only the CEO can give the CEO role' using errcode = '42501';
    end if;
    if old.role = 'ceo' and public.app_role() is distinct from 'ceo' then
      raise exception 'only the CEO can change a CEO account' using errcode = '42501';
    end if;
  end if;

  if (new.status is distinct from old.status and new.status <> 'active')
     or (new.role is distinct from old.role) then
    perform public.admin_revoke_user_sessions(new.id);
  end if;

  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.guard_request_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := app_role(); ty text := new.data->>'type'; me uuid := auth.uid();
  steps text[]; wf jsonb := '[]'::jsonb; skip boolean := true; i int; n int; ok boolean; nm text;
  td date := public.riyadh_today();
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  new.created_by := me;
  ok := case
    when ty = 'task' then can_do('overview','edit')
    when ty in ('leave','advance','custody','general') then (new.emp_id = '' and is_staff()) or new.emp_id = coalesce(app_emp(),'#') or can_do('people','edit')
    when ty in ('balance','iqama_renew','license_renew','doc_renew') then can_do('people','full')
    when ty = 'notice' then can_do('people','edit') or r in ('ceo','ops_manager','fleet_manager','finance_manager')
    when ty in ('parts','supplies') then can_do('fleet','edit') or r = 'technician'
    when ty = 'custody_maint' then can_do('fleet','edit')
    when ty = 'hire_courier' then can_do('ops','full')
    when ty = 'expense' then r in ('ceo','ops_manager')
    when ty = 'ops_request' then r in ('ceo','ops_manager')
    else false end;
  if not coalesce(ok, false) then raise exception 'you cannot create this request' using errcode = '42501'; end if;
  if not public.jsonb_paths_ok(new.data, '{}'::jsonb) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  if new.data ?| array['pay','ded','clear','settle'] then
    raise exception 'new requests must be pending' using errcode = '42501';
  end if;
  if ty = 'task' then
    new.data := new.data || jsonb_build_object('createdBy', me::text);
    return new;
  end if;
  if coalesce(new.data->>'status','') <> 'pending' then
    raise exception 'new requests must be pending' using errcode = '42501';
  end if;
  perform public.req_check(ty, new.data, new.emp_id);
  if ty = 'notice' then
    if coalesce(new.emp_id, '') = '' then raise exception 'a notice needs an employee' using errcode = '22023'; end if;
    if jsonb_typeof(new.data->'deduct') is distinct from 'number' or (new.data->>'deduct')::numeric < 0 then
      new.data := new.data || jsonb_build_object('deduct', 0);
    end if;
    select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
    new.data := new.data || jsonb_build_object('issuedBy', nm, 'issuedRole', r);
  end if;
  select coalesce(nullif(name,''), r) into nm from public.profiles where id = me;
  steps := wf_route(ty, new.emp_id, coalesce(nullif(new.data->>'amount','')::numeric, 0)); n := array_length(steps, 1);
  if ty = 'notice' and r = 'ceo' then
    wf := jsonb_build_array(jsonb_build_object('role', 'ceo', 'status', 'done', 'by', nm, 'at', td, 'note', '', 'auto', true),
                            jsonb_build_object('role', 'hrx', 'status', 'current'));
  else
    for i in 1..n loop
      if skip and i < n and r = any(step_roles(steps[i])) then
        wf := wf || jsonb_build_object('role', steps[i], 'status', 'done', 'by', nm, 'at', td, 'note', '', 'auto', true);
      else
        wf := wf || jsonb_build_object('role', steps[i], 'status', case when skip then 'current' else 'pending' end);
        skip := false;
      end if;
    end loop;
  end if;
  new.data := new.data || jsonb_build_object('workflow', wf, 'createdBy', me::text);
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.guard_request_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r text := app_role(); me text := auth.uid()::text;
  o jsonb := old.data; n jsonb := new.data;
  cur text; k int; len int; amt numeric; lim numeric;
  os text[]; ns text[]; oro text[]; nro text[]; i int; is_ceo boolean := can_do('approvals','full');
  is_notice boolean := coalesce(old.data->>'type','') = 'notice';
  final_ok boolean := false; esc boolean := false;
begin
  if r is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if new.id <> old.id then raise exception 'id is fixed' using errcode = '42501'; end if;
  new.created_by := old.created_by;
  if fin_flag() then return new; end if;
  if not public.jsonb_paths_ok(n, o) then
    raise exception 'bad file' using errcode = '42501';
  end if;
  if (o->>'type') is distinct from (n->>'type') then raise exception 'type is fixed' using errcode = '42501'; end if;
  if o->>'type' <> 'task' then
    select w->>'role', w.ord::int - 1 into cur, k
      from jsonb_array_elements(coalesce(o->'workflow','[]'::jsonb)) with ordinality w(w, ord)
      where w->>'status' = 'current' limit 1;
  end if;
  if (o->'amount') is distinct from (n->'amount') and not is_ceo then
    if not (coalesce(o->>'type','') in ('parts','supplies') and coalesce(o->>'status','') = 'pending' and cur = 'flm'
            and r = any(step_roles('flm')) and coalesce(nullif(n->>'amount','')::numeric, 0) >= 0) then
      raise exception 'amount is fixed' using errcode = '42501';
    end if;
  end if;
  if is_notice and (o->'deduct') is distinct from (n->'deduct') and not is_ceo then
    raise exception 'the deduction amount is fixed' using errcode = '42501';
  end if;
  if (n->>'createdBy') is distinct from (o->>'createdBy') then raise exception 'creator is fixed' using errcode = '42501'; end if;
  if (n->>'issuedBy') is distinct from (o->>'issuedBy') and not is_ceo then raise exception 'the issuer is fixed' using errcode = '42501'; end if;
  if new.emp_id is distinct from old.emp_id and not is_ceo then
    raise exception 'the employee of a request is fixed' using errcode = '42501';
  end if;
  if o->>'type' <> 'task' then
    if (o->'assignedTo') is distinct from (n->'assignedTo') or (o->'assignedName') is distinct from (n->'assignedName')
       or (o->'assignLog') is distinct from (n->'assignLog') then
      if is_notice then raise exception 'a notice cannot be delegated' using errcode = '42501'; end if;
      if not (is_ceo or (coalesce(o->>'status','') = 'pending' and cur is not null and can_do('approvals','approve')
                         and r = any(step_roles(cur)))) then
        raise exception 'you cannot assign this request' using errcode = '42501';
      end if;
    end if;
  end if;
  if (o->'workflow') is distinct from (n->'workflow') or (o->>'status') is distinct from (n->>'status') then
    if o->>'type' = 'task' then
      if not can_do('overview','edit') then raise exception 'not allowed' using errcode = '42501'; end if;
    else
      if cur is null or coalesce(o->>'status','') <> 'pending' or not can_do('approvals','approve')
         or not (r = any(step_roles(cur)) or (not is_notice and coalesce(o->>'assignedTo','') = me)) then
        raise exception 'you cannot decide this step' using errcode = '42501';
      end if;
      if coalesce(old.created_by::text, o->>'createdBy', '') = me then
        raise exception 'you cannot approve your own request' using errcode = '42501';
      end if;
      select array_agg(w->>'role' order by ord), array_agg(w->>'status' order by ord) into oro, os from jsonb_array_elements(o->'workflow') with ordinality x(w, ord);
      select array_agg(w->>'role' order by ord), array_agg(w->>'status' order by ord) into nro, ns from jsonb_array_elements(n->'workflow') with ordinality x(w, ord);
      len := array_length(os, 1);
      amt := coalesce(nullif(n->>'amount','')::numeric, 0);
      if nro is distinct from oro then
        if nro = oro || 'ceo'::text and k + 1 = len and ns[len] = 'done' and ns[len + 1] = 'current' and coalesce(n->>'status','') = 'pending'
           and amt > 0 and r <> 'ceo' then
          select nullif(value->>r,'')::numeric into lim from public.settings where key = 'limits';
          if lim is not null and amt <= lim then raise exception 'route is fixed' using errcode = '42501'; end if;
          esc := true;
        else
          raise exception 'route is fixed' using errcode = '42501';
        end if;
      end if;
      for i in 1..len loop
        if i < k + 1 and ns[i] is distinct from os[i] then
          raise exception 'earlier steps are fixed' using errcode = '42501';
        end if;
      end loop;
      if esc then
        null;
      elsif ns[k+1] = 'rejected' then
        if coalesce(n->>'status','') <> 'rejected' then raise exception 'a rejected step rejects the request' using errcode = '42501'; end if;
        for i in k+2..len loop
          if ns[i] is distinct from os[i] then raise exception 'later steps are fixed' using errcode = '42501'; end if;
        end loop;
      elsif ns[k+1] = 'done' then
        if k + 1 < len then
          if ns[k+2] is distinct from 'current' or coalesce(n->>'status','') <> 'pending' then
            raise exception 'the next step must become current' using errcode = '42501';
          end if;
          for i in k+3..len loop
            if ns[i] is distinct from os[i] then raise exception 'later steps are fixed' using errcode = '42501'; end if;
          end loop;
        elsif coalesce(n->>'status','') <> 'approved' then
          raise exception 'the last step approves the request' using errcode = '42501';
        else
          if amt > 0 and r <> 'ceo' then
            select nullif(value->>r,'')::numeric into lim from public.settings where key = 'limits';
            if lim is null or amt > lim then
              raise exception 'amount is above your approval limit' using errcode = '42501';
            end if;
          end if;
          final_ok := true;
        end if;
      else
        raise exception 'the current step must be decided' using errcode = '42501';
      end if;
    end if;
  end if;
  if ((o->'ded') is distinct from (n->'ded') and not (final_ok and is_notice)) or (o->'clear') is distinct from (n->'clear') or (o->'settle') is distinct from (n->'settle') then
    raise exception 'payment change not allowed' using errcode = '42501';
  end if;
  if (o->'pay') is distinct from (n->'pay') then
    if final_ok and o->'pay' is null and n->'pay'->>'status' = 'due'
       and coalesce(o->>'type','') in ('custody','advance','parts','custody_maint','expense','supplies','doc_renew') and coalesce(nullif(n->>'amount','')::numeric, 0) > 0 then
      new.data := new.data || jsonb_build_object('pay', jsonb_build_object('status', 'due', 'at', fin_today()));
      n := new.data;
    else
      raise exception 'payment change not allowed' using errcode = '42501';
    end if;
  end if;
  if o->>'type' <> 'task' and coalesce(o->>'status','') <> 'pending' and not is_ceo then
    if (o - '_delReason') is distinct from (n - '_delReason') then
      raise exception 'a decided request cannot be edited' using errcode = '42501';
    end if;
  end if;
  if not (can_do('approvals','approve') or can_do('people','edit') or can_do('finance','edit')) then
    if (o - '_delReason') is distinct from (n - '_delReason') then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;
  if is_notice and final_ok then
    if coalesce(nullif(o->>'deduct','')::numeric, 0) > 0 then
      new.data := new.data || jsonb_build_object('ded', jsonb_build_object('status', 'due', 'amount', (o->>'deduct')::numeric, 'at', fin_today()));
    else
      new.data := new.data - 'ded';
    end if;
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.hot_band(ts timestamp with time zone)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case when h < 6 then 'late' when h < 11 then 'morning' when h < 16 then 'lunch' when h < 19 then 'afternoon' else 'dinner' end
  from (select extract(hour from ts at time zone 'Asia/Riyadh')::int h) x $function$;

CREATE OR REPLACE FUNCTION public.hotspots_rebuild()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare sc text; st record; cr record; best integer; bestd double precision; dd double precision; nid integer; total integer := 0;
begin
  for sc in select unnest(array['real', 'all']) loop
    create temp table if not exists _hs_c (id integer primary key, lat double precision, lng double precision, n integer) on commit drop;
    create temp table if not exists _hs_m (stop_id bigint primary key, cid integer) on commit drop;
    truncate _hs_c; truncate _hs_m; nid := 0;
    for st in
      select s.id, s.lat, s.lng from public.loc_stops s
      where s.d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (sc = 'all' or not s.is_test)
      order by (select count(*) from public.loc_stops o where o.d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (sc = 'all' or not o.is_test)
                 and abs(o.lat - s.lat) < 0.003 and abs(o.lng - s.lng) < 0.003 and public.geo_m(s.lat, s.lng, o.lat, o.lng) <= 250) desc, s.id
    loop
      best := null; bestd := 1e9;
      for cr in select * from _hs_c where abs(lat - st.lat) < 0.003 and abs(lng - st.lng) < 0.003 loop
        dd := public.geo_m(cr.lat, cr.lng, st.lat, st.lng);
        if dd <= 250 and dd < bestd then best := cr.id; bestd := dd; end if;
      end loop;
      if best is null then nid := nid + 1; insert into _hs_c values (nid, st.lat, st.lng, 1); best := nid;
      else update _hs_c set lat = (lat * n + st.lat) / (n + 1), lng = (lng * n + st.lng) / (n + 1), n = n + 1 where id = best; end if;
      insert into _hs_m values (st.id, best);
    end loop;
    delete from public.hotspots where scope = sc;
    insert into public.hotspots (scope, id, lat, lng, radius, stops, couriers, days, bands, prod, test_only)
    select sc, c.id, c.lat, c.lng,
           greatest(120, least(300, (select ceil(max(public.geo_m(c.lat, c.lng, s.lat, s.lng)))::int from _hs_m m join public.loc_stops s on s.id = m.stop_id where m.cid = c.id))),
           count(*), count(distinct s.user_id), count(distinct s.d),
           (select jsonb_object_agg(b, k) from (select s2.band b, count(*) k from _hs_m m2 join public.loc_stops s2 on s2.id = m2.stop_id where m2.cid = c.id group by s2.band) x),
           (select round(avg(o.v)::numeric, 2) from (
              select distinct on (e.data->>'rider', s3.d) public.hs_n(h.data, 'completed_deliveries') / nullif(public.hs_n(h.data, 'actual_working_hours'), 0) v
              from _hs_m m3 join public.loc_stops s3 on s3.id = m3.stop_id
              join public.employees e on e.id = s3.emp_id
              join public.hs_reports h on h.kind = 'perf' and h.rep_date = s3.d and h.rider_id = nullif(btrim(e.data->>'rider'), '')
              where m3.cid = c.id) o where o.v is not null),
           bool_and(s.is_test)
    from _hs_c c join _hs_m m on m.cid = c.id join public.loc_stops s on s.id = m.stop_id
    group by c.id, c.lat, c.lng;
    get diagnostics nid = row_count; total := total + nid;
  end loop;
  return total;
end $function$;

CREATE OR REPLACE FUNCTION public.hotspots_rows(p_scope text, p_band text)
 RETURNS TABLE(id integer, lat double precision, lng double precision, radius integer, stops integer, band_stops integer, couriers integer, days integer, prod numeric, test_only boolean, eligible boolean, level text, bands jsonb, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with h as (
    select h.*, coalesce((h.bands ->> p_band)::int, 0) bs,
           case when h.test_only then h.stops >= 2 else h.stops >= 10 and h.couriers >= 2 end ok
    from public.hotspots h where h.scope = p_scope),
  r as (select h.*, max(bs) over (partition by ok) mx from h)
  select id, lat, lng, radius, stops, bs, couriers, days, prod, test_only, ok,
         case when bs = 0 then 'none' when bs >= 0.6 * mx then 'high' else 'mid' end, bands, updated_at
  from r order by bs desc, stops desc $function$;

CREATE OR REPLACE FUNCTION public.hotspots_run()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record;
begin
  for r in select id from public.shifts where status = 'ended' and not stops_done order by ended_at limit 500 loop
    perform public.loc_detect_stops(r.id);
  end loop;
  delete from public.loc_stops where d < (now() at time zone 'Asia/Riyadh')::date - 90;
  return public.hotspots_rebuild();
end $function$;

CREATE OR REPLACE FUNCTION public.hotspots_staff(p_band text, p_test boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare sc text := case when p_test then 'all' else 'real' end; res jsonb;
begin
  if not public.shift_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  with hs as (select * from public.hotspots_rows(sc, coalesce(p_band, public.hot_band(now())))),
  strong as (select * from hs where eligible and level = 'high'),
  pts as (select l.user_id, l.lat, l.lng from public.location_log l join public.shifts s on s.id = l.shift_id
          where l.at >= now() - interval '7 days' and (p_test or not s.is_test)),
  cov as (select p.user_id, count(*) n,
                 count(*) filter (where exists (select 1 from strong g where abs(g.lat - p.lat) < 0.005 and abs(g.lng - p.lng) < 0.005
                                                 and public.geo_m(g.lat, g.lng, p.lat, p.lng) <= 400)) near
          from pts p group by p.user_id)
  select jsonb_build_object('band', coalesce(p_band, public.hot_band(now())), 'scope', sc,
    'updated', (select max(updated_at) from public.hotspots where scope = sc),
    'stops28', (select count(*) from public.loc_stops where d >= (now() at time zone 'Asia/Riyadh')::date - 28 and (p_test or not is_test)),
    'spots', coalesce((select jsonb_agg(to_jsonb(hs)) from hs), '[]'::jsonb),
    'coverage', coalesce((select jsonb_agg(jsonb_build_object('uid', c.user_id, 'name', coalesce(e.data->>'name', pr.name), 'emp', pr.emp_id,
                         'points', c.n, 'near', c.near, 'share', round(100.0 * c.near / nullif(c.n, 0))) order by c.near::numeric / nullif(c.n, 0), c.n desc)
                         from cov c join public.profiles pr on pr.id = c.user_id left join public.employees e on e.id = pr.emp_id), '[]'::jsonb))
  into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_private(p_type text, p_emp text, p_by uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() = 'accountant', false)
     and coalesce(p_type, '') in ('leave', 'balance')
     and p_emp is distinct from public.app_emp()
     and p_by is distinct from auth.uid()
$function$;

CREATE OR REPLACE FUNCTION public.hs_all()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.can_do('ops','view') or public.hs_money() $function$;

CREATE OR REPLACE FUNCTION public.hs_app_hours(d1 date, d2 date)
 RETURNS TABLE(rider_id text, d date, h numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select nullif(btrim(e.data->>'rider'), ''), (sh.started_at at time zone 'Asia/Riyadh')::date,
         round(sum(extract(epoch from coalesce(sh.ended_at, now()) - sh.started_at) / 3600)::numeric, 2)
  from public.shifts sh
  join public.profiles p on p.id = sh.user_id
  join public.employees e on e.id = coalesce(nullif(sh.emp_id, ''), p.emp_id)
  where nullif(btrim(e.data->>'rider'), '') is not null
    and (sh.started_at at time zone 'Asia/Riyadh')::date between d1 and d2
  group by 1, 2 $function$;

CREATE OR REPLACE FUNCTION public.hs_cash_limit()
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select 500::numeric $function$;

CREATE OR REPLACE FUNCTION public.hs_cash_notify(p_date date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x record; users uuid[]; n int := 0; lim numeric := public.hs_cash_limit();
begin
  for x in
    select r.rider_id, hs_n(r.data, 'current_wallet') w
    from public.hs_reports r
    where r.kind = 'wallet' and r.rep_date = p_date and hs_n(r.data, 'current_wallet') > lim
      and not exists (select 1 from public.hs_reports n2 where n2.kind = 'wallet' and n2.rider_id = r.rider_id and n2.rep_date > p_date)
  loop
    continue when exists (select 1 from public.notifications where kind = 'cash_limit' and meta->>'key' = x.rider_id || ':' || p_date);
    select array_agg(p.id) into users
    from public.profiles p
    join public.employees e on e.id = p.emp_id
    where p.status = 'active' and nullif(btrim(e.data->>'rider'), '') = x.rider_id;
    continue when users is null;

    perform public.notify_users(
      users,
      'cash_limit',
      'سلّم النقد',
      'رصيد المحفظة النقدية لديك ' || round(x.w, 2) || ' ريال حسب تقرير هنقرستيشن بتاريخ ' || p_date || '، وهو أعلى من الحد ' || lim || ' ريال. سلّم النقد للمالية في أقرب وقت.',
      'Hand in the cash',
      'Your cash wallet is ' || round(x.w, 2) || ' SAR in the HungerStation report of ' || p_date || ', above the ' || lim || ' SAR limit. Hand the cash to finance as soon as you can.',
      jsonb_build_object('key', x.rider_id || ':' || p_date, 'rider', x.rider_id, 'wallet', x.w, 'd', p_date, 'limit', lim)
    );
    n := n + 1;
  end loop;
  return n;
end
$function$;

CREATE OR REPLACE FUNCTION public.hs_cash_over()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.app_role() is null or not public.hs_all() then null else coalesce((
    select jsonb_agg(jsonb_build_object('rider', rider_id, 'wallet', w, 'd', rep_date) order by w desc)
    from (select distinct on (rider_id) rider_id, hs_n(data, 'current_wallet') w, rep_date from public.hs_reports where kind = 'wallet' order by rider_id, rep_date desc) z
    where w > public.hs_cash_limit()), '[]'::jsonb) end $function$;

CREATE OR REPLACE FUNCTION public.hs_clear_day(p_date date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if not public.can_do('ops','full') then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.hs_reports where rep_date = p_date; get diagnostics n = row_count;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_reports', p_date::text, 'delete', array[p_date::text]);
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.hs_follow_close(p_rider text, p_date date, p_k text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.app_role() not in ('ops_manager', 'ceo') then raise exception 'only the operations manager closes' using errcode = '42501'; end if;
  if not exists (select 1 from public.hs_reports where kind = 'actions' and rider_id = p_rider and rep_date = p_date and k = coalesce(p_k, '')) then
    raise exception 'no such violation' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_note, ''))) = 0 then raise exception 'note required' using errcode = '22023'; end if;
  insert into public.hs_follow (rider_id, rep_date, k, note, closed_by, closed_name)
  values (p_rider, p_date, coalesce(p_k, ''), left(btrim(p_note), 500), auth.uid(), (select name from public.profiles where id = auth.uid()))
  on conflict do nothing;
  if not found then raise exception 'already closed' using errcode = '22023'; end if;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_follow', p_rider || ' ' || p_date, 'close', array[coalesce(p_k, '')]);
end
$function$;

CREATE OR REPLACE FUNCTION public.hs_import(p_kind text, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; ds text[];
begin
  if not public.can_do('ops','edit') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind not in ('perf','quality','wallet','distance','actions') then raise exception 'bad kind' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 5000 then raise exception 'bad rows' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) x
             where coalesce(x->>'r','') !~ '^[0-9]{1,15}$' or coalesce(x->>'d','') !~ '^\d{4}-\d{2}-\d{2}$'
                or jsonb_typeof(x->'data') is distinct from 'object' or octet_length((x->'data')::text) > 4000
                or length(coalesce(x->>'k','')) > 200) then
    raise exception 'bad row' using errcode = '22023'; end if;
  select array_agg(distinct x->>'d' order by x->>'d') into ds from jsonb_array_elements(p_rows) x;
  if exists (select 1 from unnest(ds) d where d::date > public.riyadh_today() + 1 or d::date < date '2020-01-01') then raise exception 'bad date' using errcode = '22023'; end if;
  delete from public.hs_reports where kind = p_kind and rep_date = any (ds::date[]);
  insert into public.hs_reports (kind, rep_date, rider_id, k, data)
  select distinct on ((x->>'d')::date, x->>'r', coalesce(x->>'k',''))
         p_kind, (x->>'d')::date, x->>'r', coalesce(x->>'k',''), x->'data'
  from jsonb_array_elements(p_rows) with ordinality as t(x, i)
  order by (x->>'d')::date, x->>'r', coalesce(x->>'k',''), i desc;
  get diagnostics n = row_count;
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'hs_reports', p_kind, 'import', ds);
  if p_kind = 'wallet' then perform public.hs_cash_notify(ds[array_length(ds, 1)]::date); end if;
  return n;
end
$function$;

CREATE OR REPLACE FUNCTION public.hs_money()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() in ('ceo','finance_manager','accountant','cashier'), false) $function$;

CREATE OR REPLACE FUNCTION public.hs_n(j jsonb, k text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case when jsonb_typeof(j->k) = 'number' then (j->>k)::numeric end $function$;

CREATE OR REPLACE FUNCTION public.hs_ops_meta(d1 date, d2 date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare money boolean; rt jsonb; ms date := date_trunc('month', d2)::date; res jsonb;
begin
  if public.app_role() is null or not public.hs_all() or d2 - d1 > 400 then return null; end if;
  money := public.hs_money();
  rt := coalesce((select value from public.settings where key = 'rates'), '{}'::jsonb);
  with
  perf as (select rider_id, sum(hs_n(data, 'completed_deliveries')) completed from public.hs_reports where kind = 'perf' and rep_date between d1 and d2 group by rider_id),
  dist as (select rider_id, sum(hs_n(data, 'payable_km')) km_pay, sum(hs_n(data, 'completed_deliveries')) km_orders from public.hs_reports where kind = 'distance' and rep_date between d1 and d2 group by rider_id),
  seg as (select distinct on (rider_id) rider_id, data->>'segment' segment from public.hs_reports where kind = 'quality' and rep_date between d1 and d2 order by rider_id, rep_date desc),
  mtd as (select rider_id, sum(hs_n(data, 'completed_deliveries')) mtd, count(distinct rep_date) mdays from public.hs_reports where kind = 'perf' and rep_date between ms and d2 group by rider_id),
  ids as (select rider_id from perf union select rider_id from dist union select rider_id from mtd),
  rev as (
    select ids.rider_id, coalesce(perf.completed, dist.km_orders, 0) * coalesce((rt->>'order')::numeric, 8)
         + coalesce(dist.km_pay, 0) * coalesce((rt->>'km')::numeric, 1.15)
         + coalesce(perf.completed, dist.km_orders, 0) * coalesce(case seg.segment when 'A' then coalesce((rt->>'segA')::numeric, 2.75) when 'B' then coalesce((rt->>'segB')::numeric, 2.25)
              when 'C' then coalesce((rt->>'segC')::numeric, 1.75) when 'D' then coalesce((rt->>'segD')::numeric, 1.25) when 'F' then coalesce((rt->>'segF')::numeric, 0) end, 0) rev
    from ids left join perf using (rider_id) left join dist using (rider_id) left join seg using (rider_id)),
  ranked as (select rider_id, round(rev, 2) rev, rank() over (order by rev desc) rk from rev),
  qm as (select distinct on (rider_id, mon) rider_id, mon, rep_date, data
         from (select rider_id, coalesce(nullif(data->>'month', ''), to_char(rep_date, 'YYYY-MM')) mon, rep_date, data from public.hs_reports where kind = 'quality' and rep_date <= d2) z
         order by rider_id, mon, rep_date desc),
  qr as (select *, row_number() over (partition by rider_id order by rep_date desc) rn from qm),
  qj as (select rider_id, jsonb_strip_nulls(jsonb_build_object('mon', mon, 'at', rep_date, 'segment', data->>'segment', 'dq', hs_n(data, 'final_delivery_quality_score'),
           'ontime', hs_n(data, 'on_time_delivery_score'), 'gross', hs_n(data, 'gross_orders'), 'done', hs_n(data, 'completed_orders'), 'failed', hs_n(data, 'failed_orders_by_rider'))) j, rn from qr where rn <= 2),
  app as (select rider_id, sum(h) app_h, jsonb_object_agg(d, h) app_days from public.hs_app_hours(d1, d2) group by rider_id),
  allr as (select rider_id from ids union select rider_id from qj union select rider_id from app)
  select jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rider', a.rider_id, 'mtd', m.mtd, 'mdays', m.mdays, 'rank', rk.rk,
                 'rev', case when money then rk.rev end, 'q', (select j from qj where qj.rider_id = a.rider_id and rn = 1), 'qp', (select j from qj where qj.rider_id = a.rider_id and rn = 2),
                 'app_h', app.app_h, 'app_days', app.app_days)))
              from allr a left join mtd m using (rider_id) left join ranked rk using (rider_id) left join app using (rider_id)), '[]'::jsonb),
    'viol', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('r', x.rider_id, 'd', x.rep_date, 'k', x.k, 'i', coalesce(x.data->>'issue_ar', x.data->>'issue'),
                 'a', coalesce(x.data->>'required_action_ar', x.data->>'required_action'), 'closed', f.closed_at, 'by', f.closed_name, 'note', f.note)) order by f.closed_at is not null, x.rep_date desc, x.rider_id)
              from public.hs_reports x left join public.hs_follow f on f.rider_id = x.rider_id and f.rep_date = x.rep_date and f.k = x.k
              where x.kind = 'actions' and x.rep_date between d1 and d2), '[]'::jsonb),
    'month_from', ms, 'money', money)
  into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.hs_rider(p_rider text, d1 date, d2 date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'd', rep_date, 'k', k,
           'data', case when public.hs_money() then data else data - 'payable_km' end) order by rep_date desc), '[]'::jsonb)
  from public.hs_reports
  where rider_id = p_rider and rep_date between d1 and d2 and d2 - d1 <= 400
    and public.app_role() is not null and (public.hs_all() or rider_id = public.my_hs_id())
$function$;

CREATE OR REPLACE FUNCTION public.hs_summary(d1 date, d2 date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me text; allv boolean; money boolean; res jsonb;
begin
  if public.app_role() is null then return null; end if;
  allv := public.hs_all(); money := public.hs_money(); me := public.my_hs_id();
  if not allv and me is null then return jsonb_build_object('riders','[]'::jsonb,'days','[]'::jsonb,'last','{}'::jsonb); end if;
  with b as (select * from public.hs_reports where rep_date between d1 and d2 and d2 - d1 <= 400 and (allv or rider_id = me)),
  perf as (
    select rider_id, count(distinct rep_date) days,
      sum(hs_n(data,'shifts')) shifts, sum(hs_n(data,'notified_deliveries')) notified, sum(hs_n(data,'completed_deliveries')) completed,
      sum(hs_n(data,'accepted_deliveries')) accepted, sum(hs_n(data,'declined_deliveries')) declined, sum(hs_n(data,'cancelled_deliveries')) cancelled,
      sum(hs_n(data,'not_accepted_deliveries')) not_accepted, sum(hs_n(data,'stacked_deliveries')) stacked, sum(hs_n(data,'deduction_deliveries')) deduction,
      sum(hs_n(data,'no_shows')) no_shows, sum(hs_n(data,'planned_working_hours')) planned_h, sum(hs_n(data,'actual_working_hours')) actual_h,
      sum(hs_n(data,'break_hours')) break_h, sum(hs_n(data,'lost_hours')) lost_h,
      (array_agg(data->>'contract_name' order by rep_date desc))[1] contract, (array_agg(data->>'vehicle_name' order by rep_date desc))[1] vehicle,
      (array_agg(data->>'city_name' order by rep_date desc))[1] city, (array_agg(data->>'tga_status' order by rep_date desc))[1] tga
    from b where kind = 'perf' group by rider_id),
  dist as (
    select rider_id, sum(hs_n(data,'total_km')) km_total, case when money then sum(hs_n(data,'payable_km')) end km_pay, sum(hs_n(data,'completed_deliveries')) km_orders
    from b where kind = 'distance' group by rider_id),
  wal as (select distinct on (rider_id) rider_id, hs_n(data,'current_wallet') wallet, rep_date wallet_at from b where kind = 'wallet' order by rider_id, rep_date desc),
  q as (select distinct on (rider_id) rider_id, data->>'segment' segment, hs_n(data,'final_delivery_quality_score') dq, hs_n(data,'on_time_delivery_score') dq_ontime,
          hs_n(data,'gross_orders') q_gross, hs_n(data,'completed_orders') q_completed, hs_n(data,'failed_orders_by_rider') q_failed, data->>'month' q_month, rep_date q_at
        from b where kind = 'quality' order by rider_id, rep_date desc),
  act as (select rider_id, count(*) n_actions,
            jsonb_agg(jsonb_build_object('d', rep_date, 'i', coalesce(data->>'issue_ar', data->>'issue'), 'ie', data->>'issue',
                                         'a', coalesce(data->>'required_action_ar', data->>'required_action')) order by rep_date desc) actions
          from b where kind = 'actions' group by rider_id),
  ids as (select distinct rider_id from b),
  r as (
    select jsonb_strip_nulls(coalesce(to_jsonb(p),'{}') || coalesce(to_jsonb(d),'{}') || coalesce(to_jsonb(w),'{}') || coalesce(to_jsonb(q),'{}') || coalesce(to_jsonb(a),'{}') || jsonb_build_object('rider', ids.rider_id)) - 'rider_id' j,
           coalesce(p.completed, d.km_orders, 0) ord
    from ids left join perf p using (rider_id) left join dist d using (rider_id) left join wal w using (rider_id)
             left join q using (rider_id) left join act a using (rider_id)),
  days as (
    select rep_date d, count(distinct rider_id) filter (where kind = 'perf') riders,
      sum(hs_n(data,'notified_deliveries')) filter (where kind = 'perf') notified, sum(hs_n(data,'completed_deliveries')) filter (where kind = 'perf') completed,
      sum(hs_n(data,'declined_deliveries')) filter (where kind = 'perf') declined, sum(hs_n(data,'actual_working_hours')) filter (where kind = 'perf') actual_h,
      sum(hs_n(data,'lost_hours')) filter (where kind = 'perf') lost_h, sum(hs_n(data,'break_hours')) filter (where kind = 'perf') break_h,
      sum(hs_n(data,'total_km')) filter (where kind = 'distance') km_total,
      case when money then sum(hs_n(data,'payable_km')) filter (where kind = 'distance') end km_pay, count(*) filter (where kind = 'actions') n_actions
    from b group by rep_date)
  select jsonb_build_object(
    'riders', coalesce((select jsonb_agg(j order by ord desc, j->>'rider') from r), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_strip_nulls(to_jsonb(days)) order by d desc) from days), '[]'::jsonb),
    'last', coalesce((select jsonb_object_agg(kind, mx) from (select kind, max(rep_date) mx from public.hs_reports where allv or rider_id = me group by kind) z), '{}'::jsonb),
    'money', money)
  into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(public.app_role() not in ('employee','courier','technician'), false) $function$;

CREATE OR REPLACE FUNCTION public.jsonb_paths_ok(p_new jsonb, p_old jsonb DEFAULT '{}'::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage'
AS $function$
declare
  v_path text;
  v_seg  text;
  v_uid  text := coalesce(auth.uid()::text, '');
  v_emp  text := public.app_emp();
  v_stf  boolean := public.is_staff();
begin
  if auth.uid() is null then
    return true;
  end if;

  for v_path in
    select distinct (x #>> '{}')
    from jsonb_path_query(coalesce(p_new, '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
      and not exists (
        select 1
        from jsonb_path_query(coalesce(p_old, '{}'::jsonb), '$.**.path') as ox
        where jsonb_typeof(ox) = 'string'
          and (ox #>> '{}') = (x #>> '{}')
      )
  loop
    if length(v_path) > 300
       or left(v_path, 1) = '/'
       or position('..' in v_path) > 0
       or position('\' in v_path) > 0 then
      return false;
    end if;

    v_seg := split_part(v_path, '/', 1);
    if not ((v_stf and v_seg = 'staff') or (v_emp is not null and v_seg = v_emp)) then
      return false;
    end if;

    if exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'attachments'
        and o.name = v_path
        and coalesce(o.owner_id, o.owner::text, '') <> v_uid
    ) then
      return false;
    end if;
  end loop;

  return true;
end
$function$;

CREATE OR REPLACE FUNCTION public.loc_detect_stops(p_shift uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s public.shifts; p record; g_lat double precision; g_lng double precision; g_n integer := 0; g_t0 timestamptz; g_t1 timestamptz; n integer := 0;
begin
  select * into s from public.shifts where id = p_shift;
  if s.id is null then return 0; end if;
  for p in select lat, lng, at from public.location_log where shift_id = p_shift and coalesce(acc, 0) <= 100 order by at loop
    if g_n > 0 and public.geo_m(g_lat, g_lng, p.lat, p.lng) <= 60 and p.at - g_t1 <= interval '4 minutes' then
      g_lat := (g_lat * g_n + p.lat) / (g_n + 1); g_lng := (g_lng * g_n + p.lng) / (g_n + 1); g_n := g_n + 1; g_t1 := p.at;
    else
      if g_n >= 2 and g_t1 - g_t0 between interval '2 minutes' and interval '20 minutes' then
        insert into public.loc_stops (shift_id, user_id, emp_id, is_test, lat, lng, started_at, ended_at, d, band)
        values (s.id, s.user_id, s.emp_id, s.is_test, g_lat, g_lng, g_t0, g_t1, (g_t0 at time zone 'Asia/Riyadh')::date, public.hot_band(g_t0))
        on conflict do nothing; n := n + 1;
      end if;
      g_lat := p.lat; g_lng := p.lng; g_n := 1; g_t0 := p.at; g_t1 := p.at;
    end if;
  end loop;
  if g_n >= 2 and g_t1 - g_t0 between interval '2 minutes' and interval '20 minutes' then
    insert into public.loc_stops (shift_id, user_id, emp_id, is_test, lat, lng, started_at, ended_at, d, band)
    values (s.id, s.user_id, s.emp_id, s.is_test, g_lat, g_lng, g_t0, g_t1, (g_t0 at time zone 'Asia/Riyadh')::date, public.hot_band(g_t0))
    on conflict do nothing; n := n + 1;
  end if;
  update public.shifts set stops_done = true where id = p_shift;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.loc_stale_claim(p_token text, p_after_min integer DEFAULT 30, p_repeat_min integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.loc_stale_done(p_token text, p_nid uuid, p_ok integer, p_fail integer, p_devices integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'loc_watch_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.notifications set device_count = p_devices, sent_ok = p_ok, sent_fail = p_fail where id = p_nid and kind = 'loc_stale';
  update public.notification_recipients set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
  update public.loc_alerts set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
end $function$;

CREATE OR REPLACE FUNCTION public.lv_rank(l text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case l when 'view' then 1 when 'edit' then 2 when 'approve' then 3 when 'full' then 4 else 0 end $function$;

CREATE OR REPLACE FUNCTION public.mail_bilingual(p_title_ar text, p_body_ar text, p_title_en text, p_body_en text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select '<div style="font-family:Tahoma,Arial,sans-serif;color:#111;max-width:640px">'
    || '<div dir="rtl" style="text-align:right;font-size:15px;line-height:1.9"><h2 style="font-size:18px;margin:0 0 8px">' || public.mail_esc(p_title_ar) || '</h2><p style="margin:0">' || public.mail_esc(p_body_ar) || '</p></div>'
    || '<hr style="border:0;border-top:1px solid #e5e7eb;margin:18px 0">'
    || '<div dir="ltr" style="text-align:left;font-size:14px;line-height:1.7"><h2 style="font-size:17px;margin:0 0 8px">' || public.mail_esc(p_title_en) || '</h2><p style="margin:0">' || public.mail_esc(p_body_en) || '</p></div>'
    || '<p style="color:#888;font-size:12px;margin-top:22px;border-top:1px solid #f0f0f0;padding-top:10px">أوشن رايز · Ocean Rise 3PL<br>رسالة آلية من نظام الشركة · Automated message from the company system</p></div>' $function$;

CREATE OR REPLACE FUNCTION public.mail_boxes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.corr_ok() then '[]'::jsonb else coalesce(jsonb_agg(jsonb_build_object(
    'dept', dept, 'email', email, 'connected', (refresh_secret_id is not null or refresh_token is not null),
    'connected_at', connected_at, 'connected_name', connected_name,
    'can_link', public.mail_can_link(dept)) order by array_position(array['general','exec','hr','ops','fin'], dept)), '[]'::jsonb) end
  from public.zoho_boxes
$function$;

CREATE OR REPLACE FUNCTION public.mail_can_link(p_dept text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.corr_ok() and (public.corr_ceo() or (p_dept <> 'general' and p_dept = any(public.corr_own_depts()))) $function$;

CREATE OR REPLACE FUNCTION public.mail_dept_for(p_kind text, p_type text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case
    when p_kind = 'maint_update' then 'ops'
    when p_type in ('advance', 'custody', 'custody_maint', 'expense', 'parts') then 'fin'
    when p_type = 'license_renew' then 'ops'
    when p_type = 'general' then 'exec'
    else 'hr' end $function$;

CREATE OR REPLACE FUNCTION public.mail_esc(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), E'\n', '<br>') $function$;

CREATE OR REPLACE FUNCTION public.my_hs_id()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select nullif(btrim(e.data->>'rider'), '') from public.employees e where e.id = public.app_emp() $function$;

CREATE OR REPLACE FUNCTION public.my_ops()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when public.app_role() is null or s.value is null or jsonb_typeof(s.value) <> 'object' then null
    else jsonb_strip_nulls(jsonb_build_object(
      'at', s.value->'at',
      'cols', s.value->'cols',
      'rows', coalesce((
        select jsonb_agg(x)
        from jsonb_array_elements(coalesce(s.value->'rows', '[]'::jsonb)) x
        where public.app_emp() <> ''
          and (
            x->>'empId' = public.app_emp()
            or lower(regexp_replace(coalesce(x->>'name', ''), '\s+', '', 'g')) =
               (select lower(regexp_replace(coalesce(e.data->>'name', ''), '\s+', '', 'g'))
                from public.employees e where e.id = public.app_emp())
          )
      ), '[]'::jsonb)
    ))
  end
  from public.settings s
  where s.key = 'ops'
$function$;

CREATE OR REPLACE FUNCTION public.my_perms()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.app_role() is null then null
    else jsonb_build_object(public.app_role(), coalesce((select value -> public.app_role() from public.settings where key = 'perms'), '{}'::jsonb)) end $function$;

CREATE OR REPLACE FUNCTION public.next_record_id(p_kind text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_prefix text;
  v_width  int;
  v_tbl    text;
  v_cur    bigint := 0;
  v_next   bigint;
  v_exists boolean;
  v_id     text;
begin
  if public.app_role() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  case p_kind
    when 'req'  then v_prefix := 'REQ-'; v_width := 4; v_tbl := 'requests';
    when 'mnt'  then v_prefix := 'M-';   v_width := 3; v_tbl := 'maint';
    when 'emp'  then v_prefix := 'E-';   v_width := 3; v_tbl := 'employees';
    when 'empc' then v_prefix := 'C-';   v_width := 3; v_tbl := 'employees';
    when 'empm' then v_prefix := 'M-';   v_width := 3; v_tbl := 'employees';
    when 'veh'  then v_prefix := 'V-';   v_width := 3; v_tbl := 'vehicles';
    when 'lic'  then v_prefix := 'L-';   v_width := 3; v_tbl := 'licenses';
    else raise exception 'unknown id kind' using errcode = '22023';
  end case;

  insert into public.id_counters (kind, last_val) values (p_kind, 0) on conflict do nothing;
  select last_val into v_cur from public.id_counters where kind = p_kind for update;

  execute format(
    'select coalesce(max(nullif(regexp_replace(id, ''\D'', '''', ''g''), '''')::bigint), 0) from public.%I where id like $1',
    v_tbl
  ) into v_next using v_prefix || '%';

  v_next := greatest(v_cur, v_next) + 1;

  loop
    v_id := v_prefix || lpad(v_next::text, v_width, '0');
    execute format('select exists (select 1 from public.%I where id = $1)', v_tbl) into v_exists using v_id;
    exit when not v_exists;
    v_next := v_next + 1;
  end loop;

  update public.id_counters set last_val = v_next where kind = p_kind;
  return v_id;
end
$function$;

CREATE OR REPLACE FUNCTION public.notice_reason_en(p_id text, p_text text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare txt text := btrim(coalesce(p_text, ''));
begin
  if not public.can_do('people', 'edit') then raise exception 'the English reason is added once, by HR' using errcode = '42501'; end if;
  if length(txt) = 0 or length(txt) > 250 then raise exception 'bad text' using errcode = '22023'; end if;
  perform set_config('app.fin', 'on', true);
  update public.requests set data = data || jsonb_build_object('detailsEn', txt), updated_at = now()
  where id = p_id and data->>'type' = 'notice' and coalesce(data->>'detailsEn', '') = '';
  if not found then raise exception 'already added' using errcode = '22023'; end if;
  perform set_config('app.fin', 'off', true);
  insert into public.audit_log (user_id, user_name, role, tbl, row_id, action, fields)
  values (auth.uid(), (select name from public.profiles where id = auth.uid()), public.app_role(), 'requests', p_id, 'reason_en', array['detailsEn']);
end $function$;

CREATE OR REPLACE FUNCTION public.notif_mark_read(p_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if auth.uid() is null or public.app_role() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 500 then raise exception 'too many' using errcode = '22023'; end if;
  update public.notification_recipients set read_at = now()
   where user_id = auth.uid() and notification_id = any(p_ids) and read_at is null;
  get diagnostics n = row_count; return n;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_maint_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o jsonb := old.data; n jsonb := new.data; st text := n->>'status'; uid uuid; ar text; en text; note text;
begin
  if coalesce(o->>'status', '') = coalesce(st, '') or st not in ('open', 'purchased', 'closed', 'declined') then return new; end if;
  if coalesce(n->>'byUser', '') !~ '^[0-9a-f-]{36}$' then return new; end if;
  uid := (n->>'byUser')::uuid;
  ar := case st when 'open' then 'تم قبول البلاغ وبدأ العمل عليه.' when 'purchased' then 'تم شراء القطع والإصلاح جارٍ.' when 'closed' then 'تم إصلاح المشكلة وإغلاق البلاغ.' else 'تم رفض البلاغ.' end;
  en := case st when 'open' then 'Your report was accepted and work has started.' when 'purchased' then 'The parts were bought and the repair is under way.' when 'closed' then 'The problem was fixed and the report closed.' else 'Your report was declined.' end;
  note := case when st = 'declined' then nullif(btrim(coalesce(n->>'note', '')), '') end;
  perform public.notify_users(array[uid], 'maint_update', 'تحديث بلاغ الصيانة ' || new.id,
    'بلاغك: ' || coalesce(nullif(n->>'issue', ''), '—') || E'\n' || ar || coalesce(E'\n' || 'الملاحظة: ' || note, ''),
    'Maintenance report ' || new.id || ' update',
    'Your report: ' || coalesce(nullif(n->>'issue', ''), '—') || E'\n' || en || coalesce(E'\n' || 'Note: ' || note, ''),
    jsonb_build_object('ref', new.id, 'ref_kind', 'maint'));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_push_claim(p_token text, p_nid uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n public.notifications;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.notifications
  set meta = meta || jsonb_build_object('pushed_at', now())
  where id = p_nid
    and kind in ('request_update', 'notice', 'maint_update', 'shift_closed', 'cash_limit')
    and not (meta ? 'pushed_at')
  returning * into n;
  if n.id is null then return null; end if;
  return jsonb_build_object(
    'nid', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body,
    'title_en', n.meta->>'title_en', 'body_en', n.meta->>'body_en',
    'users', (select coalesce(jsonb_agg(user_id), '[]'::jsonb) from public.notification_recipients where notification_id = n.id)
  );
end
$function$;

CREATE OR REPLACE FUNCTION public.notify_push_done(p_token text, p_nid uuid, p_ok integer, p_fail integer, p_devices integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token') then
    raise exception 'not allowed' using errcode = '42501'; end if;
  update public.notifications set device_count = p_devices, sent_ok = p_ok, sent_fail = p_fail where id = p_nid;
  update public.notification_recipients set push_ok = p_ok, push_fail = p_fail where notification_id = p_nid;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_request_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o jsonb := old.data; n jsonb := new.data; users uuid[]; amt numeric; ded boolean; viol boolean; note text; why_ar text; why_en text;
begin
  if coalesce(o->>'status', '') <> 'pending' or coalesce(n->>'status', '') not in ('approved', 'rejected') then return new; end if;
  select array_agg(p.id) into users from public.profiles p
   where p.status = 'active' and ((coalesce(new.emp_id, '') <> '' and p.emp_id = new.emp_id) or (coalesce(new.emp_id, '') = '' and p.id = new.created_by));
  if users is null then return new; end if;
  note := nullif(btrim(coalesce(n->>'note', (select w->>'note' from jsonb_array_elements(coalesce(n->'workflow', '[]'::jsonb)) w where w->>'status' in ('done', 'rejected') and coalesce(w->>'note', '') <> '' order by w->>'at' desc nulls last limit 1), '')), '');
  if n->>'type' = 'notice' then
    if n->>'status' <> 'approved' or coalesce(new.emp_id, '') = '' then return new; end if;
    amt := coalesce((n->>'deduct')::numeric, 0); ded := amt > 0 or n->>'noticeKind' = 'deduction'; viol := n->>'noticeKind' = 'violation';
    why_ar := coalesce(nullif(n->>'details', ''), '—'); why_en := coalesce(nullif(n->>'detailsEn', ''), why_ar);
    perform public.notify_users(users, 'notice',
      case when ded then 'صدر بحقك إشعار خصم' when viol then 'صدرت بحقك مخالفة إدارية' else 'صدر بحقك إنذار' end,
      case when amt > 0 then 'إشعار خصم بمبلغ ' || amt || ' ريال من راتبك.' || E'\n' else '' end || 'السبب: ' || why_ar || E'\n' || 'رقم الإشعار ' || new.id || '. افتح التطبيق للاطلاع عليه وطباعته.',
      case when ded then 'A deduction notice was issued to you' when viol then 'An administrative violation was recorded against you' else 'A warning notice was issued to you' end,
      case when amt > 0 then 'A deduction of ' || amt || ' SAR from your salary.' || E'\n' else '' end || 'Reason: ' || why_en || E'\n' || 'Notice ' || new.id || '. Open the app to read and print it.',
      jsonb_build_object('ref', new.id, 'ref_kind', 'request'));
    return new;
  end if;
  if n->>'type' = 'task' then return new; end if;
  perform public.notify_users(users, 'request_update',
    case n->>'status' when 'approved' then 'تم اعتماد طلبك' else 'تم رفض طلبك' end,
    'طلبك (' || public.req_type_name(n->>'type', 'ar') || ') رقم ' || new.id || case n->>'status' when 'approved' then ' تم اعتماده.' else ' تم رفضه.' end
      || coalesce(E'\n' || 'الملاحظة: ' || note, ''),
    case n->>'status' when 'approved' then 'Your request was approved' else 'Your request was rejected' end,
    'Your ' || public.req_type_name(n->>'type', 'en') || ' request ' || new.id || case n->>'status' when 'approved' then ' was approved.' else ' was rejected.' end
      || coalesce(E'\n' || 'Note: ' || note, ''),
    jsonb_build_object('ref', new.id, 'ref_kind', 'request'));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_users(p_users uuid[], p_kind text, p_title text, p_body text, p_title_en text, p_body_en text, p_meta jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare nid uuid; users uuid[];
begin
  select array_agg(distinct u) into users
  from unnest(p_users) u
  where u is not null
    and exists (select 1 from public.profiles p where p.id = u and p.status = 'active');
  if users is null then return null; end if;

  insert into public.notifications (kind, title, body, audience, sender_name, target_count, meta)
  values (
    p_kind,
    left(coalesce(nullif(p_title, ''), 'Ocean Rise'), 120),
    left(coalesce(nullif(p_body, ''), '—'), 1000),
    'one',
    'النظام · System',
    array_length(users, 1),
    coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('title_en', left(coalesce(p_title_en, ''), 120), 'body_en', left(coalesce(p_body_en, ''), 1000))
  )
  returning id into nid;

  insert into public.notification_recipients (notification_id, user_id)
  select nid, u from unnest(users) u;

  perform net.http_post(
    url := 'https://cvldaddhjgaaqkacdfpe.supabase.co/functions/v1/notify-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-token', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_push_token')),
    body := jsonb_build_object('nid', nid),
    timeout_milliseconds := 30000
  );
  return nid;
end
$function$;

CREATE OR REPLACE FUNCTION public.on_employee_deleted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.profiles set status = 'disabled' where emp_id = old.id;
  return old;
end $function$;

CREATE OR REPLACE FUNCTION public.ops_today()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare td date := public.ops_today_date(); hd date; res jsonb;
begin
  if public.app_role() is null or not public.hs_all() then return null; end if;
  select max(rep_date) into hd from public.hs_reports where kind = 'perf' and rep_date < td;
  with sh as (select distinct on (user_id) user_id, id, status, started_at, ended_at, is_test, emp_id from public.shifts
         where status = 'active' or (started_at at time zone 'Asia/Riyadh')::date = td
         order by user_id, (status = 'active') desc, started_at desc),
  c as (
    select p.id uid, p.name pname, coalesce(nullif(p.emp_id, ''), sh.emp_id) emp_id
    from public.profiles p left join sh on sh.user_id = p.id
    where p.status = 'active' and (p.role = 'courier' or sh.status = 'active')),
  c2 as (select c.*, e.data->>'name' ename, nullif(btrim(e.data->>'rider'), '') rider from c left join public.employees e on e.id = c.emp_id),
  lv as (select distinct coalesce(nullif(r.emp_id, ''), nullif(r.data->>'empId', '')) emp_id, r.created_by from public.requests r
         where r.data->>'type' = 'leave' and r.data->>'status' = 'approved'
           and td between (r.data->>'fromDate')::date and coalesce(nullif(r.data->>'to', ''), r.data->>'fromDate')::date),
  loc as (select user_id, max(updated_at) at from public.courier_locations group by user_id),
  hs as (select rider_id, sum(hs_n(data, 'no_shows')) no_shows, sum(hs_n(data, 'lost_hours')) lost_h, sum(hs_n(data, 'actual_working_hours')) actual_h,
                sum(hs_n(data, 'planned_working_hours')) planned_h, sum(hs_n(data, 'completed_deliveries')) completed
         from public.hs_reports where kind = 'perf' and rep_date = hd group by rider_id),
  ap as (select rider_id, sum(h) app_h from public.hs_app_hours(hd, hd) group by rider_id)
  select jsonb_build_object('today', td, 'hs_date', hd, 'now', now(),
    'couriers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('uid', c2.uid, 'emp', c2.emp_id, 'name', coalesce(c2.ename, c2.pname), 'rider', c2.rider,
        'shift', sh.status, 'started', sh.started_at, 'ended', sh.ended_at, 'test', case when sh.is_test then true end,
        'leave', exists (select 1 from lv where (lv.emp_id is not null and lv.emp_id = c2.emp_id) or lv.created_by = c2.uid),
        'loc_at', loc.at,
        'silent', case when sh.status = 'active' then floor(extract(epoch from now() - greatest(coalesce(loc.at, sh.started_at), sh.started_at)) / 60)::int end))
        order by coalesce(c2.ename, c2.pname))
      from c2 left join sh on sh.user_id = c2.uid left join loc on loc.user_id = c2.uid), '[]'::jsonb),
    'hs', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rider', h.rider_id, 'no_shows', h.no_shows, 'lost_h', h.lost_h, 'actual_h', h.actual_h,
        'planned_h', h.planned_h, 'completed', h.completed, 'app_h', ap.app_h)) order by h.rider_id)
      from hs h left join ap using (rider_id)), '[]'::jsonb))
  into res;
  return res;
end $function$;

CREATE OR REPLACE FUNCTION public.ops_today_date()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$ select (now() at time zone 'Asia/Riyadh')::date $function$;

CREATE OR REPLACE FUNCTION public.push_can_send()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select coalesce(public.can_do('ops', 'edit'), false) $function$;

CREATE OR REPLACE FUNCTION public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_ua text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null or public.app_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000
     or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$' or p_auth !~ '^[A-Za-z0-9_-]{16,30}$' then
    raise exception 'invalid subscription' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (uid, p_endpoint, p_p256dh, p_auth, left(p_ua, 300))
  on conflict (endpoint) do update
    set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent,
        status = 'active', fail_count = 0, last_error = null, updated_at = now();
  delete from public.push_subscriptions
   where user_id = uid and id in (select id from public.push_subscriptions where user_id = uid order by updated_at desc offset 10);
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.push_unsubscribe(p_endpoint text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
  get diagnostics n = row_count; return n;
end $function$;

CREATE OR REPLACE FUNCTION public.req_check(ty text, d jsonb, p_emp text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; days int; amt numeric := coalesce(nullif(d->>'amount', '')::numeric, 0);
begin
  if amt < 0 then raise exception 'the amount cannot be negative' using errcode = '22023'; end if;
  if ty = 'leave' then
    k := coalesce(d->>'leaveKind', 'annual');
    if k not in ('annual', 'sick', 'emergency', 'marriage', 'newborn', 'bereavement', 'bereavement_sibling', 'hajj', 'maternity', 'exam', 'iddah', 'unpaid') then
      raise exception 'unknown leave type' using errcode = '22023'; end if;
    if nullif(d->>'fromDate', '') is null or nullif(d->>'to', '') is null or (d->>'to')::date < (d->>'fromDate')::date then
      raise exception 'leave dates are not valid' using errcode = '22023'; end if;
    days := (d->>'to')::date - (d->>'fromDate')::date + 1;
    if (k = 'marriage' and days > 5) or (k = 'newborn' and days > 3) or (k = 'bereavement' and days > 5) or (k = 'bereavement_sibling' and days > 3)
       or (k = 'hajj' and days > 15) or (k = 'maternity' and days > 84) or (k = 'iddah' and days > 130) then
      raise exception 'leave is longer than the law allows for this type' using errcode = '22023'; end if;
  elsif ty in ('advance', 'expense') then
    if amt <= 0 then raise exception 'an amount is required' using errcode = '22023'; end if;
    if ty = 'expense' and coalesce(d->>'category', '') = '' then raise exception 'the expense type is required' using errcode = '22023'; end if;
  elsif ty = 'parts' then
    if coalesce(btrim(d->>'partName'), '') = '' and coalesce(btrim(d->>'items'), '') = '' then raise exception 'the part name is required' using errcode = '22023'; end if;
    if d ? 'qty' and coalesce(nullif(d->>'qty', '')::numeric, 0) <= 0 then raise exception 'the quantity is required' using errcode = '22023'; end if;
  elsif ty = 'supplies' then
    if coalesce(d->>'supplyKind', '') not in ('supplies', 'equipment', 'tech_need') then raise exception 'unknown supplies type' using errcode = '22023'; end if;
    if coalesce(btrim(d->>'itemName'), '') = '' then raise exception 'the item is required' using errcode = '22023'; end if;
  elsif ty = 'doc_renew' then
    if coalesce(d->>'doc', '') not in ('iqama', 'ajeer', 'driver', 'istimara', 'insurance', 'inspection', 'opcard', 'license', 'other') then
      raise exception 'unknown document' using errcode = '22023'; end if;
    if d->>'doc' in ('iqama', 'ajeer', 'driver') and coalesce(p_emp, '') = '' then raise exception 'an employee is required' using errcode = '22023'; end if;
    if d->>'doc' in ('istimara', 'insurance', 'inspection', 'opcard') and coalesce(d->>'vehicleId', '') = '' then raise exception 'a vehicle is required' using errcode = '22023'; end if;
  elsif ty = 'notice' then
    if coalesce(d->>'noticeKind', 'warning') not in ('warning', 'deduction', 'violation') then raise exception 'unknown notice type' using errcode = '22023'; end if;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.req_type_name(t text, l text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  select case l when 'en' then case t when 'leave' then 'leave' when 'advance' then 'advance' when 'custody' then 'custody' when 'general' then 'general'
                               when 'balance' then 'leave balance' when 'expense' then 'operating expense' when 'parts' then 'spare parts'
                               when 'supplies' then 'maintenance supplies' when 'doc_renew' then 'document renewal' when 'ops_request' then 'operational'
                               when 'hire_courier' then 'courier hiring' else 'request' end
          else case t when 'leave' then 'إجازة' when 'advance' then 'سلفة' when 'custody' then 'عهدة' when 'general' then 'عام'
                      when 'balance' then 'رصيد إجازات' when 'expense' then 'مصروف تشغيلي' when 'parts' then 'قطع غيار'
                      when 'supplies' then 'مستلزمات صيانة' when 'doc_renew' then 'تجديد وثيقة' when 'ops_request' then 'تشغيلي'
                      when 'hire_courier' then 'توظيف مندوب' else 'طلب' end end $function$;

CREATE OR REPLACE FUNCTION public.riyadh_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select (now() at time zone 'Asia/Riyadh')::date
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.role_level(page text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.lv_rank(((select value from public.settings where key = 'perms') -> public.app_role()) ->> page) $function$;

CREATE OR REPLACE FUNCTION public.shift_autoclose()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s public.shifts; lp record; n integer := 0; st text; en text; mgr uuid[]; veh text; lim interval := interval '11 hours'; warn interval := interval '10 hours 30 minutes';
begin
  -- 30 minutes before the limit: one reminder per shift to close it and photograph the vehicle
  for s in select * from public.shifts where status = 'active' and warned_at is null and started_at <= now() - warn and started_at > now() - lim for update skip locked loop
    update public.shifts set warned_at = now() where id = s.id;
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'باقي 30 دقيقة على نهاية مناوبتك',
      format('باقي 30 دقيقة على نهاية مناوبتك (11 ساعة). أنهِ المناوبة وصوّر المركبة قبل الإقفال التلقائي الساعة %s.', replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      '30 minutes left in your shift',
      format('30 minutes left in your shift (11 hours). End the shift and photograph the vehicle before it closes automatically at %s.', en),
      jsonb_build_object('key', 'shift_warn:' || s.id, 'shift_id', s.id));
  end loop;
  for s in select * from public.shifts where status = 'active' and started_at <= now() - lim order by started_at for update skip locked loop
    select lat, lng, acc into lp from public.location_log where shift_id = s.id and at <= s.started_at + lim order by at desc limit 1;
    update public.shifts set status = 'ended', ended_at = s.started_at + lim, auto_closed = true, photos_state = 'due',
           end_lat = lp.lat, end_lng = lp.lng, end_acc = lp.acc
     where id = s.id;
    update public.courier_locations set state = 'off', shift_id = null, updated_at = now() where user_id = s.user_id and shift_id = s.id;
    st := to_char(s.started_at at time zone 'Asia/Riyadh', 'HH12:MI AM');
    en := to_char((s.started_at + lim) at time zone 'Asia/Riyadh', 'HH12:MI AM');
    veh := coalesce(nullif(s.vehicle_label, ''), s.vehicle_id, '—');
    perform public.notify_users(array[s.user_id], 'shift_closed',
      'أُغلقت مناوبتك تلقائياً، صوّر المركبة الآن',
      format('وصلت مناوبتك الحد الأعلى 11 ساعة فأُغلقت تلقائياً. البداية %s والنهاية %s. افتح التطبيق وصوّر المركبة من جهاتها الأربع، فلن تتمكن من بدء مناوبة جديدة قبل ذلك.', replace(replace(st, 'AM', 'ص'), 'PM', 'م'), replace(replace(en, 'AM', 'ص'), 'PM', 'م')),
      'Your shift was closed automatically: photograph the car now',
      format('Your shift reached the 11-hour limit and was closed automatically. Started %s, ended %s. Open the app and photograph the car from its 4 sides; you cannot start a new shift before that.', st, en),
      jsonb_build_object('key', 'shift_closed:' || s.id, 'shift_id', s.id));
    select array_agg(id) into mgr from public.profiles where status = 'active' and role in ('ops_manager', 'fleet_manager');
    if mgr is not null then
      perform public.notify_users(mgr, 'shift_closed',
        'مناوبة أُغلقت دون تصوير المركبة',
        format('أُغلقت مناوبة %s تلقائياً الساعة %s دون تصوير المركبة (%s). لن يتمكن من بدء مناوبة جديدة قبل تصويرها.', coalesce(nullif(s.emp_name, ''), s.emp_id), replace(replace(en, 'AM', 'ص'), 'PM', 'م'), veh),
        'A shift closed without car photos',
        format('The shift of %s closed automatically at %s without photos of the car (%s). He cannot start a new shift before taking them.', coalesce(nullif(s.emp_name, ''), s.emp_id), en, veh),
        jsonb_build_object('key', 'shift_nophotos:' || s.id, 'shift_id', s.id));
    end if;
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.shift_photos_waive(p_shift uuid, p_note text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare nm text; who uuid;
begin
  if not (public.can_do('ops', 'edit') or public.can_do('fleet', 'edit')) then raise exception 'not allowed' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'reason required' using errcode = '22023'; end if;
  select coalesce(nullif(name, ''), username) into nm from public.profiles where id = auth.uid();
  update public.shifts set photos_state = 'waived', photos_at = now(), photos_by = nm, photos_note = left(btrim(p_note), 300)
   where id = p_shift and photos_state = 'due' returning user_id into who;
  if who is null then raise exception 'no photos due' using errcode = '22023'; end if;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.shift_retention_done(p_token text, p_paths text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n_photos int; n_log int; n_ev int;
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.shift_photos set removed_at = now() where path = any (coalesce(p_paths, '{}')) and removed_at is null;
  get diagnostics n_photos = row_count;
  delete from public.location_log where at < now() - interval '30 days';
  get diagnostics n_log = row_count;
  delete from public.shift_events where at < now() - interval '90 days';
  get diagnostics n_ev = row_count;
  return jsonb_build_object('photos', n_photos, 'location_points', n_log, 'events', n_ev);
end $function$;

CREATE OR REPLACE FUNCTION public.shift_retention_due(p_token text, p_limit integer DEFAULT 500)
 RETURNS SETOF text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_token is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'shift_retention_token') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query select o.name from storage.objects o
    where o.bucket_id = 'shift-photos' and o.created_at < now() - interval '7 days'
    order by o.created_at limit least(greatest(coalesce(p_limit, 500), 1), 1000);
end $function$;

CREATE OR REPLACE FUNCTION public.shift_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.app_role() is not null and (public.can_do('ops', 'view') or public.can_do('fleet', 'view'))
$function$;

CREATE OR REPLACE FUNCTION public.step_roles(step text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case step
    when 'hrm'    then array['hr_manager','ceo']
    when 'hrx'    then array['hr_manager']
    when 'hr'     then array['hr_manager','hr_officer','ceo']
    when 'ceo'    then array['ceo']
    when 'fim'    then array['finance_manager','ceo']
    when 'flm'    then array['fleet_manager','ceo']
    when 'opm'    then array['ops_manager','ceo']
    when 'ops'    then array['ops_manager','ceo']
    when 'fleet'  then array['fleet_manager','ceo']
    when 'direct' then array['ops_manager','fleet_manager','ceo']
    else array[]::text[] end $function$;

CREATE OR REPLACE FUNCTION public.sync_company_docs_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then
    if old.key = 'company_docs' then
      delete from public.file_links where tbl = 'settings' and row_id = 'company_docs';
    end if;
    return old;
  end if;

  if new.key <> 'company_docs' then
    return new;
  end if;

  delete from public.file_links where tbl = 'settings' and row_id = 'company_docs';
  insert into public.file_links (path, tbl, row_id, scope)
  select distinct (x #>> '{}'), 'settings', 'company_docs', 'company_doc'
  from jsonb_path_query(coalesce(new.value, '{}'::jsonb), '$.**.path') as x
  where jsonb_typeof(x) = 'string'
    and (x #>> '{}') <> ''
  on conflict (path, tbl, row_id) do update set scope = 'company_doc';

  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.sync_file_links()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then
    delete from public.file_links where tbl = tg_table_name and row_id = old.id;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.data is not distinct from new.data then
    return new;
  end if;

  delete from public.file_links where tbl = tg_table_name and row_id = new.id;

  if tg_table_name = 'accidents' then
    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), 'accidents', new.id, 'normal'
    from jsonb_path_query(coalesce(new.data, '{}'::jsonb) #- '{hr,docs}', '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do nothing;

    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), 'accidents', new.id, 'company_doc'
    from jsonb_path_query(coalesce(new.data #> '{hr,docs}', '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do update set scope = 'company_doc';
  else
    insert into public.file_links (path, tbl, row_id, scope)
    select distinct (x #>> '{}'), tg_table_name, new.id, 'normal'
    from jsonb_path_query(coalesce(new.data, '{}'::jsonb), '$.**.path') as x
    where jsonb_typeof(x) = 'string'
      and (x #>> '{}') <> ''
    on conflict (path, tbl, row_id) do nothing;
  end if;

  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.tech_arrived(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', '') <> 'enroute' then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  d := public.fleet_ev(m.data || jsonb_build_object('stage', 'arrived', 'arrivedAt', now()), 'arrived');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.tech_notify_reporter(d, 'وصل الفنيّ',
    'وصل الفنيّ ' || (me->>'name') || ' إلى موقعك وبدأ معاينة المركبة (البلاغ ' || p_id || ').',
    'The technician has arrived',
    'Technician ' || (me->>'name') || ' has reached your location and started inspecting the vehicle (report ' || p_id || ').');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_enroute(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', 'new') not in ('new','enroute') then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' is not null and m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object('stage', 'enroute', 'enrouteAt', now(), 'tech', me,
        'status', case when m.data->>'status' = 'requested' then 'open' else m.data->>'status' end,
        'accepted', coalesce(m.data->>'accepted', public.fleet_today()::text), 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name');
  d := public.fleet_ev(d, 'enroute');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.tech_notify_reporter(d, 'الفنيّ في طريقه إليك',
    'توجّه الفنيّ ' || (me->>'name') || ' إلى موقعك لمعاينة البلاغ ' || p_id || '. ابقَ بالقرب من المركبة إن أمكن.',
    'The technician is on the way',
    'Technician ' || (me->>'name') || ' is heading to your location to inspect report ' || p_id || '. Please stay near the vehicle if you can.');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_finish(p_id text, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb;
begin
  if coalesce(m.data->>'stage', '') not in ('tow','part','work') then raise exception 'wrong step' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object('stage', 'done', 'status', 'closed', 'closed', public.fleet_today(), 'towNeeded', false, 'waitPart', false,
       'finish', jsonb_build_object('notes', left(btrim(coalesce(p_notes, '')), 1000), 'at', now(), 'by', me->>'name'));
  d := public.fleet_ev(d, 'finished');
  update public.maint set data = d, updated_at = now() where id = p_id;
  perform public.fleet_vlog(d->>'vehicleId', 'اكتملت الصيانة: ' || left(coalesce(d->>'issue', ''), 80), null, true);
  perform public.fleet_vready(d->>'vehicleId');
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_inspect(p_id text, p_photos jsonb, p_fault text, p_action text, p_notes text, p_part text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.maint := public.tech_take(p_id); me jsonb := public.fleet_me(); d jsonb; i int; side text; sides text[] := '{}'; plate text; vid text;
begin
  if coalesce(m.data->>'kind', '') = 'breakdown' and coalesce(m.data->>'stage', '') <> 'arrived' then raise exception 'wrong step' using errcode = '22023'; end if;
  if m.data->'tech'->>'uid' is not null and m.data->'tech'->>'uid' <> auth.uid()::text then raise exception 'taken' using errcode = '22023'; end if;
  if coalesce(m.data->>'stage', 'new') in ('tow','part','done') then raise exception 'wrong step' using errcode = '22023'; end if;
  if p_action not in ('fixed','tow','part') then raise exception 'bad action' using errcode = '22023'; end if;
  if p_fault not in ('engine','battery','tire','electrical','brakes','cooling','transmission','other') then raise exception 'bad fault' using errcode = '22023'; end if;
  if p_photos is null or jsonb_typeof(p_photos) <> 'array' then raise exception 'photos required' using errcode = '22023'; end if;
  for i in 0 .. jsonb_array_length(p_photos) - 1 loop
    side := p_photos->i->>'side';
    if split_part(coalesce(p_photos->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
    if side in ('front','back','right','left') then sides := array_append(sides, side); end if;
  end loop;
  if not (sides @> array['front','back','right','left']) then raise exception 'four photos required' using errcode = '22023'; end if;
  if p_action = 'part' and btrim(coalesce(p_part, '')) = '' then raise exception 'part required' using errcode = '22023'; end if;
  d := m.data || jsonb_build_object(
    'tech', coalesce(m.data->'tech', me), 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name',
    'inspect', jsonb_build_object('photos', p_photos, 'fault', p_fault, 'action', p_action, 'notes', left(btrim(coalesce(p_notes, '')), 1000),
                                  'part', left(btrim(coalesce(p_part, '')), 200), 'at', now(), 'by', me->>'name'),
    'stage', case p_action when 'fixed' then 'done' else p_action end,
    'towNeeded', p_action = 'tow', 'waitPart', p_action = 'part',
    'files', coalesce(m.data->'files', '[]'::jsonb) || p_photos,
    'note', left(btrim(coalesce(p_notes, '')), 1000));
  if p_action = 'fixed' then d := d || jsonb_build_object('status', 'closed', 'closed', public.fleet_today()); end if;
  if d->>'status' = 'requested' then d := d || jsonb_build_object('status', 'open', 'accepted', public.fleet_today()); end if;
  d := public.fleet_ev(d, 'inspected', jsonb_build_object('action', p_action));
  update public.maint set data = d, updated_at = now() where id = p_id;
  vid := d->>'vehicleId'; plate := coalesce(nullif(d->>'plate', ''), '—');
  if p_action = 'fixed' then
    perform public.fleet_vlog(vid, 'اكتملت الصيانة: ' || left(coalesce(d->>'issue', ''), 80), null, true);
    perform public.fleet_vready(vid);
  else
    perform public.fleet_vlog(vid, case p_action when 'tow' then 'معاينة الفني: تحتاج المركبة إلى سحب' else 'معاينة الفني: تحتاج المركبة إلى قطعة غيار: ' || left(p_part, 80) end, 'maintenance');
    perform public.tech_notify_reporter(d,
      case p_action when 'tow' then 'تحتاج المركبة إلى سحب' else 'تحتاج المركبة إلى قطعة غيار' end,
      'انتهت معاينة البلاغ ' || p_id || '. ' || case p_action when 'tow' then 'سيُرتَّب سحب المركبة إلى الورشة.' else 'ستُصلَح المركبة بعد توفير القطعة: ' || p_part || '.' end,
      case p_action when 'tow' then 'The vehicle needs towing' else 'The vehicle needs a spare part' end,
      'Report ' || p_id || ' was inspected. ' || case p_action when 'tow' then 'Towing to the workshop will be arranged.' else 'It will be repaired once the part is available: ' || p_part || '.' end);
    perform public.notify_users(public.fleet_managers(), 'maint_update',
      case p_action when 'tow' then 'مركبة تحتاج إلى سحب ' else 'مركبة تحتاج إلى قطعة غيار ' end || plate,
      'البلاغ ' || p_id || ' · ' || coalesce(d->>'issue', '') || E'\n' || 'الفني: ' || (me->>'name') || case p_action when 'part' then E'\n' || 'القطعة: ' || p_part else '' end,
      case p_action when 'tow' then 'Vehicle needs towing ' else 'Vehicle needs a spare part ' end || plate,
      'Report ' || p_id || ' · ' || coalesce(d->>'issue', '') || E'\n' || 'Technician: ' || (me->>'name') || case p_action when 'part' then E'\n' || 'Part: ' || p_part else '' end,
      jsonb_build_object('ref', p_id, 'ref_kind', 'maint'));
  end if;
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_notify_reporter(d jsonb, ar_t text, ar_b text, en_t text, en_b text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(d->>'byUser', '') ~ '^[0-9a-f-]{36}$' then
    perform public.notify_users(array[(d->>'byUser')::uuid], 'maint_update', ar_t, ar_b, en_t, en_b, jsonb_build_object('ref', d->>'id', 'ref_kind', 'maint'));
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_queue()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x.j order by x.rk, x.created_at) from (
    select m.created_at, coalesce((m.data->>'rank')::int, public.fleet_rank(m.data->>'kind')) rk,
      m.data || jsonb_build_object(
        'courier', jsonb_build_object('name', coalesce(nullif(e.data->>'name', ''), m.data->>'by'), 'phone', coalesce(e.data->>'phone', '')),
        'vehicle', case when v.id is null then null else jsonb_build_object('id', v.id, 'type', v.data->>'type', 'plate', v.data->>'plate') end,
        'live', (select jsonb_build_object('lat', l.lat, 'lng', l.lng, 'at', l.updated_at) from public.courier_locations l
                 where l.user_id::text = m.data->>'byUser' and l.updated_at > now() - interval '30 minutes' and l.state = 'on')) j
    from public.maint m
    left join public.employees e on e.id = nullif(m.data->>'empId', '')
    left join public.vehicles v on v.id = nullif(m.data->>'vehicleId', '')
    where m.data->>'status' in ('requested','open','purchased')
    union all
    select a.created_at, 1,
      a.data || jsonb_build_object(
        'courier', jsonb_build_object('name', coalesce(nullif(e.data->>'name', ''), a.data->>'by'), 'phone', coalesce(e.data->>'phone', '')),
        'vehicle', case when v.id is null then null else jsonb_build_object('id', v.id, 'type', v.data->>'type', 'plate', v.data->>'plate') end,
        'live', (select jsonb_build_object('lat', l.lat, 'lng', l.lng, 'at', l.updated_at) from public.courier_locations l
                 where l.user_id::text = a.data->>'byUser' and l.updated_at > now() - interval '30 minutes' and l.state = 'on')) j
    from public.accidents a
    left join public.employees e on e.id = nullif(a.data->>'empId', '')
    left join public.vehicles v on v.id = nullif(a.data->>'vehicleId', '')
    where a.data->>'stage' in ('new','enroute','arrived')) x), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.tech_service(p_vehicle text, p_type text, p_notes text, p_files jsonb, p_km integer, p_done boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me jsonb := public.fleet_me(); v jsonb; nid text; d jsonb; lbl text; i int;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_type not in ('oil','filter','oil_filter','tires','light','medium','other') then raise exception 'bad type' using errcode = '22023'; end if;
  select data into v from public.vehicles where id = p_vehicle;
  if v is null then raise exception 'vehicle required' using errcode = '22023'; end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  for i in 0 .. jsonb_array_length(p_files) - 1 loop
    if split_part(coalesce(p_files->i->>'path', ''), '/', 1) is distinct from (me->>'empId') then raise exception 'bad file' using errcode = '42501'; end if;
  end loop;
  if p_type in ('light','medium','other') and btrim(coalesce(p_notes, '')) = '' then raise exception 'notes required' using errcode = '22023'; end if;
  if p_km is not null and (p_km < 0 or p_km > 3000000) then raise exception 'bad km' using errcode = '22023'; end if;
  lbl := case p_type when 'oil' then 'تغيير زيت' when 'filter' then 'تغيير فلتر' when 'oil_filter' then 'تغيير زيت وفلتر' when 'tires' then 'إطارات'
         when 'light' then 'عطل خفيف' when 'medium' then 'عطل متوسط' else 'صيانة' end;
  perform pg_advisory_xact_lock(hashtext('maint-id'));
  nid := public.fleet_next_id();
  d := jsonb_build_object('id', nid, 'kind', 'service', 'cat', p_type, 'issue', lbl || coalesce(' — ' || nullif(left(btrim(coalesce(p_notes, '')), 300), ''), ''),
    'vehicleId', p_vehicle, 'plate', v->>'plate', 'priority', 'low', 'rank', 4, 'source', 'tech',
    'status', case when coalesce(p_done, true) then 'closed' else 'open' end, 'stage', case when coalesce(p_done, true) then 'done' else 'work' end,
    'opened', public.fleet_today(), 'accepted', public.fleet_today(), 'closed', case when coalesce(p_done, true) then public.fleet_today()::text end,
    'by', me->>'name', 'byUser', me->>'uid', 'empId', me->>'empId', 'tech', me, 'assignedTo', me->>'uid', 'assignedName', me->>'name', 'technician', me->>'name',
    'files', p_files, 'km', p_km, 'note', left(btrim(coalesce(p_notes, '')), 1000));
  d := public.fleet_ev(d, case when coalesce(p_done, true) then 'service' else 'service_open' end);
  insert into public.maint (id, emp_id, data) values (nid, coalesce(me->>'empId', ''), d);
  if coalesce(p_done, true) then perform public.fleet_vlog(p_vehicle, lbl || ' (الفني ' || (me->>'name') || ')' || coalesce(' · ' || p_km || ' كم', ''), null, true);
  else perform public.fleet_vlog(p_vehicle, 'في الورشة: ' || lbl, 'maintenance'); end if;
  return d;
end $function$;

CREATE OR REPLACE FUNCTION public.tech_take(p_id text)
 RETURNS maint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.maint;
begin
  if public.app_role() is distinct from 'technician' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into m from public.maint where id = p_id for update;
  if m.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if m.data->>'status' not in ('requested','open','purchased') then raise exception 'closed' using errcode = '22023'; end if;
  perform set_config('app.fleet', 'on', true);
  return m;
end $function$;

CREATE OR REPLACE FUNCTION public.wf_for(ty text)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select public.wf_route(ty, null, 0) $function$;

CREATE OR REPLACE FUNCTION public.wf_route(ty text, p_emp text, p_amount numeric)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare dm text := case when coalesce(p_emp, '') <> '' then public.dept_step(p_emp) end; s text[]; o text[] := '{}'; x text;
begin
  s := case ty
    when 'leave'         then array[dm, 'hrm']
    when 'advance'       then array[dm, 'fim']
    when 'custody'       then array[dm, 'fim']
    when 'balance'       then array['hrm', 'ceo']
    when 'doc_renew'     then case when coalesce(p_amount, 0) > 0 then array['hrm', 'fim'] else array['hrm', 'ceo'] end
    when 'iqama_renew'   then array['hrm', 'ceo']
    when 'license_renew' then array['flm']
    when 'hire_courier'  then array['hr', 'ceo']
    when 'expense'       then array['fim']
    when 'parts'         then array['flm', 'fim']
    when 'supplies'      then array['flm', 'fim']
    when 'custody_maint' then array['flm', 'fim']
    when 'notice'        then array['hrx', 'ceo']
    when 'ops_request'   then array['ceo']
    else array['ceo'] end;
  foreach x in array s loop
    continue when x is null;
    if array_length(o, 1) is null or o[array_length(o, 1)] <> x then o := o || x; end if;
  end loop;
  return o;
end $function$;

CREATE OR REPLACE FUNCTION public.zoho_admin_ok(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p is not null and p = (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_admin_token') $function$;

CREATE OR REPLACE FUNCTION public.zoho_box_set_token(p_dept text, p_token text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
declare
  v_sid uuid;
  v_name text := 'zoho_box_rt_' || p_dept;
begin
  if p_dept is null or p_token is null or btrim(p_token) = '' then
    raise exception 'bad input' using errcode = '22023';
  end if;
  select refresh_secret_id into v_sid from public.zoho_boxes where dept = p_dept for update;
  if not found then
    raise exception 'unknown box' using errcode = 'P0002';
  end if;
  if v_sid is null then
    select id into v_sid from vault.secrets where name = v_name limit 1;
  end if;
  if v_sid is null then
    v_sid := vault.create_secret(p_token, v_name, 'Zoho Mail OAuth refresh token for ' || p_dept);
  else
    perform vault.update_secret(v_sid, p_token, v_name, 'Zoho Mail OAuth refresh token for ' || p_dept);
  end if;
  update public.zoho_boxes
  set refresh_secret_id = v_sid,
      refresh_token = null
  where dept = p_dept;
end
$function$;

CREATE OR REPLACE FUNCTION public.zoho_box_token(p_dept text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'vault'
AS $function$
  select coalesce(
    (select ds.decrypted_secret from vault.decrypted_secrets ds where ds.id = b.refresh_secret_id),
    b.refresh_token
  )
  from public.zoho_boxes b
  where b.dept = p_dept
$function$;

CREATE OR REPLACE FUNCTION public.zoho_client_keys(p_client text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when p_client = 'self' then jsonb_build_object(
      'id', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_id'),
      'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_client_secret'))
    else jsonb_build_object(
      'id', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_web_client_id'),
      'secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zoho_web_client_secret')) end $function$;

-- ----------------------------------------------------------------------------
-- 6. Triggers (28 triggers in public schema)
-- ----------------------------------------------------------------------------
CREATE TRIGGER audit_accidents AFTER INSERT OR DELETE OR UPDATE ON public.accidents FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER trg_file_links_accidents AFTER INSERT OR DELETE OR UPDATE OF data ON public.accidents FOR EACH ROW EXECUTE FUNCTION sync_file_links();
CREATE TRIGGER att_adjust_lock BEFORE DELETE OR UPDATE ON public.att_adjust FOR EACH ROW EXECUTE FUNCTION att_no_change();
CREATE TRIGGER att_audit_hash BEFORE INSERT ON public.att_audit FOR EACH ROW EXECUTE FUNCTION att_audit_chain();
CREATE TRIGGER att_audit_lock BEFORE DELETE OR UPDATE ON public.att_audit FOR EACH ROW EXECUTE FUNCTION att_no_change();
CREATE TRIGGER att_punches_lock BEFORE DELETE OR UPDATE ON public.att_punches FOR EACH ROW EXECUTE FUNCTION att_no_change();
CREATE TRIGGER audit_employees AFTER INSERT OR DELETE OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER guard_employee_update BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION guard_employee_update();
CREATE TRIGGER on_employee_deleted AFTER DELETE ON public.employees FOR EACH ROW EXECUTE FUNCTION on_employee_deleted();
CREATE TRIGGER audit_licenses AFTER INSERT OR DELETE OR UPDATE ON public.licenses FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_maint AFTER INSERT OR DELETE OR UPDATE ON public.maint FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER guard_maint_insert BEFORE INSERT ON public.maint FOR EACH ROW EXECUTE FUNCTION guard_maint_insert();
CREATE TRIGGER guard_maint_update BEFORE UPDATE ON public.maint FOR EACH ROW EXECUTE FUNCTION guard_maint_update();
CREATE TRIGGER notify_maint_change AFTER UPDATE ON public.maint FOR EACH ROW EXECUTE FUNCTION notify_maint_change();
CREATE TRIGGER trg_file_links_maint AFTER INSERT OR DELETE OR UPDATE OF data ON public.maint FOR EACH ROW EXECUTE FUNCTION sync_file_links();
CREATE TRIGGER emp_mail_from_notice AFTER INSERT ON public.notification_recipients FOR EACH ROW EXECUTE FUNCTION emp_mail_from_notice();
CREATE TRIGGER audit_perm_grants AFTER INSERT OR DELETE OR UPDATE ON public.perm_grants FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_profiles AFTER INSERT OR DELETE OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER guard_profile_update BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION guard_profile_update();
CREATE TRIGGER audit_requests AFTER INSERT OR DELETE OR UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER guard_notice_text BEFORE UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION guard_notice_text();
CREATE TRIGGER guard_request_insert BEFORE INSERT ON public.requests FOR EACH ROW EXECUTE FUNCTION guard_request_insert();
CREATE TRIGGER guard_request_update BEFORE UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION guard_request_update();
CREATE TRIGGER notify_request_change AFTER UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION notify_request_change();
CREATE TRIGGER trg_file_links_requests AFTER INSERT OR DELETE OR UPDATE OF data ON public.requests FOR EACH ROW EXECUTE FUNCTION sync_file_links();
CREATE TRIGGER audit_settings AFTER INSERT OR DELETE OR UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER trg_file_links_settings AFTER INSERT OR DELETE OR UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION sync_company_docs_links();
CREATE TRIGGER audit_vehicles AFTER INSERT OR DELETE OR UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION audit_row();

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (56 table flags, 74 policies)
-- ----------------------------------------------------------------------------
ALTER TABLE public.accidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_adjust ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_assign ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_emp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_punches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.att_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_delegations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_depts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_hijri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_mail ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_seq ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corr_signs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.correspondence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courier_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emp_mail ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fin_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fin_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fin_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotspots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_follow ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hs_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.id_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loc_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loc_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maint ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perm_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoho_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zoho_oauth_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY acc_read ON public.accidents FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (( SELECT can_do('fleet'::text, 'view'::text) AS can_do) OR ( SELECT can_do('people'::text, 'view'::text) AS can_do) OR ( SELECT can_do('finance'::text, 'view'::text) AS can_do) OR (emp_id = ( SELECT app_emp() AS app_emp)) OR (( SELECT app_role() AS app_role) = 'technician'::text))));
CREATE POLICY att_adjust_read ON public.att_adjust FOR SELECT TO authenticated
  USING (((emp_id = ( SELECT att_my_emp() AS att_my_emp)) OR ( SELECT att_lvl('view'::text) AS att_lvl)));
CREATE POLICY att_assign_read ON public.att_assign FOR SELECT TO authenticated
  USING (((emp_id = ( SELECT att_my_emp() AS att_my_emp)) OR ( SELECT att_lvl('view'::text) AS att_lvl)));
CREATE POLICY att_audit_read ON public.att_audit FOR SELECT TO authenticated
  USING (( SELECT att_lvl('view'::text) AS att_lvl));
CREATE POLICY att_cal_read ON public.att_calendar FOR SELECT TO authenticated
  USING ((COALESCE(( SELECT app_role() AS app_role), 'courier'::text) <> 'courier'::text));
CREATE POLICY att_days_read ON public.att_days FOR SELECT TO authenticated
  USING (((emp_id = ( SELECT att_my_emp() AS att_my_emp)) OR ( SELECT att_lvl('view'::text) AS att_lvl)));
CREATE POLICY att_emp_read ON public.att_emp FOR SELECT TO authenticated
  USING (((emp_id = ( SELECT att_my_emp() AS att_my_emp)) OR ( SELECT att_lvl('view'::text) AS att_lvl)));
CREATE POLICY att_punches_read ON public.att_punches FOR SELECT TO authenticated
  USING (((emp_id = ( SELECT att_my_emp() AS att_my_emp)) OR ( SELECT att_lvl('view'::text) AS att_lvl)));
CREATE POLICY att_rules_read ON public.att_rules FOR SELECT TO authenticated
  USING ((COALESCE(( SELECT app_role() AS app_role), 'courier'::text) <> 'courier'::text));
CREATE POLICY att_sched_read ON public.att_schedules FOR SELECT TO authenticated
  USING ((COALESCE(( SELECT app_role() AS app_role), 'courier'::text) <> 'courier'::text));
CREATE POLICY att_settings_read ON public.att_settings FOR SELECT TO authenticated
  USING ((COALESCE(( SELECT app_role() AS app_role), 'courier'::text) <> 'courier'::text));
CREATE POLICY audit_read ON public.audit_log FOR SELECT TO authenticated
  USING (( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role));
CREATE POLICY corr_att_read ON public.corr_attachments FOR SELECT TO authenticated
  USING (corr_can_read(corr_id));
CREATE POLICY corr_dele_read ON public.corr_delegations FOR SELECT TO authenticated
  USING ((( SELECT corr_ceo() AS corr_ceo) OR (from_user = ( SELECT auth.uid() AS uid)) OR (to_user = ( SELECT auth.uid() AS uid)) OR (dept = ANY (( SELECT corr_own_depts() AS corr_own_depts)::text[]))));
CREATE POLICY corr_depts_read ON public.corr_depts FOR SELECT TO authenticated
  USING (( SELECT corr_ok() AS corr_ok));
CREATE POLICY corr_log_read ON public.corr_log FOR SELECT TO authenticated
  USING ((( SELECT corr_ceo() AS corr_ceo) OR (EXISTS ( SELECT 1
   FROM correspondence c
  WHERE ((c.id = corr_log.corr_id) AND (c.dept = ANY (( SELECT corr_my_depts() AS corr_my_depts)::text[])))))));
CREATE POLICY corr_members_read ON public.corr_members FOR SELECT TO authenticated
  USING ((( SELECT corr_ceo() AS corr_ceo) OR (user_id = ( SELECT auth.uid() AS uid))));
CREATE POLICY corr_rcpt_read ON public.corr_receipts FOR SELECT TO authenticated
  USING (corr_can_read(corr_id));
CREATE POLICY corr_ref_read ON public.corr_referrals FOR SELECT TO authenticated
  USING (((to_user = ( SELECT auth.uid() AS uid)) OR ( SELECT corr_ceo() AS corr_ceo) OR (dept = ANY (( SELECT corr_my_depts() AS corr_my_depts)::text[])) OR (EXISTS ( SELECT 1
   FROM correspondence c
  WHERE ((c.id = corr_referrals.corr_id) AND (c.dept = ANY (( SELECT corr_my_depts() AS corr_my_depts)::text[])))))));
CREATE POLICY corr_settings_read ON public.corr_settings FOR SELECT TO authenticated
  USING (( SELECT corr_ok() AS corr_ok));
CREATE POLICY corr_signs_read ON public.corr_signs FOR SELECT TO authenticated
  USING (( SELECT corr_ok() AS corr_ok));
CREATE POLICY corr_read ON public.correspondence FOR SELECT TO authenticated
  USING ((( SELECT corr_ok() AS corr_ok) AND (( SELECT corr_ceo() AS corr_ceo) OR (dept = ANY (( SELECT corr_my_depts() AS corr_my_depts)::text[])) OR (writer = ( SELECT auth.uid() AS uid)) OR ((kind = 'int'::text) AND (status = ANY (ARRAY['sent'::text, 'archived'::text])) AND ((circular AND (NOT (dept = ANY (( SELECT corr_my_depts() AS corr_my_depts)::text[]))) AND (cardinality(( SELECT corr_my_depts() AS corr_my_depts)) > 0)) OR (to_depts && ( SELECT corr_my_depts() AS corr_my_depts)))) OR corr_ref_to_me(id))));
CREATE POLICY locations_read ON public.courier_locations FOR SELECT TO authenticated
  USING ((((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT app_role() AS app_role) IS NOT NULL)) OR ( SELECT shift_staff() AS shift_staff)));
CREATE POLICY emp_del ON public.employees FOR DELETE TO authenticated
  USING ((( SELECT can_do('people'::text, 'full'::text) AS can_do) AND (COALESCE((data ->> '_delReason'::text), ''::text) <> ''::text)));
CREATE POLICY emp_ins ON public.employees FOR INSERT TO authenticated
  WITH CHECK (( SELECT can_do('people'::text, 'full'::text) AS can_do));
CREATE POLICY emp_read ON public.employees FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (( SELECT can_do('people'::text, 'view'::text) AS can_do) OR (id = ( SELECT app_emp() AS app_emp)))));
CREATE POLICY emp_upd ON public.employees FOR UPDATE TO authenticated
  USING (( SELECT can_do('people'::text, 'edit'::text) AS can_do))
  WITH CHECK (( SELECT can_do('people'::text, 'edit'::text) AS can_do));
CREATE POLICY file_links_read ON public.file_links FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (((scope = 'company_doc'::text) AND ( SELECT can_do('people'::text, 'edit'::text) AS can_do)) OR ((scope = 'normal'::text) AND (((tbl = 'requests'::text) AND (EXISTS ( SELECT 1
   FROM requests r
  WHERE (r.id = file_links.row_id)))) OR ((tbl = 'maint'::text) AND (EXISTS ( SELECT 1
   FROM maint m
  WHERE (m.id = file_links.row_id)))) OR ((tbl = 'accidents'::text) AND (EXISTS ( SELECT 1
   FROM accidents a
  WHERE (a.id = file_links.row_id)))))))));
CREATE POLICY fin_events_read ON public.fin_events FOR SELECT TO authenticated
  USING (( SELECT can_do('finance'::text, 'view'::text) AS can_do));
CREATE POLICY fin_map_read ON public.fin_map FOR SELECT TO authenticated
  USING (( SELECT can_do('finance'::text, 'view'::text) AS can_do));
CREATE POLICY fin_periods_read ON public.fin_periods FOR SELECT TO authenticated
  USING (( SELECT can_do('finance'::text, 'view'::text) AS can_do));
CREATE POLICY hs_follow_read ON public.hs_follow FOR SELECT TO authenticated
  USING (( SELECT hs_all() AS hs_all));
CREATE POLICY lic_del ON public.licenses FOR DELETE TO authenticated
  USING ((( SELECT can_do('licenses'::text, 'full'::text) AS can_do) AND (COALESCE((data ->> '_delReason'::text), ''::text) <> ''::text)));
CREATE POLICY lic_ins ON public.licenses FOR INSERT TO authenticated
  WITH CHECK (( SELECT can_do('licenses'::text, 'edit'::text) AS can_do));
CREATE POLICY lic_read ON public.licenses FOR SELECT TO authenticated
  USING (( SELECT can_do('licenses'::text, 'view'::text) AS can_do));
CREATE POLICY lic_upd ON public.licenses FOR UPDATE TO authenticated
  USING (( SELECT can_do('licenses'::text, 'edit'::text) AS can_do))
  WITH CHECK (( SELECT can_do('licenses'::text, 'edit'::text) AS can_do));
CREATE POLICY loc_alerts_read ON public.loc_alerts FOR SELECT TO authenticated
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT can_do('ops'::text, 'view'::text) AS can_do)));
CREATE POLICY location_log_read ON public.location_log FOR SELECT TO authenticated
  USING ((((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT app_role() AS app_role) IS NOT NULL)) OR ( SELECT shift_staff() AS shift_staff)));
CREATE POLICY mnt_del ON public.maint FOR DELETE TO authenticated
  USING ((( SELECT can_do('fleet'::text, 'full'::text) AS can_do) AND (COALESCE((data ->> '_delReason'::text), ''::text) <> ''::text)));
CREATE POLICY mnt_ins ON public.maint FOR INSERT TO authenticated
  WITH CHECK (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((emp_id = ( SELECT app_emp() AS app_emp)) OR ( SELECT can_do('fleet'::text, 'edit'::text) AS can_do))));
CREATE POLICY mnt_read ON public.maint FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (( SELECT can_do('fleet'::text, 'view'::text) AS can_do) OR ( SELECT can_do('finance'::text, 'view'::text) AS can_do) OR (emp_id = ( SELECT app_emp() AS app_emp)) OR (created_by = ( SELECT auth.uid() AS uid)) OR (((data -> 'settle'::text) ->> 'empId'::text) = ( SELECT app_emp() AS app_emp)) OR (((data -> 'settle'::text) ->> 'userId'::text) = (( SELECT auth.uid() AS uid))::text))));
CREATE POLICY mnt_upd ON public.maint FOR UPDATE TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (( SELECT can_do('fleet'::text, 'edit'::text) AS can_do) OR ( SELECT can_do('finance'::text, 'edit'::text) AS can_do) OR (((data -> 'settle'::text) ->> 'empId'::text) = ( SELECT app_emp() AS app_emp)) OR (((data -> 'settle'::text) ->> 'userId'::text) = (( SELECT auth.uid() AS uid))::text))))
  WITH CHECK ((( SELECT app_role() AS app_role) IS NOT NULL));
CREATE POLICY notif_rcpt_read ON public.notification_recipients FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT can_do('ops'::text, 'edit'::text) AS can_do))));
CREATE POLICY notif_read ON public.notifications FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((EXISTS ( SELECT 1
   FROM notification_recipients r
  WHERE ((r.notification_id = notifications.id) AND (r.user_id = ( SELECT auth.uid() AS uid))))) OR ( SELECT can_do('ops'::text, 'edit'::text) AS can_do))));
CREATE POLICY grants_del ON public.perm_grants FOR DELETE TO authenticated
  USING (( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role));
CREATE POLICY grants_ins ON public.perm_grants FOR INSERT TO authenticated
  WITH CHECK ((( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role) AND (user_id <> ( SELECT auth.uid() AS uid))));
CREATE POLICY grants_read ON public.perm_grants FOR SELECT TO authenticated
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role)));
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated
  USING (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT is_staff() AS is_staff)));
CREATE POLICY profiles_upd ON public.profiles FOR UPDATE TO authenticated
  USING (( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role))
  WITH CHECK (( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role));
CREATE POLICY subs_read_own ON public.push_subscriptions FOR SELECT TO authenticated
  USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY req_del ON public.requests FOR DELETE TO authenticated
  USING ((( SELECT can_do('approvals'::text, 'full'::text) AS can_do) AND (COALESCE((data ->> '_delReason'::text), ''::text) <> ''::text)));
CREATE POLICY req_ins ON public.requests FOR INSERT TO authenticated
  WITH CHECK ((( SELECT app_role() AS app_role) IS NOT NULL));
CREATE POLICY req_read ON public.requests FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((emp_id = ( SELECT app_emp() AS app_emp)) OR (created_by = ( SELECT auth.uid() AS uid)) OR (COALESCE((data ->> 'assignedTo'::text), ''::text) = (( SELECT auth.uid() AS uid))::text) OR (( SELECT is_staff() AS is_staff) AND ( SELECT can_do('approvals'::text, 'view'::text) AS can_do)) OR (( SELECT can_do('finance'::text, 'view'::text) AS can_do) AND ((data ->> 'type'::text) = ANY (ARRAY['advance'::text, 'custody'::text, 'parts'::text, 'custody_maint'::text, 'expense'::text, 'supplies'::text, 'doc_renew'::text]))) OR ((( SELECT app_role() AS app_role) = 'ops_supervisor'::text) AND (emp_dept(emp_id) = 'operations'::text)) OR ((( SELECT app_role() AS app_role) = 'fleet_supervisor'::text) AND ((emp_dept(emp_id) = 'fleet'::text) OR ((data ->> 'type'::text) = ANY (ARRAY['parts'::text, 'custody_maint'::text, 'supplies'::text]))))) AND (NOT hr_private((data ->> 'type'::text), emp_id, created_by))));
CREATE POLICY req_upd ON public.requests FOR UPDATE TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((emp_id = ( SELECT app_emp() AS app_emp)) OR (created_by = ( SELECT auth.uid() AS uid)) OR ( SELECT can_do('approvals'::text, 'approve'::text) AS can_do) OR ( SELECT can_do('people'::text, 'edit'::text) AS can_do) OR ( SELECT can_do('finance'::text, 'edit'::text) AS can_do) OR ((emp_id = ''::text) AND ( SELECT is_staff() AS is_staff)) OR (COALESCE((data ->> 'assignedTo'::text), ''::text) = (( SELECT auth.uid() AS uid))::text)) AND (NOT hr_private((data ->> 'type'::text), emp_id, created_by))))
  WITH CHECK (((( SELECT app_role() AS app_role) IS NOT NULL) AND (NOT hr_private((data ->> 'type'::text), emp_id, created_by))));
CREATE POLICY settings_read ON public.settings FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND ((key = 'target'::text) OR ((key = 'limits'::text) AND ( SELECT is_staff() AS is_staff)) OR ((key = 'ops'::text) AND ( SELECT can_do('ops'::text, 'view'::text) AS can_do)) OR ((key = 'rates'::text) AND ( SELECT hs_money() AS hs_money)) OR ((key = 'perms'::text) AND ( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role)) OR ((key = 'company_docs'::text) AND ( SELECT can_do('people'::text, 'edit'::text) AS can_do)))));
CREATE POLICY settings_upd ON public.settings FOR UPDATE TO authenticated
  USING ((((key = ANY (ARRAY['perms'::text, 'limits'::text])) AND ( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role)) OR ((key = ANY (ARRAY['ops'::text, 'target'::text])) AND ( SELECT can_do('ops'::text, 'edit'::text) AS can_do)) OR ((key = 'rates'::text) AND (( SELECT app_role() AS app_role) = 'ceo'::text))))
  WITH CHECK ((((key = ANY (ARRAY['perms'::text, 'limits'::text])) AND ( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role)) OR ((key = ANY (ARRAY['ops'::text, 'target'::text])) AND ( SELECT can_do('ops'::text, 'edit'::text) AS can_do)) OR ((key = 'rates'::text) AND (( SELECT app_role() AS app_role) = 'ceo'::text))));
CREATE POLICY settings_write ON public.settings FOR INSERT TO authenticated
  WITH CHECK ((((key = ANY (ARRAY['perms'::text, 'limits'::text])) AND ( SELECT can_do_role('users'::text, 'full'::text) AS can_do_role)) OR ((key = ANY (ARRAY['ops'::text, 'target'::text])) AND ( SELECT can_do('ops'::text, 'edit'::text) AS can_do)) OR ((key = 'rates'::text) AND (( SELECT app_role() AS app_role) = 'ceo'::text))));
CREATE POLICY shift_events_read ON public.shift_events FOR SELECT TO authenticated
  USING ((((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT app_role() AS app_role) IS NOT NULL)) OR ( SELECT shift_staff() AS shift_staff)));
CREATE POLICY shift_photos_read ON public.shift_photos FOR SELECT TO authenticated
  USING ((((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT app_role() AS app_role) IS NOT NULL)) OR ( SELECT shift_staff() AS shift_staff)));
CREATE POLICY shifts_read ON public.shifts FOR SELECT TO authenticated
  USING ((((user_id = ( SELECT auth.uid() AS uid)) AND (( SELECT app_role() AS app_role) IS NOT NULL)) OR ( SELECT shift_staff() AS shift_staff)));
CREATE POLICY veh_del ON public.vehicles FOR DELETE TO authenticated
  USING ((( SELECT can_do('fleet'::text, 'full'::text) AS can_do) AND (COALESCE((data ->> '_delReason'::text), ''::text) <> ''::text)));
CREATE POLICY veh_ins ON public.vehicles FOR INSERT TO authenticated
  WITH CHECK (( SELECT can_do('fleet'::text, 'edit'::text) AS can_do));
CREATE POLICY veh_read ON public.vehicles FOR SELECT TO authenticated
  USING (((( SELECT app_role() AS app_role) IS NOT NULL) AND (( SELECT can_do('fleet'::text, 'view'::text) AS can_do) OR ( SELECT can_do('ops'::text, 'view'::text) AS can_do) OR ( SELECT can_do('people'::text, 'view'::text) AS can_do) OR ( SELECT can_do('finance'::text, 'view'::text) AS can_do) OR (EXISTS ( SELECT 1
   FROM employees e
  WHERE ((e.id = ( SELECT app_emp() AS app_emp)) AND ((e.data ->> 'vehicleId'::text) = vehicles.id)))))));
CREATE POLICY veh_upd ON public.vehicles FOR UPDATE TO authenticated
  USING (( SELECT can_do('fleet'::text, 'edit'::text) AS can_do))
  WITH CHECK (( SELECT can_do('fleet'::text, 'edit'::text) AS can_do));
CREATE POLICY att_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'attachments'::text) AND (app_role() IS NOT NULL) AND ((is_staff() AND ((storage.foldername(name))[1] = 'staff'::text)) OR ((storage.foldername(name))[1] = app_emp())) AND (length(name) <= 300) AND (lower(name) ~ '\.(jpe?g|png|webp|gif|heic|heif|pdf|docx?|xlsx?|csv)$'::text)));
CREATE POLICY att_read ON storage.objects FOR SELECT TO authenticated
  USING (((bucket_id = 'attachments'::text) AND (app_role() IS NOT NULL) AND ((owner_id = (( SELECT auth.uid() AS uid))::text) OR (owner = ( SELECT auth.uid() AS uid)) OR ((storage.foldername(name))[1] = app_emp()) OR can_read_file(name))));
CREATE POLICY corr_files_delete ON storage.objects FOR DELETE TO authenticated
  USING (((bucket_id = 'corr-files'::text) AND corr_can_edit_txt((storage.foldername(name))[1])));
CREATE POLICY corr_files_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'corr-files'::text) AND corr_can_edit_txt((storage.foldername(name))[1]) AND (length(name) <= 300)));
CREATE POLICY corr_files_read ON storage.objects FOR SELECT TO authenticated
  USING (((bucket_id = 'corr-files'::text) AND corr_can_read_txt((storage.foldername(name))[1])));
CREATE POLICY corr_inbox_read ON storage.objects FOR SELECT TO authenticated
  USING (((bucket_id = 'corr-inbox'::text) AND corr_inbox_file_ok((storage.foldername(name))[1])));
CREATE POLICY corr_sign_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'corr-sign'::text) AND (length(name) <= 200) AND ((((storage.foldername(name))[1] = 'user'::text) AND ((storage.foldername(name))[2] = (( SELECT auth.uid() AS uid))::text) AND ((cardinality(( SELECT corr_my_depts() AS corr_my_depts)) > 0) OR ( SELECT corr_ceo() AS corr_ceo))) OR (((storage.foldername(name))[1] = 'stamp'::text) AND ( SELECT corr_ceo() AS corr_ceo)))));
CREATE POLICY corr_sign_read ON storage.objects FOR SELECT TO authenticated
  USING (((bucket_id = 'corr-sign'::text) AND ( SELECT corr_ok() AS corr_ok)));
CREATE POLICY shift_photos_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (((bucket_id = 'shift-photos'::text) AND (( SELECT app_role() AS app_role) = 'courier'::text) AND ((storage.foldername(name))[1] = ( SELECT app_emp() AS app_emp))));
CREATE POLICY shift_photos_select ON storage.objects FOR SELECT TO authenticated
  USING (((bucket_id = 'shift-photos'::text) AND (((( SELECT app_role() AS app_role) = 'courier'::text) AND ((storage.foldername(name))[1] = ( SELECT app_emp() AS app_emp))) OR ( SELECT shift_staff() AS shift_staff))));
