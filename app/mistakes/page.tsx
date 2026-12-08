"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { storage, useStorageVersion } from "@/lib/storage";
import { loadTest } from "@/lib/data";
import type { Attempt, Choice, TestData } from "@/lib/types";
import { PARTS } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";
import GroupView from "@/components/GroupView";

interface Miss {
  testId: string;
  number: number;
  picked: Choice | null;
  times: number;
  last: number;
}

export default function Mistakes() {
  const [tests, setTests] = useState<Record<string, TestData>>({});
  const { t: tr } = useLang();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [part, setPart] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const version = useStorageVersion();

  useEffect(() => {
    const list = storage.listAttempts();
    setAttempts(list);
    const ids = Array.from(new Set(list.map((a) => a.testId)));
    Promise.all(ids.map((id) => loadTest(id).catch(() => null))).then((ts) => {
      const m: Record<string, TestData> = {};
      ts.forEach((t) => t && (m[t.id] = t));
      setTests(m);
    });
  }, [version]);

  // ข้อที่ผิด: ใช้ผลล่าสุดของแต่ละข้อ (ถ้าล่าสุดตอบถูกแล้ว ถือว่าเคลียร์)
  const misses = useMemo(() => {
    const latest = new Map<string, Miss & { ok: boolean }>();
    const chrono = [...attempts].sort((a, b) => a.finishedAt - b.finishedAt);
    for (const a of chrono) {
      const ok = new Set(a.correctNumbers);
      for (const n of a.questionNumbers) {
        const k = `${a.testId}-${n}`;
        const prev = latest.get(k);
        const isOk = ok.has(n);
        latest.set(k, {
          testId: a.testId,
          number: n,
          picked: a.answers[n] ?? null,
          times: (prev?.times ?? 0) + (isOk ? 0 : 1),
          last: a.finishedAt,
          ok: isOk,
        });
      }
    }
    return Array.from(latest.values())
      .filter((m) => !m.ok)
      .sort((a, b) => a.testId.localeCompare(b.testId) || a.number - b.number);
  }, [attempts]);

  const filtered = misses.filter((m) => {
    const q = tests[m.testId]?.questions.find((x) => x.number === m.number);
    return q && (!part || q.part === part);
  });

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <h1 className="text-2xl font-extrabold">{tr("mis.title")}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {tr("mis.sub")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setPart(0)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${part === 0 ? "bg-ink text-white" : "bg-white ring-black/10"}`}>
          {tr("rev.all")} ({misses.length})
        </button>
        {PARTS.map((p) => {
          const c = misses.filter((m) => tests[m.testId]?.questions.find((x) => x.number === m.number)?.part === p.part).length;
          if (!c) return null;
          return (
            <button key={p.part} onClick={() => setPart(p.part)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${part === p.part ? "bg-ink text-white" : "bg-white ring-black/10"}`}>
              Part {p.part} ({c})
            </button>
          );
        })}
      </div>

      {misses.length === 0 && (
        <div className="card mt-6 p-8 text-center text-gray-500">
          {tr("mis.none")} <Link href="/" className="text-brand-600 underline">{tr("mis.go")}</Link>
        </div>
      )}

      <ul className="mt-4 space-y-2">
        {filtered.map((m) => {
          const t = tests[m.testId];
          const q = t.questions.find((x) => x.number === m.number)!;
          const g = t.groups.find((x) => x.id === q.groupId)!;
          const k = `${m.testId}-${m.number}`;
          return (
            <li key={k} className="card">
              <button onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center gap-3 p-3 text-left">
                <span className={`chip ${q.part <= 4 ? "bg-lc-50 text-lc-600" : "bg-rc-50 text-rc-600"}`}>
                  {m.testId.toUpperCase()} · {m.number}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {q.part === 1 ? "Part 1 · Photograph" : q.stem.replace(/\[\d+\]/g, "___")}
                </span>
                {m.times > 1 && <span className="chip bg-red-50 text-red-600">{tr("mis.times")}{m.times}</span>}
                <span className="text-gray-400">{open === k ? "−" : "+"}</span>
              </button>
              {open === k && (
                <div className="border-t border-gray-100 p-3">
                  <GroupView group={g} questions={[q]} answers={{ [q.number]: m.picked }} review />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
