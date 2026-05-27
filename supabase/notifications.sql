-- ============================================================
-- LexBase — Notifications schema
-- Run this block in Supabase SQL Editor (separate from schema.sql)
-- ============================================================

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('new_publication','community_update','report_reminder')),
  title       text not null,
  message     text,
  is_read     boolean not null default false,
  article_id  uuid references public.articles(id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "notifs_select" on public.notifications
  for select to authenticated using (user_id = auth.uid());

create policy "notifs_insert" on public.notifications
  for insert to authenticated with check (user_id = auth.uid());

create policy "notifs_update" on public.notifications
  for update to authenticated using (user_id = auth.uid());

create policy "notifs_delete" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- Enable real-time for this table
-- (also toggle ON in Supabase Dashboard → Database → Replication)
alter publication supabase_realtime add table public.notifications;
