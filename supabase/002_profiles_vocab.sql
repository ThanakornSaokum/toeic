-- TOEIC Practice — migration 002: user profiles + vocabulary progress
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์ → Run
-- รันซ้ำได้ (idempotent) · ไม่แตะตาราง attempts / drafts เดิม
--
-- เก็บเฉพาะ "ความคืบหน้าของผู้ใช้" — ตัวคำศัพท์อยู่ในไฟล์ static (public/vocab/words.json)
-- ขนาดโดยประมาณ: 1 แถว vocab_progress ≈ 150–200 bytes → ผู้ใช้ 1 คนจำครบ 1,300 คำ ≈ 0.25 MB

-- 1) โปรไฟล์ผู้ใช้ (1 แถวต่อ 1 บัญชี) — เป้าหมายคะแนน, วันสอบ, การตั้งค่า
create table if not exists public.profiles (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  display_name text,
  target_score int         check (target_score between 10 and 990),
  exam_date    date,
  settings     jsonb       not null default '{}'::jsonb,  -- newPerDay, dailyGoal, bestTimes ฯลฯ
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- สร้างโปรไฟล์อัตโนมัติเมื่อมีผู้ใช้สมัครใหม่
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, split_part(coalesce(new.email, ''), '@', 1))
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- เติมโปรไฟล์ให้ผู้ใช้ที่สมัครไว้ก่อนหน้า
insert into public.profiles (user_id, display_name)
select id, split_part(coalesce(email, ''), '@', 1) from auth.users
on conflict (user_id) do nothing;

-- 2) สถานะการทบทวนคำศัพท์แบบ spaced repetition (1 แถว = 1 คำของ 1 ผู้ใช้)
create table if not exists public.vocab_progress (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  word_id     text        not null,                 -- id ใน public/vocab/words.json
  state       smallint    not null default 0,       -- 0 new · 1 learning · 2 review · 3 relearning
  due         bigint      not null default 0,       -- epoch ms ครั้งถัดไปที่ต้องทบทวน
  interval_d  real        not null default 0,       -- ช่วงห่าง (วัน)
  ease        real        not null default 2.5,
  reps        int         not null default 0,
  lapses      int         not null default 0,
  step        smallint    not null default 0,
  last_review bigint,                               -- epoch ms
  updated_ms  bigint      not null,                 -- ใช้ตัดสินว่าเครื่องไหนแก้ล่าสุด
  updated_at  timestamptz not null default now(),
  primary key (user_id, word_id)
);
create index if not exists vocab_progress_due_idx on public.vocab_progress (user_id, due);

-- 3) กิจกรรมรายวัน (streak, XP, กราฟความสม่ำเสมอ)
create table if not exists public.daily_activity (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  day        date        not null,                  -- วันที่ตามเวลาเครื่องผู้ใช้
  xp         int         not null default 0,
  reviews    int         not null default 0,
  new_words  int         not null default 0,
  matches    int         not null default 0,        -- จำนวนเกมจับคู่ที่เล่นจบ
  questions  int         not null default 0,        -- (สำรอง) จำนวนข้อสอบที่ทำ
  updated_ms bigint      not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Row Level Security: เห็น/แก้ได้เฉพาะข้อมูลของตัวเอง
alter table public.profiles       enable row level security;
alter table public.vocab_progress enable row level security;
alter table public.daily_activity enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own vocab" on public.vocab_progress;
create policy "own vocab" on public.vocab_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own activity" on public.daily_activity;
create policy "own activity" on public.daily_activity
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ตรวจขนาดฐานข้อมูล (free plan = 500 MB ต่อโปรเจกต์):
--   select pg_size_pretty(pg_database_size(current_database()));
