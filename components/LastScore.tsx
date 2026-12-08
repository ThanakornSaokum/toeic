"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { storage } from "@/lib/storage";
import type { Attempt } from "@/lib/types";

export default function LastScore({ testId }: { testId: number }) {
  const [a, setA] = useState<Attempt | null>(null);
  useEffect(() => {
    setA(storage.listAttempts().find((x) => x.testId === testId && x.mode !== "part") ?? null);
  }, [testId]);
  if (!a) return null;
  const pct = Math.round((a.correctNumbers.length / a.questionNumbers.length) * 100);
  const scaled =
    a.lcScaled != null && a.rcScaled != null
      ? a.lcScaled + a.rcScaled
      : a.lcScaled ?? a.rcScaled;
  return (
    <Link href={`/result/${a.id}`} className="shrink-0 rounded-xl bg-gray-50 px-3 py-1.5 text-right ring-1 ring-black/5">
      <div className="text-[10px] uppercase text-gray-500">ล่าสุด</div>
      <div className="text-sm font-bold">{scaled ? `${scaled} คะแนน` : `${pct}%`}</div>
    </Link>
  );
}
