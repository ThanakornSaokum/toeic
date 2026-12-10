"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { loadWords, parseDecks, posLabel, speak, wordIdsOf, deckById, type Word } from "@/lib/vocab";
import { vocab, useVocabVersion } from "@/lib/vocabStore";
import { fmtIvl, schedule, type Rating, type Card, newCard } from "@/lib/srs";
import { useLang } from "@/lib/i18n";
import { useMounted } from "@/lib/useMounted";
import WordDetail, { SpeakButton } from "@/components/vocab/WordDetail";

type Kind = "new" | "learn" | "review" | "extra";
interface Item {
  id: string;
  kind: Kind;
}

function buildQueue(ids: string[], dueOnly: boolean): Item[] {
  const now = Date.now();
  const learn: { id: string; due: number }[] = [];
  const review: { id: string; due: number }[] = [];
  const fresh: string[] = [];
  for (const id of ids) {
    const c = vocab.card(id);
    if (!c || c.s === 0) fresh.push(id);
    else if (c.s === 1 || c.s === 3) learn.push({ id, due: c.due });
    else if (c.due <= now) review.push({ id, due: c.due });
  }
  const p = vocab.profile();
  const left = Math.max(0, p.settings.newPerDay - vocab.day().newWords);
  const news = dueOnly && review.length + learn.length > 0 ? [] : fresh.slice(0, left);
  learn.sort((a, b) => a.due - b.due);
  review.sort((a, b) => a.due - b.due);
  // สลับคำใหม่แทรกระหว่างการ์ดทบทวน (แบบ Anki)
  const out: Item[] = learn.map((x) => ({ id: x.id, kind: "learn" as Kind }));
  const rv = review.map((x) => ({ id: x.id, kind: "review" as Kind }));
  const nw = news.map((id) => ({ id, kind: "new" as Kind }));
  const gap = nw.length ? Math.max(1, Math.floor(rv.length / nw.length)) : 0;
  while (rv.length || nw.length) {
    for (let i = 0; i < gap && rv.length; i++) out.push(rv.shift()!);
    if (nw.length) out.push(nw.shift()!);
    if (!gap) out.push(...rv.splice(0));
  }
  return out;
}

