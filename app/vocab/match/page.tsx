"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { loadWords, parseDecks, wordIdsOf, deckById, shuffle, speak, type Word } from "@/lib/vocab";
import { vocab } from "@/lib/vocabStore";
import { levelOf } from "@/lib/srs";
import { useLang } from "@/lib/i18n";
import { useMounted } from "@/lib/useMounted";

const BOARD = 5; // คู่บนกระดานพร้อมกัน
const PENALTY = 2000;

type Side = "L" | "R";
interface Tile {
  id: string; // word id
  text: string;
  state: "idle" | "sel" | "ok" | "bad" | "gone";
}

const fmt = (ms: number) => {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toFixed(1).padStart(4, "0")}`;
};
const short = (m: string) => m.split(/[;,(]/)[0].trim();

/** เลือกคำ: เน้นคำที่กำลังจำ/ถึงรอบ ก่อนคำที่จำแม่นแล้ว */
function pickWords(ids: string[], n: number): string[] {
  const now = Date.now();
  const score = (id: string) => {
    const c = vocab.card(id);
    const lv = levelOf(c);
    const base = lv === "learning" ? 0 : c && c.due <= now ? 1 : lv === "young" ? 2 : lv === "new" ? 2.5 : 4;
    return base + Math.random() * 2.2;
  };
  return ids
    .map((id) => [id, score(id)] as const)
    .sort((a, b) => a[1] - b[1])
    .slice(0, n)
    .map(([id]) => id);
}

function Game() {
  const params = useSearchParams();
  const decks = useMemo(() => parseDecks(params.get("d")), [params]);
  const ids = useMemo(() => wordIdsOf(decks), [decks]);
  const { pick } = useLang();

  const [words, setWords] = useState<Map<string, Word> | null>(null);
  const [size, setSize] = useState(20);
  const [dir, setDir] = useState<"en-th" | "en-syn">("en-th");
  const [phase, setPhase] = useState<"setup" | "play" | "end">("setup");
  const [left, setLeft] = useState<Tile[]>([]);
  const [right, setRight] = useState<Tile[]>([]);
  const [sel, setSel] = useState<{ side: Side; i: number } | null>(null);
  const [matched, setMatched] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [t0, setT0] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<{ ms: number; best: boolean; xp: number; prev?: number } | null>(null);
  const pool = useRef<string[]>([]);
  const total = useRef(0);
  const lock = useRef(false);

  const synOk = useMemo(() => (words ? ids.filter((id) => words.get(id)?.s?.length).length : 0), [words, ids]);

  useEffect(() => {
    loadWords().then(setWords);
    try {
      const s = Number(localStorage.getItem("toeic.match.size"));
      if ([10, 20, 30, 50].includes(s)) setSize(s);
    } catch {}
  }, []);

  useEffect(() => {
    if (phase !== "play" || t0 == null) return;
    const h = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(h);
  }, [phase, t0]);

  const rightText = (w: Word) => (dir === "en-syn" ? w.s![0] : short(w.m));
  const bestKey = `${[...decks].sort().join("+")}|${size}|${dir}`;

  const start = () => {
    if (!words) return;
    const usable = dir === "en-syn" ? ids.filter((id) => words.get(id)?.s?.length) : ids.filter((id) => words.has(id));
    const n = Math.min(size, usable.length);
    const chosen = pickWords(usable, n);
    total.current = chosen.length;
    pool.current = chosen.slice(BOARD);
    const first = chosen.slice(0, BOARD);
    setLeft(first.map((id) => ({ id, text: words.get(id)!.w, state: "idle" })));
    setRight(shuffle(first).map((id) => ({ id, text: rightText(words.get(id)!), state: "idle" })));
    setSel(null);
    setMatched(0);
    setMistakes(0);
    setMissed([]);
    setT0(null);
    setNow(0);
    setResult(null);
    setPhase("play");
    try {
      localStorage.setItem("toeic.match.size", String(size));
    } catch {}
  };

  const elapsed = t0 == null ? 0 : Math.max(0, now - t0) + mistakes * PENALTY;

  const finish = (mist: number) => {
    const ms = Date.now() - (t0 ?? Date.now()) + mist * PENALTY;
    const prev = vocab.profile().settings.best[bestKey];
    const acc = total.current / (total.current + mist);
    const xp = total.current + 5 + (mist === 0 ? 5 : 0) + Math.round(acc * 5);
    const r = vocab.finishMatch(bestKey, ms, xp);
    setResult({ ms, best: r.best, xp, prev });
    setPhase("end");
  };

  const click = (side: Side, i: number) => {
    if (lock.current || phase !== "play") return;
    const tiles = side === "L" ? left : right;
    const tile = tiles[i];
    if (!tile || tile.state === "ok" || tile.state === "gone") return;
    if (t0 == null) {
      setT0(Date.now());
      setNow(Date.now());
    }
    if (side === "L" && words) speak(tile.text);
    if (!sel || sel.side === side) {
      setSel({ side, i });
      return;
    }
    const li = side === "L" ? i : sel.i;
    const ri = side === "R" ? i : sel.i;
    const L = left[li];
    const R = right[ri];
    setSel(null);
    if (L.id === R.id || R.text === rightText(words!.get(L.id)!)) {
      lock.current = false;
      setLeft((a) => a.map((t, k) => (k === li ? { ...t, state: "ok" } : t)));
      setRight((a) => a.map((t, k) => (k === ri ? { ...t, state: "ok" } : t)));
      const m = matched + 1;
      setMatched(m);
      setTimeout(() => {
        const nextId = pool.current.shift();
        const nw = nextId ? words!.get(nextId)! : null;
        setLeft((a) => a.map((t, k) => (k === li ? (nw ? { id: nw.id, text: nw.w, state: "idle" } : { ...t, state: "gone" }) : t)));
        setRight((a) => a.map((t, k) => (k === ri ? (nw ? { id: nw.id, text: rightText(nw), state: "idle" } : { ...t, state: "gone" }) : t)));
      }, 320);
      if (m === total.current) setTimeout(() => finish(mistakes), 350);
    } else {
      lock.current = true;
      setMistakes((x) => x + 1);
      setMissed((x) => [...new Set([...x, L.id, R.id])]);
      setLeft((a) => a.map((t, k) => (k === li ? { ...t, state: "bad" } : t)));
      setRight((a) => a.map((t, k) => (k === ri ? { ...t, state: "bad" } : t)));
      setTimeout(() => {
        setLeft((a) => a.map((t) => (t.state === "bad" ? { ...t, state: "idle" } : t)));
        setRight((a) => a.map((t) => (t.state === "bad" ? { ...t, state: "idle" } : t)));
        lock.current = false;
      }, 450);
    }
  };

  const title = decks.length === 1 ? pick(deckById(decks[0])!) : pick({ en: `${decks.length} categories`, th: `${decks.length} หมวด` });
  if (!decks.length)
    return (
      <div className="p-10 text-center">
        <Link href="/vocab" className="btn-primary">
          {pick({ en: "Choose a category", th: "เลือกหมวดคำศัพท์" })}
        </Link>
      </div>
    );
  if (!words) return <p className="p-10 text-center text-slate-500">{pick({ en: "Loading…", th: "กำลังโหลด…" })}</p>;

  // ---------- setup ----------
  if (phase === "setup") {
    const best = vocab.profile().settings.best[bestKey];
    return (
      <main className="mx-auto max-w-lg px-4 pb-16 pt-8">
        <Link href="/vocab" className="text-sm font-semibold text-brand-600">
          ← {pick({ en: "Categories", th: "หมวด" })}
        </Link>
        <div className="card mt-3 p-6 text-center">
          <div className="text-5xl">⚡</div>
          <h1 className="mt-2 text-2xl font-extrabold">{pick({ en: "Match Game", th: "เกมจับคู่คำศัพท์" })}</h1>
          <p className="mt-1 text-sm text-slate-500">{title} · {ids.length} {pick({ en: "words", th: "คำ" })}</p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-slate-600">
            {pick({
              en: "Tap a word, then its meaning. The clock starts on your first tap; each wrong match adds 2 seconds.",
              th: "แตะคำศัพท์ แล้วแตะความหมายที่ตรงกัน นาฬิกาเริ่มเมื่อแตะครั้งแรก จับคู่ผิดบวกเวลา 2 วินาที",
            })}
          </p>
          <div className="mt-5 text-left">
            <div className="eyebrow mb-2">{pick({ en: "Number of words", th: "จำนวนคำ" })}</div>
            <div className="grid grid-cols-4 gap-2">
              {[10, 20, 30, 50].map((n) => (
                <button key={n} onClick={() => setSize(n)} disabled={n > ids.length + 9} className={`btn py-2 ${size === n ? "bg-brand-600 text-white" : "btn-ghost"}`}>
                  {n}
                </button>
              ))}
            </div>
            <div className="eyebrow mb-2 mt-4">{pick({ en: "Match with", th: "จับคู่กับ" })}</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setDir("en-th")} className={`btn py-2 ${dir === "en-th" ? "bg-brand-600 text-white" : "btn-ghost"}`}>
                {pick({ en: "Thai meaning", th: "ความหมายไทย" })}
              </button>
              <button onClick={() => setDir("en-syn")} disabled={synOk < 5} className={`btn py-2 ${dir === "en-syn" ? "bg-brand-600 text-white" : "btn-ghost"}`}>
                {pick({ en: "Synonym (EN)", th: "คำพ้องความหมาย" })}
              </button>
            </div>
            {synOk < 5 && <p className="mt-1 text-[11px] text-slate-400">{pick({ en: "Synonym mode is available for the Core 7 sets.", th: "โหมดคำพ้องใช้ได้กับชุด Core 7 ชุด" })}</p>}
          </div>
          {best && (
            <p className="mt-4 text-sm text-slate-500">
              🏆 {pick({ en: "Best time", th: "สถิติดีที่สุด" })}: <b className="text-ink">{fmt(best)}</b>
            </p>
          )}
          <button onClick={start} className="btn-primary mt-5 w-full py-3 text-base">
            {pick({ en: "Start", th: "เริ่มเล่น" })}
          </button>
        </div>
      </main>
    );
  }

  // ---------- end ----------
  if (phase === "end" && result) {
    const acc = Math.round((total.current / (total.current + mistakes)) * 100);
    return (
      <main className="mx-auto max-w-lg px-4 pb-16 pt-8 text-center">
        <div className="text-6xl">{result.best ? "🏆" : "🎉"}</div>
        <h1 className="mt-2 text-2xl font-extrabold">{result.best ? pick({ en: "New best time!", th: "ทำลายสถิติ!" }) : pick({ en: "Well done!", th: "เยี่ยมมาก!" })}</h1>
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            [pick({ en: "Time", th: "เวลา" }), fmt(result.ms)],
            [pick({ en: "Accuracy", th: "ความแม่นยำ" }), `${acc}%`],
            ["XP", `+${result.xp}`],
          ].map(([k, v]) => (
            <div key={k} className="card p-4">
              <div className="text-xl font-extrabold text-brand-700 tabular-nums">{v}</div>
              <div className="text-xs text-slate-500">{k}</div>
            </div>
          ))}
        </div>
        {result.prev && !result.best && (
          <p className="mt-3 text-sm text-slate-500">
            {pick({ en: "Best", th: "สถิติ" })}: {fmt(result.prev)}
          </p>
        )}
        {missed.length > 0 && (
          <div className="card mt-5 p-4 text-left">
            <div className="mb-2 font-bold">{pick({ en: "Words you mixed up", th: "คำที่จับคู่ผิด" })}</div>
            <ul className="space-y-1.5 text-sm">
              {missed.map((id) => {
                const w = words.get(id)!;
                return (
                  <li key={id} className="flex gap-2">
                    <b className="w-40 shrink-0">{w.w}</b>
                    <span className="text-slate-600">{w.m}</span>
                  </li>
                );
              })}
            </ul>
            <Link href={`/vocab/study?d=${decks.join(",")}&w=${missed.join(",")}`} className="btn-primary mt-3 w-full py-2 text-xs">
              {pick({ en: "Review these with flashcards", th: "ทบทวนคำเหล่านี้ด้วยแฟลชการ์ด" })}
            </Link>
          </div>
        )}
        <div className="mt-5 flex justify-center gap-2">
          <button onClick={start} className="btn-primary">
            {pick({ en: "Play again", th: "เล่นอีกครั้ง" })}
          </button>
          <button onClick={() => setPhase("setup")} className="btn-ghost">
            {pick({ en: "Settings", th: "ตั้งค่า" })}
          </button>
          <Link href="/vocab" className="btn-ghost">
            {pick({ en: "Categories", th: "หมวด" })}
          </Link>
        </div>
      </main>
    );
  }

  // ---------- play ----------
  const tileCls = (t: Tile, active: boolean) => {
    const base = "flex min-h-[4.25rem] w-full items-center justify-center rounded-2xl px-3 py-2 text-center text-sm font-semibold leading-snug transition-all duration-200 sm:text-base";
    if (t.state === "gone") return `${base} invisible`;
    if (t.state === "ok") return `${base} scale-95 bg-emerald-100 text-emerald-700 ring-2 ring-emerald-400 opacity-70`;
    if (t.state === "bad") return `${base} animate-[shake_.35s] bg-rose-100 text-rose-700 ring-2 ring-rose-400`;
    if (active) return `${base} -translate-y-0.5 bg-brand-50 text-brand-800 ring-2 ring-brand-500 shadow-glow`;
    return `${base} bg-white text-ink shadow-[0_3px_0_0_rgba(15,23,42,.10)] ring-1 ring-slate-900/10 hover:bg-slate-50 active:translate-y-0.5`;
  };
  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-4">
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}`}</style>
      <div className="mb-3 flex items-center gap-3">
        <button onClick={() => setPhase("setup")} className="btn-ghost px-3 py-1.5 text-xs">
          ✕
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all" style={{ width: `${(matched / total.current) * 100}%` }} />
        </div>
        <div className="w-20 text-right font-mono text-lg font-bold tabular-nums">{fmt(elapsed)}</div>
      </div>
      <div className="mb-4 flex justify-between text-xs font-semibold text-slate-500">
        <span>
          {matched}/{total.current} {pick({ en: "matched", th: "คู่" })}
        </span>
        {mistakes > 0 && (
          <span className="text-rose-500">
            ✕ {mistakes} (+{(mistakes * PENALTY) / 1000}s)
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3">
          {left.map((t, i) => (
            <button key={`L${i}-${t.id}`} onClick={() => click("L", i)} className={tileCls(t, sel?.side === "L" && sel.i === i)}>
              {t.text}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {right.map((t, i) => (
            <button key={`R${i}-${t.id}`} onClick={() => click("R", i)} className={tileCls(t, sel?.side === "R" && sel.i === i)}>
              {t.text}
            </button>
          ))}
        </div>
      </div>
      {t0 == null && <p className="mt-5 text-center text-sm text-slate-400">{pick({ en: "The timer starts when you tap a tile.", th: "นาฬิกาจะเริ่มเมื่อแตะช่องแรก" })}</p>}
    </main>
  );
}

export default function MatchPage() {
  const mounted = useMounted();
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <Game />
    </Suspense>
  );
}
