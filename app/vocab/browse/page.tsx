"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { loadWords, parseDecks, wordIdsOf, deckById, posLabel, type Word } from "@/lib/vocab";
import { vocab, useVocabVersion } from "@/lib/vocabStore";
import { levelOf, fmtIvl, type Level } from "@/lib/srs";
import { useLang } from "@/lib/i18n";
import { useMounted } from "@/lib/useMounted";
import WordDetail, { SpeakButton } from "@/components/vocab/WordDetail";

const LV: Record<Level, [string, { en: string; th: string }]> = {
  new: ["bg-slate-100 text-slate-500", { en: "New", th: "ยังไม่เรียน" }],
  learning: ["bg-amber-50 text-amber-700", { en: "Learning", th: "กำลังจำ" }],
  young: ["bg-teal-50 text-teal-700", { en: "Learned", th: "จำได้" }],
  mastered: ["bg-emerald-50 text-emerald-700", { en: "Mastered", th: "จำแม่น" }],
};

function Browse() {
  const params = useSearchParams();
  const decks = useMemo(() => parseDecks(params.get("d")), [params]);
  const ids = useMemo(() => wordIdsOf(decks), [decks]);
  const { pick, lang } = useLang();
  useVocabVersion();
  const [words, setWords] = useState<Map<string, Word> | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Level | "all" | "due">("all");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    loadWords().then(setWords);
  }, []);

  if (!words) return <p className="p-10 text-center text-slate-500">{pick({ en: "Loading…", th: "กำลังโหลด…" })}</p>;
  const now = Date.now();
  const ql = q.trim().toLowerCase();
  const list = ids
    .map((id) => words.get(id))
    .filter((w): w is Word => !!w)
    .filter((w) => !ql || w.w.toLowerCase().includes(ql) || w.m.includes(q.trim()) || w.s?.some((s) => s.includes(ql)))
    .filter((w) => {
      if (filter === "all") return true;
      const c = vocab.card(w.id);
      if (filter === "due") return !!c && c.s !== 0 && c.due <= now;
      return levelOf(c) === filter;
    });
  const title = decks.length === 1 ? pick(deckById(decks[0])!) : pick({ en: `${decks.length} categories`, th: `${decks.length} หมวด` });
  const dq = `?d=${decks.join(",")}`;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/vocab" className="text-sm font-semibold text-brand-600">
        ← {pick({ en: "Categories", th: "หมวด" })}
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="text-sm text-slate-500">
            {list.length} / {ids.length} {pick({ en: "words", th: "คำ" })}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/vocab/study${dq}`} className="btn-primary px-3 py-2 text-xs">
            {pick({ en: "Flashcards", th: "แฟลชการ์ด" })}
          </Link>
          <Link href={`/vocab/match${dq}`} className="btn bg-gradient-to-r from-teal-500 to-emerald-500 px-3 py-2 text-xs text-white">
            {pick({ en: "Match", th: "จับคู่" })}
          </Link>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={pick({ en: "Search English or Thai…", th: "ค้นหาคำอังกฤษหรือไทย…" })}
          className="min-w-[14rem] flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-300"
        />
        <div className="flex flex-wrap gap-1">
          {(["all", "due", "new", "learning", "young", "mastered"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`chip cursor-pointer px-3 py-1.5 ring-1 ${filter === f ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-600 ring-slate-900/10"}`}>
              {f === "all" ? pick({ en: "All", th: "ทั้งหมด" }) : f === "due" ? pick({ en: "Due", th: "ถึงรอบ" }) : pick(LV[f][1])}
            </button>
          ))}
        </div>
      </div>
      <div className="card mt-4 divide-y divide-slate-900/5 overflow-hidden">
        {list.map((w) => {
          const c = vocab.card(w.id);
          const lv = levelOf(c);
          const isOpen = open === w.id;
          return (
            <div key={w.id}>
              <button onClick={() => setOpen(isOpen ? null : w.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                <div className="w-44 shrink-0 sm:w-56">
                  <div className="font-bold">{w.w}</div>
                  <div className="text-[11px] text-slate-400">{posLabel(w.p, lang)}</div>
                </div>
                <div className="min-w-0 flex-1 text-sm text-slate-600">{w.m}</div>
                <span className={`chip hidden shrink-0 sm:inline-flex ${LV[lv][0]}`}>{pick(LV[lv][1])}</span>
                {c && c.s !== 0 && <span className="hidden w-14 shrink-0 text-right text-[11px] text-slate-400 md:block">{c.due <= now ? pick({ en: "due", th: "ถึงรอบ" }) : fmtIvl(c.due - now, lang)}</span>}
              </button>
              {isOpen && (
                <div className="bg-slate-50/60 px-4 pb-4 pt-1">
                  <div className="mb-3 flex items-center gap-2">
                    <SpeakButton text={w.w} />
                    <span className={`chip sm:hidden ${LV[lv][0]}`}>{pick(LV[lv][1])}</span>
                  </div>
                  <WordDetail w={w} words={words} />
                </div>
              )}
            </div>
          );
        })}
        {list.length === 0 && <p className="p-8 text-center text-sm text-slate-400">{pick({ en: "No words match.", th: "ไม่พบคำที่ตรงกัน" })}</p>}
      </div>
    </main>
  );
}

export default function BrowsePage() {
  const mounted = useMounted();
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <Browse />
    </Suspense>
  );
}
