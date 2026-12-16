"use client";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { posLabel, speak, type Word } from "@/lib/vocab";
import { findInSentence, pickWords } from "@/lib/games";
import { vocab } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";
import { EndCard, GameTop, NoDeck, SetupCard, useDeckTitle, useGameData } from "@/components/vocab/GameFrame";
const GAME_ID = "type";

/**
 * เกมพิมพ์ศัพท์: เห็นความหมายไทย + ชนิดคำ + ประโยคตัวอย่างที่เว้นคำไว้ → พิมพ์คำศัพท์
 * - เปิดตัวอักษรแรกให้ + จำนวนตัวอักษร · ขอคำใบ้ได้ทีละตัว (คะแนนลดลง)
 * - พิมพ์ผิดได้ 1 ครั้ง ครั้งที่ 2 เฉลย และเก็บไว้ทบทวนท้ายเกม
 */
const norm = (s: string) => s.toLowerCase().replace(/[‐-]/g, " ").replace(/[^a-z' ]/g, "").replace(/\s+/g, " ").trim();
const MAX_TRIES = 2;

function Game() {
  const { decks, ids, words } = useGameData();
  const { pick, lang } = useLang();
  const title = useDeckTitle(decks);
  const [phase, setPhase] = useState<"setup" | "play" | "end">("setup");
  const [size, setSize] = useState(10);
  const [round, setRound] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [hints, setHints] = useState(0);
  const [tries, setTries] = useState(0);
  const [input, setInput] = useState("");
  const [state, setState] = useState<"ask" | "ok" | "fail">("ask");
  const [shake, setShake] = useState(false);
  const [score, setScore] = useState({ correct: 0, xp: 0 });
  const [missed, setMissed] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const xpRef = useRef(0); // ค่าล่าสุดเสมอ (next() ถูกเรียกจาก setTimeout)
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!decks.length) return <NoDeck />;
  if (!words) return <div className="p-10 text-center text-slate-400">…</div>;

  const w: Word | undefined = words.get(round[i]);
  const answer = w?.w ?? "";

  const start = () => {
    setRound(pickWords(ids, size, (id) => !!words.get(id)));
    setI(0);
    setScore({ correct: 0, xp: 0 });
    xpRef.current = 0;
    setMissed([]);
    resetWord();
    setPhase("play");
  };
  const resetWord = () => {
    setHints(0);
    setTries(0);
    setInput("");
    setState("ask");
    setTimeout(() => inputRef.current?.focus(), 50);
  };
  const next = () => {
    clearTimeout(timer.current);
    if (i + 1 >= round.length) {
      xpRef.current += 5; // โบนัสเล่นจบ
      vocab.finishGame(xpRef.current, GAME_ID);
      setScore((s) => ({ ...s, xp: xpRef.current }));
      setPhase("end");
      return;
    }
    setI(i + 1);
    resetWord();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (state !== "ask") return next();
    if (!input.trim()) return;
    if (norm(input) === norm(answer)) {
      const pts = Math.max(1, 3 - hints - tries);
      xpRef.current += pts;
      setScore((s) => ({ correct: s.correct + 1, xp: s.xp + pts }));
      setState("ok");
      speak(answer);
      timer.current = setTimeout(next, 1100);
    } else if (tries + 1 >= MAX_TRIES) {
      setTries(tries + 1);
      setState("fail");
      setMissed((m) => [...m, w!.id]);
      speak(answer);
    } else {
      setTries(tries + 1);
      setShake(true);
      setTimeout(() => setShake(false), 400);
      inputRef.current?.select();
    }
  };

  if (phase === "setup")
    return (
      <SetupCard
        game="type"
        decks={decks}
        available={ids.length}
        size={size}
        setSize={setSize}
        onStart={start}
        note={pick({ en: "Tip: the first letter and word length are shown. Hints cost points.", th: "ใบ้ตัวอักษรแรกและความยาวคำให้ · ขอคำใบ้เพิ่มได้ แต่คะแนนจะลดลง" })}
      />
    );
  if (phase === "end")
    return <EndCard decks={decks} correct={score.correct} total={round.length} xp={score.xp} missed={missed} words={words} onAgain={start} onSetup={() => setPhase("setup")} />;
  if (!w) return null;

  // ประโยคตัวอย่าง: ซ่อนคำศัพท์ไว้
  const at = w.x ? findInSentence(w.x, w.w) : null;
  const revealed = state !== "ask";
  let shown = 0; // นับตัวอักษร (ไม่รวมช่องว่าง) สำหรับคำใบ้
  const slots = [...answer].map((ch, k) => {
    if (!/[a-z]/i.test(ch)) return <span key={k} className="w-2" />;
    const show = revealed || shown++ <= hints;
    return (
      <span key={k} className={`grid h-9 w-6 place-items-end justify-center border-b-2 pb-0.5 text-lg font-extrabold sm:w-7 ${show ? "border-brand-400 text-ink" : "border-slate-300 text-transparent"}`}>
        {show ? ch : "_"}
      </span>
    );
  });

  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-4">
      <GameTop title={title} done={i} total={round.length} onQuit={() => setPhase("setup")} right={<span className="chip bg-brand-50 text-brand-700">{score.xp} XP</span>} />
      <div className={`card p-5 text-center sm:p-6 ${shake ? "animate-[shake_.35s]" : ""}`}>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{posLabel(w.p, lang)}</div>
        <div className="mt-1 text-2xl font-extrabold leading-snug">{w.m}</div>
        {w.x && (
          <p className="mx-auto mt-4 max-w-md rounded-2xl bg-slate-50 p-3 text-left text-sm leading-relaxed text-slate-700 ring-1 ring-slate-900/5">
            {at && !revealed ? (
              <>
                {w.x.slice(0, at.start)}
                <span className="blank">?</span>
                {w.x.slice(at.end)}
              </>
            ) : at ? (
              <>
                {w.x.slice(0, at.start)}
                <b className="text-brand-700">{w.x.slice(at.start, at.end)}</b>
                {w.x.slice(at.end)}
              </>
            ) : revealed ? (
              w.x
            ) : (
              w.xt
            )}
            {revealed && w.xt && <span className="mt-1 block text-xs text-slate-500">{w.xt}</span>}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-1" aria-hidden>
          {slots}
        </div>

        <form onSubmit={submit} className="mt-5">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            readOnly={state !== "ask"}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={pick({ en: "Type the word…", th: "พิมพ์คำศัพท์…" })}
            className={`w-full rounded-2xl px-4 py-3 text-center text-lg font-bold outline-none ring-2 transition ${
              state === "ok" ? "bg-emerald-50 text-emerald-700 ring-emerald-400" : state === "fail" ? "bg-rose-50 text-rose-700 ring-rose-300 line-through" : "bg-white ring-slate-200 focus:ring-brand-500"
            }`}
          />
          {state === "ask" && tries > 0 && <p className="mt-2 text-sm font-semibold text-rose-600">{pick({ en: "Not quite — one more try", th: "ยังไม่ถูก ลองอีกครั้ง" })}</p>}
          {state === "fail" && (
            <p className="mt-2 text-sm text-slate-600">
              {pick({ en: "Answer:", th: "เฉลย:" })} <b className="text-lg text-ink">{answer}</b>
            </p>
          )}
          {state === "ok" && <p className="mt-2 text-sm font-bold text-emerald-600">✓ {pick({ en: "Correct!", th: "ถูกต้อง!" })}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            {state === "ask" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setHints((h) => Math.min(h + 1, answer.replace(/[^a-z]/gi, "").length - 1));
                    inputRef.current?.focus();
                  }}
                  className="btn-ghost"
                >
                  💡 {pick({ en: "Hint", th: "คำใบ้" })}
                </button>
                <button type="submit" className="btn-primary">
                  {pick({ en: "Check", th: "ตรวจ" })}
                </button>
              </>
            ) : (
              <button type="submit" className="btn-primary col-span-2" autoFocus>
                {pick({ en: "Next →", th: "ข้อถัดไป →" })}
              </button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}

export default function TypePage() {
  return (
    <Suspense>
      <Game />
    </Suspense>
  );
}
