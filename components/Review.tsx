"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { storage, useStorageVersion } from "@/lib/storage";
import { useAuth } from "@/lib/auth";
import { useTest } from "@/lib/data";
import type { Attempt } from "@/lib/types";
import { PARTS, fmtTime, partInfo } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";
import { testTitle } from "@/lib/books";
import { partBreakdown } from "@/lib/scoring";
import GroupView from "./GroupView";

type Filter = "wrong" | "all" | "correct" | "blank";

export default function Review({ attemptId }: { attemptId: string }) {
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined);
  const { t, lang } = useLang();
  const version = useStorageVersion();
  const { hydrated } = useAuth();
  // เปิดลิงก์ผลสอบบนเครื่องใหม่: รอ sync รอบแรกก่อนจึงจะสรุปว่า "ไม่พบ"
  useEffect(() => {
    const a = storage.getAttempt(attemptId);
    setAttempt(a ?? (hydrated ? null : undefined));
  }, [attemptId, version, hydrated]);
  const { data: test } = useTest(attempt?.testId ?? null);
  const [filter, setFilter] = useState<Filter>("wrong");
  const [partFilter, setPartFilter] = useState<number>(0);

  const breakdown = useMemo(() => (test && attempt ? partBreakdown(test, attempt) : {}), [test, attempt]);

  if (attempt === undefined) return <div className="p-8 text-center text-gray-500">{t("rev.loading")}</div>;
  if (attempt === null)
    return (
      <div className="p-8 text-center">
        {t("rev.notFound")} · <Link className="text-brand-600 underline" href="/dashboard">{t("rev.toStats")}</Link>
      </div>
    );
  if (!test) return <div className="p-8 text-center text-gray-500">{t("run.loading")}</div>;

  const okSet = new Set(attempt.correctNumbers);
  const total = attempt.questionNumbers.length;
  const correct = attempt.correctNumbers.length;
  const scaledTotal = attempt.lcScaled != null && attempt.rcScaled != null ? attempt.lcScaled + attempt.rcScaled : undefined;

  const match = (n: number) => {
    const q = test.questions.find((x) => x.number === n)!;
    if (partFilter && q.part !== partFilter) return false;
    if (filter === "all") return true;
    if (filter === "correct") return okSet.has(n);
    if (filter === "blank") return !attempt.answers[n];
    return !okSet.has(n);
  };
  const inAttempt = new Set(attempt.questionNumbers);
  const groups = test.groups
    .map((g) => ({ g, nums: g.questionNumbers.filter((n) => inAttempt.has(n) && match(n)) }))
    .filter((x) => x.nums.length);

  const wrongCount = total - correct;
  const blankCount = attempt.questionNumbers.filter((n) => !attempt.answers[n]).length;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-600 via-violet-600 to-fuchsia-600 p-6 text-white">
          <div className="text-sm text-white/80">
            {testTitle(attempt.testId, lang)} · {attempt.mode === "part" ? `Part ${attempt.part} ${partInfo(attempt.part!).name}` : t(`mode.${attempt.mode}` as "mode.full")}
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-x-8 gap-y-3">
            {scaledTotal != null && (
              <div>
                <div className="text-5xl font-bold">{scaledTotal}</div>
                <div className="text-xs text-white/80">{t("rev.total")}</div>
              </div>
            )}
            {attempt.lcRaw != null && (
              <div>
                <div className="text-2xl font-bold">{attempt.lcScaled ?? `${attempt.lcRaw}`}</div>
                <div className="text-xs text-white/80">
                  Listening {attempt.lcScaled != null ? `(${t("rev.correctOf")} ${attempt.lcRaw}/100)` : t("rev.raw")}
                </div>
              </div>
            )}
            {attempt.rcRaw != null && (
              <div>
                <div className="text-2xl font-bold">{attempt.rcScaled ?? `${attempt.rcRaw}`}</div>
                <div className="text-xs text-white/80">
                  Reading {attempt.rcScaled != null ? `(${t("rev.correctOf")} ${attempt.rcRaw}/100)` : t("rev.raw")}
                </div>
              </div>
            )}
            <div>
              <div className="text-2xl font-bold">
                {correct}/{total}
              </div>
              <div className="text-xs text-white/80">{t("rev.correctCount")} ({Math.round((correct / total) * 100)}%)</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{fmtTime(attempt.durationSec)}</div>
              <div className="text-xs text-white/80">{t("rev.timeUsed")}</div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4 lg:grid-cols-7">
          {PARTS.filter((p) => breakdown[p.part]).map((p) => {
            const b = breakdown[p.part];
            const pct = Math.round((b.correct / b.total) * 100);
            return (
              <button
                key={p.part}
                onClick={() => setPartFilter(partFilter === p.part ? 0 : p.part)}
                className={`rounded-xl p-2.5 text-left ring-1 transition ${
                  partFilter === p.part ? "bg-brand-50 ring-brand-500" : "bg-gray-50 ring-black/5"
                }`}
              >
                <div className="text-xs font-semibold text-gray-500">Part {p.part}</div>
                <div className="text-lg font-bold">
                  {b.correct}/{b.total}
                </div>
                <div className="mt-1 h-1.5 rounded bg-gray-200">
                  <div className={`h-1.5 rounded ${pct >= 80 ? "bg-green-500" : pct >= 60 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="sticky top-[96px] md:top-[57px] z-20 -mx-4 mt-5 bg-[#f4f6fb]/95 px-4 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["wrong", `${t("rev.wrong")} (${wrongCount})`],
              ["all", `${t("rev.all")} (${total})`],
              ["correct", `${t("rev.right")} (${correct})`],
              ["blank", `${t("rev.blank")} (${blankCount})`],
            ] as [Filter, string][]
          ).map(([f, label]) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${
                filter === f ? "bg-ink text-white ring-ink" : "bg-white ring-black/10"
              }`}
            >
              {label}
            </button>
          ))}
          {partFilter > 0 && (
            <button onClick={() => setPartFilter(0)} className="rounded-full bg-brand-50 px-3 py-1.5 text-sm text-brand-600 ring-1 ring-brand-500/30">
              Part {partFilter} ✕
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-6">
        {groups.length === 0 && <div className="card p-8 text-center text-gray-500">{t("rev.empty")}</div>}
        {groups.map(({ g, nums }) => (
          <section key={g.id} className="card p-4">
            <GroupView
              group={g}
              questions={test.questions.filter((q) => nums.includes(q.number))}
              answers={attempt.answers}
              review
            />
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link href="/dashboard" className="btn-ghost">{t("rev.allStats")}</Link>
        <Link
          href={`/test/${attempt.testId}?mode=${attempt.mode}${attempt.part ? `&part=${attempt.part}` : ""}`}
          className="btn-primary"
        >
          {t("rev.again")}
        </Link>
      </div>
    </main>
  );
}
