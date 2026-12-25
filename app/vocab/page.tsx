"use client";
import QuestStrip from "@/components/QuestStrip";
import { useMemo, useState } from "react";
import Link from "next/link";
import { DECKS, GROUPS, deckById, wordIdsOf, type Deck } from "@/lib/vocab";
import { GAMES, dailyDeck } from "@/lib/games";
import { vocab, useVocabVersion, today } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";
import GoalCard from "@/components/vocab/GoalCard";
import { useMounted } from "@/lib/useMounted";

const ICON: Record<string, string> = {
  "core-business": "💼",
  "core-office": "🗂️",
  "core-hr": "🧑‍💼",
  "core-purchasing": "🛒",
  "core-finance": "💰",
  "core-management": "📈",
  "core-travel": "✈️",
  "topic-business": "🏢",
  "topic-office": "🖇️",
  "topic-finance": "🏦",
  "topic-technical": "💻",
  "topic-entertainment": "🎭",
  "topic-travel": "🧳",
  "topic-personnel": "👥",
  "topic-dining": "🍽️",
  "topic-health": "🩺",
  "topic-manufacturing": "🏭",
  "topic-housing": "🏠",
  "topic-purchasing": "📦",
  "exam-photos": "📸",
  "exam-objects": "🪑",
  "exam-places": "🏗️",
  "exam-nature": "🌿",
  "exam-food": "🍳",
  "exam-fashion": "👗",
  "exam-health": "🏃",
  "exam-arts": "🎨",
  "exam-travel": "🚆",
  "exam-jobs": "👩‍🔧",
  "exam-office": "📋",
  "exam-sales": "🏷️",
  "exam-tech": "🔧",
  "exam-verbs-a": "🎬",
  "exam-verbs-f": "🚀",
  "exam-nouns-a": "🧱",
  "exam-nouns-m": "🧭",
  "exam-adj-a": "🌈",
  "exam-adj-i": "✨",
  "exam-adverbs": "🎯",
  "exam-connectors": "🔗",
  "exam-phrasal": "🧲",
  "exam-phrases": "💬",
};

function ProgressBar({ s }: { s: { new: number; learning: number; young: number; mastered: number; total: number } }) {
  const seg = (n: number, cls: string) => (n > 0 ? <div className={cls} style={{ width: `${(n / s.total) * 100}%` }} /> : null);
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
      {seg(s.mastered, "bg-emerald-500")}
      {seg(s.young, "bg-teal-300")}
      {seg(s.learning, "bg-amber-400")}
    </div>
  );
}

function DeckCard({ d, sel, toggle, onGames }: { d: Deck; sel: boolean; toggle: () => void; onGames: (q: string) => void }) {
  const { pick, lang } = useLang();
  const s = vocab.stats(d.words);
  const q = `?d=${d.id}`;
  return (
    <div className={`card flex flex-col p-3.5 transition sm:p-4 ${sel ? "ring-2 ring-brand-500" : ""}`}>
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-50 to-violet-100 text-xl">{ICON[d.id] ?? "📘"}</div>
        <div className="min-w-0 flex-1">
          <div className="font-bold leading-tight">{pick(d)}</div>
          <div className="truncate text-xs text-slate-500">
            {lang === "th" ? d.en : d.th} · {d.words.length} {pick({ en: "words", th: "คำ" })}
            {s.due > 0 && <span className="chip ml-1.5 bg-rose-50 px-1.5 text-rose-600">{s.due} {pick({ en: "due", th: "ถึงรอบ" })}</span>}
          </div>
        </div>
        <label className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg ring-1 ring-slate-900/10 hover:bg-slate-50" title={pick({ en: "Select", th: "เลือก" })}>
          <input type="checkbox" checked={sel} onChange={toggle} className="h-4 w-4 accent-indigo-600" />
        </label>
      </div>
      <div className="mt-3">
        <ProgressBar s={s} />
        <div className="mt-1.5 hidden justify-between text-[11px] font-semibold text-slate-500 sm:flex">
          <span>
            <span className="text-emerald-600">{s.mastered}</span> {pick({ en: "mastered", th: "จำแม่น" })} · <span className="text-teal-600">{s.young}</span> {pick({ en: "learned", th: "จำได้" })} ·{" "}
            <span className="text-amber-600">{s.learning}</span> {pick({ en: "learning", th: "กำลังจำ" })}
          </span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Link href={`/vocab/study${q}`} className="btn-primary px-2 py-2 text-xs">
          {pick({ en: "Flashcards", th: "แฟลชการ์ด" })}
        </Link>
        <button onClick={() => onGames(q)} className="btn bg-gradient-to-r from-teal-500 to-emerald-500 px-2 py-2 text-xs text-white shadow-soft hover:brightness-105">
          🎮 {pick({ en: "Games", th: "เกม" })}
        </button>
        <Link href={`/vocab/browse${q}`} className="btn-ghost px-2 py-2 text-xs">
          {pick({ en: "Word list", th: "รายการคำ" })}
        </Link>
      </div>
    </div>
  );
}

