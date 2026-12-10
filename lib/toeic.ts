import type { PartNo, Section } from "./types";

export const PARTS: { part: PartNo; section: Section; name: string; short: string; th: string; count: number }[] = [
  { part: 1, section: "LC", name: "Photographs", short: "Photos", th: "บรรยายภาพ", count: 6 },
  { part: 2, section: "LC", name: "Question-Response", short: "Q&A", th: "ถาม-ตอบ", count: 25 },
  { part: 3, section: "LC", name: "Conversations", short: "Conversations", th: "บทสนทนา", count: 39 },
  { part: 4, section: "LC", name: "Short Talks", short: "Talks", th: "บทพูดสั้น", count: 30 },
  { part: 5, section: "RC", name: "Incomplete Sentences", short: "Sentences", th: "เติมประโยค", count: 30 },
  { part: 6, section: "RC", name: "Text Completion", short: "Text fill", th: "เติมข้อความ", count: 16 },
  { part: 7, section: "RC", name: "Reading Comprehension", short: "Reading", th: "อ่านจับใจความ", count: 54 },
];

export const partInfo = (p: number) => PARTS.find((x) => x.part === p)!;
export const sectionOfPart = (p: number): Section => (p <= 4 ? "LC" : "RC");

export const LC_SECONDS = 45 * 60;
export const RC_SECONDS = 75 * 60;
/**
 * เวลาที่ให้ทำ Listening ในเว็บ: ไฟล์เสียงบางชุดยาวถึง ~46 นาที (เกิน 45 นาทีทางการ)
 * จึงเผื่อเป็น 50 นาที → Full test = 2 ชม. 5 นาที (หมดเวลาก่อนเสียงจบไม่ได้)
 */
export const LC_LIMIT_SECONDS = 50 * 60;

// ตารางแปลงคะแนน (จำนวนข้อถูก 0–100 → คะแนน 5–495) ตามตารางที่ผู้ใช้กำหนด
// index = จำนวนข้อถูก
const LC_TABLE = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 85, 90, 95, 100, 105, 115, 125, 135, 140, 150, 160, 170, 175, 180, 190, 200, 205, 215, 220, 225, 230, 235, 245, 255, 260, 265, 275, 285, 290, 295, 300, 310, 320, 325, 330, 335, 340, 345, 350, 355, 360, 365, 370, 375, 385, 395, 400, 405, 415, 420, 425, 430, 435, 440, 445, 455, 460, 465, 475, 480, 485, 490, 495, 495, 495, 495, 495, 495, 495, 495];
const RC_TABLE = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 10, 15, 20, 25, 30, 35, 40, 45, 55, 60, 65, 70, 75, 80, 85, 90, 95, 105, 115, 120, 125, 130, 135, 140, 145, 155, 160, 170, 175, 185, 195, 205, 210, 215, 220, 230, 240, 245, 250, 255, 260, 270, 275, 280, 285, 290, 295, 295, 300, 310, 315, 320, 325, 330, 335, 340, 345, 355, 360, 370, 375, 385, 390, 395, 405, 415, 420, 425, 435, 440, 450, 455, 460, 470, 475, 485, 485, 490, 495];

const clampRaw = (r: number) => Math.max(0, Math.min(100, Math.round(r)));
/** raw = จำนวนข้อถูกจาก 100 ข้อ */
export const scaleLC = (raw: number) => LC_TABLE[clampRaw(raw)];
export const scaleRC = (raw: number) => RC_TABLE[clampRaw(raw)];
export const SCORE_TABLE = { LC: LC_TABLE, RC: RC_TABLE };

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? `${h}:` : "") + `${mm}:${String(ss).padStart(2, "0")}`;
}

