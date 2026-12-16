"use client";
import Link from "next/link";
import { useMounted } from "@/lib/useMounted";
import { useVocabVersion } from "@/lib/vocabStore";
import { questBoard } from "@/lib/quests";
import { useLang } from "@/lib/i18n";
import { Badge, useQuestBadge } from "./LevelChip";

/** แถบ "ภารกิจวันนี้" สั้น ๆ บนหน้าแรก/หน้าคำศัพท์ → ภารกิจถัดไปที่ควรทำ */
export default function QuestStrip({ className = "" }: { className?: string }) {
  useVocabVersion();
  const mounted = useMounted();
  const { pick } = useLang();
  const badge = useQuestBadge();
  if (!mounted) return <div className={`h-[76px] ${className}`} />;
  const b = questBoard("daily");
  const next = b.quests.find((q) => !q.done);
  const all = b.chest.claimed;
  return (
    <Link
      href="/quests"
      className={`card group relative flex items-center gap-3 overflow-hidden p-3 pr-4 transition hover:-translate-y-0.5 hover:shadow-glow ${className}`}
    >
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-2xl text-white shadow ${badge ? "anim-wiggle" : ""}`}>
        {all ? "🎉" : b.chest.ready ? "🎁" : "🏆"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold">{pick({ en: "Today's quests", th: "ภารกิจวันนี้" })}</span>
          <span className="chip bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            {b.doneCount}/{b.quests.length}
          </span>
        </div>
        <div className="mt-1.5 flex gap-1">
          {b.quests.map((q) => (
            <span key={q.id} className={`h-1.5 flex-1 rounded-full ${q.done ? "bg-gradient-to-r from-amber-400 to-orange-500" : "bg-slate-200"}`} />
          ))}
        </div>
        <p className="mt-1 truncate text-xs text-ink-soft">
          {badge > 0
            ? pick({ en: `${badge} reward${badge > 1 ? "s" : ""} ready to claim!`, th: `มีรางวัลรอรับ ${badge} อย่าง!` })
            : next
              ? `${next.icon} ${pick(next.title)} · ${next.progress}/${next.target}`
              : pick({ en: "All done today — see you tomorrow!", th: "ครบหมดแล้ววันนี้ — พรุ่งนี้มาต่อนะ!" })}
        </p>
      </div>
      <Badge n={badge} className="absolute right-2 top-2" />
      <span className="text-lg text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500">›</span>
    </Link>
  );
}
