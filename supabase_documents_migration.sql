-- ============================================================================
-- THE CLUB QUERY — DOCUMENTATION EDITOR MIGRATION
-- Run this manually in your Supabase SQL Editor (do NOT auto-run).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Documents table
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  chapter text not null default 'AWS_SBG',
  title text not null default 'Untitled Document',
  doc_type text not null default 'circular',
  content_json jsonb not null default '{}'::jsonb,
  source_docx_path text,
  status text not null default 'draft',
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documents_chapter_updated
  on public.documents (chapter, updated_at desc);

-- 2. Document Versions table (for version history & restore)
create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  version_number integer not null default 1,
  content_json jsonb not null,
  summary text,
  created_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_document_versions_doc_id
  on public.document_versions (document_id, created_at desc);

-- 3. Updated_at trigger
create or replace function public.touch_documents_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_documents_updated_at on public.documents;
create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.touch_documents_updated_at();

-- 4. Row Level Security (RLS)
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;

-- Helper function to check editor write roles
create or replace function public.can_edit_club_documents()
returns boolean as $$
declare
  jwt_role text;
begin
  jwt_role := lower(coalesce(
    auth.jwt() -> 'user_metadata' ->> 'role',
    auth.jwt() -> 'app_metadata' ->> 'role',
    ''
  ));
  return jwt_role in ('admin', 'super_admin', 'co_lead', 'legal_docs', 'doc_provider', 'core_member');
end;
$$ language plpgsql security definer;

-- Read policies (authenticated users can read)
drop policy if exists "documents_read_all" on public.documents;
create policy "documents_read_all"
  on public.documents for select
  using (true);

drop policy if exists "document_versions_read_all" on public.document_versions;
create policy "document_versions_read_all"
  on public.document_versions for select
  using (true);

-- Write policies (admin, co_lead, legal_docs, core_member only; others read-only)
drop policy if exists "documents_write_authorized" on public.documents;
create policy "documents_write_authorized"
  on public.documents for all
  using (public.can_edit_club_documents())
  with check (public.can_edit_club_documents());

drop policy if exists "document_versions_write_authorized" on public.document_versions;
create policy "document_versions_write_authorized"
  on public.document_versions for all
  using (public.can_edit_club_documents())
  with check (public.can_edit_club_documents());

-- 5. Storage Buckets (run in Supabase Dashboard -> Storage or via SQL)
insert into storage.buckets (id, name, public)
values ('documents-originals', 'documents-originals', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('documents-assets', 'documents-assets', true)
on conflict (id) do nothing;
