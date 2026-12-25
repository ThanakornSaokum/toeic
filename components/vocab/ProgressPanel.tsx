"use client";
import { useMemo } from "react";
import { vocab, useVocabVersion, today, type Activity } from "@/lib/vocabStore";
import { useStorageVersion } from "@/lib/storage";
import { DECKS, wordIdsOf } from "@/lib/vocab";
import { useLang } from "@/lib/i18n";
import { useMounted } from "@/lib/useMounted";

type L = { en: string; th: string };
const DAY = 86_400_000;
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};

function sumRange(act: Record<string, Activity>, from: number, days: number) {
  const r = { xp: 0, reviews: 0, newWords: 0, matches: 0, questions: 0, active: 0 };
  for (let i = 0; i < days; i++) {
    const a = act[today(addDays(from, i))];
    if (!a) continue;
    r.xp += a.xp;
    r.reviews += a.reviews;
    r.newWords += a.newWords;
    r.matches += a.matches;
    r.questions += a.questions;
    if (a.xp > 0 || a.tests > 0) r.active++;
  }
  return r;
}

/** ปฏิทินกิจกรรมแบบ GitHub (20 สัปดาห์) */
function Heatmap({ act }: { act: Record<string, Activity> }) {
  const { pick, lang } = useLang();
  const WEEKS = 20;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const dow = (now.getDay() + 6) % 7; // จันทร์ = 0
  const start = addDays(now.getTime(), -(WEEKS - 1) * 7 - dow);
  const vals = Object.values(act).map((a) => a.xp).filter((x) => x > 0).sort((a, b) => a - b);
  const q = (p: number) => vals[Math.floor(p * (vals.length - 1))] ?? 0;
  const lv = (x: number) => (x <= 0 ? 0 : x <= q(0.25) ? 1 : x <= q(0.5) ? 2 : x <= q(0.8) ? 3 : 4);
  const cls = ["bg-slate-100", "bg-brand-200", "bg-brand-300", "bg-brand-500", "bg-violet-700"];
  const months: { col: number; label: string }[] = [];
  const cols = Array.from({ length: WEEKS }, (_, w) => {
    const first = new Date(addDays(start, w * 7));
    if ((w === 0 || first.getDate() <= 7) && (!months.length || w - months[months.length - 1].col >= 3)) months.push({ col: w, label: first.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { month: "short" }) });
    return Array.from({ length: 7 }, (_, d) => {
      const t = addDays(start, w * 7 + d);
      const k = today(t);
      const a = act[k];
      return { k, t, future: t > now.getTime(), xp: a?.xp ?? 0, a };
    });
  });
  const dayNames = lang === "th" ? ["จ", "", "พ", "", "ศ", "", ""] : ["Mon", "", "Wed", "", "Fri", "", ""];
  return (
    <div className="overflow-x-auto">
      <div className="inline-block">
        <div className="relative ml-8 h-4 text-[10px] text-slate-400">
          {months.map((m) => (
            <span key={m.col} className="absolute" style={{ left: m.col * 16 }}>
              {m.label}
            </span>
          ))}
        </div>
        <div className="flex gap-1">
          <div className="flex w-7 flex-col gap-1 text-[9px] leading-3 text-slate-400">
            {dayNames.map((n, i) => (
              <span key={i} className="h-3">
                {n}
              </span>
            ))}
          </div>
          {cols.map((c, i) => (
            <div key={i} className="flex flex-col gap-1">
              {c.map((d) => (
                <div
                  key={d.k}
                  className={`h-3 w-3 rounded-[3px] ${d.future ? "bg-transparent" : cls[lv(d.xp)]} ${d.k === today() ? "ring-1 ring-orange-400" : ""}`}
                  title={
                    d.future
                      ? ""
                      : `${d.k} · ${d.xp} XP` +
                        (d.a ? ` · ${d.a.reviews} ${pick({ en: "cards", th: "การ์ด" })} · ${d.a.questions} ${pick({ en: "questions", th: "ข้อสอบ" })}` : "")
                  }
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-slate-400">
          {pick({ en: "Less", th: "น้อย" })}
          {cls.map((c) => (
            <i key={c} className={`h-3 w-3 rounded-[3px] ${c}`} />
          ))}
          {pick({ en: "More", th: "มาก" })}
        </div>
      </div>
    </div>
  );
}

/** กราฟจำนวนคำที่จำได้สะสม 30 วัน */
function LearnedChart({ act, learnedNow }: { act: Record<string, Activity>; learnedNow: number }) {
  const { pick } = useLang();
  const N = 30;
  const pts: number[] = [];
  let v = learnedNow;
  for (let i = 0; i < N; i++) {
    pts.unshift(Math.max(0, v));
    v -= act[today(addDays(Date.now(), -i))]?.newWords ?? 0;
  }
  const W = 320, H = 110, P = 6;
  const max = Math.max(10, ...pts);
  const xy = pts.map((y, i) => [P + (i * (W - 2 * P)) / (N - 1), H - P - (y / max) * (H - 2 * P)]);
  const line = xy.map((p) => p.join(",")).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" preserveAspectRatio="none">
        <polygon points={`${P},${H - P} ${line} ${W - P},${H - P}`} fill="url(#lg)" opacity=".35" />
        <polyline points={line} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>{pick({ en: "30 days ago", th: "30 วันก่อน" })}</span>
        <span>{pick({ en: "today", th: "วันนี้" })}</span>
      </div>
    </div>
  );
}

interface Badge {
  icon: string;
  name: L;
  value: number;
  goal: number;
}

function Inner() {
  useVocabVersion();
  useStorageVersion();
  const { pick, lang } = useLang();
  const act = vocab.activity();
  const st = vocab.streakInfo();
  const allIds = useMemo(() => wordIdsOf(DECKS.map((d) => d.id)), []);
  const lvl = vocab.stats(allIds);
  const learned = lvl.young + lvl.mastered;
  const totalXp = Object.values(act).reduce((s, a) => s + a.xp, 0);
  const matches = Object.values(act).reduce((s, a) => s + a.matches, 0);
  const questions = Object.values(act).reduce((s, a) => s + a.questions, 0);
  const goal = vocab.profile().settings.dailyGoal;
  const goalDays = Object.values(act).filter((a) => a.xp >= goal).length;

  // สัปดาห์นี้ (จันทร์–วันนี้) เทียบสัปดาห์ก่อนช่วงเดียวกัน
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const dow = (now.getDay() + 6) % 7;
  const monday = addDays(now.getTime(), -dow);
  const thisW = sumRange(act, monday, dow + 1);
  const lastW = sumRange(act, addDays(monday, -7), dow + 1);

  const week = Array.from({ length: 7 }, (_, i) => {
    const t = addDays(monday, i);
    const a = act[today(t)];
    return { t, on: (a?.xp ?? 0) > 0 || (a?.tests ?? 0) > 0, goal: (a?.xp ?? 0) >= goal, future: t > now.getTime(), isToday: i === dow };
  });

  const ladder = (v: number, steps: number[]) => steps.find((s) => v < s) ?? steps[steps.length - 1];
  const badges: Badge[] = [
    { icon: "🔥", name: { en: "Streak", th: "ทำต่อเนื่อง" }, value: st.longest, goal: ladder(st.longest, [3, 7, 14, 30, 60, 100, 365]) },
    { icon: "📚", name: { en: "Words learned", th: "คำที่จำได้" }, value: learned, goal: ladder(learned, [25, 100, 250, 500, 1000, 1500, 2500, allIds.length]) },
    { icon: "💎", name: { en: "Words mastered", th: "คำที่จำแม่น" }, value: lvl.mastered, goal: ladder(lvl.mastered, [10, 50, 150, 400, 800, 1500, 2500, allIds.length]) },
    { icon: "⚡", name: { en: "Total XP", th: "XP สะสม" }, value: totalXp, goal: ladder(totalXp, [100, 500, 1000, 2500, 5000, 10000, 25000]) },
    { icon: "🎯", name: { en: "Daily goals hit", th: "วันที่ถึงเป้า" }, value: goalDays, goal: ladder(goalDays, [1, 5, 15, 30, 60, 100]) },
    { icon: "🧩", name: { en: "Match games", th: "เกมจับคู่" }, value: matches, goal: ladder(matches, [5, 20, 50, 100, 250]) },
    { icon: "📝", name: { en: "Test questions", th: "ข้อสอบที่ทำ" }, value: questions, goal: ladder(questions, [100, 500, 1000, 2000, 5000]) },
  ];

  const delta = (a: number, b: number) => {
    if (!b) return a ? <span className="text-emerald-600">▲ new</span> : <span className="text-slate-300">–</span>;
    const p = Math.round(((a - b) / b) * 100);
    return <span className={p >= 0 ? "text-emerald-600" : "text-rose-500"}>{p >= 0 ? "▲" : "▼"} {Math.abs(p)}%</span>;
  };
  const wd = (t: number) => new Date(t).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { weekday: "narrow" });

  return (
    <section className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        {/* streak */}
        <div className="card p-5">
          <div className="flex items-center gap-4">
            <div className={`grid h-16 w-16 place-items-center rounded-3xl text-4xl ${st.current ? "bg-gradient-to-br from-orange-100 to-amber-50" : "bg-slate-100 grayscale"}`}>🔥</div>
            <div>
              <div className="text-4xl font-extrabold leading-none">{st.current}</div>
              <div className="mt-1 text-sm font-semibold text-slate-500">{pick({ en: "day streak", th: "วันติดต่อกัน" })}</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            {st.todayDone
              ? pick({ en: "You practiced today — streak is safe.", th: "วันนี้ฝึกแล้ว streak ปลอดภัย" })
              : st.current
                ? pick({ en: "Practice today to keep your streak alive!", th: "ฝึกวันนี้เพื่อรักษา streak ไว้!" })
                : pick({ en: "Start a streak: review a few cards or finish a test.", th: "เริ่ม streak: ทบทวนการ์ดหรือทำข้อสอบสักชุด" })}
          </p>
          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
            {week.map((d) => (
              <div key={d.t}>
                <div className={`text-[10px] font-bold ${d.isToday ? "text-orange-500" : "text-slate-400"}`}>{wd(d.t)}</div>
                <div
                  className={`mx-auto mt-1 grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${
                    d.goal ? "bg-gradient-to-br from-orange-400 to-amber-400 text-white" : d.on ? "bg-orange-100 text-orange-600" : d.future ? "bg-slate-50" : "bg-slate-100 text-slate-300"
                  } ${d.isToday ? "ring-2 ring-orange-300 ring-offset-1" : ""}`}
                >
                  {d.goal ? "★" : d.on ? "✓" : ""}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-900/5 pt-3 text-center">
            <div>
              <div className="text-lg font-extrabold">{st.longest}</div>
              <div className="text-[11px] text-slate-500">{pick({ en: "Longest streak", th: "streak ยาวสุด" })}</div>
            </div>
            <div>
              <div className="text-lg font-extrabold">{st.activeDays}</div>
              <div className="text-[11px] text-slate-500">{pick({ en: "Active days", th: "วันที่ฝึก" })}</div>
            </div>
            <div>
              <div className="text-lg font-extrabold">{totalXp}</div>
              <div className="text-[11px] text-slate-500">{pick({ en: "Total XP", th: "XP สะสม" })}</div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">{pick({ en: "★ = daily XP goal reached. Tests count too (1 XP per correct answer).", th: "★ = ถึงเป้า XP วันนั้น · การทำข้อสอบนับด้วย (ตอบถูก 1 ข้อ = 1 XP)" })}</p>
        </div>

        {/* heatmap + week compare */}
        <div className="card p-5">
          <h3 className="mb-3 font-bold">{pick({ en: "Activity calendar", th: "ปฏิทินการฝึก" })}</h3>
          <Heatmap act={act} />
          <h3 className="mb-2 mt-5 font-bold">{pick({ en: "This week vs last week", th: "สัปดาห์นี้ เทียบสัปดาห์ก่อน" })}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                [pick({ en: "XP", th: "XP" }), thisW.xp, lastW.xp],
                [pick({ en: "Active days", th: "วันที่ฝึก" }), thisW.active, lastW.active],
                [pick({ en: "Cards reviewed", th: "การ์ดที่ทบทวน" }), thisW.reviews, lastW.reviews],
                [pick({ en: "New words", th: "คำใหม่" }), thisW.newWords, lastW.newWords],
                [pick({ en: "Test questions", th: "ข้อสอบ" }), thisW.questions, lastW.questions],
              ] as [string, number, number][]
            ).map(([k, a, b]) => (
              <div key={k} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-900/5">
                <div className="text-[11px] text-slate-500">{k}</div>
                <div className="text-xl font-extrabold">{a}</div>
                <div className="text-[11px] font-bold">{delta(a, b)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="card p-5">
          <div className="flex items-baseline justify-between">
            <h3 className="font-bold">{pick({ en: "Words learned", th: "คำที่จำได้สะสม" })}</h3>
            <span className="text-2xl font-extrabold text-brand-700">
              {learned}
              <span className="text-sm font-semibold text-slate-400"> / {allIds.length}</span>
            </span>
          </div>
          <LearnedChart act={act} learnedNow={learned} />
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100">
            {(
              [
                [lvl.mastered, "bg-emerald-500"],
                [lvl.young, "bg-teal-300"],
                [lvl.learning, "bg-amber-400"],
              ] as [number, string][]
            ).map(([n, c]) => (n ? <div key={c} className={c} style={{ width: `${(n / lvl.total) * 100}%` }} /> : null))}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
            <span>💎 {lvl.mastered} {pick({ en: "mastered", th: "จำแม่น" })}</span>
            <span>✅ {lvl.young} {pick({ en: "learned", th: "จำได้" })}</span>
            <span>🔄 {lvl.learning} {pick({ en: "learning", th: "กำลังจำ" })}</span>
            <span>🆕 {lvl.new} {pick({ en: "new", th: "ยังไม่เรียน" })}</span>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-3 font-bold">{pick({ en: "Achievements", th: "ความสำเร็จ" })}</h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {badges.map((b) => {
              const done = b.value >= b.goal;
              return (
                <div key={b.icon} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-900/5">
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl ${b.value > 0 ? "bg-white shadow-soft" : "bg-slate-100 grayscale"}`}>{b.icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-xs">
                      <b>{pick(b.name)}</b>
                      <span className="text-slate-500 tabular-nums">
                        {b.value} / {b.goal}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-gradient-to-r from-brand-500 to-violet-500"}`} style={{ width: `${Math.min(100, (b.value / b.goal) * 100)}%` }} />
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {done ? pick({ en: "Max level reached!", th: "ครบทุกระดับแล้ว!" }) : pick({ en: `Next badge at ${b.goal}`, th: `เหรียญถัดไปที่ ${b.goal}` })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ProgressPanel() {
  const m = useMounted();
  return m ? <Inner /> : <div className="card h-64" />;
}
