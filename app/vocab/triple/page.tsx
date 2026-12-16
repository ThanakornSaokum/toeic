"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { posLabel, shuffle, speak } from "@/lib/vocab";
import { mainPos, pickWords, short } from "@/lib/games";
import { vocab } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";
import { EndCard, GameTop, NoDeck, SetupCard, useDeckTitle, useGameData } from "@/components/vocab/GameFrame";
const GAME_ID = "triple";

/**
 * จับคู่ 3 อย่าง: คำศัพท์อังกฤษ + ชนิดคำ + คำแปลไทย
 * เลือกให้ครบ 1 ช่องจากทุกคอลัมน์ → ถูกทั้ง 3 ช่องจึงจะหายไป
 * ป้ายชนิดคำที่ซ้ำกัน (เช่น noun 2 ใบ) ใช้ใบไหนก็ได้
 */
type Col = "en" | "pos" | "th";
interface Tile {
  key: string;
  col: Col;
  id: string; // en/th: word id · pos: label
  text: string;
  gone: boolean;
}
const PER_SET = 4;

function Game() {
  const { decks, ids, words } = useGameData();
  const { pick, lang } = useLang();
  const title = useDeckTitle(decks);
  const [phase, setPhase] = useState<"setup" | "play" | "end">("setup");
  const [size, setSize] = useState(10);
  const sets = useRef<string[][]>([]);
  const [setIdx, setSetIdx] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [sel, setSel] = useState<Partial<Record<Col, string>>>({});
  const [bad, setBad] = useState<string[]>([]);
  const [score, setScore] = useState({ correct: 0, xp: 0 });
  const [missed, setMissed] = useState<string[]>([]);
  const xpRef = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => void timers.current.push(setTimeout(fn, ms));

  if (!decks.length) return <NoDeck />;
  if (!words) return <div className="p-10 text-center text-slate-400">…</div>;

  const deal = (k: number) => {
    const ws = sets.current[k].map((id) => words.get(id)!);
    setTiles([
      ...shuffle(ws.map((w) => ({ key: "e" + w.id, col: "en" as Col, id: w.id, text: w.w, gone: false }))),
      ...shuffle(ws.map((w, j) => ({ key: "p" + j, col: "pos" as Col, id: mainPos(w.p), text: posLabel(mainPos(w.p), lang), gone: false }))),
      ...shuffle(ws.map((w) => ({ key: "t" + w.id, col: "th" as Col, id: w.id, text: short(w.m), gone: false }))),
    ]);
    setSel({});
    setSetIdx(k);
  };
  const start = () => {
    timers.current.forEach(clearTimeout);
    const picked = pickWords(ids, size, (id) => !!words.get(id));
    // แบ่งเป็นชุดละ 4 (ชุดสุดท้ายอย่างน้อย 2 คำ)
    const out: string[][] = [];
    for (let k = 0; k < picked.length; k += PER_SET) out.push(picked.slice(k, k + PER_SET));
    if (out.length > 1 && out[out.length - 1].length < 2) out[out.length - 2].push(...out.pop()!);
    sets.current = out;
    setScore({ correct: 0, xp: 0 });
    xpRef.current = 0;
    setMissed([]);
    deal(0);
    setPhase("play");
  };

  const click = (t: Tile) => {
    if (t.gone || bad.length) return;
    if (t.col === "en") speak(t.text);
    const s = { ...sel, [t.col]: sel[t.col] === t.key ? undefined : t.key };
    if (!s.en || !s.pos || !s.th) return setSel(s);
    const get = (k: string) => tiles.find((x) => x.key === k)!;
    const en = get(s.en), pos = get(s.pos), th = get(s.th);
    const w = words.get(en.id)!;
    const keys = [en.key, pos.key, th.key];
    // คำแปลที่สะกดเหมือนกันถือว่าถูก (บางคำความหมายตรงกัน)
    const sameMeaning = en.id === th.id || short(words.get(th.id)!.m) === short(w.m);
    if (sameMeaning && pos.id === mainPos(w.p)) {
      xpRef.current += 2;
      setScore((x) => ({ correct: x.correct + 1, xp: x.xp + 2 }));
      const left = tiles.map((x) => (keys.includes(x.key) ? { ...x, gone: true } : x));
      setTiles(left);
      setSel({});
      if (left.every((x) => x.gone)) {
        later(() => {
          if (setIdx + 1 < sets.current.length) deal(setIdx + 1);
          else {
            xpRef.current += 5;
            vocab.finishGame(xpRef.current, GAME_ID);
            setScore((x) => ({ ...x, xp: xpRef.current }));
            setPhase("end");
          }
        }, 450);
      }
    } else {
      setMissed((m) => [...new Set([...m, en.id, th.id])]);
      setBad(keys);
      later(() => {
        setBad([]);
        setSel({});
      }, 600);
    }
  };

  if (phase === "setup")
    return (
      <SetupCard
        game="triple"
        decks={decks}
        available={ids.length}
        size={size}
        setSize={setSize}
        onStart={start}
        note={pick({ en: "Pick one tile from each column. Duplicate word-type tiles are interchangeable.", th: "เลือกให้ครบคอลัมน์ละ 1 ช่อง · ป้ายชนิดคำที่ซ้ำกันใช้ใบไหนก็ได้" })}
      />
    );
  const total = sets.current.reduce((n, s) => n + s.length, 0);
  if (phase === "end")
    return <EndCard decks={decks} correct={Math.max(0, total - missed.length)} total={total} xp={score.xp} missed={missed} words={words} onAgain={start} onSetup={() => setPhase("setup")} />;

  const doneBefore = sets.current.slice(0, setIdx).reduce((n, s) => n + s.length, 0) + tiles.filter((t) => t.col === "en" && t.gone).length;
  const head: Record<Col, string> = {
    en: pick({ en: "English", th: "อังกฤษ" }),
    pos: pick({ en: "Type", th: "ชนิดคำ" }),
    th: pick({ en: "Thai", th: "คำแปล" }),
  };
  return (
    <main className="mx-auto max-w-2xl px-3 pb-16 pt-4 sm:px-4">
      <GameTop title={title} done={doneBefore} total={total} onQuit={() => setPhase("setup")} right={<span className="chip bg-brand-50 text-brand-700">{score.xp} XP</span>} />
      <div className="grid grid-cols-[1.1fr_.8fr_1.1fr] gap-2">
        {(["en", "pos", "th"] as Col[]).map((col) => (
          <div key={col} className="min-w-0 space-y-2">
            <div className="eyebrow text-center">{head[col]}</div>
            {tiles
              .filter((t) => t.col === col)
              .map((t) => {
                const on = sel[col] === t.key;
                const isBad = bad.includes(t.key);
                return (
                  <button
                    key={t.key}
                    onClick={() => click(t)}
                    disabled={t.gone}
                    className={`flex min-h-[3.75rem] w-full items-center justify-center rounded-2xl px-2 py-2 text-center text-sm font-bold leading-tight ring-1 transition ${
                      t.gone
                        ? "invisible"
                        : isBad
                          ? "animate-[shake_.35s] bg-rose-50 text-rose-700 ring-rose-300"
                          : on
                            ? "bg-brand-50 text-brand-700 ring-2 ring-brand-500"
                            : col === "pos"
                              ? "bg-amber-50 text-amber-800 ring-amber-200"
                              : "bg-white ring-slate-900/10 hover:ring-brand-300"
                    } ${col === "th" ? "text-[13px] font-semibold" : ""}`}
                  >
                    <span className="break-words">{t.text}</span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </main>
  );
}

export default function TriplePage() {
  return (
    <Suspense>
      <Game />
    </Suspense>
  );
}
