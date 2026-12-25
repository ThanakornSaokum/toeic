"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { DECKS, loadWords, parseDecks, wordIdsOf, deckById, shuffle, speak, type Word } from "@/lib/vocab";
import { vocab } from "@/lib/vocabStore";
import { levelOf } from "@/lib/srs";
import { useLang } from "@/lib/i18n";
import { useMounted } from "@/lib/useMounted";

/**
 * เกมจับคู่แบบ "ทีละชุด"
 * - กระดานแสดงครบทั้งชุด (เช่น 6 คู่) จับคู่ถูกแล้วคู่นั้นหายไป ช่องว่างค้างไว้
 *   → ไม่มีคู่ใหม่โผล่มาแทนที่ ผู้เล่นจึงเดาจากตำแหน่ง/จังหวะไม่ได้
 * - เคลียร์ครบทั้งชุดแล้วจึงขึ้นชุดใหม่ (สลับตำแหน่งใหม่ทั้งหมด)
 * - 2 รูปแบบ: "columns" = 2 คอลัมน์ (ซ้าย-ขวา) · "grid" = การ์ดปนกันเต็มจอ
 */
const PENALTY = 2000;

type Layout = "columns" | "grid";
type Side = "L" | "R";
interface Tile {
  key: string;
  id: string; // word id
  side: Side;
  text: string;
  state: "idle" | "ok" | "bad" | "gone";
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

function load<T>(k: string, ok: (v: string) => boolean, map: (v: string) => T, d: T): T {
  try {
    const v = localStorage.getItem(k);
    return v != null && ok(v) ? map(v) : d;
  } catch {
    return d;
  }
}
const store = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {}
};

function LayoutIcon({ kind }: { kind: Layout }) {
  return kind === "columns" ? (
    <div className="grid w-14 grid-cols-2 gap-1">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} className={`h-2 rounded-sm ${i % 2 ? "bg-violet-300" : "bg-brand-400"}`} />
      ))}
    </div>
  ) : (
    <div className="grid w-14 grid-cols-4 gap-1">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} className={`h-2.5 rounded-sm ${[0, 3, 5, 6, 9, 10].includes(i) ? "bg-brand-400" : "bg-violet-300"}`} />
      ))}
    </div>
  );
}