function Activity() {
  const { pick, lang } = useLang();
  const days = vocab.days();
  const list = Array.from({ length: 14 }, (_, i) => {
    const t = new Date();
    t.setDate(t.getDate() - (13 - i));
    const k = today(t.getTime());
    return { k, t, xp: days[k]?.xp ?? 0, rev: days[k]?.reviews ?? 0 };
  });
  const max = Math.max(20, ...list.map((d) => d.xp));
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-bold">{pick({ en: "Last 14 days", th: "14 วันล่าสุด" })}</h2>
        <span className="text-xs text-slate-500">
          {pick({ en: "Total XP", th: "XP สะสม" })} <b className="text-ink">{vocab.totalXp()}</b>
        </span>
      </div>
      <div className="flex h-28 items-end gap-1.5">
        {list.map((d) => (
          <div key={d.k} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.k}: ${d.xp} XP · ${d.rev} reviews`}>
            <div className="text-[9px] font-bold text-slate-400">{d.xp || ""}</div>
            <div className={`w-full rounded-md ${d.xp ? "bg-gradient-to-t from-brand-500 to-violet-400" : "bg-slate-100"}`} style={{ height: `${Math.max(6, (d.xp / max) * 100)}%` }} />
            <div className="text-[9px] text-slate-400">{d.t.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { day: "numeric" })}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VocabHome() {
  useVocabVersion();
  const { pick } = useLang();
  const [sel, setSel] = useState<string[]>([]);
  const [tab, setTab] = useState<string>(GROUPS[0].id);
  /** query ของหมวดที่กำลังเลือกเกม (เปิด bottom sheet) */
  const [gamesFor, setGamesFor] = useState<string | null>(null);
  const all = useMemo(() => wordIdsOf(DECKS.map((d) => d.id)), []);
  const s = vocab.stats(all);
  const allQ = `?d=${DECKS.map((d) => d.id).join(",")}`;
  const toggle = (id: string) => setSel((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const selQ = `?d=${sel.join(",")}`;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow text-brand-600">{pick({ en: "Vocabulary", th: "คำศัพท์" })}</div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{pick({ en: "TOEIC Vocabulary Trainer", th: "ฝึกคำศัพท์ TOEIC" })}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {pick({
              en: "Flashcards with spaced repetition (Anki-style) to memorize, and a timed matching game for active recall. Pick one or several categories.",
              th: "แฟลชการ์ดแบบทบทวนเว้นระยะ (แบบ Anki) ไว้ท่องจำ และเกมจับคู่จับเวลาไว้ฝึกดึงความจำ (active recall) เลือกได้ทีละหลายหมวด",
            })}
          </p>
        </div>
      </div>

      <QuestStrip className="mb-4" />
      <GoalCard />

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="card flex flex-col justify-between gap-4 bg-gradient-to-br from-brand-600 to-violet-600 p-5 text-white">
          <div>
            <div className="text-sm font-semibold opacity-80">{pick({ en: "All categories", th: "ทุกหมวด" })}</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <div>
                <span className="text-4xl font-extrabold">{s.due}</span> <span className="text-sm opacity-80">{pick({ en: "cards due", th: "การ์ดถึงรอบทบทวน" })}</span>
              </div>
              <div className="text-sm opacity-90">
                <b>{s.mastered + s.young}</b> / {s.total} {pick({ en: "words learned", th: "คำที่จำได้แล้ว" })}
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${((s.mastered + s.young) / s.total) * 100}%` }} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/vocab/study${allQ}&due=1`} className="btn bg-white px-4 py-2 text-sm text-brand-700 hover:bg-brand-50">
              {s.due > 0 ? pick({ en: `Review ${s.due} due cards`, th: `ทบทวน ${s.due} การ์ด` }) : pick({ en: "Nothing due — learn new words", th: "ไม่มีการ์ดค้าง — เรียนคำใหม่" })}
            </Link>
            <button onClick={() => setGamesFor(allQ)} className="btn bg-white/15 px-4 py-2 text-sm text-white ring-1 ring-white/30 hover:bg-white/25">
              🎮 {pick({ en: "Play a game (all words)", th: "เล่นเกม (ทุกหมวด)" })}
            </button>
          </div>
        </div>
        <Activity />
      </div>

      <PlayHub onPick={setGamesFor} />

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{pick({ en: "Mastered (interval ≥ 21 days)", th: "จำแม่น (ทบทวนห่าง ≥ 21 วัน)" })}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-teal-300" />{pick({ en: "Learned", th: "จำได้" })}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amber-400" />{pick({ en: "Learning", th: "กำลังจำ" })}</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-slate-200" />{pick({ en: "New", th: "ยังไม่เรียน" })}</span>
      </div>

      {/* แสดงทีละกลุ่ม (แท็บ) → หน้าไม่ยาวเกินไปบนมือถือ */}
      <div className="sticky top-[57px] z-20 -mx-4 mt-6 bg-gradient-to-b from-[#f4f6fb] via-[#f4f6fb]/95 to-transparent px-4 pb-3 pt-2">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1 text-xs font-bold sm:text-sm">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              onClick={() => setTab(g.id)}
              className={`rounded-xl px-1.5 py-2 leading-tight transition sm:px-2 ${tab === g.id ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}
            >
              {pick(g.tab)}
            </button>
          ))}
        </div>
      </div>

      {GROUPS.filter((g) => g.id === tab).map((g) => {
        const decks = DECKS.filter((d) => d.group === g.id);
        const ids = decks.map((d) => d.id);
        const allSel = ids.every((id) => sel.includes(id));
        return (
          <section key={g.id} className="mt-1">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold">{pick(g)}</h2>
                <p className="text-sm text-slate-500">{pick(g.desc)}</p>
              </div>
              <button
                onClick={() => setSel((v) => (allSel ? v.filter((x) => !ids.includes(x)) : [...new Set([...v, ...ids])]))}
                className="btn-ghost px-3 py-1.5 text-xs"
              >
                {allSel ? pick({ en: "Clear selection", th: "ยกเลิกเลือก" }) : pick({ en: "Select all", th: "เลือกทั้งหมด" })}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {decks.map((d) => (
                <DeckCard key={d.id} d={d} sel={sel.includes(d.id)} toggle={() => toggle(d.id)} onGames={setGamesFor} />
              ))}
            </div>
          </section>
        );
      })}

      <Link href="/dashboard" className="card mt-8 flex items-center gap-3 p-4 transition hover:ring-brand-300">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-50 text-xl">📊</span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{pick({ en: "Your progress", th: "พัฒนาการของคุณ" })}</span>
          <span className="block truncate text-xs text-slate-500">
            {pick({ en: "Streak calendar, words learned, achievements", th: "ปฏิทิน streak, คำที่จำได้, เหรียญรางวัล" })}
          </span>
        </span>
        <span className="text-slate-400">→</span>
      </Link>

      {sel.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 px-4 lg:bottom-4">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-3xl bg-ink/95 p-3 text-white shadow-2xl backdrop-blur">
            <div className="mr-auto px-2 text-sm">
              <b>{sel.length}</b> {pick({ en: "categories", th: "หมวด" })} · <b>{wordIdsOf(sel).length}</b> {pick({ en: "words", th: "คำ" })}
            </div>
            <Link href={`/vocab/study${selQ}`} className="btn-primary px-4 py-2 text-xs">
              {pick({ en: "Flashcards", th: "แฟลชการ์ด" })}
            </Link>
            <button onClick={() => setGamesFor(selQ)} className="btn bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-2 text-xs text-white">
              🎮 {pick({ en: "Games", th: "เกม" })}
            </button>
            <Link href={`/vocab/browse${selQ}`} className="btn bg-white/10 px-4 py-2 text-xs text-white ring-1 ring-white/20">
              {pick({ en: "Word list", th: "รายการคำ" })}
            </Link>
            <button onClick={() => setSel([])} className="px-2 text-xs text-white/60 hover:text-white">
              ✕
            </button>
          </div>
        </div>
      )}
      {gamesFor && <GameSheet q={gamesFor} onClose={() => setGamesFor(null)} />}
    </main>
  );
}

