"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { deckById, loadWords, parseDecks, wordIdsOf, type Word } from "@/lib/vocab";
import { GAMES, short, type GameId } from "@/lib/games";
import { useLang } from "@/lib/i18n";

/** หมวดจาก ?d=... + โหลดคำศัพท์ */
export function useGameData() {
  const params = useSearchParams();
  const decks = useMemo(() => parseDecks(params.get("d")), [params]);
  const ids = useMemo(() => wordIdsOf(decks), [decks]);
  const [words, setWords] = useState<Map<string, Word> | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    loadWords().then(setWords, () => setErr(true));
  }, []);
  return { decks, ids, words, err };
}

export function useDeckTitle(decks: string[]) {
  const { pick } = useLang();
  return decks.length === 1
    ? pick(deckById(decks[0])!)
    : decks.length > 6
      ? pick({ en: "All categories", th: "ทุกหมวด" })
      : pick({ en: `${decks.length} categories`, th: `${decks.length} หมวด` });
}

export function NoDeck() {
  const { pick } = useLang();
  return (
    <div className="p-10 text-center">
      <Link href="/vocab" className="btn-primary">
        {pick({ en: "Choose a category", th: "เลือกหมวดคำศัพท์" })}
      </Link>
    </div>
  );
}

const opt = (on: boolean) =>
  `btn h-10 rounded-full px-3 text-sm ${on ? "bg-brand-600 text-white shadow-glow" : "bg-white text-ink ring-1 ring-slate-900/10"}`;

/** หน้าตั้งค่าก่อนเริ่มเกม */
export function SetupCard({
  game,
  decks,
  available,
  size,
  setSize,
  onStart,
  children,
  note,
}: {
  game: GameId;
  decks: string[];
  available: number;
  size: number;
  setSize: (n: number) => void;
  onStart: () => void;
  children?: ReactNode;
  note?: ReactNode;
}) {
  const { pick } = useLang();
  const g = GAMES.find((x) => x.id === game)!;
  const title = useDeckTitle(decks);
  return (
    <main className="mx-auto max-w-lg px-4 pb-16 pt-6">
      <Link href="/vocab" className="text-sm font-semibold text-brand-600">
        ← {pick({ en: "Vocabulary", th: "คำศัพท์" })}
      </Link>
      <div className="card mt-3 p-5 text-center sm:p-6">
        <div className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br text-3xl ${g.tone}`}>{g.icon}</div>
        <h1 className="mt-3 text-2xl font-extrabold">{pick(g)}</h1>
        <p className="text-sm text-slate-500">
          {title} · {available} {pick({ en: "words", th: "คำ" })}
        </p>
        <p className="mt-2 text-sm text-slate-600">{pick(g.desc)}</p>
        <div className="mt-5 text-left">
          <div className="eyebrow mb-2">{pick({ en: "Words per round", th: "จำนวนคำต่อรอบ" })}</div>
          <div className="flex flex-wrap gap-2">
            {[10, 20, 30].map((n) => (
              <button key={n} onClick={() => setSize(n)} disabled={n > available && n !== 10} className={opt(size === n) + " w-14"}>
                {n}
              </button>
            ))}
          </div>
          {children}
        </div>
        {note && <p className="mt-4 text-xs text-slate-500">{note}</p>}
        <button onClick={onStart} disabled={available < 4} className="btn-primary mt-5 w-full py-3 text-base">
          {pick({ en: "Start", th: "เริ่มเล่น" })}
        </button>
        {available < 4 && (
          <p className="mt-2 text-xs text-rose-600">{pick({ en: "Not enough words in this category.", th: "หมวดนี้มีคำไม่พอ" })}</p>
        )}
      </div>
    </main>
  );
}

export const optBtn = opt;

/** แถบบนระหว่างเล่น */
export function GameTop({ title, done, total, right, onQuit }: { title: string; done: number; total: number; right?: ReactNode; onQuit: () => void }) {
  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <button onClick={onQuit} className="btn-ghost px-3 py-1.5 text-xs" aria-label="Quit">
          ✕
        </button>
        <div className="min-w-0 flex-1 truncate text-sm font-bold">{title}</div>
        <div className="text-sm font-extrabold tabular-nums text-slate-500">
          {Math.min(done + 1, total)}/{total}
        </div>
        {right}
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </>
  );
}

/** หน้าสรุปผล + ทบทวนคำที่พลาดด้วยแฟลชการ์ด */
export function EndCard({
  decks,
  correct,
  total,
  xp,
  missed,
  words,
  onAgain,
  onSetup,
}: {
  decks: string[];
  correct: number;
  total: number;
  xp: number;
  missed: string[];
  words: Map<string, Word>;
  onAgain: () => void;
  onSetup: () => void;
}) {
  const { pick } = useLang();
  const pct = total ? Math.round((correct / total) * 100) : 0;
  return (
    <main className="mx-auto max-w-lg px-4 pb-16 pt-6 text-center">
      <div className="card p-6">
        <div className="text-6xl">{pct >= 90 ? "🏆" : pct >= 60 ? "🎉" : "💪"}</div>
        <h1 className="mt-2 text-2xl font-extrabold">
          {pct >= 90 ? pick({ en: "Excellent!", th: "ยอดเยี่ยม!" }) : pct >= 60 ? pick({ en: "Well done!", th: "เก่งมาก!" }) : pick({ en: "Keep going!", th: "สู้ต่อ!" })}
        </h1>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            [pick({ en: "Correct", th: "ถูก" }), `${correct}/${total}`],
            [pick({ en: "Accuracy", th: "ความแม่น" }), `${pct}%`],
            ["XP", `+${xp}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-900/5">
              <div className="text-[11px] text-slate-500">{k}</div>
              <div className="text-xl font-extrabold">{v}</div>
            </div>
          ))}
        </div>
        {missed.length > 0 && (
          <div className="mt-5 text-left">
            <div className="eyebrow mb-2">{pick({ en: "Review these", th: "คำที่ควรทบทวน" })}</div>
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {missed.map((id) => {
                const w = words.get(id);
                return w ? (
                  <li key={id} className="flex justify-between gap-3 rounded-xl bg-rose-50/60 px-3 py-1.5 text-sm">
                    <b>{w.w}</b>
                    <span className="truncate text-slate-600">{short(w.m)}</span>
                  </li>
                ) : null;
              })}
            </ul>
            <Link href={`/vocab/study?d=${decks.join(",")}&w=${missed.join(",")}`} className="btn-primary mt-3 w-full py-2 text-sm">
              🃏 {pick({ en: "Practice these with flashcards", th: "ฝึกคำเหล่านี้ด้วยแฟลชการ์ด" })}
            </Link>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={onAgain} className="btn-primary">
            {pick({ en: "Play again", th: "เล่นอีกรอบ" })}
          </button>
          <button onClick={onSetup} className="btn-ghost">
            {pick({ en: "Settings", th: "ตั้งค่า" })}
          </button>
        </div>
        <Link href="/vocab" className="mt-3 block text-sm font-semibold text-brand-600">
          ← {pick({ en: "Back to vocabulary", th: "กลับหน้าคำศัพท์" })}
        </Link>
      </div>
    </main>
  );
}
