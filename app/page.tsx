"use client";
import Link from "next/link";
import { BOOKS, testsOf } from "@/lib/books";
import { useLang } from "@/lib/i18n";
import QuestStrip from "@/components/QuestStrip";

export default function Home() {
  const { t, pick } = useLang();
  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-glow sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-300/20 blur-3xl" />
        <p className="eyebrow !text-white/70">TOEIC Listening & Reading</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{t("home.title")}</h1>
        <p className="mt-3 max-w-2xl text-white/85">{t("home.subtitle")}</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs">
          {(["home.feature1", "home.feature2", "home.feature3", "home.feature4"] as const).map((k) => (
            <span key={k} className="chip bg-white/15 px-3 py-1 ring-1 ring-white/20">{t(k)}</span>
          ))}
        </div>
        <Link href="/guide" className="mt-6 inline-flex text-sm font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
          {t("home.guideCta")}
        </Link>
      </section>

      <QuestStrip className="mt-4" />

      <h2 className="mb-3 mt-8 text-lg font-bold">{t("home.chooseBook")}</h2>
      <div className="grid gap-5 md:grid-cols-2">
        {BOOKS.map((b) => {
          const ts = testsOf(b.slug);
          const q = ts.reduce((s, x) => s + x.questionCount, 0);
          return (
            <Link key={b.slug} href={`/book/${b.slug}`} className="group card overflow-hidden transition hover:-translate-y-1 hover:shadow-glow">
              <div className={`relative h-36 bg-gradient-to-br ${b.gradient} p-5 text-white`}>
                <div className="absolute right-4 top-4 text-6xl font-black opacity-20">{b.short}</div>
                <p className="eyebrow !text-white/80">ETS New Format</p>
                <h3 className="mt-1 text-2xl font-extrabold">{pick(b.name)}</h3>
                <p className="text-sm text-white/85">{b.short}</p>
              </div>
              <div className="flex items-center justify-between gap-3 p-5">
                <div>
                  <p className="text-sm text-slate-600">{pick(b.blurb)}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    {ts.length} {t("home.tests")} · {q} {t("home.questions")}
                  </p>
                </div>
                <span className="btn-primary shrink-0 whitespace-nowrap px-4 py-2 group-hover:brightness-110">{t("home.open")} →</span>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="card mt-8 p-6 text-sm text-slate-600">
        <h3 className="mb-3 font-bold text-ink">{t("home.howto")}</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {(["home.how1", "home.how2", "home.how3", "home.how4"] as const).map((k, i) => (
            <li key={k} className="flex gap-3 rounded-2xl bg-slate-50 p-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{i + 1}</span>
              <span>{t(k)}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