/** เลือกเกม/โหมดฝึก สำหรับหมวดที่เลือก (bottom sheet บนมือถือ) */
function GameSheet({ q, onClose }: { q: string; onClose: () => void }) {
  const { pick } = useLang();
  const ids = new URLSearchParams(q).get("d")?.split(",") ?? [];
  const title = ids.length === 1 ? pick(deckById(ids[0])!) : ids.length >= DECKS.length ? pick({ en: "All categories", th: "ทุกหมวด" }) : pick({ en: `${ids.length} categories`, th: `${ids.length} หมวด` });
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40 sm:items-center sm:justify-center" onClick={onClose}>
      <div className="w-full rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="eyebrow">{pick({ en: "Choose a game", th: "เลือกเกม" })}</div>
            <div className="font-extrabold">{title}</div>
          </div>
          <button onClick={onClose} className="btn-ghost px-3 py-1.5 text-xs" aria-label="Close">✕</button>
        </div>
        <div className="space-y-2">
          {GAMES.map((g) => (
            <Link key={g.id} href={`${g.href}${q}`} className="flex items-center gap-3 rounded-2xl p-2.5 ring-1 ring-slate-900/5 transition hover:bg-slate-50">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xl ${g.tone}`}>{g.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{pick(g)}</span>
                <span className="block truncate text-xs text-slate-500">{pick(g.desc)}</span>
              </span>
              <span className="text-slate-300">›</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** เล่นเกม: ทุกหมวด หรือ หมวดสุ่มประจำวัน */
function PlayHub({ onPick }: { onPick: (q: string) => void }) {
  const { pick } = useLang();
  const [reroll, setReroll] = useState(0);
  const daily = deckById(dailyDeck(reroll))!;
  const dq = `?d=${daily.id}`;
  return (
    <section id="games" className="mt-4 grid scroll-mt-20 gap-3 sm:grid-cols-2">
      <div className="card flex items-center gap-3 p-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-2xl">🎲</span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">{pick({ en: "Today's random category", th: "หมวดสุ่มประจำวัน" })}</div>
          <div className="truncate font-extrabold">{ICON[daily.id]} {pick(daily)}</div>
        </div>
        <button onClick={() => setReroll((r) => r + 1)} className="btn-ghost h-9 w-9 shrink-0 p-0" title={pick({ en: "Shuffle again", th: "สุ่มใหม่" })} aria-label="Shuffle">↻</button>
        <button onClick={() => onPick(dq)} className="btn-primary shrink-0 px-3 py-2 text-xs">{pick({ en: "Play", th: "เล่น" })}</button>
      </div>
      <div className="card p-3">
        <div className="eyebrow mb-2 px-1">{pick({ en: "Games · all categories mixed", th: "เกม · สุ่มคำจากทุกหมวด" })}</div>
        <div className="grid grid-cols-5 gap-1.5">
          {GAMES.map((g) => (
            <Link key={g.id} href={`${g.href}?d=${DECKS.map((d) => d.id).join(",")}${g.id === "study" ? "&due=1" : ""}`} className="flex flex-col items-center gap-1 rounded-xl p-1.5 text-center hover:bg-slate-50" title={pick(g.desc)}>
              <span className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br text-lg ${g.tone}`}>{g.icon}</span>
              <span className="line-clamp-2 text-[10.5px] font-semibold leading-tight text-slate-600">{pick("tile" in g ? g.tile : g)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function VocabPage() {
  const mounted = useMounted();
  return mounted ? <VocabHome /> : <main className="min-h-screen" />;
}
