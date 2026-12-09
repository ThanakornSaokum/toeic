-- TOEIC Practice — Supabase schema
-- ฟีเจอร์คำศัพท์/โปรไฟล์ผู้ใช้: รันไฟล์ supabase/002_profiles_vocab.sql ต่อจากไฟล์นี้
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์ → Run
-- รันซ้ำได้ (idempotent)

-- ผลสอบที่ส่งแล้ว (1 แถว = 1 attempt)
create table if not exists public.attempts (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  id          text        not null,              -- id ที่สร้างฝั่ง client (newId())
  test_id     text        not null,
  mode        text        not null,
  finished_at bigint      not null,              -- epoch ms
  data        jsonb       not null,              -- Attempt ทั้งก้อน (lib/types.ts)
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists attempts_user_finished_idx on public.attempts (user_id, finished_at desc);

-- ข้อสอบที่ทำค้างไว้ (resume ข้ามเครื่องได้)
create table if not exists public.drafts (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  key        text        not null,               -- draftKey(testId, mode, part)
  data       jsonb       not null,               -- Draft (lib/storage.ts)
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Row Level Security: ผู้ใช้เห็น/แก้ได้เฉพาะข้อมูลของตัวเอง
alter table public.attempts enable row level security;
alter table public.drafts   enable row level security;

drop policy if exists "own attempts" on public.attempts;
create policy "own attempts" on public.attempts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own drafts" on public.drafts;
create policy "own drafts" on public.drafts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
