"use client";
import { DECKS, deckById } from "./vocab";
import { GAMES, dailyDeck } from "./games";
import { today, vocab } from "./vocabStore";

/**
 * ระบบภารกิจ (รายวัน / รายสัปดาห์ / รายเดือน) + เลเวล
 *
 * ไม่มีตารางใหม่: ความคืบหน้าคำนวณสดจาก daily_activity + attempts ที่มีอยู่แล้ว
 * การรับรางวัลเก็บเป็น "c:<questId>" ในตัวนับ g ของวันที่กดรับ → ภารกิจรายสัปดาห์ถือว่ารับแล้ว
 * ถ้ามีวันใดในสัปดาห์นั้นมี c:<id> (รายเดือนเช่นกัน) จึงรีเซ็ตเองเมื่อขึ้นช่วงใหม่
 */
export type Period = "daily" | "weekly" | "monthly";
type T = { en: string; th: string };

export interface Ctx {
  xp: number; // ไม่รวม XP โบนัสจากภารกิจ (กันวนลูป)
  reviews: number;
  newWords: number;
  games: number;
  tests: number;
  questions: number;
  correct: number;
  activeDays: number;
  perGame: Record<string, number>;
}
export interface Quest {
  id: string;
  period: Period;
  icon: string;
  title: T;
  target: number;
  reward: number;
  value: (c: Ctx) => number;
  href: string;
  cta: T;
}
export interface QuestState extends Quest {
  progress: number;
  done: boolean;
  claimed: boolean;
}

const ALL = `?d=${DECKS.map((d) => d.id).join(",")}`;
const PLAY_GAMES = GAMES.filter((g) => g.id !== "study");
const gameName = (id: string): T => {
  const g = GAMES.find((x) => x.id === id)!;
  return "tile" in g ? g.tile : { en: g.en, th: g.th };
};

// ---------- ช่วงเวลา ----------
const key = (d: Date) => today(d.getTime());
export function periodStart(p: Period, now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (p === "weekly") d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // จันทร์
  if (p === "monthly") d.setDate(1);
  return d;
}
export function periodEnd(p: Period, now = new Date()): Date {
  const s = periodStart(p, now);
  if (p === "daily") s.setDate(s.getDate() + 1);
  else if (p === "weekly") s.setDate(s.getDate() + 7);
  else s.setMonth(s.getMonth() + 1);
  return s;
}
function periodDays(p: Period, now = new Date()): string[] {
  const out: string[] = [];
  const end = key(now);
  for (let d = periodStart(p, now); ; d.setDate(d.getDate() + 1)) {
    const k = key(d);
    out.push(k);
    if (k >= end) break;
  }
  return out;
}

/** สุ่มแบบคงที่ตามวัน (ทุกเครื่องเห็นภารกิจเดียวกัน) */
function seed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

