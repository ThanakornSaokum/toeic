# TOEIC Practice (ชุดเขียวฟ้า)

เว็บฝึกทำข้อสอบ TOEIC Listening & Reading พร้อมเฉลยละเอียดภาษาไทย — Next.js 15 (App Router) + TypeScript + Tailwind CSS
ใช้ได้ทั้งมือถือและคอมพิวเตอร์ เก็บสถิติไว้ในเบราว์เซอร์ (localStorage) ไม่ต้องตั้งค่า Database

## เริ่มใช้งาน

```bash
npm install
npm run dev        # เปิด http://localhost:3000
npm run build      # ตรวจว่า build ผ่านก่อน deploy
```

## Deploy ขึ้น Vercel
1. push โฟลเดอร์นี้ขึ้น GitHub (หรือใช้ `npx vercel` ในโฟลเดอร์นี้)
2. ใน Vercel กด **Add New → Project** แล้วเลือก repo — Framework = Next.js (ค่าเริ่มต้นใช้ได้เลย ไม่ต้องตั้ง env)
3. ไฟล์เสียงอยู่ที่ `public/audio/` (ไฟล์ละ ~21 MB) และรูปที่ `public/images/` จะถูก deploy เป็น static file

> หมายเหตุ: ข้อสอบ ไฟล์เสียง และรูปเป็นลิขสิทธิ์ของผู้จัดทำหนังสือ แนะนำให้ deploy เป็นโปรเจกต์ส่วนตัว (เช่น เปิด Vercel Authentication / ไม่เผยแพร่ลิงก์สาธารณะ)

## โครงสร้าง
```
app/                 หน้าเว็บ (/, /test/[id], /result/[id], /dashboard, /mistakes)
components/          Runner (ทำข้อสอบ), AudioBar, GroupView, Explanation, Review, RichText
lib/                 types, storage (localStorage adapter — เปลี่ยนเป็น DB ได้), scoring, toeic
content/             ข้อสอบ + เฉลย + คำอธิบาย ในรูปแบบข้อความอ่านง่าย (แก้ไขที่นี่)
tools/build_data.py  แปลง content/ + audio script + คีย์คำตอบ + timing → public/data/test{N}.json
tools/src/           audio script, คีย์คำตอบ, timestamp ของแต่ละข้อในไฟล์เสียง
public/data/         ข้อมูลข้อสอบที่ใช้จริงบนเว็บ (สร้างจาก tools/build_data.py)
```

## แก้ไข/เพิ่มเฉลย
แก้ไฟล์ใน `content/` แล้วรัน `npm run data` (ต้องมี Python 3) — สคริปต์จะตรวจว่าทุกข้อมีคำตอบ เหตุผล และคำอธิบายตัวเลือกผิดครบ

รูปแบบใน `content/*.txt`:
```
GROUP 32-34 | Conversation      ← กลุ่มคำถาม (Part 3/4/6/7)
IMG t1-g62.jpg                  ← รูปกราฟิก (อยู่ใน public/images)
@passage ... @end               ← บทความ (Part 6/7) ใช้ [131] = ช่องว่าง, [[1]] = ตำแหน่งแทรกประโยค
Q 32
S: โจทย์ (ถ้าไม่ใส่ จะดึงจาก audio script)
A: / B: / C: / D:  ตัวเลือก
EV: ประโยคหลักฐาน (จะถูกไฮไลต์ใน script/บทความ)
WHY: เหตุผลที่ข้อถูก
XA: / XB: ...  เหตุผลที่ตัวเลือกนั้นผิด
GT: / GR: / GE:  หัวข้อไวยากรณ์ / คำอธิบาย / ประโยคตัวอย่าง (GE ใส่ได้หลายบรรทัด)
VOC: คำ = ความหมาย; คำ = ความหมาย
```

## การคิดคะแนน
แปลงจำนวนข้อถูก (0–100) ต่อ section เป็นคะแนน 5–495 ด้วยตารางประมาณการ (ไม่ใช่ตารางทางการของ ETS) แก้ได้ที่ `lib/toeic.ts`
