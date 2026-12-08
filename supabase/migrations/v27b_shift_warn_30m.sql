-- v27b: one reminder 30 minutes before the 11-hour limit (end the shift and photograph the vehicle).
-- Applied to the project through apply_migration; the full function body is the one in the database (shift_autoclose).
alter table public.shifts add column if not exists warned_at timestamptz;
-- shift_autoclose(): first loop sends the reminder once (warned_at), second loop closes at 11h — see v27_shift_max_11h.sql.
