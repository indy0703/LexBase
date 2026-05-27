-- ============================================================
-- LexBase — Report Builder schema
-- Run this block in Supabase SQL Editor (separate from schema.sql)
-- ============================================================

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  created_by  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "reports_select" on public.reports
  for select to authenticated using (created_by = auth.uid());
create policy "reports_insert" on public.reports
  for insert to authenticated with check (created_by = auth.uid());
create policy "reports_update" on public.reports
  for update to authenticated using (created_by = auth.uid());
create policy "reports_delete" on public.reports
  for delete to authenticated using (created_by = auth.uid());


create table if not exists public.report_sections (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports(id) on delete cascade,
  name        text not null,
  color       text not null default '#4A9B8F',
  order_index integer not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.report_sections enable row level security;

create policy "sections_select" on public.report_sections
  for select to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "sections_insert" on public.report_sections
  for insert to authenticated
  with check (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "sections_update" on public.report_sections
  for update to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "sections_delete" on public.report_sections
  for delete to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));


create table if not exists public.report_articles (
  id             uuid primary key default gen_random_uuid(),
  report_id      uuid not null references public.reports(id) on delete cascade,
  section_id     uuid references public.report_sections(id) on delete set null,
  article_id     uuid not null references public.articles(id) on delete cascade,
  relevance_note text,
  order_index    integer not null default 0,
  created_at     timestamptz not null default now(),
  unique (report_id, article_id)
);

alter table public.report_articles enable row level security;

create policy "report_articles_select" on public.report_articles
  for select to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "report_articles_insert" on public.report_articles
  for insert to authenticated
  with check (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "report_articles_update" on public.report_articles
  for update to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
create policy "report_articles_delete" on public.report_articles
  for delete to authenticated
  using (exists (
    select 1 from public.reports r where r.id = report_id and r.created_by = auth.uid()
  ));
