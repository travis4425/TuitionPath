-- UniAtlas PostgreSQL Schema (Applied to Supabase project `uniatlas` in ap-southeast-1)
-- 1. Per-session saved student plans (`saved_plans`) with header-scoped RLS
-- 2. Future-ready 3rd-party study-abroad agency referral table (`partner_referrals`) locked down by default

create table if not exists public.saved_plans (
  id text primary key,
  session_id text not null,
  title text not null check (char_length(title) between 1 and 140),
  profile jsonb not null,
  options jsonb not null,
  what_if jsonb not null,
  summary jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_saved_plans_session_created
  on public.saved_plans (session_id, created_at asc);

alter table public.saved_plans enable row level security;

create table if not exists public.partner_referrals (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  partner_slug text not null check (partner_slug ~ '^[a-z0-9-]{2,64}$'),
  consent_given boolean not null default false,
  consent_at timestamptz,
  student_name text,
  student_contact jsonb not null default '{}'::jsonb,
  student_profile jsonb not null default '{}'::jsonb,
  selected_institution_ids text[] not null default '{}',
  target_scholarship_ids text[] not null default '{}',
  plan_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'contacted', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_partner_referrals_consent
    check (status = 'draft' or (consent_given = true and consent_at is not null))
);

create index if not exists idx_partner_referrals_partner_status
  on public.partner_referrals (partner_slug, status, created_at desc);

create index if not exists idx_partner_referrals_session
  on public.partner_referrals (session_id);

alter table public.partner_referrals enable row level security;
revoke all on table public.partner_referrals from anon, authenticated;

create or replace function public.uniatlas_request_session_id()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (current_setting('request.headers', true)::jsonb ->> 'x-uniatlas-session') = 'default'
      then 'default'
    when (current_setting('request.headers', true)::jsonb ->> 'x-uniatlas-session') ~ '^[a-zA-Z0-9_-]{12,64}$'
      then (current_setting('request.headers', true)::jsonb ->> 'x-uniatlas-session')
    else null
  end;
$$;

revoke all on function public.uniatlas_request_session_id() from public;
grant execute on function public.uniatlas_request_session_id() to anon, authenticated, service_role;

create or replace function public.enforce_saved_plans_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if NEW.id is null or not (NEW.id ~ '^plan_[a-f0-9]{12}$') then
    raise exception 'Invalid plan identifier' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('uniatlas_session:' || NEW.session_id));

  select count(*) into v_count
  from public.saved_plans
  where session_id = NEW.session_id;

  if v_count >= 20 then
    raise exception 'PLAN_LIMIT_EXCEEDED' using errcode = 'P0001';
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_enforce_saved_plans_limit on public.saved_plans;
create trigger trg_enforce_saved_plans_limit
  before insert on public.saved_plans
  for each row
  execute function public.enforce_saved_plans_limit();

grant select, insert, delete on table public.saved_plans to anon, authenticated;

drop policy if exists saved_plans_select_own_session on public.saved_plans;
create policy saved_plans_select_own_session
  on public.saved_plans
  for select
  to anon, authenticated
  using (session_id = (select public.uniatlas_request_session_id()));

drop policy if exists saved_plans_insert_own_session on public.saved_plans;
create policy saved_plans_insert_own_session
  on public.saved_plans
  for insert
  to anon, authenticated
  with check (session_id = (select public.uniatlas_request_session_id()));

drop policy if exists saved_plans_delete_own_session on public.saved_plans;
create policy saved_plans_delete_own_session
  on public.saved_plans
  for delete
  to anon, authenticated
  using (session_id = (select public.uniatlas_request_session_id()));

drop policy if exists partner_referrals_deny_public on public.partner_referrals;
create policy partner_referrals_deny_public
  on public.partner_referrals
  for all
  to anon, authenticated
  using (false)
  with check (false);
