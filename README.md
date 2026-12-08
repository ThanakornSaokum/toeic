# TOEIC Practice — เขียวฟ้า & เทาเทา

เว็บฝึกทำข้อสอบ TOEIC Listening & Reading (มือถือ + คอมพิวเตอร์) — Next.js 15 (App Router) + TypeScript + Tailwind
UI สองภาษา (English เป็นค่าเริ่มต้น / ไทย กดสลับที่มุมขวาบน) · คำอธิบายเฉลยเขียนเป็นภาษาไทย

| หมวด | ชุด | id | หมายเหตุ |
|---|---|---|---|
| เขียวฟ้า (Green-Blue) | 1–2 | `gb1`, `gb2` | LC + RC |
| เขียวฟ้า | 3 | `gb3` | LC อย่างเดียว |
| เทาเทา (Grey-Grey) | 1–5 | `gg1` … `gg5` | LC + RC |

## เริ่มใช้งาน
```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## ไฟล์เสียง
- วางไว้ที่ `public/audio/{id}.mp3` เช่น `gb1.mp3`, `gg3.mp3`
- ไฟล์ใน `public/audio` ถูกบีบอัดแล้วเป็น **MP3 mono 24 kbps / 22.05 kHz** (~8 MB ต่อชุด รวม 8 ชุด ~63 MB) — เสียงพูดยังชัด และเวลาของแต่ละข้อไม่เปลี่ยน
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

## Deploy ขึ้น Vercel
1. push โฟลเดอร์นี้ขึ้น GitHub (`node_modules`, `.next`, `audio-original`, `.env*.local` ถูก ignore แล้ว)
2. Import project ใน Vercel → Framework = Next.js
3. **Settings → Environment Variables** ใส่ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (หรือติดตั้ง Supabase integration จาก Vercel Marketplace ซึ่งตั้งตัวแปรชื่อเดียวกันให้อัตโนมัติ) → Deploy
   ถ้าเพิ่ม env หลัง deploy แล้ว ต้อง Redeploy ใหม่ เพราะค่า `NEXT_PUBLIC_*` ถูกฝังตอน build
4. (ถ้าย้ายไฟล์เสียงไปเก็บที่อื่น) ตั้ง `NEXT_PUBLIC_AUDIO_BASE` ด้วย

## โครงสร้าง
- `app/` — หน้าเว็บ: `/` (เลือกหนังสือ), `/book/[slug]`, `/test/[id]`, `/result/[id]`, `/dashboard`, `/mistakes`, `/guide` (โครงสร้างข้อสอบ + ตัวแปลงคะแนน), `/login`, `/signup`
- `components/` — Runner, AudioBar, GroupView, Explanation, Review, NavBar, LangToggle ฯลฯ
- `lib/` — `toeic.ts` (ตารางแปลงคะแนนทางการ), `i18n.tsx` (EN/TH), `books.ts`, `storage.ts` (แคช localStorage + outbox), `auth.tsx` (session + sync), `sync.ts` (push/pull กับ Supabase), `supabase.ts`, `tests.json`
- `supabase/schema.sql` — ตาราง + RLS ของ database
- `public/data/{id}.json` — ข้อสอบ + เฉลย + คำอธิบาย (สร้างจาก `content/`)
- `public/images/` — รูป Part 1 และกราฟิก Part 3/4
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
- เทาเทา Test 4 ข้อ 54: คีย์ต้นฉบับระบุ D แต่บริบทชี้ชัดว่า B จึงใช้ B (มีหมายเหตุในคำอธิบาย)

## การคิดคะแนน
ใช้ตารางแปลงคะแนนทางการ (จำนวนข้อถูก 0–100 ต่อพาร์ท → 5–495) รวม 10–990
