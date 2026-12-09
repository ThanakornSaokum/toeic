"use client";
import { useState } from "react";
import Link from "next/link";
import { vocab, useVocabVersion, today } from "@/lib/vocabStore";
import { storage } from "@/lib/storage";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useMounted } from "@/lib/useMounted";

function daysUntil(date?: string) {
  if (!date) return null;
  const a = new Date(today() + "T00:00:00").getTime();
  const b = new Date(date + "T00:00:00").getTime();
  return Math.round((b - a) / 86_400_000);
}

/** วงแหวนความคืบหน้า XP วันนี้ */
export function Ring({ value, max, size = 64, children }: { value: number; max: number; size?: number; children?: React.ReactNode }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, max ? value / max : 0);
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth="7" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={f >= 1 ? "#10b981" : "url(#ringg)"}
          strokeWidth="7"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - f)}
          style={{ transition: "stroke-dashoffset .6s ease" }}
        />
        <defs>
          <linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** แถบสรุป: streak · XP วันนี้ · เป้าหมายคะแนน · นับถอยหลังวันสอบ */
export default function GoalCard(props: { showVocabLink?: boolean }) {
  const mounted = useMounted();
  return mounted ? <GoalCardInner {...props} /> : <div className="card h-24" />;
}

function GoalCardInner({ showVocabLink = false }: { showVocabLink?: boolean }) {
  useVocabVersion();
  const { pick, lang } = useLang();
  const { user, enabled } = useAuth();
  const p = vocab.profile();
  const xp = vocab.todayXp();
  const full = storage.listAttempts().find((a) => a.lcScaled != null && a.rcScaled != null);
  const latest = full ? full.lcScaled! + full.rcScaled! : null;
  const streak = vocab.streak();
  const [edit, setEdit] = useState(false);
  const [score, setScore] = useState("");
  const [date, setDate] = useState("");
  const [goal, setGoal] = useState("");
  const [newPer, setNewPer] = useState("");
  const left = daysUntil(p.examDate);

  const open = () => {
    setScore(p.targetScore ? String(p.targetScore) : "");
    setDate(p.examDate ?? "");
    setGoal(String(p.settings.dailyGoal));
    setNewPer(String(p.settings.newPerDay));
    setEdit(true);
  };
  const save = () => {
    const s = parseInt(score, 10);
    vocab.updateProfile({
      targetScore: s >= 10 && s <= 990 ? s : undefined,
      examDate: date || undefined,
      settings: {
        dailyGoal: Math.min(500, Math.max(10, parseInt(goal, 10) || 50)),
        newPerDay: Math.min(100, Math.max(1, parseInt(newPer, 10) || 20)),
      },
    });
    setEdit(false);
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 p-4 sm:gap-6 sm:p-5">
        <div className="flex items-center gap-3">
          <div className={`grid h-14 w-14 place-items-center rounded-2xl text-2xl ${streak > 0 ? "bg-orange-50" : "bg-slate-100 grayscale"}`}>🔥</div>
          <div>
            <div className="text-2xl font-extrabold leading-none">{streak}</div>
            <div className="mt-1 text-xs font-semibold text-slate-500">{pick({ en: "day streak", th: "วันติดต่อกัน" })}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Ring value={xp} max={p.settings.dailyGoal} size={58}>
            <span className="text-[11px] font-extrabold leading-tight">
              {xp}
              <br />
              <span className="font-semibold text-slate-400">/{p.settings.dailyGoal}</span>
            </span>
          </Ring>
          <div>
            <div className="text-sm font-bold">{pick({ en: "Today's XP", th: "XP วันนี้" })}</div>
            <div className="text-xs text-slate-500">
              {xp >= p.settings.dailyGoal ? pick({ en: "Daily goal reached!", th: "ถึงเป้าวันนี้แล้ว!" }) : pick({ en: `${p.settings.dailyGoal - xp} XP to goal`, th: `อีก ${p.settings.dailyGoal - xp} XP ถึงเป้า` })}
            </div>
          </div>
        </div>
        <div className="min-w-[9rem]">
          <div className="text-xs font-semibold text-slate-500">{pick({ en: "Target score", th: "คะแนนเป้าหมาย" })}</div>
          <div className="text-2xl font-extrabold leading-tight text-brand-700">{p.targetScore ?? "—"}</div>
          {latest != null && (
            <div className="text-xs text-slate-500">
              {pick({ en: "Latest full test", th: "สอบเต็มล่าสุด" })} <b className="text-ink">{latest}</b>
              {p.targetScore != null && (
                <span className={latest >= p.targetScore ? "ml-1 font-bold text-emerald-600" : "ml-1 font-bold text-amber-600"}>
                  {latest >= p.targetScore ? "✓" : `−${p.targetScore - latest}`}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="min-w-[9rem]">
          <div className="text-xs font-semibold text-slate-500">{pick({ en: "Exam day", th: "วันสอบ" })}</div>
          <div className="text-lg font-extrabold leading-tight">
            {left == null ? (
              "—"
            ) : left > 0 ? (
              pick({ en: `${left} days left`, th: `อีก ${left} วัน` })
            ) : left === 0 ? (
              pick({ en: "Today — good luck!", th: "วันนี้ — สู้ๆ!" })
            ) : (
              <span className="text-slate-400">{pick({ en: "Passed", th: "ผ่านไปแล้ว" })}</span>
            )}
          </div>
          {p.examDate && (
            <div className="text-xs text-slate-400">
              {new Date(p.examDate + "T00:00:00").toLocaleDateString(lang === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </div>
          )}
        </div>
        <div className="ml-auto flex gap-2">
          {showVocabLink && (
            <Link href="/vocab" className="btn-primary px-3 py-2 text-xs">
              {pick({ en: "Vocabulary →", th: "ไปฝึกศัพท์ →" })}
            </Link>
          )}
          <button onClick={open} className="btn-ghost px-3 py-2 text-xs">
            {pick({ en: "Edit goals", th: "ตั้งเป้าหมาย" })}
          </button>
        </div>
      </div>
      {enabled && !user && (
        <div className="border-t border-slate-900/5 bg-amber-50/60 px-5 py-2 text-xs text-amber-800">
          {pick({ en: "Progress is saved on this device. ", th: "ความคืบหน้าบันทึกในเครื่องนี้ " })}
          <Link href="/login?next=/vocab" className="font-bold underline">
            {pick({ en: "Sign in to sync across devices", th: "เข้าสู่ระบบเพื่อซิงก์ทุกอุปกรณ์" })}
          </Link>
        </div>
      )}
      {edit && (
        <div className="grid gap-3 border-t border-slate-900/5 bg-slate-50/70 p-4 sm:grid-cols-5 sm:items-end">
          <label className="text-xs font-semibold text-slate-600">
            {pick({ en: "Target score (10–990)", th: "คะแนนเป้าหมาย (10–990)" })}
            <input type="number" min={10} max={990} step={5} value={score} onChange={(e) => setScore(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="750" />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {pick({ en: "Exam date", th: "วันสอบ" })}
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {pick({ en: "Daily XP goal", th: "เป้า XP ต่อวัน" })}
            <input type="number" min={10} max={500} value={goal} onChange={(e) => setGoal(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {pick({ en: "New cards / day", th: "คำใหม่ต่อวัน" })}
            <input type="number" min={1} max={100} value={newPer} onChange={(e) => setNewPer(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
          </label>
          <div className="flex gap-2">
            <button onClick={save} className="btn-primary flex-1 py-2 text-xs">
              {pick({ en: "Save", th: "บันทึก" })}
            </button>
            <button onClick={() => setEdit(false)} className="btn-ghost py-2 text-xs">
              {pick({ en: "Cancel", th: "ยกเลิก" })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
