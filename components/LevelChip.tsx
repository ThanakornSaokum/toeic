"use client";
import Link from "next/link";
import { useMounted } from "@/lib/useMounted";
import { useVocabVersion } from "@/lib/vocabStore";
import { claimableTotal, levelInfo } from "@/lib/quests";
import { useLang } from "@/lib/i18n";

/** จำนวนรางวัลภารกิจที่รอรับ (ใช้ทำจุดแดงบนเมนู) */
export function useQuestBadge() {
  useVocabVersion();
  const mounted = useMounted();
  return mounted ? claimableTotal() : 0;
}

export function Badge({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold leading-none text-white ring-2 ring-white ${className}`}>
      {n > 9 ? "9+" : n}
    </span>
  );
}

/** เลเวล + วงแหวน XP บน navbar → กดไปหน้าภารกิจ */
export default function LevelChip() {
  useVocabVersion();
  const mounted = useMounted();
  const { pick } = useLang();
  const badge = useQuestBadge();
  if (!mounted) return null;
  const lv = levelInfo();
  const R = 15;
  const C = 2 * Math.PI * R;
  const title = pick({
    en: `Level ${lv.level} ${lv.rank.name.en} — ${lv.into}/${lv.need} XP`,
    th: `เลเวล ${lv.level} ${lv.rank.name.th} — ${lv.into}/${lv.need} XP`,
  });
  return (
    <Link href="/quests" title={title} aria-label={title} className="relative flex shrink-0 items-center gap-1.5 rounded-full bg-violet-50 py-0.5 pl-0.5 pr-2.5 ring-1 ring-violet-200 transition hover:bg-violet-100">
      <span className="relative grid h-8 w-8 place-items-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
          <circle cx="18" cy="18" r={R} fill="white" stroke="#ede9fe" strokeWidth="3.5" />
          <circle cx="18" cy="18" r={R} fill="none" stroke="url(#lvg)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${C * lv.pct} ${C}`} />
          <defs>
            <linearGradient id="lvg" x1="0" x2="1">
              <stop offset="0" stopColor="#6366f1" />
              <stop offset="1" stopColor="#d946ef" />
            </linearGradient>
          </defs>
        </svg>
        <span className="relative text-sm leading-none">{lv.rank.icon}</span>
      </span>
      <span className="text-sm font-extrabold tabular-nums text-violet-700">
        <span className="text-[10px] font-bold opacity-70">Lv</span>
        {lv.level}
      </span>
      <Badge n={badge} className="absolute -right-1.5 -top-1.5" />
    </Link>
  );
}
