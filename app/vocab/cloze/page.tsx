"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { shuffle, speak, type Word } from "@/lib/vocab";
import { distractors, findInSentence, pickWords, short } from "@/lib/games";
import { vocab } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";
import { EndCard, GameTop, NoDeck, SetupCard, useDeckTitle, useGameData } from "@/components/vocab/GameFrame";
const GAME_ID = "cloze";

/**
 * เติมคำในช่องว่าง (แบบข้อสอบ TOEIC Part 5) — ใช้ประโยคตัวอย่างของแต่ละคำ
 * ตัวเลือกหลอกเลือกจากคำชนิดเดียวกันก่อน จึงต้องอ่านความหมายทั้งประโยค ไม่ใช่ดูแค่รูปคำ
 */
interface Q {
  w: Word;
  before: string;
  blank: string;
  after: string;
  options: Word[];
}

function Game() {
  const { decks, ids, words } = useGameData();
  const { pick } = useLang();
  const title = useDeckTitle(decks);
  const [phase, setPhase] = useState<"setup" | "play" | "end">("setup");
  const [size, setSize] = useState(10);
  const [qs, setQs] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, xp: 0 });
  const [missed, setMissed] = useState<string[]>([]);
  const xpRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // คำที่ใช้ได้ = มีประโยคตัวอย่างที่หาตำแหน่งคำเจอ
  const usable = useMemo(() => (words ? ids.filter((id) => {
    const w = words.get(id);
    return !!(w?.x && findInSentence(w.x, w.w));
  }) : []), [ids, words]);

  if (!decks.length) return <NoDeck />;
  if (!words) return <div className="p-10 text-center text-slate-400">…</div>;

  const pool = [...new Set([...ids, ...usable])].map((id) => words.get(id)!).filter(Boolean);
  const start = () => {
    const picked = pickWords(usable, size);
    setQs(
      picked.map((id) => {
        const w = words.get(id)!;
        const at = findInSentence(w.x!, w.w)!;
        return {
          w,
          before: w.x!.slice(0, at.start),
          blank: w.x!.slice(at.start, at.end),
          after: w.x!.slice(at.end),
          options: shuffle([w, ...distractors(w, pool.length >= 8 ? pool : [...words.values()], 3, (x) => x.w)]),
        };
      }),
    );
    setI(0);
    setChosen(null);
    setScore({ correct: 0, xp: 0 });
    xpRef.current = 0;
    setMissed([]);
    setPhase("play");
  };
  const next = () => {
    clearTimeout(timer.current);
    if (i + 1 >= qs.length) {
      xpRef.current += 5;
      vocab.finishGame(xpRef.current, GAME_ID);
      setScore((s) => ({ ...s, xp: xpRef.current }));
      setPhase("end");
      return;
    }
    setI(i + 1);
    setChosen(null);
  };
  const choose = (o: Word) => {
    if (chosen) return;
    const q = qs[i];
    setChosen(o.id);
    speak(q.before + q.blank + q.after);
    if (o.id === q.w.id) {
      xpRef.current += 2;
      setScore((s) => ({ correct: s.correct + 1, xp: s.xp + 2 }));
      timer.current = setTimeout(next, 1600);
    } else setMissed((m) => [...m, q.w.id]);
  };

  if (phase === "setup")
    return (
      <SetupCard
        game="cloze"
        decks={decks}
        available={usable.length}
        size={size}
        setSize={setSize}
        onStart={start}
        note={
          usable.length < ids.length
            ? pick({
                en: `${ids.length - usable.length} words in this category have no example sentence yet, so they are skipped.`,
                th: `มี ${ids.length - usable.length} คำในหมวดนี้ที่ยังไม่มีประโยคตัวอย่าง จึงไม่ถูกนำมาออกข้อสอบ`,
              })
            : undefined
        }
      />
    );
  if (phase === "end")
    return <EndCard decks={decks} correct={score.correct} total={qs.length} xp={score.xp} missed={missed} words={words} onAgain={start} onSetup={() => setPhase("setup")} />;

  const q = qs[i];
  if (!q) return null;
  const done = chosen != null;
  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
      <GameTop title={title} done={i} total={qs.length} onQuit={() => setPhase("setup")} right={<span className="chip bg-brand-50 text-brand-700">{score.xp} XP</span>} />
      <div className="card p-5 sm:p-6">
        <div className="eyebrow">{pick({ en: "Choose the word that best completes the sentence", th: "เลือกคำที่เหมาะสมที่สุดเติมในช่องว่าง" })}</div>
        <p className="mt-3 text-lg font-medium leading-relaxed">
          {q.before}
          {done ? (
            <b className={chosen === q.w.id ? "text-emerald-600" : "text-rose-600"}>{q.blank}</b>
          ) : (
            <span className="mx-1 inline-block min-w-[5rem] border-b-2 border-amber-500 text-center">&nbsp;</span>
          )}
          {q.after}
        </p>
        {done && q.w.xt && <p className="mt-2 text-sm text-slate-500">{q.w.xt}</p>}
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {q.options.map((o, k) => {
            const right = o.id === q.w.id;
            const cls = !done
              ? "bg-white ring-slate-900/10 hover:ring-brand-400 active:scale-[.98]"
              : right
                ? "bg-emerald-50 ring-emerald-400 text-emerald-800"
                : chosen === o.id
                  ? "bg-rose-50 ring-rose-300 text-rose-700"
                  : "bg-white ring-slate-900/5 opacity-60";
            return (
              <button key={o.id} onClick={() => choose(o)} disabled={done} className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition ${cls}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">{"ABCD"[k]}</span>
                <span className="min-w-0">
                  <span className="block font-bold">{o.w}</span>
                  {done && <span className="block truncate text-xs opacity-80">{short(o.m)}</span>}
                </span>
              </button>
            );
          })}
        </div>
        {done && chosen !== q.w.id && (
          <button onClick={next} className="btn-primary mt-4 w-full">
            {pick({ en: "Next →", th: "ข้อถัดไป →" })}
          </button>
        )}
      </div>
    </main>
  );
}

export default function ClozePage() {
  return (
    <Suspense>
      <Game />
    </Suspense>
  );
}
