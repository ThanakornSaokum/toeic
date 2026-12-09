/**
 * Spaced repetition scheduler (แนวเดียวกับ Anki / SM-2)
 *
 * state: 0 new · 1 learning · 2 review · 3 relearning
 * - คำใหม่/กำลังเรียน: ทวนในเซสชันเดิมตาม learning steps (1 นาที, 10 นาที)
 * - ผ่าน step สุดท้าย ("Good") → จบการเรียน ทบทวนอีก 1 วัน ("Easy" = 4 วัน)
 * - ช่วงทบทวน: ช่วงห่างคูณด้วย ease (เริ่ม 2.5) ตอบ Again = ลืม → relearn
 */
export type Rating = 1 | 2 | 3 | 4; // Again · Hard · Good · Easy

export interface Card {
  s: 0 | 1 | 2 | 3;
  due: number; // epoch ms
  ivl: number; // days
  ease: number;
  reps: number;
  lapses: number;
  step: number;
  last?: number;
  u: number; // updated ms (sync: last-write-wins)
}

const MIN = 60_000;
const DAY = 86_400_000;
const LEARN_STEPS = [1, 10]; // minutes
const RELEARN_STEPS = [10];
const GRAD_IVL = 1;
const EASY_IVL = 4;
const MIN_EASE = 1.3;
export const MASTERED_IVL = 21; // days — "จำได้แม่น" แบบ Anki (mature)

export const newCard = (): Card => ({ s: 0, due: 0, ivl: 0, ease: 2.5, reps: 0, lapses: 0, step: 0, u: 0 });

function fuzz(ivl: number) {
  if (ivl < 2.5) return Math.round(ivl);
  const f = ivl < 7 ? 0.15 : 0.05;
  return Math.max(1, Math.round(ivl * (1 - f + Math.random() * 2 * f)));
}

/** คำนวณสถานะใหม่หลังให้คะแนน (fz=false ใช้แสดงตัวอย่างบนปุ่ม) */
export function schedule(c: Card, r: Rating, now = Date.now(), fz = true): Card {
  const n: Card = { ...c, reps: c.reps + 1, last: now, u: now };
  const days = (d: number) => {
    const v = fz ? fuzz(d) : Math.round(d);
    n.ivl = Math.max(1, v);
    n.due = now + n.ivl * DAY;
    n.s = 2;
    n.step = 0;
  };

  if (c.s === 0 || c.s === 1 || c.s === 3) {
    const steps = c.s === 3 ? RELEARN_STEPS : LEARN_STEPS;
    const step = c.s === 0 ? 0 : c.step;
    if (r === 1) {
      n.s = c.s === 3 ? 3 : 1;
      n.step = 0;
      n.due = now + steps[0] * MIN;
    } else if (r === 2) {
      n.s = c.s === 3 ? 3 : 1;
      n.step = step;
      const cur = steps[step] ?? steps[steps.length - 1];
      const nxt = steps[step + 1] ?? cur * 1.5;
      n.due = now + (step === 0 && steps.length > 1 ? (cur + nxt) / 2 : cur) * MIN;
    } else if (r === 3) {
      if (step + 1 >= steps.length) days(c.s === 3 ? Math.max(1, c.ivl) : GRAD_IVL);
      else {
        n.s = c.s === 3 ? 3 : 1;
        n.step = step + 1;
        n.due = now + steps[step + 1] * MIN;
      }
    } else {
      days(c.s === 3 ? Math.max(1, c.ivl) + 1 : EASY_IVL);
      if (c.s !== 3) n.ease = c.ease + 0.15;
    }
    return n;
  }

  // review
  const ivl = Math.max(1, c.ivl);
  if (r === 1) {
    n.lapses = c.lapses + 1;
    n.ease = Math.max(MIN_EASE, c.ease - 0.2);
    n.ivl = Math.max(1, Math.round(ivl * 0.3));
    n.s = 3;
    n.step = 0;
    n.due = now + RELEARN_STEPS[0] * MIN;
  } else if (r === 2) {
    n.ease = Math.max(MIN_EASE, c.ease - 0.15);
    days(Math.max(ivl + 1, ivl * 1.2));
  } else if (r === 3) {
    days(Math.max(ivl + 1, ivl * c.ease));
  } else {
    n.ease = c.ease + 0.15;
    days(Math.max(ivl + 2, ivl * c.ease * 1.3));
  }
  return n;
}

/** ข้อความช่วงเวลาบนปุ่ม เช่น 1m · 10m · 1d · 3.2mo */
export function fmtIvl(ms: number, lang: "en" | "th" = "en") {
  const m = ms / MIN;
  const th = lang === "th";
  if (m < 60) return `${Math.max(1, Math.round(m))}${th ? " นาที" : "m"}`;
  const h = m / 60;
  if (h < 24) return `${Math.round(h)}${th ? " ชม." : "h"}`;
  const d = ms / DAY;
  if (d < 30) return `${Math.round(d)}${th ? " วัน" : "d"}`;
  if (d < 365) return `${(d / 30).toFixed(1).replace(/\.0$/, "")}${th ? " เดือน" : "mo"}`;
  return `${(d / 365).toFixed(1).replace(/\.0$/, "")}${th ? " ปี" : "y"}`;
}

export type Level = "new" | "learning" | "young" | "mastered";
export function levelOf(c?: Card): Level {
  if (!c || c.s === 0) return "new";
  if (c.s === 1 || c.s === 3) return "learning";
  return c.ivl >= MASTERED_IVL ? "mastered" : "young";
}

export const XP_FOR: Record<Rating, number> = { 1: 1, 2: 2, 3: 3, 4: 4 };
