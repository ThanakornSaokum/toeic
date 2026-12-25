# TOEIC Practice — ข้อสอบ 6 เล่ม 28 ชุด

เว็บฝึกทำข้อสอบ TOEIC Listening & Reading (มือถือ + คอมพิวเตอร์) — Next.js 15 (App Router) + TypeScript + Tailwind
UI สองภาษา (English เป็นค่าเริ่มต้น / ไทย กดสลับที่มุมขวาบน) · คำอธิบายเฉลยเขียนเป็นภาษาไทย

| หมวด | ชุด | id | หมายเหตุ |
|---|---|---|---|
| เขียวฟ้า (Green-Blue) | 1–2 | `gb1`, `gb2` | LC + RC |
| เขียวฟ้า | 3 | `gb3` | LC อย่างเดียว |
| เทาเทา (Grey-Grey) | 1–5 | `gg1` … `gg5` | LC + RC |
| ขาวแดง (Red-White) | 1–5 | `rw1` … `rw5` | LC + RC · ยังไม่มีคำอธิบายรายข้อ |
| ชมพูขาว (Pink-White) | 1–5 | `pw1` … `pw5` | LC + RC · ยังไม่มีคำอธิบายรายข้อ |
| ฟ้าม่วง (Blue-Purple) | 1–5 | `bp1` … `bp5` | LC + RC · ยังไม่มีคำอธิบายรายข้อ |
| ส้มฟ้า (Orange-Blue) | 1–5 | `ob1` … `ob5` | LC + RC · ยังไม่มีคำอธิบายรายข้อ |

## เริ่มใช้งาน
```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## ไฟล์เสียง
- วางไว้ที่ `public/audio/{id}.mp3` เช่น `gb1.mp3`, `gg3.mp3`
- ไฟล์ใน `public/audio` ถูกบีบอัดแล้วเป็น **MP3 mono 24 kbps / 22.05 kHz** (~8 MB ต่อชุด รวม 28 ชุด ~220 MB) — เสียงพูดยังชัด และเวลาของแต่ละข้อไม่เปลี่ยน
- ไฟล์ต้นฉบับ 64 kbps เก็บไว้ที่ `audio-original/` (อยู่ใน `.gitignore` ไม่ขึ้น git)
- ถ้าจะเพิ่มหนังสือเล่มอื่นจนไฟล์เสียงรวมใหญ่เกิน ~90 MB แนะนำย้ายเสียงไปไว้ที่อื่น (Vercel Blob, Cloudflare R2, GitHub Releases) แล้วตั้ง env
  ```
  NEXT_PUBLIC_AUDIO_BASE=https://your-storage.example.com/toeic-audio
  ```
  เว็บจะโหลด `${NEXT_PUBLIC_AUDIO_BASE}/{id}.mp3` แทน `/audio/{id}.mp3`

บีบอัดไฟล์ใหม่เอง (ffmpeg):
```bash
ffmpeg -i input.mp3 -ac 1 -ar 22050 -b:a 24k public/audio/gg1.mp3
```

## ระบบผู้ใช้ + Database (Supabase)
เว็บเป็นแบบ **local-first**: ทุกอย่างบันทึกลง localStorage ทันที (ใช้ได้แม้ offline / ไม่ login)
ถ้า login แล้ว ผลสอบ + ข้อสอบที่ทำค้างจะ sync ขึ้น Supabase (Postgres) → ดูสถิติ/ทำต่อได้ทุกอุปกรณ์
- ทำข้อสอบแบบ guest ไว้ก่อน แล้วค่อยสมัคร → ข้อมูลในเครื่องถูกย้ายเข้าบัญชีอัตโนมัติ
- offline → เก็บงานไว้ใน outbox แล้วส่งเมื่อกลับมาออนไลน์ / กลับมาที่แท็บ
- logout → ลบแคชของบัญชีออกจากเครื่อง (ถ้า sync ครบแล้ว)
- ถ้าไม่ได้ตั้ง env ของ Supabase เว็บจะทำงานแบบ guest อย่างเดียว (ปุ่ม Sign in ถูกซ่อน)

### ตั้งค่า (ครั้งเดียว)
1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com) (ฟรี)
2. **SQL Editor** → วางไฟล์ [`supabase/schema.sql`](supabase/schema.sql) → Run (สร้างตาราง `attempts`, `drafts` + Row Level Security)
3. **Project Settings → API** → คัดลอก Project URL และ anon/publishable key
4. รันในเครื่อง: คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่า → `npm run dev`
5. **Authentication → URL Configuration**
   - Site URL = `https://<your-app>.vercel.app`
   - Redirect URLs เพิ่ม `http://localhost:3000/**` และ `https://<your-app>.vercel.app/**`
