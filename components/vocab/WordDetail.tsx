"use client";
import type { Word } from "@/lib/vocab";
import { deckById, posLabel, speak } from "@/lib/vocab";
import { bookOf, testMeta } from "@/lib/books";
import { useLang } from "@/lib/i18n";

/** ไฮไลต์คำศัพท์ในประโยคตัวอย่าง (รองรับรูปที่เติม -s/-ed/-ing และวลี) */
export function Highlight({ text, word }: { text: string; word: string }) {
  const parts = word
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z-]/g, ""))
    .filter((p) => p.length > 1);
  if (!parts.length) return <>{text}</>;
  const stem = (p: string) => (p.length > 4 ? p.replace(/(e|y)$/, "") : p).replace(/[-]/g, "\\-");
  const re = new RegExp(`\\b(${parts.map((p) => stem(p) + "[a-z]*").join("\\s+(?:[a-z]+\\s+)?")})`, "i");
  const m = text.match(re);
  if (!m || m.index == null) return <>{text}</>;
  return (
    <>
      {text.slice(0, m.index)}
      <mark className="rounded bg-amber-200/70 px-0.5 font-semibold text-ink">{m[0]}</mark>
      {text.slice(m.index + m[0].length)}
    </>
  );
}

export function SpeakButton({ text, className = "" }: { text: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100 transition hover:bg-brand-100 ${className}`}
      aria-label="Pronounce"
      title="Pronounce"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H3v6h3l5 4V5z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    </button>
  );
}

/** ที่มาของประโยค: "rw1-45" → "ขาวแดง · Test 1 · ข้อ 45" */
function Source({ src }: { src: string }) {
  const { pick } = useLang();
  const [id, n] = src.split("-");
  const t = testMeta(id);
  const b = t && bookOf(t.book);
  if (!t || !b) return null;
  return (
    <p className="mt-1.5 text-xs text-slate-400">
      📖 {pick({ en: "From", th: "จาก" })}{pick({ en: ` ${b.name.en}`, th: b.name.th })} · Test {t.number} · {pick({ en: "Q", th: "ข้อ " })}{n}
    </p>
  );
}

/** รายละเอียดคำ (ด้านหลังการ์ด / หน้า browse) */
export default function WordDetail({ w, words, compact = false }: { w: Word; words?: Map<string, Word>; compact?: boolean }) {
  const { lang, pick } = useLang();
  const rel = (w.r ?? []).map((id) => words?.get(id)).filter(Boolean) as Word[];
  return (
    <div className="space-y-4 text-left">
      <div>
        <div className="eyebrow mb-1">{pick({ en: "Meaning", th: "ความหมาย" })}</div>
        <div className="text-xl font-bold leading-snug text-ink">{w.m}</div>
        <div className="mt-1 text-sm text-slate-500">{posLabel(w.p, lang)}</div>
      </div>

      {w.s && w.s.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">{pick({ en: "Synonyms", th: "คำพ้องความหมาย" })}</div>
          <div className="flex flex-wrap gap-1.5">
            {w.s.map((s) => (
              <span key={s} className="chip bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {w.x && (
        <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-900/5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="eyebrow">{pick({ en: "Example", th: "ประโยคตัวอย่าง" })}</div>
            <SpeakButton text={w.x} className="h-7 w-7" />
          </div>
          <p className="leading-relaxed text-ink">
            <Highlight text={w.x} word={w.w} />
          </p>
          {w.xt && <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{w.xt}</p>}
          {w.src && <Source src={w.src} />}
        </div>
      )}

      {!compact && rel.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">{pick({ en: "Word family", th: "คำในตระกูลเดียวกัน" })}</div>
          <div className="flex flex-wrap gap-1.5">
            {rel.map((r) => (
              <span key={r.id} className="chip bg-violet-50 font-medium text-violet-700 ring-1 ring-violet-100">
                <b className="mr-1">{r.w}</b>
                <span className="opacity-70">({r.p})</span>
                <span className="ml-1 font-normal opacity-80">{r.m.split(",")[0]}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {!compact && (
        <div className="flex flex-wrap gap-1.5">
          {w.d.map((id) => {
            const d = deckById(id);
            return d ? (
              <span key={id} className="chip bg-white text-slate-500 ring-1 ring-slate-900/10">
                {pick(d)}
              </span>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}
