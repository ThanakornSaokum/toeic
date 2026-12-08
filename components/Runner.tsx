"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTest } from "@/lib/data";
import type { Attempt, Choice, Group, Mode, PartNo } from "@/lib/types";
import { LC_SECONDS, RC_SECONDS, fmtTime, partInfo, MODE_LABEL } from "@/lib/toeic";
import { selectQuestions, grade } from "@/lib/scoring";
import { storage, draftKey, newId, type Draft } from "@/lib/storage";
import GroupView from "./GroupView";
import AudioBar, { type AudioBarHandle } from "./AudioBar";

interface Props {
  testId: number;
  mode: Mode;
  part?: PartNo;
}

export default function Runner({ testId, mode, part }: Props) {
  const router = useRouter();
  const { data: test, error } = useTest(testId);
  const key = draftKey(testId, mode, part);

  const [answers, setAnswers] = useState<Record<number, Choice | null>>({});
  const [flagged, setFlagged] = useState<number[]>([]);
  const [screen, setScreen] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [ready, setReady] = useState(false);
  const [resumeDraft, setResumeDraft] = useState<Draft | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [follow, setFollow] = useState(true);
  const [instant, setInstant] = useState(mode === "part");
  const audioRef = useRef<AudioBarHandle>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const questions = useMemo(() => (test ? selectQuestions(test, mode, part) : []), [test, mode, part]);
  const qNums = useMemo(() => questions.map((q) => q.number), [questions]);
  const groups: Group[] = useMemo(() => {
    if (!test) return [];
    const set = new Set(qNums);
    return test.groups.filter((g) => g.questionNumbers.some((n) => set.has(n)));
  }, [test, qNums]);

  const hasLC = groups.some((g) => g.part <= 4);
  const timeLimit = mode === "full" ? LC_SECONDS + RC_SECONDS : mode === "lc" ? LC_SECONDS : mode === "rc" ? RC_SECONDS : 0;
  const examAudio = (mode === "full" || mode === "lc") && hasLC;

  // โหลด draft
  useEffect(() => {
    if (!test) return;
    const d = storage.getDraft(key);
    if (d && Object.keys(d.answers).length > 0) setResumeDraft(d);
    else start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test]);

  const start = (d?: Draft) => {
    if (d) {
      setAnswers(d.answers);
      setScreen(Math.min(d.screen, Math.max(0, groups.length - 1)));
      setElapsed(d.elapsedSec);
      setFlagged(d.flagged ?? []);
      setStartedAt(d.startedAt);
    } else {
      storage.clearDraft(key);
      setStartedAt(Date.now());
    }
    setResumeDraft(null);
    setReady(true);
  };

  // นาฬิกา
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [ready]);

  // บันทึก draft อัตโนมัติ
  useEffect(() => {
    if (!ready) return;
    storage.saveDraft(key, { testId, mode, part, startedAt, answers, screen, elapsedSec: elapsed, flagged });
  }, [answers, screen, flagged, ready, Math.floor(elapsed / 10)]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = useCallback(() => {
    if (!test) return;
    const g = grade(test, qNums, answers);
    const attempt: Attempt = {
      id: newId(),
      testId,
      mode,
      part,
      startedAt,
      finishedAt: Date.now(),
      durationSec: elapsed,
      questionNumbers: qNums,
      answers: Object.fromEntries(qNums.map((n) => [n, answers[n] ?? null])),
      correctNumbers: g.correct,
      lcRaw: g.lcRaw,
      rcRaw: g.rcRaw,
      lcScaled: g.lcScaled,
      rcScaled: g.rcScaled,
    };
    storage.saveAttempt(attempt);
    storage.clearDraft(key);
    audioRef.current?.pause();
    router.push(`/result/${attempt.id}`);
  }, [test, qNums, answers, testId, mode, part, startedAt, elapsed, key, router]);

  // หมดเวลา → ส่งอัตโนมัติ
  useEffect(() => {
    if (ready && timeLimit && elapsed >= timeLimit) submit();
  }, [elapsed, timeLimit, ready, submit]);

  const go = (i: number) => {
    setScreen(Math.max(0, Math.min(groups.length - 1, i)));
    setShowGrid(false);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // โหมดสอบจริง: ตามเสียงไปยังข้อปัจจุบันอัตโนมัติ
  const lastAuto = useRef(-1);
  const onAudioTime = (t: number) => {
    if (!follow) return;
    const idx = groups.findIndex((g) => g.audio && t >= g.audio[0] - 0.5 && t < g.audio[1]);
    if (idx >= 0 && idx !== lastAuto.current) {
      lastAuto.current = idx;
      setScreen(idx);
    }
  };

  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!test) return <div className="p-8 text-center text-gray-500">กำลังโหลดข้อสอบ…</div>;
  if (!questions.length)
    return (
      <div className="p-8 text-center">
        ชุดนี้ไม่มีข้อสอบในโหมดที่เลือก · <Link href="/" className="text-brand-600 underline">กลับหน้าแรก</Link>
      </div>
    );

  if (resumeDraft)
    return (
      <div className="mx-auto mt-16 max-w-md px-4">
        <div className="card p-6 text-center">
          <h2 className="text-lg font-bold">มีการทำข้อสอบค้างไว้</h2>
          <p className="mt-1 text-sm text-ink-soft">
            ตอบไปแล้ว {Object.values(resumeDraft.answers).filter(Boolean).length} ข้อ · ใช้เวลา {fmtTime(resumeDraft.elapsedSec)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => start()}>เริ่มใหม่</button>
            <button className="btn-primary" onClick={() => start(resumeDraft)}>ทำต่อ</button>
          </div>
          {examAudio && <p className="mt-3 text-xs text-gray-500">* เสียงจะเริ่มจากต้นไฟล์ — ปิด “ตามเสียงอัตโนมัติ” แล้วเลือกข้อเองได้</p>}
        </div>
      </div>
    );

  const g = groups[screen];
  const gQuestions = questions.filter((q) => g.questionNumbers.includes(q.number));
  const answered = qNums.filter((n) => answers[n]).length;
  const remaining = timeLimit ? timeLimit - elapsed : 0;
  const lcLeft = mode === "full" && elapsed < LC_SECONDS;
  const isLastScreen = screen === groups.length - 1;
  const firstRC = groups.findIndex((x) => x.part >= 5);

  return (
    <div className="min-h-screen pb-40">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <Link href="/" className="rounded-lg px-2 py-1 text-lg text-gray-500 hover:bg-gray-100" aria-label="ออก">
            ✕
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">
              {test.title} · {mode === "part" ? `Part ${part} ${partInfo(part!).name}` : MODE_LABEL[mode]}
            </div>
            <div className="text-xs text-gray-500">
              ตอบแล้ว {answered}/{qNums.length}
            </div>
          </div>
          <div
            className={`rounded-lg px-2.5 py-1 font-mono text-sm font-bold tabular-nums ${
              timeLimit && remaining < 300 ? "bg-red-100 text-red-700" : "bg-gray-100"
            }`}
            title={timeLimit ? "เวลาที่เหลือ" : "เวลาที่ใช้"}
          >
            ⏱ {fmtTime(timeLimit ? remaining : elapsed)}
          </div>
          <button className="btn-primary px-3 py-1.5" onClick={() => setConfirmSubmit(true)}>
            ส่ง
          </button>
        </div>
        <div className="h-1 bg-gray-100">
          <div className="h-1 bg-brand-500 transition-all" style={{ width: `${((screen + 1) / groups.length) * 100}%` }} />
        </div>
      </header>

      <div ref={topRef} className="scroll-mt-20" />

      <main className="mx-auto max-w-6xl px-3 pt-4">
        {/* ตัวเลือกโหมด */}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className={`chip ${g.part <= 4 ? "bg-lc-50 text-lc-600" : "bg-rc-50 text-rc-600"}`}>
            Part {g.part} · {partInfo(g.part).th}
          </span>
          <span className="chip bg-gray-100 text-gray-600">
            ข้อ {g.questionNumbers[0]}
            {g.questionNumbers.length > 1 ? `–${g.questionNumbers[g.questionNumbers.length - 1]}` : ""}
          </span>
          {examAudio && g.part <= 4 && (
            <label className="ml-auto flex items-center gap-1.5 text-gray-600">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
              ตามเสียงอัตโนมัติ
            </label>
          )}
          {mode === "part" && (
            <label className="ml-auto flex items-center gap-1.5 text-gray-600">
              <input type="checkbox" checked={instant} onChange={(e) => setInstant(e.target.checked)} />
              เฉลยทันทีหลังเลือก
            </label>
          )}
          {lcLeft && firstRC > 0 && g.part <= 4 && (
            <button onClick={() => go(firstRC)} className="rounded-lg px-2 py-1 text-rc-600 ring-1 ring-rc-500/30">
              ข้ามไป Reading →
            </button>
          )}
        </div>

        <GroupView
          group={g}
          questions={gQuestions}
          answers={answers}
          onAnswer={(n, c) => setAnswers((a) => ({ ...a, [n]: c }))}
          instant={mode === "part" && instant}
          flagged={flagged}
          onFlag={(n) => setFlagged((f) => (f.includes(n) ? f.filter((x) => x !== n) : [...f, n]))}
        />
      </main>

      {/* Bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto max-w-6xl space-y-2 px-3 py-2">
          {examAudio && test.audio && (
            <div className={g.part <= 4 ? "" : "hidden"}>
              <AudioBar ref={audioRef} src={test.audio} variant="exam" onTime={onAudioTime} compact />
            </div>
          )}
          {!examAudio && g.part <= 4 && test.audio && g.audio && (
            <AudioBar
              src={test.audio}
              variant="practice"
              segment={g.audio}
              label={`เสียงข้อ ${g.questionNumbers.join(", ")}`}
              compact
            />
          )}
          <div className="flex items-center gap-2">
            <button className="btn-ghost flex-1" onClick={() => go(screen - 1)} disabled={screen === 0}>
              ← ก่อนหน้า
            </button>
            <button className="btn-ghost px-3" onClick={() => setShowGrid(true)} aria-label="รายการข้อ">
              ☷ {screen + 1}/{groups.length}
            </button>
            {isLastScreen ? (
              <button className="btn-primary flex-1" onClick={() => setConfirmSubmit(true)}>
                ส่งคำตอบ ✓
              </button>
            ) : (
              <button className="btn-primary flex-1" onClick={() => go(screen + 1)}>
                ถัดไป →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Question grid */}
      {showGrid && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40 sm:items-center sm:justify-center" onClick={() => setShowGrid(false)}>
          <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 sm:max-w-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">เลือกข้อ</h3>
              <div className="flex gap-3 text-xs text-gray-500">
                <span>■ <span className="text-brand-500">ตอบแล้ว</span></span>
                <span>⚑ ทำเครื่องหมาย</span>
              </div>
            </div>
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
              {questions.map((q) => {
                const gi = groups.findIndex((x) => x.questionNumbers.includes(q.number));
                const cur = gi === screen;
                return (
                  <button
                    key={q.number}
                    onClick={() => go(gi)}
                    className={`relative h-9 rounded-lg text-xs font-semibold ring-1 ${
                      answers[q.number] ? "bg-brand-500 text-white ring-brand-600" : "bg-white ring-black/10"
                    } ${cur ? "outline outline-2 outline-offset-1 outline-amber-400" : ""}`}
                  >
                    {q.number}
                    {flagged.includes(q.number) && <span className="absolute -right-1 -top-1 text-[10px] text-amber-500">⚑</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {confirmSubmit && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setConfirmSubmit(false)}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">ส่งคำตอบ?</h3>
            <p className="mt-1 text-sm text-ink-soft">
              ตอบแล้ว {answered} จาก {qNums.length} ข้อ
              {answered < qNums.length && <span className="block text-amber-600">ยังไม่ได้ตอบ {qNums.length - answered} ข้อ</span>}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setConfirmSubmit(false)}>ทำต่อ</button>
              <button className="btn-primary" onClick={submit}>ส่งและดูเฉลย</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