function Game() {
  const params = useSearchParams();
  const decks = useMemo(() => parseDecks(params.get("d")), [params]);
  const ids = useMemo(() => wordIdsOf(decks), [decks]);
  const { pick } = useLang();

  const [words, setWords] = useState<Map<string, Word> | null>(null);
  const [size, setSize] = useState(20);
  const [dir, setDir] = useState<"en-th" | "en-syn">("en-th");
  const [layout, setLayout] = useState<Layout>("columns");
  const [perSet, setPerSet] = useState(5);
  const [phase, setPhase] = useState<"setup" | "play" | "end">("setup");
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [setIdx, setSetIdx] = useState(0);
  const [sel, setSel] = useState<string | null>(null); // tile key
  const [matched, setMatched] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [t0, setT0] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<{ ms: number; best: boolean; xp: number; prev?: number } | null>(null);
  const sets = useRef<string[][]>([]);
  const total = useRef(0);
  const lock = useRef(false);
  const mistakesRef = useRef(0);

  const synOk = useMemo(() => (words ? ids.filter((id) => words.get(id)?.s?.length).length : 0), [words, ids]);

  useEffect(() => {
    loadWords().then(setWords);
    setSize(load("toeic.match.size", (v) => ["10", "20", "30", "50"].includes(v), Number, 20));
    const lay = load<Layout>("toeic.match.layout", (v) => v === "columns" || v === "grid", (v) => v as Layout, "columns");
    setLayout(lay);
    setPerSet(load("toeic.match.perSet", (v) => ["4", "5", "6", "8"].includes(v), Number, lay === "grid" ? 6 : 5));
  }, []);

  useEffect(() => {
    if (phase !== "play" || t0 == null) return;
    const h = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(h);
  }, [phase, t0]);

  const rightText = (w: Word) => (dir === "en-syn" ? w.s![0] : short(w.m));
  // เล่น "ทุกหมวด": ใช้คีย์เดิม (core + topic) เพื่อให้สถิติเวลาที่เก็บไว้ก่อนเพิ่มหมวดจากข้อสอบยังอยู่
  const keyDecks = decks.length === DECKS.length ? DECKS.filter((d) => d.group !== "exam").map((d) => d.id) : decks;
  const bestKey = `${[...keyDecks].sort().join("+")}|${size}|${dir}`;

  const dealSet = (i: number) => {
    const ws = sets.current[i].map((id) => words!.get(id)!);
    const L: Tile[] = ws.map((w) => ({ key: `L-${w.id}`, id: w.id, side: "L", text: w.w, state: "idle" }));
    const R: Tile[] = ws.map((w) => ({ key: `R-${w.id}`, id: w.id, side: "R", text: rightText(w), state: "idle" }));
    // columns: สลับแต่ละฝั่งแยกกัน · grid: ปนกันทั้งกระดาน
    setTiles(layout === "grid" ? shuffle([...L, ...R]) : [...shuffle(L), ...shuffle(R)]);
    setSetIdx(i);
    setSel(null);
  };

  const start = () => {
    if (!words) return;
    const usable = dir === "en-syn" ? ids.filter((id) => words.get(id)?.s?.length) : ids.filter((id) => words.has(id));
    const chosen = pickWords(usable, Math.min(size, usable.length));
    total.current = chosen.length;
    const out: string[][] = [];
    for (let i = 0; i < chosen.length; i += perSet) out.push(chosen.slice(i, i + perSet));
    // ชุดสุดท้ายเหลือน้อยเกินไป → รวมกับชุดก่อนหน้า
    if (out.length > 1 && out[out.length - 1].length < 3) out[out.length - 2].push(...out.pop()!);
    sets.current = out;
    setMatched(0);
    setMistakes(0);
    mistakesRef.current = 0;
    setMissed([]);
    setT0(null);
    setNow(0);
    setResult(null);
    lock.current = false;
    dealSet(0);
    setPhase("play");
    store("toeic.match.size", size);
    store("toeic.match.layout", layout);
    store("toeic.match.perSet", perSet);
  };

  const elapsed = t0 == null ? 0 : Math.max(0, now - t0) + mistakes * PENALTY;

  // timer ของแอนิเมชัน — ยกเลิกทั้งหมดเมื่อออกจากเกม (เดิมกด Quit ระหว่างรอชุดถัดไปแล้วเด้งไปหน้าสรุปผล)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => void timers.current.push(setTimeout(fn, ms));
  useEffect(() => {
    if (phase === "play") return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    lock.current = false;
  }, [phase]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** endAt = เวลาที่จับคู่สุดท้ายสำเร็จ (ไม่รวมช่วงแอนิเมชัน) */
  const finish = (endAt = Date.now()) => {
    const mist = mistakesRef.current;
    const ms = endAt - (t0 ?? endAt) + mist * PENALTY;
    const prev = vocab.profile().settings.best[bestKey];
    const acc = total.current / (total.current + mist);
    const xp = total.current + 5 + (mist === 0 ? 5 : 0) + Math.round(acc * 5);
    const r = vocab.finishMatch(bestKey, ms, xp);
    setResult({ ms, best: r.best, xp, prev });
    setPhase("end");
  };

  const click = (key: string) => {
    if (lock.current || phase !== "play") return;
    const tile = tiles.find((t) => t.key === key);
    if (!tile || tile.state !== "idle") return;
    if (t0 == null) {
      setT0(Date.now());
      setNow(Date.now());
    }
    if (tile.side === "L") speak(tile.text);
    const other = sel ? tiles.find((t) => t.key === sel) : null;
    if (!other || other.key === key) {
      setSel(other?.key === key ? null : key);
      return;
    }
    if (other.side === tile.side) {
      setSel(key); // เปลี่ยนตัวเลือกฝั่งเดียวกัน
      return;
    }
    setSel(null);
    const L = tile.side === "L" ? tile : other;
    const R = tile.side === "R" ? tile : other;
    const pair = [L.key, R.key];
    const correct = L.id === R.id || R.text === rightText(words!.get(L.id)!);
    if (correct) {
      setTiles((a) => a.map((t) => (pair.includes(t.key) ? { ...t, state: "ok" } : t)));
      const m = matched + 1;
      setMatched(m);
      const cleared = tiles.every((t) => pair.includes(t.key) || t.state === "ok" || t.state === "gone");
      later(() => setTiles((a) => a.map((t) => (pair.includes(t.key) ? { ...t, state: "gone" } : t))), 280);
      if (cleared) {
        lock.current = true;
        const ni = setIdx + 1;
        const endAt = Date.now();
        later(() => {
          lock.current = false;
          if (ni < sets.current.length) dealSet(ni);
          else finish(endAt);
        }, 560);
      }
    } else {
      lock.current = true;
      mistakesRef.current++;
      setMistakes((x) => x + 1);
      setMissed((x) => [...new Set([...x, L.id, R.id])]);
      setTiles((a) => a.map((t) => (pair.includes(t.key) ? { ...t, state: "bad" } : t)));
      later(() => {
        setTiles((a) => a.map((t) => (t.state === "bad" ? { ...t, state: "idle" } : t)));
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

  const opt = (on: boolean) => `btn py-2 ${on ? "bg-brand-600 text-white" : "btn-ghost"}`;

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
          <p className="mt-1 text-sm text-slate-500">
            {title} · {ids.length} {pick({ en: "words", th: "คำ" })}
          </p>
          <p className="mx-auto mt-3 max-w-sm text-sm text-slate-600">
            {pick({
              en: "Clear one set at a time: matched pairs disappear, and a new shuffled set appears only when the board is empty. Wrong match = +2 s.",
              th: "เล่นทีละชุด: จับคู่ถูกแล้วคู่นั้นหายไป เคลียร์ครบทั้งกระดานจึงขึ้นชุดใหม่ (สลับตำแหน่งใหม่) จับคู่ผิดบวก 2 วินาที",
            })}
          </p>
          <div className="mt-5 space-y-4 text-left">
            <div>
              <div className="eyebrow mb-2">{pick({ en: "Layout", th: "รูปแบบกระดาน" })}</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["columns", { en: "2 columns", th: "2 คอลัมน์" }, { en: "Classic", th: "แบบคลาสสิก" }],
                    ["grid", { en: "Full-screen grid", th: "การ์ดเต็มจอ" }, { en: "Words & meanings mixed", th: "คำและความหมายปนกัน" }],
                  ] as [Layout, { en: string; th: string }, { en: string; th: string }][]
                ).map(([k, name, sub]) => (
                  <button
                    key={k}
                    onClick={() => {
                      setLayout(k);
                      setPerSet(k === "grid" ? 6 : 5);
                    }}
                    className={`flex items-center gap-3 rounded-2xl p-3 text-left ring-1 transition ${layout === k ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-slate-900/10 hover:bg-slate-50"}`}
                  >
                    <LayoutIcon kind={k} />
                    <span>
                      <b className="block text-sm">{pick(name)}</b>
                      <span className="text-[11px] text-slate-500">{pick(sub)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="eyebrow mb-2">{pick({ en: "Total words", th: "จำนวนคำทั้งหมด" })}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[10, 20, 30, 50].map((n) => (
                    <button key={n} onClick={() => setSize(n)} disabled={n > ids.length + 9} className={opt(size === n) + " px-0"}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="eyebrow mb-2">{pick({ en: "Pairs per set", th: "คู่ต่อชุด" })}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[4, 5, 6, 8].map((n) => (
                    <button key={n} onClick={() => setPerSet(n)} className={opt(perSet === n) + " px-0"}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <div className="eyebrow mb-2">{pick({ en: "Match with", th: "จับคู่กับ" })}</div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setDir("en-th")} className={opt(dir === "en-th")}>
                  {pick({ en: "Thai meaning", th: "ความหมายไทย" })}
                </button>
                <button onClick={() => setDir("en-syn")} disabled={synOk < 5} className={opt(dir === "en-syn")}>
                  {pick({ en: "Synonym (EN)", th: "คำพ้องความหมาย" })}
                </button>
              </div>
              {synOk < 5 && <p className="mt-1 text-[11px] text-slate-400">{pick({ en: "Synonym mode is available for the Core 7 sets.", th: "โหมดคำพ้องใช้ได้กับชุด Core 7 ชุด" })}</p>}
            </div>
          </div>
          {best && (
            <p className="mt-4 text-sm text-slate-500">
              🏆 {pick({ en: "Best time", th: "สถิติดีที่สุด" })} ({size} {pick({ en: "words", th: "คำ" })}): <b className="text-ink">{fmt(best)}</b>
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
              <div className="text-xl font-extrabold tabular-nums text-brand-700">{v}</div>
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
  const grid = layout === "grid";
  const tileCls = (t: Tile) => {
    const base = `flex w-full items-center justify-center rounded-2xl px-3 py-2 text-center leading-snug transition-all duration-200 ${
      grid ? "h-full min-h-[4.5rem] text-sm sm:text-lg" : "min-h-[4.25rem] text-sm sm:text-base"
    } ${t.side === "L" ? "font-bold" : "font-medium"}`;
    if (t.state === "gone") return `${base} pointer-events-none scale-75 opacity-0`;
    if (t.state === "ok") return `${base} scale-95 bg-emerald-100 text-emerald-700 ring-2 ring-emerald-400`;
    if (t.state === "bad") return `${base} animate-[shake_.35s] bg-rose-100 text-rose-700 ring-2 ring-rose-400`;
    if (sel === t.key) return `${base} -translate-y-0.5 bg-brand-50 text-brand-800 ring-2 ring-brand-500 shadow-glow`;
    return `${base} bg-white text-ink shadow-[0_3px_0_0_rgba(15,23,42,.10)] ring-1 ring-slate-900/10 hover:bg-slate-50 active:translate-y-0.5`;
  };
  const btn = (t: Tile) => (
    <button key={t.key} onClick={() => click(t.key)} className={tileCls(t)}>
      {t.text}
    </button>
  );
  const nCols = tiles.length > 12 ? "grid-cols-4" : tiles.length > 8 ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-4";

  const header = (
    <>
      <div className="mb-2 flex items-center gap-3">
        <button onClick={() => setPhase("setup")} className="btn-ghost px-3 py-1.5 text-xs" aria-label="Quit">
          ✕
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all" style={{ width: `${(matched / total.current) * 100}%` }} />
        </div>
        <div className="w-20 text-right font-mono text-lg font-bold tabular-nums">{fmt(elapsed)}</div>
      </div>
      <div className="mb-3 flex justify-between text-xs font-semibold text-slate-500">
        <span>
          {pick({ en: "Set", th: "ชุด" })} {setIdx + 1}/{sets.current.length} · {matched}/{total.current} {pick({ en: "matched", th: "คู่" })}
        </span>
        {mistakes > 0 && (
          <span className="text-rose-500">
            ✕ {mistakes} (+{(mistakes * PENALTY) / 1000}s)
          </span>
        )}
      </div>
    </>
  );
  const shake = <style>{`@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}@keyframes dealin{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:none}}`}</style>;

  if (grid)
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#f4f6fb] px-3 pb-3 pt-3 sm:px-6 sm:pb-6">
        {shake}
        <div className="mx-auto w-full max-w-5xl">{header}</div>
        <div key={setIdx} className={`mx-auto grid w-full max-w-5xl flex-1 auto-rows-fr gap-2.5 sm:gap-4 ${nCols} animate-[dealin_.3s_ease-out]`}>
          {tiles.map(btn)}
        </div>
        {t0 == null && <p className="mt-2 text-center text-xs text-slate-400">{pick({ en: "The timer starts when you tap a card.", th: "นาฬิกาจะเริ่มเมื่อแตะการ์ดใบแรก" })}</p>}
      </div>
    );

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-4">
      {shake}
      {header}
      <div key={setIdx} className="grid grid-cols-2 gap-3 animate-[dealin_.3s_ease-out]">
        <div className="space-y-3">{tiles.filter((t) => t.side === "L").map(btn)}</div>
        <div className="space-y-3">{tiles.filter((t) => t.side === "R").map(btn)}</div>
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
