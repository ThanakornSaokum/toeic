import type { PartNo, Section } from "./types";

export const PARTS: { part: PartNo; section: Section; name: string; th: string; count: number }[] = [
  { part: 1, section: "LC", name: "Photographs", th: "บรรยายภาพ", count: 6 },
  { part: 2, section: "LC", name: "Question-Response", th: "ถาม-ตอบ", count: 25 },
  { part: 3, section: "LC", name: "Conversations", th: "บทสนทนา", count: 39 },
  { part: 4, section: "LC", name: "Short Talks", th: "บทพูดสั้น", count: 30 },
  { part: 5, section: "RC", name: "Incomplete Sentences", th: "เติมประโยค", count: 30 },
  { part: 6, section: "RC", name: "Text Completion", th: "เติมข้อความ", count: 16 },
  { part: 7, section: "RC", name: "Reading Comprehension", th: "อ่านจับใจความ", count: 54 },
];

export const partInfo = (p: number) => PARTS.find((x) => x.part === p)!;
export const sectionOfPart = (p: number): Section => (p <= 4 ? "LC" : "RC");

export const LC_SECONDS = 45 * 60;
export const RC_SECONDS = 75 * 60;

// ตารางแปลงคะแนนโดยประมาณ (raw 0-100 -> 5-495) — ใช้การประมาณค่าแบบเส้นตรงระหว่างจุด
const LC_TABLE: [number, number][] = [
  [0, 5], [10, 45], [20, 100], [30, 150], [40, 205], [50, 255], [60, 305],
  [70, 360], [80, 420], [90, 475], [96, 495], [100, 495],
];
const RC_TABLE: [number, number][] = [
  [0, 5], [10, 35], [20, 80], [30, 125], [40, 175], [50, 225], [60, 275],
  [70, 330], [80, 385], [90, 440], [97, 495], [100, 495],
];

function interp(table: [number, number][], raw: number) {
  const r = Math.max(0, Math.min(100, raw));
  for (let i = 1; i < table.length; i++) {
    const [x0, y0] = table[i - 1];
    const [x1, y1] = table[i];
    if (r <= x1) {
      const y = y0 + ((y1 - y0) * (r - x0)) / (x1 - x0);
      return Math.max(5, Math.min(495, Math.round(y / 5) * 5));
    }
  }
  return 495;
}

/** raw = จำนวนข้อถูกจาก 100 ข้อ */
export const scaleLC = (raw: number) => interp(LC_TABLE, raw);
export const scaleRC = (raw: number) => interp(RC_TABLE, raw);

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? `${h}:` : "") + `${mm}:${String(ss).padStart(2, "0")}`;
}

export const MODE_LABEL: Record<string, string> = {
  full: "Full Test (200 ข้อ)",
  lc: "Listening เท่านั้น",
  rc: "Reading เท่านั้น",
  part: "ฝึกราย Part",
};
