"use client";
import decksJson from "./vocabDecks.json";

/** 1 คำศัพท์ (public/vocab/words.json — สร้างจาก content/vocab/*.txt ด้วย tools/build_vocab.py) */
export interface Word {
  id: string;
  w: string; // headword
  p: string; // part of speech
  m: string; // Thai meaning
  s?: string[]; // synonyms
  x?: string; // example (EN)
  xt?: string; // example (TH)
  src?: string; // ประโยคมาจากข้อสอบ: "<test id>-<ข้อ>" เช่น rw1-45
  r?: string[]; // related word ids (word family)
  d: string[]; // decks
}

export interface Deck {
  id: string;
  en: string;
  th: string;
  group: string; // core | topic | exam
  words: string[];
}

export const DECKS = decksJson as Deck[];
export const deckById = (id: string) => DECKS.find((d) => d.id === id);

export const GROUPS = [
  {
    id: "core",
    en: "TOEIC Core 7 Sets",
    th: "ศัพท์ TOEIC ออกบ่อย 7 ชุด",
    tab: { en: "Core 7", th: "ออกบ่อย" },
    desc: {
      en: "High-frequency words by topic — every card has synonyms and an example sentence.",
      th: "คำที่ออกสอบบ่อย แยกตามหัวข้อ — ทุกการ์ดมีคำพ้องความหมายและประโยคตัวอย่าง",
    },
  },
  {
    id: "topic",
    en: "Vocabulary by Category",
    th: "คำศัพท์ตามหมวดหมู่",
    tab: { en: "Categories", th: "ตามหมวด" },
    desc: {
      en: "12 TOEIC situations — business, office, finance, travel and more.",
      th: "12 สถานการณ์ใน TOEIC — ธุรกิจ สำนักงาน การเงิน การเดินทาง ฯลฯ",
    },
  },
  {
    id: "exam",
    en: "From the Real Tests",
    th: "ศัพท์จากข้อสอบจริง",
    tab: { en: "Real tests", th: "จากข้อสอบ" },
    desc: {
      en: "Words found in all 28 tests in this app — most example sentences come straight from the tests.",
      th: "คำที่เจอในข้อสอบทั้ง 28 ชุดในเว็บนี้ — ประโยคตัวอย่างส่วนใหญ่ยกมาจากข้อสอบจริง",
    },
  },
] as const;

const POS_TH: Record<string, string> = {
  n: "คำนาม",
  v: "คำกริยา",
  adj: "คำคุณศัพท์",
  adv: "คำกริยาวิเศษณ์",
  prep: "คำบุพบท",
  conj: "คำสันธาน",
  phr: "วลี",
  "phr v": "กริยาวลี",
  "adj phr": "วลีคุณศัพท์",
};
const POS_EN: Record<string, string> = {
  n: "noun",
  v: "verb",
  adj: "adjective",
  adv: "adverb",
  prep: "preposition",
  conj: "conjunction",
  phr: "phrase",
  "phr v": "phrasal verb",
  "adj phr": "adjective phrase",
};
export function posLabel(p: string, lang: "en" | "th") {
  const map = lang === "th" ? POS_TH : POS_EN;
  return p
    .split("/")
    .map((x) => map[x.trim()] ?? x)
    .join(" / ");
}

let cache: Promise<Map<string, Word>> | null = null;
export function loadWords(): Promise<Map<string, Word>> {
  cache ??= fetch("/vocab/words.json")
    .then((r) => {
      if (!r.ok) throw new Error("words.json " + r.status);
      return r.json() as Promise<Word[]>;
    })
    .then((list) => new Map(list.map((w) => [w.id, w])))
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

/** id ของคำในชุดที่เลือก (ไม่ซ้ำ) */
export function wordIdsOf(deckIds: string[]): string[] {
  const out = new Set<string>();
  for (const id of deckIds) deckById(id)?.words.forEach((w) => out.add(w));
  return [...out];
}

export function parseDecks(q: string | null): string[] {
  const ids = (q ?? "").split(",").filter((id) => deckById(id));
  return ids.length ? ids : [];
}

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** อ่านออกเสียงด้วย Web Speech API (ฟรี ไม่ต้องมีไฟล์เสียง) */
export function speak(text: string, rate = 0.95) {
  try {
    const s = window.speechSynthesis;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    const v = s.getVoices().find((v) => v.lang === "en-US") ?? s.getVoices().find((v) => v.lang.startsWith("en"));
    if (v) u.voice = v;
    s.speak(u);
  } catch {}
}
