"use client";
import Link from "next/link";
import { useMounted } from "@/lib/useMounted";
import { useVocabVersion, vocab } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";

/** 🔥 streak บน navbar — นับจาก daily_activity (ฝึกคำศัพท์หรือทำข้อสอบ) ซึ่ง sync ขึ้น Supabase แล้ว */
export default function StreakChip() {
  useVocabVersion();
  const mounted = useMounted();
  const { pick } = useLang();
  if (!mounted) return null;
  const st = vocab.streakInfo();
  const title = st.todayDone
    ? pick({ en: `${st.current}-day streak — done for today`, th: `ต่อเนื่อง ${st.current} วัน — วันนี้ฝึกแล้ว` })
    : pick({ en: `${st.current}-day streak — practice today to keep it`, th: `ต่อเนื่อง ${st.current} วัน — ฝึกวันนี้เพื่อรักษาไว้` });
  return (
    <Link
      href="/dashboard"
      title={title}
      aria-label={title}
      className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-extrabold tabular-nums ring-1 transition ${
        // สว่างเฉพาะเมื่อวันนี้ฝึกแล้ว — ยังไม่ได้ฝึกวันนี้ = สีเทา (แม้ streak ยังไม่ขาด)
        st.todayDone ? "bg-orange-50 text-orange-600 ring-orange-200" : "bg-slate-50 text-slate-400 ring-slate-900/5"
      }`}
    >
      <span className={st.todayDone ? "" : "opacity-60 grayscale"}>🔥</span>
      {st.current}
    </Link>
  );
}