6. (ไม่บังคับ) **Authentication → Sign In / Providers → Email** ปิด “Confirm email” ถ้าไม่อยากให้ต้องกดยืนยันอีเมล
   (อีเมลยืนยันของ Supabase ฟรีส่งได้จำกัดต่อชั่วโมง — ใช้งานจริงแนะนำตั้ง SMTP เอง)

## คำศัพท์ (Flashcards + เกมจับคู่)
หน้า `/vocab` — ศัพท์ TOEIC ~4,480 คำ: **Core 7 ชุด** (ธุรกิจ, สำนักงาน, HR, จัดซื้อ, การเงิน, บริหาร, ท่องเที่ยว — มีคำพ้องความหมาย + ประโยคตัวอย่าง + คำแปล) และ **12 หมวดสถานการณ์** (ธุรกิจทั่วไป, สำนักงาน, การเงิน, ไอที, บันเทิง, เดินทาง, บุคลากร, ร้านอาหาร, สุขภาพ, การผลิต, ที่อยู่อาศัย, จัดซื้อ) และ **ศัพท์จากข้อสอบจริง 23 หมวด** (~3,200 คำที่เจอในข้อสอบทั้ง 28 ชุด)
- `/vocab/study?d=<deck,...>` แฟลชการ์ดแบบ spaced repetition (Again/Hard/Good/Easy เหมือน Anki), สลับ EN→TH / TH→EN, อ่านออกเสียง (Web Speech API)
- `/vocab/match?d=...` เกมจับคู่จับเวลา (คำ ↔ ความหมายไทย หรือ คำพ้องความหมาย), ผิด +2 วินาที, เก็บสถิติเวลาดีที่สุด
- `/vocab/browse?d=...` รายการคำ ค้นหา/กรองตามสถานะ
- XP, streak, เป้าคะแนน TOEIC, วันสอบ — แสดงที่ `/vocab` และ `/dashboard`
- เลือกหลายหมวดพร้อมกันได้ (ติ๊ก checkbox ที่การ์ดหมวด)

ข้อมูลคำศัพท์เป็นไฟล์ static (ไม่ได้อยู่ใน database):
- แก้/เพิ่มคำที่ `content/vocab/*.txt` แล้วรัน `python3 tools/build_vocab.py` → `public/vocab/words.json` + `lib/vocabDecks.json`
- `core.txt`: `word | pos | ความหมาย | synonyms | example | คำแปล` · `topics*.txt`: `word;pos;ความหมาย` (บรรทัดที่มีแค่คำ = ใช้รายละเอียดจาก core)
- `@ deck-id | English title | ชื่อไทย` = เริ่มหมวดใหม่ (id ขึ้นต้น `core-`, `topic-` หรือ `exam-`)
- `exam/*.txt`: ศัพท์จากข้อสอบ `word ; pos ; ความหมาย` · ประโยคตัวอย่างดึงจากข้อสอบด้วย `tools/exam_examples.py` → `exam/examples.tsv` · ประโยคที่เขียนเองอยู่ใน `examples.txt`
- **ห้ามลบหรือเปลี่ยนตัวสะกดคำที่ปล่อยไปแล้ว** — id ของคำคือ `word_id` ในความคืบหน้าของผู้ใช้ (`build_vocab.py` จะหยุดถ้ามี id เดิมหายไป)

