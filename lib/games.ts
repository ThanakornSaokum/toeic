"use client";
import { DECKS, shuffle, type Word } from "./vocab";
import { levelOf } from "./srs";
import { today, vocab } from "./vocabStore";

/** รายชื่อโหมดฝึก/เกมทั้งหมด — ใช้ทั้งหน้า Vocab และตัวเลือกเกมของแต่ละหมวด */
export const GAMES = [
  {
    id: "study",
    href: "/vocab/study",
    icon: "🃏",
    en: "Flashcards",
    th: "แฟลชการ์ด",
    desc: { en: "Spaced repetition — learn & review", th: "ท่องจำแบบ Anki ทบทวนตามรอบ" },
    tone: "from-brand-500 to-violet-500",
  },
  {
    id: "match",
    href: "/vocab/match",
    icon: "⚡",
    en: "Match",
    th: "จับคู่",
    desc: { en: "Pair words with meanings against the clock", th: "จับคู่คำกับความหมายแข่งเวลา" },
    tone: "from-teal-500 to-emerald-500",
  },
  {
    id: "type",
    href: "/vocab/type",
    icon: "⌨️",
    en: "Spell it",
    th: "พิมพ์ศัพท์",
    desc: { en: "See the meaning, type the word", th: "ดูความหมาย แล้วพิมพ์คำศัพท์ให้ถูก" },
    tone: "from-sky-500 to-cyan-500",
  },
  {
    id: "cloze",
    href: "/vocab/cloze",
    icon: "✏️",
    en: "Fill the blank",
    th: "เติมคำในช่องว่าง",
    desc: { en: "TOEIC Part 5 style sentences", th: "เลือกคำเติมประโยคแบบข้อสอบ Part 5" },
    tone: "from-amber-500 to-orange-500",
  },
  {
    id: "triple",
    href: "/vocab/triple",
    icon: "🧩",
    en: "Word + type + meaning",
    th: "คำ + ชนิดคำ + ความหมาย",
    tile: { en: "Match 3", th: "จับคู่ 3 อย่าง" },
    desc: { en: "Match 3: English, part of speech, Thai", th: "จับคู่ 3 อย่าง: อังกฤษ ชนิดคำ คำแปล" },
    tone: "from-rose-500 to-pink-500",
  },
] as const;
export type GameId = (typeof GAMES)[number]["id"];

/** หมวดสุ่มประจำวัน (เหมือนกันทั้งวัน) — reroll เพื่อสุ่มใหม่ */
export function dailyDeck(reroll = 0): string {
  const key = today() + ":" + reroll;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return DECKS[Math.abs(h) % DECKS.length].id;
}

/**
 * เลือกคำมาเล่นเกม — แบบ Anki: เอาคำที่ "เคยเรียนแล้ว" กลับมาให้เห็นซ้ำก่อน
 * ลำดับ: กำลังจำ → ถึงรอบทบทวน → จำได้ (ยังไม่แม่น) → ยังไม่เรียน → จำแม่นแล้ว (+ สุ่มเล็กน้อย)
 */
export function pickWords(ids: string[], n: number, ok: (id: string) => boolean = () => true): string[] {
  const now = Date.now();
  const score = (id: string) => {
    const c = vocab.card(id);
    const lv = levelOf(c);
    const base = lv === "learning" ? 0 : c && c.due <= now ? 1 : lv === "young" ? 2 : lv === "new" ? 2.5 : 4;
    return base + Math.random() * 2.2;
  };
  return ids
    .filter(ok)
    .map((id) => [id, score(id)] as const)
    .sort((a, b) => a[1] - b[1])
    .slice(0, n)
    .map(([id]) => id);
}

/** ความหมายแบบสั้น (ตัดคำอธิบายในวงเล็บ / ความหมายรอง) */
export const short = (m: string) => m.split(/[;,(]/)[0].trim();

/** ตำแหน่งของคำศัพท์ (รวมรูปผัน) ในประโยคตัวอย่าง → ใช้ทำช่องว่าง */
export function findInSentence(sentence: string, head: string): { start: number; end: number } | null {
  const parts = head.toLowerCase().match(/[a-z]+/g);
  if (!parts) return null;
  const skip = new Set(["sth", "sb", "one's", "someone", "something"]);
  const core = parts.filter((p) => !skip.has(p));
  // แต่ละคำในวลี: ต้นคำ + ตัวอักษรต่อท้ายได้ (allocate → allocated, apply → applies)
  const stem = (p: string) => (p.length > 4 ? p.slice(0, p.length - (p.endsWith("e") || p.endsWith("y") ? 1 : 0)) : p);
  const pattern = core.map((p) => `${stem(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[a-z]*`).join("[\\s-]+(?:\\w+\\s+)?");
  const m = new RegExp(`\\b${pattern}`, "i").exec(sentence);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

const senses = (m: string) => m.replace(/\([^)]*\)/g, "").split(/[;,]/).map((x) => x.trim()).filter(Boolean);
/** ความหมายใกล้กันจนเติมแทนกันได้ (disclose / reveal, restrict / restrict to) → ห้ามเป็นตัวหลอก */
function tooClose(a: Word, b: Word): boolean {
  if (a.s?.includes(b.w) || b.s?.includes(a.w)) return true;
  if (a.w.startsWith(b.w + " ") || b.w.startsWith(a.w + " ")) return true;
  const sa = senses(a.m);
  return senses(b.m).some((x) => sa.includes(x));
}

/** ตัวหลอกที่ชนิดคำเดียวกันก่อน (ให้เดายากขึ้น เหมือนข้อสอบจริง) */
export function distractors(target: Word, pool: Word[], n: number, key: (w: Word) => string): Word[] {
  const tk = key(target).toLowerCase();
  const seen = new Set([tk]);
  const same = shuffle(pool.filter((w) => w.id !== target.id && w.p === target.p));
  const other = shuffle(pool.filter((w) => w.id !== target.id && w.p !== target.p));
  const out: Word[] = [];
  for (const w of [...same, ...other]) {
    const k = key(w).toLowerCase();
    if (seen.has(k) || tooClose(target, w)) continue;
    seen.add(k);
    out.push(w);
    if (out.length === n) break;
  }
  return out;
}

/** ชนิดคำหลัก (ตัวแรก) สำหรับเกมจับคู่ 3 อย่าง */
export const mainPos = (p: string) => p.split("/")[0].trim();