// ---------- นิยามภารกิจ ----------
function defs(p: Period, now = new Date()): Quest[] {
  const pk = key(periodStart(p, now));
  if (p === "daily") {
    const s = seed(pk);
    const feat = PLAY_GAMES[s % PLAY_GAMES.length];
    const deck = dailyDeck();
    const fn = gameName(feat.id);
    const dk = deckById(deck);
    const deckName = dk ? { en: dk.en, th: dk.th } : { en: "today's topic", th: "หมวดวันนี้" };
    const flex: Quest =
      s % 3 === 0
        ? {
            id: "d-test",
            period: p,
            icon: "🎧",
            title: { en: "Answer 10 test questions correctly", th: "ตอบข้อสอบถูก 10 ข้อ" },
            target: 10,
            reward: 20,
            value: (c) => c.correct,
            href: "/",
            cta: { en: "Take a test", th: "ไปทำข้อสอบ" },
          }
        : {
            id: "d-xp",
            period: p,
            icon: "⚡",
            title: { en: "Earn 80 XP", th: "เก็บ 80 XP" },
            target: 80,
            reward: 15,
            value: (c) => c.xp,
            href: `/vocab/study${ALL}&due=1`,
            cta: { en: "Practice", th: "ไปฝึก" },
          };
    return [
      {
        id: "d-review",
        period: p,
        icon: "🃏",
        title: { en: "Review 20 flashcards", th: "ทบทวนแฟลชการ์ด 20 ใบ" },
        target: 20,
        reward: 15,
        value: (c) => c.reviews,
        href: `/vocab/study${ALL}&due=1`,
        cta: { en: "Review", th: "ไปทบทวน" },
      },
      {
        id: "d-new",
        period: p,
        icon: "🌱",
        title: { en: "Learn 10 new words", th: "เรียนคำใหม่ 10 คำ" },
        target: 10,
        reward: 15,
        value: (c) => c.newWords,
        href: `/vocab/study?d=${deck}`,
        cta: { en: "Learn", th: "ไปเรียน" },
      },
      {
        id: "d-feat",
        period: p,
        icon: feat.icon,
        title: { en: `Play ${fn.en} once (${deckName.en})`, th: `เล่น ${fn.th} 1 รอบ (${deckName.th})` },
        target: 1,
        reward: 15,
        value: (c) => c.perGame[feat.id] ?? 0,
        href: `${feat.href}?d=${deck}`,
        cta: { en: "Play", th: "ไปเล่น" },
      },
      {
        id: "d-games",
        period: p,
        icon: "🎮",
        title: { en: "Finish 3 game rounds", th: "เล่นเกมจบ 3 รอบ" },
        target: 3,
        reward: 10,
        value: (c) => c.games,
        href: "/vocab#games",
        cta: { en: "Pick a game", th: "เลือกเกม" },
      },
      flex,
    ];
  }
  if (p === "weekly")
    return [
      q(p, "w-days", "📅", { en: "Practice on 5 days", th: "ฝึก 5 วันในสัปดาห์นี้" }, 5, 60, (c) => c.activeDays, `/vocab/study${ALL}&due=1`, { en: "Practice", th: "ไปฝึก" }),
      q(p, "w-new", "🌿", { en: "Learn 60 new words", th: "เรียนคำใหม่ 60 คำ" }, 60, 60, (c) => c.newWords, `/vocab/study?d=${dailyDeck()}`, { en: "Learn", th: "ไปเรียน" }),
      q(
        p,
        "w-variety",
        "🌈",
        { en: "Play every game type", th: `เล่นเกมให้ครบทั้ง ${PLAY_GAMES.length} แบบ` },
        PLAY_GAMES.length,
        50,
        (c) => PLAY_GAMES.filter((g) => (c.perGame[g.id] ?? 0) > 0).length,
        "/vocab#games",
        { en: "Pick a game", th: "เลือกเกม" },
      ),
      q(p, "w-games", "🕹️", { en: "Finish 15 game rounds", th: "เล่นเกมจบ 15 รอบ" }, 15, 50, (c) => c.games, "/vocab#games", { en: "Play", th: "ไปเล่น" }),
      q(p, "w-test", "📝", { en: "Answer 60 test questions", th: "ทำข้อสอบ 60 ข้อ" }, 60, 80, (c) => c.questions, "/", { en: "Take a test", th: "ไปทำข้อสอบ" }),
      q(p, "w-xp", "💎", { en: "Earn 600 XP", th: "เก็บ 600 XP" }, 600, 60, (c) => c.xp, `/vocab/study${ALL}&due=1`, { en: "Practice", th: "ไปฝึก" }),
    ];
  return [
    q(p, "m-days", "🗓️", { en: "Practice on 20 days", th: "ฝึก 20 วันในเดือนนี้" }, 20, 200, (c) => c.activeDays, `/vocab/study${ALL}&due=1`, { en: "Practice", th: "ไปฝึก" }),
    q(p, "m-new", "🌳", { en: "Learn 250 new words", th: "เรียนคำใหม่ 250 คำ" }, 250, 200, (c) => c.newWords, `/vocab/study?d=${dailyDeck()}`, { en: "Learn", th: "ไปเรียน" }),
    q(p, "m-reviews", "🔁", { en: "Review 800 flashcards", th: "ทบทวนแฟลชการ์ด 800 ใบ" }, 800, 150, (c) => c.reviews, `/vocab/study${ALL}&due=1`, { en: "Review", th: "ไปทบทวน" }),
    q(p, "m-games", "🏆", { en: "Finish 50 game rounds", th: "เล่นเกมจบ 50 รอบ" }, 50, 150, (c) => c.games, "/vocab#games", { en: "Play", th: "ไปเล่น" }),
    q(p, "m-tests", "🎯", { en: "Submit 3 tests", th: "ส่งข้อสอบ 3 ครั้ง" }, 3, 200, (c) => c.tests, "/", { en: "Take a test", th: "ไปทำข้อสอบ" }),
    q(p, "m-xp", "👑", { en: "Earn 3,000 XP", th: "เก็บ 3,000 XP" }, 3000, 200, (c) => c.xp, `/vocab/study${ALL}&due=1`, { en: "Practice", th: "ไปฝึก" }),
  ];
}
function q(period: Period, id: string, icon: string, title: T, target: number, reward: number, value: Quest["value"], href: string, cta: T): Quest {
  return { id, period, icon, title, target, reward, value, href, cta };
}

/** หีบรางวัลเมื่อทำภารกิจครบทุกข้อในช่วงนั้น */
export const CHEST: Record<Period, { id: string; reward: number; title: T }> = {
  daily: { id: "d-chest", reward: 30, title: { en: "Daily chest", th: "หีบประจำวัน" } },
  weekly: { id: "w-chest", reward: 120, title: { en: "Weekly chest", th: "หีบประจำสัปดาห์" } },
  monthly: { id: "m-chest", reward: 500, title: { en: "Monthly trophy", th: "ถ้วยประจำเดือน" } },
};