ความคืบหน้าของผู้ใช้ sync ขึ้น Supabase ตาราง `profiles`, `vocab_progress`, `daily_activity` → ต้องรัน
[`supabase/002_profiles_vocab.sql`](supabase/002_profiles_vocab.sql) ใน SQL Editor หนึ่งครั้ง (ถ้ายังไม่รัน ฟีเจอร์ยังใช้ได้ แต่เก็บในเครื่องอย่างเดียว)

## รองรับข้อสอบเพิ่มในอนาคต (พื้นที่เก็บไฟล์)
| ข้อมูล | เก็บที่ | ขนาดโดยประมาณ |
|---|---|---|
| ข้อสอบ/เฉลย JSON, คำศัพท์ | GitHub (repo) | ~0.2–0.5 MB ต่อชุด |
| ความคืบหน้าผู้ใช้ | Supabase Postgres (free 500 MB) | ไม่กี่ MB แม้มีผู้ใช้หลายร้อยคน |
| ไฟล์เสียง (24 kbps) | ตอนนี้ `public/audio` → อนาคตแนะนำ Cloudflare R2 | ~8 MB ต่อชุด |
| รูปข้อสอบ | ตอนนี้ `public/images` → อนาคตแนะนำ Cloudflare R2 | ~0.5–2 MB ต่อชุด |

เพิ่มอีก ~20 ชุด → เสียง ~160 MB + รูป ~20–40 MB รวมกับของเดิมราว ~250 MB: ยังอยู่ใน GitHub ได้ (แนะนำ repo < 1 GB, ไฟล์ละ < 100 MB)
แต่ทุก commit ของไฟล์เสียงจะค้างใน history ตลอดไป และ Vercel ต้องอัปโหลดทุกครั้งที่ deploy → ย้ายไป R2 ดีกว่า:
1. Cloudflare → R2 → สร้าง bucket (เช่น `toeic-media`) → เปิด Public access (r2.dev หรือผูกโดเมน)
2. อัปโหลด `public/audio/*.mp3` → `audio/` และ `public/images/*` → `images/` (ลากวางในหน้าเว็บ หรือ `rclone copy`)
3. ตั้ง env ใน Vercel: `NEXT_PUBLIC_AUDIO_BASE=https://<bucket-url>/audio`, `NEXT_PUBLIC_IMAGES_BASE=https://<bucket-url>/images` → Redeploy
4. ลบไฟล์ใน `public/audio`, `public/images` ออกจาก repo (เก็บต้นฉบับไว้ในเครื่อง)

## Deploy ขึ้น Vercel
1. push โฟลเดอร์นี้ขึ้น GitHub (`node_modules`, `.next`, `audio-original`, `.env*.local` ถูก ignore แล้ว)
2. Import project ใน Vercel → Framework = Next.js
3. **Settings → Environment Variables** ใส่ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (หรือติดตั้ง Supabase integration จาก Vercel Marketplace ซึ่งตั้งตัวแปรชื่อเดียวกันให้อัตโนมัติ) → Deploy
   ถ้าเพิ่ม env หลัง deploy แล้ว ต้อง Redeploy ใหม่ เพราะค่า `NEXT_PUBLIC_*` ถูกฝังตอน build
4. (ถ้าย้ายไฟล์เสียง/รูปไปเก็บที่อื่น) ตั้ง `NEXT_PUBLIC_AUDIO_BASE` / `NEXT_PUBLIC_IMAGES_BASE` ด้วย

