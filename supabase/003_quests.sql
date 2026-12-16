-- TOEIC Practice — migration 003: ภารกิจ (daily / weekly / monthly quests)
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้)
--
-- เพิ่มตัวนับเสริมรายวันในแถวเดิมของ daily_activity:
--   {"type": 2, "cloze": 1, "_q": 45, "c:d-new": 1, ...}
--   จำนวนรอบต่อเกม · XP โบนัสจากภารกิจ (_q) · ภารกิจที่รับรางวัลแล้ว (c:<id>)
-- RLS ของตารางเดิมครอบคลุมคอลัมน์นี้อยู่แล้ว
alter table public.daily_activity
  add column if not exists games jsonb not null default '{}'::jsonb;

-- ให้ PostgREST เห็นคอลัมน์ใหม่ทันที
notify pgrst, 'reload schema';
