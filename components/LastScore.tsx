"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { storage, useStorageVersion } from "@/lib/storage";
import type { Attempt } from "@/lib/types";
import { useLang } from "@/lib/i18n";

export default function LastScore({ testId }: { testId: string }) {
  const { t } = useLang();
  const [a, setA] = useState<Attempt | null>(null);
  const version = useStorageVersion();
  useEffect(() => {
    setA(storage.listAttempts().find((x) => x.testId === testId && x.mode !== "part") ?? null);
  }, [testId, version]);
  if (!a) return null;
  const pct = Math.round((a.correctNumbers.length / a.questionNumbers.length) * 100);
  const scaled = a.lcScaled != null && a.rcScaled != null ? a.lcScaled + a.rcScaled : a.lcScaled ?? a.rcScaled;
  return (
    <Link href={`/result/${a.id}`} className="shrink-0 rounded-2xl bg-slate-50 px-3 py-1.5 text-right ring-1 ring-slate-900/5">
      <div className="text-[10px] font-semibold uppercase text-slate-500">{t("book.last")}</div>
      <div className="text-sm font-bold">{scaled ? `${scaled} ${t("book.pts")}` : `${pct}%`}</div>
    </Link>
  );
}
