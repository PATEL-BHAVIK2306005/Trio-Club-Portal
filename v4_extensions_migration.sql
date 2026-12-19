-- ============================================================================
-- THE CLUB QUERY — V4 EXTENSIONS MIGRATION
-- Run AFTER v4_schema.sql and supabase_documents_migration.sql.
-- Do NOT auto-run against live DB.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Generic Approvals Pipeline (Budgets, Vouchers, Swags, Hardware)
create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null, -- 'budget' | 'voucher' | 'swag_allotment' | 'hardware_loan'
  entity_id text not null,
  chapter_code text not null default 'AWS_SBG',
  stage integer not null default 1,
  required_role text not null,
  submitter_id uuid,
  approver_id uuid,
  status text not null default 'pending', -- 'pending' | 'approved' | 'rejected'
  reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_approvals_entity
  on public.approvals (entity_type, entity_id, stage);

-- Separation-of-duties trigger:
-- 1) Submitter cannot approve their own item (unless admin override with mandatory reason).
-- 2) One person cannot approve two stages of the same item.
create or replace function public.enforce_approval_separation_of_duties()
returns trigger as $$
declare
  actor_role text;
  prior_count integer;
begin
  if new.status in ('approved', 'rejected') and new.approver_id is not null then
    actor_role := lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', ''));

    if new.submitter_id is not null and new.approver_id = new.submitter_id then
      if not (actor_role in ('admin', 'super_admin') and coalesce(trim(new.reason), '') <> '') then
        raise exception 'Separation of duties violation: submitter cannot approve their own item.';
      end if;
    end if;

    select count(*) into prior_count
    from public.approvals
    where entity_type = new.entity_type
      and entity_id = new.entity_id
      and stage <> new.stage
      and status = 'approved'
      and approver_id = new.approver_id;

    if prior_count > 0 then
      if not (actor_role in ('admin', 'super_admin') and coalesce(trim(new.reason), '') <> '') then
        raise exception 'Separation of duties violation: one person cannot approve two stages of the same item.';
      end if;
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_approvals_sod on public.approvals;
create trigger trg_approvals_sod
  before insert or update on public.approvals
  for each row execute function public.enforce_approval_separation_of_duties();

alter table public.approvals enable row level security;

drop policy if exists "approvals_read_all" on public.approvals;
create policy "approvals_read_all" on public.approvals for select using (true);

drop policy if exists "approvals_write_auth" on public.approvals;
create policy "approvals_write_auth" on public.approvals for all
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

-- 2. In-App Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  chapter_code text not null default 'AWS_SBG',
  title text not null,
  body text,
  link_view text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_read_own" on public.notifications;
create policy "notifications_read_own" on public.notifications for select
  using (user_id is null or user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update
  using (user_id is null or user_id = auth.uid());

drop policy if exists "notifications_insert_auth" on public.notifications;
create policy "notifications_insert_auth" on public.notifications for insert
  with check (auth.uid() is not null);

-- 3. Event Attendance (QR Check-In -> 1-click Certificate Issue)
create table if not exists public.event_attendance (
  id uuid primary key default gen_random_uuid(),
  chapter_code text not null default 'AWS_SBG',
  event_title text not null,
  attendee_name text not null,
  attendee_email text,
  enrollment_no text,
  checked_in_at timestamptz not null default now(),
  certificate_issued boolean not null default false
);

alter table public.event_attendance enable row level security;

drop policy if exists "event_attendance_read_all" on public.event_attendance;
create policy "event_attendance_read_all" on public.event_attendance for select using (true);

drop policy if exists "event_attendance_write_auth" on public.event_attendance;
create policy "event_attendance_write_auth" on public.event_attendance for all
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

-- 4. Additional Storage Buckets
insert into storage.buckets (id, name, public)
values ('figma-imports', 'figma-imports', true)
on conflict (id) do nothing;
