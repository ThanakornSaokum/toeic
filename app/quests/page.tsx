"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMounted } from "@/lib/useMounted";
import { useVocabVersion, vocab } from "@/lib/vocabStore";
import { useLang } from "@/lib/i18n";
import { RANKS, claim, levelInfo, questBoard, timeLeft, trophies, type Period, type QuestState } from "@/lib/quests";

const TABS: { id: Period; en: string; th: string; tone: string }[] = [
  { id: "daily", en: "Daily", th: "รายวัน", tone: "from-amber-400 to-orange-500" },
  { id: "weekly", en: "Weekly", th: "รายสัปดาห์", tone: "from-sky-500 to-indigo-500" },
  { id: "monthly", en: "Monthly", th: "รายเดือน", tone: "from-fuchsia-500 to-violet-600" },
];

type Toast = { id: number; text: string; levelUp?: { level: number; rank: string; icon: string } };

function QuestsPage() {
  useVocabVersion();
  const { pick, lang } = useLang();
  const [tab, setTab] = useState<Period>("daily");
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const lv = levelInfo();
  const boards = { daily: questBoard("daily"), weekly: questBoard("weekly"), monthly: questBoard("monthly") };
  const b = boards[tab];
  const meta = TABS.find((x) => x.id === tab)!;
  const st = vocab.streakInfo();

  const doClaim = (id: string) => {
    const before = levelInfo();
    const xp = claim(tab, id);
    if (!xp) return;
    const after = levelInfo();
    clearTimeout(timer.current);
    setToast({
      id: Date.now(),
      text: `+${xp} XP`,
      levelUp: after.level > before.level ? { level: after.level, rank: pick(after.rank.name), icon: after.rank.icon } : undefined,
    });
    timer.current = setTimeout(() => setToast(null), after.level > before.level ? 3200 : 1500);
  };

  const nextRank = lv.next;
  return (
    <main className="mx-auto max-w-3xl px-4 pb-28 pt-5">
      {/* ---------- โปรไฟล์ / เลเวล ---------- */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-glow sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/15 text-4xl ring-1 ring-white/25">{lv.rank.icon}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white/70">{pick({ en: "Your career level", th: "ตำแหน่งของคุณ" })}</p>
            <h1 className="truncate text-2xl font-extrabold tracking-tight">
              Lv {lv.level} · {pick(lv.rank.name)}
            </h1>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 transition-all duration-700" style={{ width: `${Math.max(3, lv.pct * 100)}%` }} />
            </div>
            <p className="mt-1 flex justify-between text-[11px] font-semibold text-white/80">
              <span>
                {lv.into}/{lv.need} XP
              </span>
              <span>
                {nextRank
                  ? pick({ en: `${nextRank.icon} ${nextRank.name.en} at Lv ${nextRank.from}`, th: `${nextRank.icon} ${nextRank.name.th} ที่ Lv ${nextRank.from}` })
                  : pick({ en: "Top of the ladder!", th: "ถึงจุดสูงสุดแล้ว!" })}
              </span>
            </p>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat label={pick({ en: "Total XP", th: "XP ทั้งหมด" })} value={lv.total.toLocaleString()} />
          <Stat label={pick({ en: "Streak", th: "ต่อเนื่อง" })} value={`🔥 ${st.current}`} />
          <Stat label={pick({ en: "Today", th: "วันนี้" })} value={`${vocab.todayXp()} XP`} />
        </div>
      </section>

      {/* ---------- แท็บ ---------- */}
      <div className="sticky top-[57px] z-20 -mx-4 mt-4 bg-gradient-to-b from-[#f4f6fb] via-[#f4f6fb] to-transparent px-4 pb-2 pt-1">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-soft ring-1 ring-slate-900/5">
          {TABS.map((x) => {
            const on = x.id === tab;
            const n = boards[x.id].claimable;
            return (
              <button
                key={x.id}
                onClick={() => setTab(x.id)}
                className={`relative rounded-xl py-2 text-sm font-bold transition ${on ? `bg-gradient-to-r ${x.tone} text-white shadow` : "text-slate-500 hover:bg-slate-50"}`}
              >
                {pick(x)}
                {n > 0 && <span className="absolute right-1.5 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------- หีบรางวัล ---------- */}
      <section className="card mt-2 p-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => doClaim(b.chest.id)}
            disabled={!b.chest.ready || b.chest.claimed}
            className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl ring-1 transition ${
              b.chest.claimed
                ? "bg-emerald-50 ring-emerald-200"
                : b.chest.ready
                  ? `bg-gradient-to-br ${meta.tone} anim-wiggle shadow-lg ring-white`
                  : "bg-slate-100 ring-slate-200 grayscale"
            }`}
            aria-label={pick(b.chest.title)}
          >
            {b.chest.claimed ? "🎉" : tab === "monthly" ? "🏆" : "🎁"}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="truncate font-extrabold">{pick(b.chest.title)}</h2>
              <span className="shrink-0 text-xs font-semibold text-ink-soft">⏳ {timeLeft(b.ends, pick)}</span>
            </div>
            <div className="mt-1.5 flex gap-1">
              {b.quests.map((q) => (
                <span key={q.id} className={`h-2 flex-1 rounded-full ${q.done ? `bg-gradient-to-r ${meta.tone}` : "bg-slate-200"}`} />
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              {b.chest.claimed
                ? pick({ en: "Opened! Come back for the next one.", th: "เปิดแล้ว! รอบหน้าค่อยมาเปิดใหม่นะ" })
                : b.chest.ready
                  ? pick({ en: `Tap to open · +${b.chest.reward} XP`, th: `แตะเพื่อเปิด · +${b.chest.reward} XP` })
                  : pick({
                      en: `${b.doneCount}/${b.quests.length} quests · finish all for +${b.chest.reward} XP`,
                      th: `ทำแล้ว ${b.doneCount}/${b.quests.length} · ครบทุกภารกิจรับ +${b.chest.reward} XP`,
                    })}
            </p>
          </div>
        </div>
      </section>

      {/* ---------- รายการภารกิจ ---------- */}
      <ul className="mt-3 space-y-2.5">
        {[...b.quests]
          .sort((x, y) => rank(x) - rank(y))
          .map((q) => (
            <QuestRow key={q.id} q={q} tone={meta.tone} onClaim={() => doClaim(q.id)} />
          ))}
      </ul>

      {tab === "monthly" && <TrophyShelf />}

      {/* ---------- ตำแหน่งทั้งหมด ---------- */}
      <section className="card mt-6 p-4">
        <h3 className="text-sm font-extrabold">{pick({ en: "Career ladder", th: "เส้นทางเลื่อนตำแหน่ง" })}</h3>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {RANKS.map((r) => {
            const reached = lv.level >= r.from;
            const cur = r === lv.rank;
            return (
              <div
                key={r.from}
                className={`flex w-20 shrink-0 flex-col items-center rounded-2xl p-2 text-center ring-1 ${
                  cur ? "bg-violet-50 ring-violet-300" : reached ? "bg-white ring-slate-900/5" : "bg-slate-50 opacity-50 ring-slate-900/5 grayscale"
                }`}
              >
                <span className="text-2xl">{r.icon}</span>
                <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight">{pick(r.name)}</span>
                <span className="text-[10px] text-ink-soft">Lv {r.from}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">
          {pick({
            en: "XP comes from flashcards, games, correct test answers and quest rewards. Daily quests reset at midnight, weekly on Monday, monthly on the 1st.",
            th: "XP ได้จากการท่องการ์ด เล่นเกม ตอบข้อสอบถูก และรางวัลภารกิจ · ภารกิจรายวันรีเซ็ตเที่ยงคืน รายสัปดาห์ทุกวันจันทร์ รายเดือนทุกวันที่ 1",
          })}
        </p>
      </section>

      {/* ---------- รางวัลเด้ง ---------- */}
      {toast && (
        <div key={toast.id} className="pointer-events-none fixed left-1/2 top-1/3 z-50" style={{ animation: `floatUp ${toast.levelUp ? 3.2 : 1.5}s ease-out forwards` }}>
          {toast.levelUp ? (
            <div className="rounded-3xl bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 px-8 py-5 text-center text-white shadow-2xl">
              <div className="text-5xl">{toast.levelUp.icon}</div>
              <div className="mt-1 text-xs font-bold uppercase tracking-widest">{lang === "th" ? "เลเวลอัป!" : "Level up!"}</div>
              <div className="text-2xl font-black">Lv {toast.levelUp.level}</div>
              <div className="text-sm font-semibold">{toast.levelUp.rank}</div>
              <div className="mt-1 text-sm font-bold">{toast.text}</div>
            </div>
          ) : (
            <div className="whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2 text-xl font-black text-white shadow-xl">✨ {toast.text}</div>
          )}
        </div>
      )}
    </main>
  );
}

/** เรียง: รอรับ → กำลังทำ → รับแล้ว */
const rank = (q: QuestState) => (q.done && !q.claimed ? 0 : q.claimed ? 2 : 1);

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-2 py-2 ring-1 ring-white/15">
      <div className="truncate text-base font-extrabold tabular-nums">{value}</div>
      <div className="truncate text-[10.5px] font-semibold text-white/70">{label}</div>
    </div>
  );
}

function QuestRow({ q, tone, onClaim }: { q: QuestState; tone: string; onClaim: () => void }) {
  const { pick } = useLang();
  const ready = q.done && !q.claimed;
  const pct = (q.progress / q.target) * 100;
  return (
    <li
      className={`card flex items-center gap-3 p-3 transition ${ready ? "ring-2 ring-amber-300" : ""} ${q.claimed ? "opacity-60" : ""}`}
      style={ready ? { animation: "pop .35s ease-out" } : undefined}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-2xl ${q.claimed ? "bg-emerald-50" : "bg-slate-50"}`}>{q.claimed ? "✅" : q.icon}</span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-bold leading-snug ${q.claimed ? "line-through decoration-slate-300" : ""}`}>{pick(q.title)}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full bg-gradient-to-r ${tone} transition-all duration-500`} style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-[11px] font-bold tabular-nums text-ink-soft">
            {q.progress.toLocaleString()}/{q.target.toLocaleString()}
          </span>
        </div>
      </div>
      {ready ? (
        <button onClick={onClaim} className="relative shrink-0 overflow-hidden rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2 text-xs font-extrabold text-white shadow-lg shadow-orange-500/30">
          <span className="anim-sheen pointer-events-none absolute inset-0" aria-hidden />
          {pick({ en: "Claim", th: "รับ" })}
          <span className="block text-[10px] font-bold opacity-90">+{q.reward} XP</span>
        </button>
      ) : q.claimed ? (
        <span className="shrink-0 px-2 text-xs font-bold text-emerald-600">+{q.reward}</span>
      ) : (
        <Link href={q.href} className="shrink-0 rounded-xl bg-slate-900/5 px-3 py-2 text-center text-xs font-bold text-slate-700 hover:bg-slate-900/10">
          {pick(q.cta)}
          <span className="block text-[10px] font-semibold text-amber-600">+{q.reward} XP</span>
        </Link>
      )}
    </li>
  );
}

function TrophyShelf() {
  const { pick, lang } = useLang();
  const list = trophies();
  const fmt = (ym: string) => new Date(ym + "-01T00:00:00").toLocaleDateString(lang === "th" ? "th-TH" : "en-US", { month: "short", year: "2-digit" });
  return (
    <section className="card mt-4 p-4">
      <h3 className="text-sm font-extrabold">{pick({ en: "Trophy shelf", th: "ตู้ถ้วยรางวัล" })}</h3>
      {list.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {list.map((m) => (
            <div key={m} className="flex flex-col items-center rounded-2xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200">
              <span className="text-2xl">🏆</span>
              <span className="text-[11px] font-bold text-amber-800">{fmt(m)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">
          {pick({ en: "Finish every monthly quest to win this month's trophy.", th: "ทำภารกิจรายเดือนให้ครบทุกข้อ เพื่อรับถ้วยประจำเดือนนี้" })}
        </p>
      )}
    </section>
  );
}

export default function Page() {
  const mounted = useMounted();
  return mounted ? <QuestsPage /> : <main className="min-h-screen" />;
}
