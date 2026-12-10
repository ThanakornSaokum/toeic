"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { storage, useStorageVersion } from "@/lib/storage";
import type { Attempt } from "@/lib/types";
import { PARTS, fmtTime } from "@/lib/toeic";
import { testTitle } from "@/lib/books";
import { useLang } from "@/lib/i18n";
import { loadTest } from "@/lib/data";
import GoalCard from "@/components/vocab/GoalCard";
import ProgressPanel from "@/components/vocab/ProgressPanel";

function pct(a: Attempt) {
  return Math.round((a.correctNumbers.length / a.questionNumbers.length) * 100);
}

function LineChart({ points, max, label, empty }: { points: { x: string; y: number }[]; max: number; label: string; empty: string }) {
  if (points.length === 0) return <div className="py-10 text-center text-sm text-gray-400">{empty}</div>;
  const W = 600, H = 200, P = 30;
  const step = points.length > 1 ? (W - P * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => [P + i * step + (points.length === 1 ? (W - P * 2) / 2 : 0), H - P - (p.y / max) * (H - P * 2)]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={P} x2={W - P} y1={H - P - f * (H - P * 2)} y2={H - P - f * (H - P * 2)} stroke="#e5e7eb" />
          <text x={4} y={H - P - f * (H - P * 2) + 4} fontSize="10" fill="#9ca3af">
            {Math.round(f * max)}
          </text>
        </g>
      ))}
      <polyline fill="none" stroke="#4f46e5" strokeWidth="2.5" points={xy.map((p) => p.join(",")).join(" ")} />
      {xy.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4" fill="#4f46e5" />
          <text x={x} y={y - 9} fontSize="11" textAnchor="middle" fill="#1f2a37" fontWeight="600">
            {points[i].y}
          </text>
          <text x={x} y={H - 10} fontSize="9" textAnchor="middle" fill="#9ca3af">
            {points[i].x}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function Dashboard() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const { t, lang } = useLang();
  const [partOf, setPartOf] = useState<Record<string, number>>({}); // `${testId}-${n}` -> part
  const [confirmClear, setConfirmClear] = useState(false);
  const [tab, setTab] = useState<"vocab" | "tests">("vocab");
  const version = useStorageVersion(); // เปลี่ยนเมื่อ sync จาก cloud เสร็จ

  useEffect(() => {
    const list = storage.listAttempts();
    setAttempts(list);
    const ids = Array.from(new Set(list.map((a) => a.testId)));
    Promise.all(ids.map((id) => loadTest(id).catch(() => null))).then((tests) => {
      const m: Record<string, number> = {};
      tests.forEach((t) => t?.questions.forEach((q) => (m[`${t.id}-${q.number}`] = q.part)));
      setPartOf(m);
    });
  }, [version]);

  const partStats = useMemo(() => {
    const s: Record<number, { c: number; t: number }> = {};
    for (const a of attempts) {
      const ok = new Set(a.correctNumbers);
      for (const n of a.questionNumbers) {
        const p = partOf[`${a.testId}-${n}`];
        if (!p) continue;
        const r = (s[p] ??= { c: 0, t: 0 });
        r.t++;
        if (ok.has(n)) r.c++;
      }
    }
    return s;
  }, [attempts, partOf]);

  const chrono = [...attempts].reverse();
  const fullScores = chrono
    .filter((a) => a.lcScaled != null && a.rcScaled != null)
    .map((a) => ({ x: new Date(a.finishedAt).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }), y: a.lcScaled! + a.rcScaled! }));
  const lcScores = chrono.filter((a) => a.lcScaled != null).map((a) => ({ x: `T${a.testId}`, y: a.lcScaled! }));
  const rcScores = chrono.filter((a) => a.rcScaled != null).map((a) => ({ x: `T${a.testId}`, y: a.rcScaled! }));
  const accSeries = chrono.slice(-15).map((a) => ({ x: a.mode === "part" ? `P${a.part}` : a.mode.toUpperCase(), y: pct(a) }));

  const totalQ = attempts.reduce((s, a) => s + a.questionNumbers.length, 0);
  const totalC = attempts.reduce((s, a) => s + a.correctNumbers.length, 0);
  const best = Math.max(0, ...fullScores.map((p) => p.y));
  const totalTime = attempts.reduce((s, a) => s + a.durationSec, 0);
  const titleOf = (id: string) => testTitle(id, lang);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <h1 className="mb-4 text-2xl font-extrabold">{t("dash.title")}</h1>
      <div className="mb-4">
        <GoalCard showVocabLink />
      </div>
      {/* แบ่งเป็นแท็บ → ไม่ต้องเลื่อนยาวเพื่อหาผลสอบ */}
      <div className="sticky top-[57px] z-20 -mx-4 mb-4 bg-gradient-to-b from-[#f4f6fb] via-[#f4f6fb]/95 to-transparent px-4 pb-3 pt-2">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-200/70 p-1 text-sm font-bold">
          {(
            [
              ["vocab", lang === "th" ? "คำศัพท์ & streak" : "Vocabulary & streak"],
              ["tests", lang === "th" ? `ผลสอบ (${attempts.length})` : `Test results (${attempts.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`truncate rounded-xl px-2 py-2 transition ${tab === k ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === "vocab" && <ProgressPanel />}
      {tab === "tests" && (
      <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [t("dash.attempts"), `${attempts.length} ${t("dash.times")}`],
          [t("dash.accuracy"), totalQ ? `${Math.round((totalC / totalQ) * 100)}%` : "–"],
          [t("dash.best"), best ? `${best}` : "–"],
          [t("dash.studyTime"), fmtTime(totalTime)],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-xs text-gray-500">{k}</div>
            <div className="mt-1 text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 font-bold">{t("dash.fullChart")}</h2>
          <LineChart points={fullScores} max={990} label="Full test" empty={t("dash.noData")} />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">{t("dash.accChart")}</h2>
          <LineChart points={accSeries} max={100} label="Accuracy" empty={t("dash.noData")} />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">Listening (/495)</h2>
          <LineChart points={lcScores} max={495} label="Listening" empty={t("dash.noData")} />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">Reading (/495)</h2>
          <LineChart points={rcScores} max={495} label="Reading" empty={t("dash.noData")} />
        </div>
      </div>

      <div className="card mt-4 p-4">
        <h2 className="mb-3 font-bold">{t("dash.byPart")}</h2>
        <div className="space-y-2.5">
          {PARTS.map((p) => {
            const s = partStats[p.part];
            const v = s ? Math.round((s.c / s.t) * 100) : 0;
            return (
              <div key={p.part} className="flex items-center gap-3 text-sm">
                <div className="w-36 shrink-0">
                  <b>Part {p.part}</b> <span className="text-gray-500">{lang === "en" ? p.short : p.th}</span>
                </div>
                <div className="h-3 flex-1 rounded-full bg-gray-100">
                  <div
                    className={`h-3 rounded-full ${p.section === "LC" ? "bg-lc-500" : "bg-rc-500"}`}
                    style={{ width: `${v}%` }}
                  />
                </div>
                <div className="w-24 shrink-0 text-right tabular-nums">{s ? `${v}% (${s.c}/${s.t})` : "–"}</div>
              </div>
            );
          })}
        </div>
        {Object.keys(partStats).length > 0 && (
          <p className="mt-3 text-sm text-ink-soft">
            {t("dash.focus")}{" "}
            <b>
              {Object.entries(partStats)
                .sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t)
                .slice(0, 2)
                .map(([p]) => `Part ${p}`)
                .join(", ")}
            </b>{" "}
            · <Link href="/mistakes" className="text-brand-600 underline">{t("dash.reviewMistakes")}</Link>
          </p>
        )}
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">{t("dash.history")}</h2>
          {attempts.length > 0 && (
            <button onClick={() => setConfirmClear(true)} className="text-xs text-red-600 underline">
              {t("dash.clear")}
            </button>
          )}
        </div>
        {attempts.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">
            {t("dash.noHistory")} <Link href="/" className="text-brand-600 underline">{t("dash.start")}</Link>
          </p>
        )}
        <ul className="divide-y divide-gray-100">
          {attempts.map((a) => {
            const total = a.lcScaled != null && a.rcScaled != null ? a.lcScaled + a.rcScaled : undefined;
            return (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <Link href={`/result/${a.id}`} className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {titleOf(a.testId)} · {a.mode === "part" ? `Part ${a.part}` : t(`mode.${a.mode}` as "mode.full")}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(a.finishedAt).toLocaleString(lang === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeStyle: "short" })} · {fmtTime(a.durationSec)}
                  </div>
                </Link>
                <div className="text-right">
                  <div className="text-sm font-bold">{total ?? a.lcScaled ?? a.rcScaled ?? `${pct(a)}%`}</div>
                  <div className="text-xs text-gray-500">
                    {a.correctNumbers.length}/{a.questionNumbers.length}
                  </div>
                </div>
                <button
                  onClick={() => {
                    storage.deleteAttempt(a.id);
                  }}
                  className="rounded-lg px-2 py-1 text-xs text-gray-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="Delete"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      </>
      )}

      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setConfirmClear(false)}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">{t("dash.clearTitle")}</h3>
            <p className="mt-1 text-sm text-ink-soft">{t("dash.clearBody")}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setConfirmClear(false)}>{t("dash.cancel")}</button>
              <button
                className="btn bg-red-600 text-white"
                onClick={() => {
                  storage.clearAll();
                  setConfirmClear(false);
                }}
              >
                {t("dash.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
