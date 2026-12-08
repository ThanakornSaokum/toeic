"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { storage } from "@/lib/storage";
import type { Attempt } from "@/lib/types";
import { PARTS, fmtTime, MODE_LABEL } from "@/lib/toeic";
import testsMeta from "@/lib/tests.json";
import { loadTest } from "@/lib/data";

function pct(a: Attempt) {
  return Math.round((a.correctNumbers.length / a.questionNumbers.length) * 100);
}

function LineChart({ points, max, label }: { points: { x: string; y: number }[]; max: number; label: string }) {
  if (points.length === 0) return <div className="py-10 text-center text-sm text-gray-400">ยังไม่มีข้อมูล</div>;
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
      <polyline fill="none" stroke="#2f6fde" strokeWidth="2.5" points={xy.map((p) => p.join(",")).join(" ")} />
      {xy.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4" fill="#2f6fde" />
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
  const [partOf, setPartOf] = useState<Record<string, number>>({}); // `${testId}-${n}` -> part
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const list = storage.listAttempts();
    setAttempts(list);
    const ids = Array.from(new Set(list.map((a) => a.testId)));
    Promise.all(ids.map((id) => loadTest(id).catch(() => null))).then((tests) => {
      const m: Record<string, number> = {};
      tests.forEach((t) => t?.questions.forEach((q) => (m[`${t.id}-${q.number}`] = q.part)));
      setPartOf(m);
    });
  }, []);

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
    .map((a) => ({ x: new Date(a.finishedAt).toLocaleDateString("th-TH", { day: "numeric", month: "short" }), y: a.lcScaled! + a.rcScaled! }));
  const lcScores = chrono.filter((a) => a.lcScaled != null).map((a) => ({ x: `T${a.testId}`, y: a.lcScaled! }));
  const rcScores = chrono.filter((a) => a.rcScaled != null).map((a) => ({ x: `T${a.testId}`, y: a.rcScaled! }));
  const accSeries = chrono.slice(-15).map((a) => ({ x: a.mode === "part" ? `P${a.part}` : a.mode.toUpperCase(), y: pct(a) }));

  const totalQ = attempts.reduce((s, a) => s + a.questionNumbers.length, 0);
  const totalC = attempts.reduce((s, a) => s + a.correctNumbers.length, 0);
  const best = Math.max(0, ...fullScores.map((p) => p.y));
  const totalTime = attempts.reduce((s, a) => s + a.durationSec, 0);
  const titleOf = (id: number) => (testsMeta as { id: number; title: string }[]).find((t) => t.id === id)?.title ?? `Test ${id}`;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <h1 className="mb-4 text-2xl font-bold">สถิติการฝึก</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["ทำไปแล้ว", `${attempts.length} ครั้ง`],
          ["ความแม่นยำรวม", totalQ ? `${Math.round((totalC / totalQ) * 100)}%` : "–"],
          ["คะแนน Full Test สูงสุด", best ? `${best}` : "–"],
          ["เวลาฝึกรวม", fmtTime(totalTime)],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-xs text-gray-500">{k}</div>
            <div className="mt-1 text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 font-bold">คะแนน Full Test (ประมาณการ / 990)</h2>
          <LineChart points={fullScores} max={990} label="กราฟคะแนน Full Test" />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">ความแม่นยำ 15 ครั้งล่าสุด (%)</h2>
          <LineChart points={accSeries} max={100} label="กราฟความแม่นยำ" />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">Listening (/495)</h2>
          <LineChart points={lcScores} max={495} label="กราฟ Listening" />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 font-bold">Reading (/495)</h2>
          <LineChart points={rcScores} max={495} label="กราฟ Reading" />
        </div>
      </div>

      <div className="card mt-4 p-4">
        <h2 className="mb-3 font-bold">ความแม่นยำราย Part (รวมทุกครั้ง)</h2>
        <div className="space-y-2.5">
          {PARTS.map((p) => {
            const s = partStats[p.part];
            const v = s ? Math.round((s.c / s.t) * 100) : 0;
            return (
              <div key={p.part} className="flex items-center gap-3 text-sm">
                <div className="w-36 shrink-0">
                  <b>Part {p.part}</b> <span className="text-gray-500">{p.th}</span>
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
            จุดที่ควรฝึกเพิ่ม:{" "}
            <b>
              {Object.entries(partStats)
                .sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t)
                .slice(0, 2)
                .map(([p]) => `Part ${p}`)
                .join(", ")}
            </b>{" "}
            · <Link href="/mistakes" className="text-brand-600 underline">ทบทวนข้อที่เคยผิด</Link>
          </p>
        )}
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">ประวัติการทำข้อสอบ</h2>
          {attempts.length > 0 && (
            <button onClick={() => setConfirmClear(true)} className="text-xs text-red-600 underline">
              ล้างข้อมูลทั้งหมด
            </button>
          )}
        </div>
        {attempts.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">
            ยังไม่มีประวัติ — <Link href="/" className="text-brand-600 underline">เริ่มทำข้อสอบ</Link>
          </p>
        )}
        <ul className="divide-y divide-gray-100">
          {attempts.map((a) => {
            const total = a.lcScaled != null && a.rcScaled != null ? a.lcScaled + a.rcScaled : undefined;
            return (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <Link href={`/result/${a.id}`} className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {titleOf(a.testId)} · {a.mode === "part" ? `Part ${a.part}` : MODE_LABEL[a.mode]}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(a.finishedAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })} · {fmtTime(a.durationSec)}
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
                    setAttempts(storage.listAttempts());
                  }}
                  className="rounded-lg px-2 py-1 text-xs text-gray-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="ลบ"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setConfirmClear(false)}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">ล้างประวัติทั้งหมด?</h3>
            <p className="mt-1 text-sm text-ink-soft">ลบผลสอบและข้อสอบที่ทำค้างไว้ในเครื่องนี้ ย้อนกลับไม่ได้</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setConfirmClear(false)}>ยกเลิก</button>
              <button
                className="btn bg-red-600 text-white"
                onClick={() => {
                  storage.clearAll();
                  setAttempts([]);
                  setConfirmClear(false);
                }}
              >
                ลบทั้งหมด
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