function Study() {
  const params = useSearchParams();
  const decks = useMemo(() => parseDecks(params.get("d")), [params]);
  const only = useMemo(() => (params.get("w") ?? "").split(",").filter(Boolean), [params]);
  const dueOnly = params.get("due") === "1";
  const ids = useMemo(() => (only.length ? only : wordIdsOf(decks)), [decks, only]);
  const { pick, lang } = useLang();
  useVocabVersion();

  const [words, setWords] = useState<Map<string, Word> | null>(null);
  const [err, setErr] = useState(false);
  const [queue, setQueue] = useState<Item[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  /** เปลี่ยนทุกครั้งที่ไปการ์ดถัดไป → remount การ์ดใหม่แบบไม่มีแอนิเมชันหมุนกลับ (กันเห็นเฉลยของการ์ดถัดไป) */
  const [seq, setSeq] = useState(0);
  const [reverse, setReverse] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [done, setDone] = useState({ n: 0, ok: 0, xp: 0, newLearned: 0 });
  const started = useRef(Date.now());
  const cram = only.length > 0;

  useEffect(() => {
    loadWords().then(setWords, () => setErr(true));
    try {
      setReverse(localStorage.getItem("toeic.vocab.reverse") === "1");
      setAutoSpeak(localStorage.getItem("toeic.vocab.speak") !== "0");
    } catch {}
  }, []);
  useEffect(() => {
    if (!words || queue) return;
    const valid = ids.filter((id) => words.has(id));
    setQueue(cram ? valid.map((id) => ({ id, kind: vocab.card(id)?.s ? ("extra" as Kind) : ("new" as Kind) })) : buildQueue(valid, dueOnly));
  }, [words, ids, queue, cram, dueOnly]);

  const cur = queue?.[0];
  const w = cur && words?.get(cur.id);
  const card: Card = (cur && vocab.card(cur.id)) || newCard();

  useEffect(() => {
    setFlipped(false);
    if (w && autoSpeak && !reverse) speak(w.w);
  }, [cur?.id, cur, w, autoSpeak, reverse]);

  const rate = useCallback(
    (r: Rating) => {
      if (!cur || !flipped) return;
      let xp: number;
      let next: Card | null = null;
      const c = vocab.card(cur.id);
      if (cur.kind === "extra" && c && c.s === 2 && c.due > Date.now()) {
        // ฝึกเพิ่มนอกรอบ: ไม่เลื่อนกำหนดทบทวน
        xp = r === 1 ? 0 : 1;
        vocab.practice(xp);
      } else {
        const res = vocab.review(cur.id, r);
        xp = res.xp;
        next = res.card;
      }
      setDone((d) => ({
        n: d.n + 1,
        ok: d.ok + (r > 1 ? 1 : 0),
        xp: d.xp + xp,
        newLearned: d.newLearned + (cur.kind === "new" && next?.s === 2 ? 1 : 0),
      }));
      setFlipped(false);
      setSeq((s) => s + 1);
      setQueue((q) => {
        if (!q) return q;
        const rest = q.slice(1);
        const again = r === 1 || (next && (next.s === 1 || next.s === 3));
        if (again) {
          const pos = Math.min(rest.length, r === 1 ? 3 : 6);
          rest.splice(pos, 0, { id: cur.id, kind: cur.kind === "extra" ? "extra" : "learn" });
        }
        return rest;
      });
    },
    [cur, flipped],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (["1", "2", "3", "4"].includes(e.key)) rate(Number(e.key) as Rating);
      else if (e.key.toLowerCase() === "p" && w) speak(w.w);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rate, w]);

  const title = only.length
    ? pick({ en: "Custom review", th: "ทบทวนคำที่เลือก" })
    : decks.length === 1
      ? pick(deckById(decks[0])!)
      : pick({ en: `${decks.length} categories`, th: `${decks.length} หมวด` });

  if (err) return <p className="p-10 text-center text-rose-600">Could not load words.</p>;
  if (!queue || !words) return <p className="p-10 text-center text-slate-500">{pick({ en: "Loading cards…", th: "กำลังโหลดการ์ด…" })}</p>;
  if (!decks.length && !only.length)
    return (
      <div className="p-10 text-center">
        <Link href="/vocab" className="btn-primary">
          {pick({ en: "Choose a category", th: "เลือกหมวดคำศัพท์" })}
        </Link>
      </div>
    );

  const counts = {
    new: queue.filter((q) => q.kind === "new").length,
    learn: queue.filter((q) => q.kind === "learn" || q.kind === "extra").length,
    review: queue.filter((q) => q.kind === "review").length,
  };
  const total = done.n + queue.length;

  // ---------- จบเซสชัน ----------
  if (!cur || !w) {
    const mins = Math.max(1, Math.round((Date.now() - started.current) / 60000));
    const s = vocab.stats(ids);
    const moreNew = () => {
      const fresh = ids.filter((id) => !vocab.card(id) || vocab.card(id)!.s === 0).slice(0, 10);
      setQueue(fresh.map((id) => ({ id, kind: "new" })));
    };
    const extra = () => {
      const learned = ids.filter((id) => (vocab.card(id)?.s ?? 0) > 0);
      const pickN = learned.sort(() => Math.random() - 0.5).slice(0, 20);
      setQueue(pickN.map((id) => ({ id, kind: "extra" })));
    };
    return (
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10 text-center">
        <div className="text-6xl">{done.n ? "🎉" : "✅"}</div>
        <h1 className="mt-3 text-2xl font-extrabold">
          {done.n ? pick({ en: "Session complete!", th: "จบเซสชันแล้ว!" }) : pick({ en: "All caught up!", th: "ไม่มีการ์ดค้างแล้ว!" })}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{title}</p>
        {done.n > 0 && (
          <div className="mt-6 grid grid-cols-3 gap-3">
            {[
              [pick({ en: "Cards", th: "การ์ด" }), done.n],
              [pick({ en: "Recalled", th: "จำได้" }), `${Math.round((done.ok / done.n) * 100)}%`],
              ["XP", `+${done.xp}`],
            ].map(([k, v]) => (
              <div key={String(k)} className="card p-4">
                <div className="text-2xl font-extrabold text-brand-700">{v}</div>
                <div className="text-xs text-slate-500">{k}</div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-sm text-slate-500">
          🔥 {vocab.streak()} {pick({ en: "day streak", th: "วันติดต่อกัน" })} · ⏱ {mins} {pick({ en: "min", th: "นาที" })} · {s.mastered + s.young}/{s.total}{" "}
          {pick({ en: "learned in this set", th: "คำที่จำได้ในชุดนี้" })}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {s.new > 0 && (
            <button onClick={moreNew} className="btn-primary">
              {pick({ en: "Learn 10 more new words", th: "เรียนคำใหม่เพิ่มอีก 10 คำ" })}
            </button>
          )}
          {s.total - s.new > 0 && (
            <button onClick={extra} className="btn-ghost">
              {pick({ en: "Extra practice (20 random)", th: "ฝึกเพิ่ม (สุ่ม 20 คำ)" })}
            </button>
          )}
          <Link href={`/vocab/match?d=${decks.join(",")}`} className="btn bg-gradient-to-r from-teal-500 to-emerald-500 text-white">
            {pick({ en: "Play match game", th: "เล่นเกมจับคู่" })}
          </Link>
          <Link href="/vocab" className="btn-ghost">
            {pick({ en: "Back to categories", th: "กลับหน้าหมวด" })}
          </Link>
        </div>
        <p className="mt-6 text-xs text-slate-400">
          {pick({ en: `New-card limit: ${vocab.profile().settings.newPerDay}/day (change in “Edit goals”).`, th: `จำกัดคำใหม่ ${vocab.profile().settings.newPerDay} คำ/วัน (เปลี่ยนได้ที่ “ตั้งเป้าหมาย”)` })}
        </p>
      </main>
    );
  }

  const preview = (r: Rating) => {
    if (cur.kind === "extra" && card.s === 2 && card.due > Date.now()) return pick({ en: "practice", th: "ฝึก" });
    const n = schedule(card, r, Date.now(), false);
    return fmtIvl(n.due - Date.now(), lang);
  };
  const kindChip =
    card.s === 0
      ? ["bg-sky-50 text-sky-700", pick({ en: "New", th: "คำใหม่" })]
      : card.s === 2
        ? ["bg-emerald-50 text-emerald-700", pick({ en: "Review", th: "ทบทวน" })]
        : ["bg-rose-50 text-rose-600", pick({ en: "Learning", th: "กำลังจำ" })];

  const toggle = (k: "reverse" | "speak") => {
    if (k === "reverse") {
      setReverse((v) => {
        try { localStorage.setItem("toeic.vocab.reverse", v ? "0" : "1"); } catch {}
        return !v;
      });
    } else {
      setAutoSpeak((v) => {
        try { localStorage.setItem("toeic.vocab.speak", v ? "0" : "1"); } catch {}
        return !v;
      });
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-4">
      <div className="mb-3 flex items-center gap-3">
        <Link href="/vocab" className="btn-ghost px-3 py-1.5 text-xs">
          ← {pick({ en: "Categories", th: "หมวด" })}
        </Link>
        <div className="min-w-0 flex-1 truncate text-sm font-bold">{title}</div>
        <div className="flex gap-2 text-sm font-extrabold tabular-nums" title="new · learning · review">
          <span className="text-sky-600">{counts.new}</span>
          <span className="text-rose-500">{counts.learn}</span>
          <span className="text-emerald-600">{counts.review}</span>
        </div>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all" style={{ width: `${total ? (done.n / total) * 100 : 0}%` }} />
      </div>

      <div className="[perspective:1600px]">
        <div
          key={seq}
          onClick={() => setFlipped((f) => !f)}
          className={`relative min-h-[26rem] cursor-pointer transition-transform duration-500 [transform-style:preserve-3d] ${flipped ? "[transform:rotateY(180deg)]" : ""}`}
        >
          {/* front */}
          <div className="card absolute inset-0 flex flex-col items-center justify-center p-6 text-center [backface-visibility:hidden]">
            <span className={`chip absolute left-4 top-4 ${kindChip[0]}`}>{kindChip[1]}</span>
            {!reverse ? (
              <>
                <div className="text-4xl font-extrabold tracking-tight sm:text-5xl">{w.w}</div>
                <div className="mt-2 text-sm font-semibold text-slate-400">{posLabel(w.p, lang)}</div>
                <SpeakButton text={w.w} className="mt-5 h-11 w-11" />
              </>
            ) : (
              <>
                <div className="text-2xl font-bold leading-snug sm:text-3xl">{w.m}</div>
                <div className="mt-2 text-sm font-semibold text-slate-400">{posLabel(w.p, lang)}</div>
                {w.xt && <p className="mt-5 max-w-md text-sm text-slate-500">“{w.xt}”</p>}
              </>
            )}
            <div className="absolute bottom-4 text-xs text-slate-400">{pick({ en: "Tap or press Space to flip", th: "แตะหรือกด Space เพื่อพลิก" })}</div>
          </div>
          {/* back */}
          <div className="card absolute inset-0 overflow-y-auto p-5 [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-6">
            <div className="mb-4 flex items-center gap-3 border-b border-slate-900/5 pb-3">
              <div className="min-w-0 flex-1">
                <div className="text-3xl font-extrabold tracking-tight">{w.w}</div>
              </div>
              <SpeakButton text={w.w} />
            </div>
            <WordDetail w={w} words={words} />
            {card.reps > 0 && (
              <div className="mt-4 text-[11px] text-slate-400">
                {pick({ en: "Reviews", th: "ทบทวนแล้ว" })} {card.reps} · {pick({ en: "lapses", th: "ลืม" })} {card.lapses} · ease {Math.round(card.ease * 100)}%
                {card.ivl ? ` · ${pick({ en: "interval", th: "ช่วงห่าง" })} ${card.ivl}${pick({ en: "d", th: " วัน" })}` : ""}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4">
        {!flipped ? (
          <button onClick={() => setFlipped(true)} className="btn-primary w-full py-3.5 text-base">
            {pick({ en: "Show answer", th: "ดูคำตอบ" })}
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                [1, pick({ en: "Again", th: "ลืม" }), "bg-rose-500 hover:bg-rose-600"],
                [2, pick({ en: "Hard", th: "ยาก" }), "bg-amber-500 hover:bg-amber-600"],
                [3, pick({ en: "Good", th: "จำได้" }), "bg-emerald-500 hover:bg-emerald-600"],
                [4, pick({ en: "Easy", th: "ง่าย" }), "bg-sky-500 hover:bg-sky-600"],
              ] as [Rating, string, string][]
            ).map(([r, label, cls]) => (
              <button key={r} onClick={() => rate(r)} className={`btn flex-col gap-0 py-2.5 text-white shadow-soft ${cls}`}>
                <span className="text-[11px] font-medium opacity-90">{preview(r)}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
        <button onClick={() => toggle("reverse")} className={`chip cursor-pointer ring-1 ${reverse ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-white text-slate-500 ring-slate-900/10"}`}>
          {reverse ? "TH → EN" : "EN → TH"}
        </button>
        <button onClick={() => toggle("speak")} className={`chip cursor-pointer ring-1 ${autoSpeak ? "bg-brand-50 text-brand-700 ring-brand-200" : "bg-white text-slate-500 ring-slate-900/10"}`}>
          🔊 {pick({ en: "Auto-pronounce", th: "อ่านออกเสียงอัตโนมัติ" })} {autoSpeak ? "ON" : "OFF"}
        </button>
        <span className="hidden text-slate-400 sm:inline">{pick({ en: "Keys: Space flip · 1–4 rate · P speak", th: "คีย์ลัด: Space พลิก · 1–4 ให้คะแนน · P ออกเสียง" })}</span>
      </div>
    </main>
  );
}

export default function StudyPage() {
  const mounted = useMounted();
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <Study />
    </Suspense>
  );
}