// ---------- สถานะ ----------
function context(p: Period, now = new Date()): { ctx: Ctx; claimed: Set<string> } {
  const days = periodDays(p, now);
  const act = vocab.activity();
  const raw = vocab.days();
  const ctx: Ctx = { xp: 0, reviews: 0, newWords: 0, games: 0, tests: 0, questions: 0, correct: 0, activeDays: 0, perGame: {} };
  const claimed = new Set<string>();
  for (const k of days) {
    const a = act[k];
    const g = raw[k]?.g ?? {};
    if (a) {
      const bonus = g._q ?? 0;
      ctx.xp += Math.max(0, a.xp - bonus);
      ctx.reviews += a.reviews;
      ctx.newWords += a.newWords;
      ctx.games += a.matches;
      ctx.tests += a.tests;
      ctx.questions += a.questions;
      ctx.correct += a.testXp;
      if (a.xp - bonus > 0 || a.tests > 0) ctx.activeDays++;
    }
    for (const [f, v] of Object.entries(g)) {
      if (f.startsWith("c:")) claimed.add(f.slice(2));
      else if (f !== "_q") ctx.perGame[f] = (ctx.perGame[f] ?? 0) + v;
    }
  }
  return { ctx, claimed };
}

export function questBoard(p: Period, now = new Date()) {
  const { ctx, claimed } = context(p, now);
  const quests: QuestState[] = defs(p, now).map((d) => {
    const progress = Math.min(d.target, d.value(ctx));
    return { ...d, progress, done: progress >= d.target, claimed: claimed.has(d.id) };
  });
  const doneCount = quests.filter((x) => x.done).length;
  const chest = { ...CHEST[p], ready: doneCount === quests.length, claimed: claimed.has(CHEST[p].id) };
  const claimable = quests.filter((x) => x.done && !x.claimed).length + (chest.ready && !chest.claimed ? 1 : 0);
  return { quests, doneCount, chest, claimable, ends: periodEnd(p, now) };
}

export function claimableTotal() {
  return (["daily", "weekly", "monthly"] as Period[]).reduce((s, p) => s + questBoard(p).claimable, 0);
}

export function claim(p: Period, id: string): number {
  const b = questBoard(p);
  if (id === b.chest.id) {
    if (!b.chest.ready || b.chest.claimed) return 0;
    vocab.claimQuest(id, b.chest.reward);
    return b.chest.reward;
  }
  const x = b.quests.find((y) => y.id === id);
  if (!x || !x.done || x.claimed) return 0;
  vocab.claimQuest(id, x.reward);
  return x.reward;
}

/** ถ้วยรางวัลประจำเดือนที่เคยได้ (YYYY-MM) */
export function trophies(): string[] {
  const out = new Set<string>();
  for (const [k, d] of Object.entries(vocab.days())) if (d.g?.["c:m-chest"]) out.add(k.slice(0, 7));
  return [...out].sort();
}

// ---------- เลเวล (ไต่ตำแหน่งในบริษัท) ----------
export const RANKS: { from: number; icon: string; name: T }[] = [
  { from: 1, icon: "🎒", name: { en: "Intern", th: "เด็กฝึกงาน" } },
  { from: 3, icon: "📎", name: { en: "Trainee", th: "พนักงานฝึกหัด" } },
  { from: 5, icon: "💼", name: { en: "Staff", th: "พนักงาน" } },
  { from: 8, icon: "📊", name: { en: "Senior", th: "พนักงานอาวุโส" } },
  { from: 12, icon: "🧭", name: { en: "Supervisor", th: "หัวหน้างาน" } },
  { from: 16, icon: "🏢", name: { en: "Manager", th: "ผู้จัดการ" } },
  { from: 21, icon: "🎯", name: { en: "Director", th: "ผู้อำนวยการ" } },
  { from: 30, icon: "👑", name: { en: "CEO", th: "ซีอีโอ" } },
];
/** XP ที่ต้องใช้จากเลเวล L → L+1 */
const need = (L: number) => 100 + 50 * (L - 1);
export function levelInfo(totalXp = vocab.totalXp()) {
  let L = 1;
  let rest = totalXp;
  while (rest >= need(L)) {
    rest -= need(L);
    L++;
  }
  const rank = [...RANKS].reverse().find((r) => L >= r.from)!;
  const next = RANKS.find((r) => r.from > L);
  return { level: L, into: rest, need: need(L), pct: rest / need(L), rank, next, total: totalXp };
}

export function timeLeft(end: Date, pick: (v: T) => string) {
  const ms = end.getTime() - Date.now();
  const h = Math.floor(ms / 3_600_000);
  if (h >= 48) return pick({ en: `${Math.floor(h / 24)}d left`, th: `เหลือ ${Math.floor(h / 24)} วัน` });
  if (h >= 1) return pick({ en: `${h}h left`, th: `เหลือ ${h} ชม.` });
  const m = Math.max(1, Math.floor(ms / 60_000));
  return pick({ en: `${m}m left`, th: `เหลือ ${m} นาที` });
}