## โครงสร้าง
- `app/` — หน้าเว็บ: `/` (เลือกหนังสือ), `/book/[slug]`, `/test/[id]`, `/result/[id]`, `/dashboard`, `/mistakes`, `/guide` (โครงสร้างข้อสอบ + ตัวแปลงคะแนน), `/login`, `/signup`, `/vocab` (+ `/study`, `/match`, `/browse`)
- `components/` — Runner, AudioBar, GroupView, Explanation, Review, NavBar, LangToggle ฯลฯ
- `lib/` — `toeic.ts` (ตารางแปลงคะแนนทางการ), `i18n.tsx` (EN/TH), `books.ts`, `storage.ts` (แคช localStorage + outbox), `auth.tsx` (session + sync), `sync.ts` (push/pull กับ Supabase), `supabase.ts`, `tests.json`
- `supabase/schema.sql` — ตาราง + RLS ของ database · `supabase/002_profiles_vocab.sql` — โปรไฟล์ + ความคืบหน้าคำศัพท์
- `lib/srs.ts` (ตัวจัดรอบทบทวนแบบ Anki), `lib/vocabStore.ts` (ความคืบหน้าคำศัพท์ local-first + sync), `lib/vocab.ts`
- `content/vocab/` + `tools/build_vocab.py` → `public/vocab/words.json`
- `public/data/{id}.json` — ข้อสอบ + เฉลย + คำอธิบาย (สร้างจาก `content/`)
- `public/images/` — รูป Part 1 และกราฟิก Part 3/4 · `public/images/scans/` — ภาพต้นฉบับเอกสาร Part 7 ของ 4 เล่มใหม่ (~26 MB)
- `content/*.txt` — ไฟล์เฉลย/คำอธิบาย (แก้ไขได้ด้วยมือ)
- `tools/build_data.py` — แปลง `content/` + คีย์คำตอบ (`tools/src/keys`) + transcript → `public/data`

## แก้ไข/เพิ่มเฉลย
แก้ไฟล์ใน `content/` แล้วรัน
```bash
python3 tools/build_data.py
```
รูปแบบย่อ:
```
GROUP 131-134 | E-mail
@passage
... ข้อความ ... [131] ... [[1]] ...
@end
Q 131
S: (โจทย์ — ถ้าไม่ใส่จะใช้จากหนังสือ/ถอดเสียง)
A: / B: / C: / D:   (ตัวเลือก — ถ้าไม่ใส่จะใช้จาก OCR)
EV: หลักฐานจากบท/เสียง
WHY: ทำไมข้อที่ถูกจึงถูก
XA: / XB: / XC: / XD:  ทำไมตัวเลือกนั้นผิด
GT: / GR: / GE:  หัวข้อไวยากรณ์ / กฎ / ตัวอย่างประโยค (Part 5–6)
VOC: คำศัพท์ = ความหมาย; ...
```

## หมายเหตุ
- เฉลยเทาเทาใช้คีย์จาก memmoread.website/toeic-book
- transcript ของ Listening ชุดเทาเทาได้จากการถอดเสียงอัตโนมัติ (Whisper) อาจมีคำผิดเล็กน้อย
- 4 เล่มใหม่ (`rw`, `pw`, `bp`, `ob`): โจทย์และบทความอ่านจากภาพสแกนด้วย OCR, บทพูดถอดด้วย Whisper, คีย์จาก memmoread.website แก้ข้อความได้ตรง ๆ ที่ `public/data/{id}.json` (`build_data.py` ไม่เขียนทับชุดเหล่านี้) เอกสาร Part 7 กดสลับดูภาพต้นฉบับได้
- ชมพูขาว Test 3 ข้อ 9 และ Test 1 ข้อ 166: คีย์ต้นฉบับไม่มีคำตอบ จึงเลือกจากเนื้อหา (ทั้งคู่ตอบ C)
- เทาเทา Test 4 ข้อ 54: คีย์ต้นฉบับระบุ D แต่บริบทชี้ชัดว่า B จึงใช้ B (มีหมายเหตุในคำอธิบาย)

## การคิดคะแนน
ใช้ตารางแปลงคะแนนทางการ (จำนวนข้อถูก 0–100 ต่อพาร์ท → 5–495) รวม 10–990
