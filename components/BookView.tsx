"use client";
import Link from "next/link";
import { bookOf, testsOf } from "@/lib/books";
import { PARTS } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";
import LastScore from "./LastScore";

export default function BookView({ slug }: { slug: string }) {
  const { t, pick, lang } = useLang();
  const b = bookOf(slug);
  if (!b) return <div className="p-10 text-center">Not found · <Link href="/" className="text-brand-600 underline">Home</Link></div>;
  const tests = testsOf(slug);
  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6">
      <Link href="/" className="text-sm font-semibold text-slate-500 hover:text-brand-600">← {t("book.back")}</Link>
      <section className={`mt-3 overflow-hidden rounded-[2rem] bg-gradient-to-br ${b.gradient} p-6 text-white shadow-soft sm:p-8`}>
        <p className="eyebrow !text-white/75">ETS New Format</p>
        <h1 className="mt-1 text-3xl font-extrabold">{pick(b.name)} <span className="text-white/70">· {b.short}</span></h1>
        <p className="mt-1 text-white/85">{pick(b.blurb)}</p>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {tests.map((x) => (
          <div key={x.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${b.gradient} text-lg font-extrabold text-white`}>{x.number}</span>
                <div>
                  <h2 className="text-lg font-bold">Test {x.number}</h2>
                  <p className="text-sm text-slate-500">{x.hasListening && x.hasReading ? t("book.both") : x.hasListening ? t("book.lcOnly") : "Reading 100"}</p>
                </div>
              </div>
              <LastScore testId={x.id} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {x.hasListening && x.hasReading && (
                <Link href={`/test/${x.id}?mode=full`} className="btn-primary sm:col-span-2">▶ {t("book.full")}</Link>
              )}
              {x.hasListening && <Link href={`/test/${x.id}?mode=lc`} className="btn-lc">🎧 {t("book.lc")}</Link>}
              {x.hasReading && <Link href={`/test/${x.id}?mode=rc`} className="btn-rc">📖 {t("book.rc")}</Link>}
            </div>

            <p className="eyebrow mb-2 mt-5">{t("book.byPart")}</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {PARTS.filter((p) => x.parts.includes(p.part)).map((p) => (
                <Link
                  key={p.part}
                  href={`/test/${x.id}?mode=part&part=${p.part}`}
                  title={`${p.name} (${p.count})`}
                  className={`rounded-2xl px-1.5 py-2 text-center text-sm font-bold ring-1 transition hover:-translate-y-0.5 ${
                    p.section === "LC" ? "bg-teal-50 text-teal-700 ring-teal-500/20" : "bg-amber-50 text-amber-700 ring-amber-500/20"
                  }`}
                >
                  P{p.part}
                  <span className="block truncate text-[10px] font-medium opacity-80">{lang === "en" ? p.short : p.th}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
