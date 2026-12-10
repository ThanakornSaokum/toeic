"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTest } from "@/lib/data";
import type { Attempt, Choice, Group, Mode, PartNo } from "@/lib/types";
import { LC_LIMIT_SECONDS, RC_SECONDS, fmtTime, partInfo } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";
import { testTitle } from "@/lib/books";
import LangToggle from "./LangToggle";
import { selectQuestions, grade } from "@/lib/scoring";
import { storage, draftKey, newId, type Draft } from "@/lib/storage";
import { useAuth } from "@/lib/auth";
import GroupView from "./GroupView";
import AudioBar, { type AudioBarHandle } from "./AudioBar";

interface Props {
  testId: string;
  mode: Mode;
  part?: PartNo;
}

export default function Runner({ testId, mode, part }: Props) {
  const router = useRouter();
  const { t, lang } = useLang();
  const { data: test, error } = useTest(testId);
  const key = draftKey(testId, mode, part);
  const { hydrated } = useAuth();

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
  const timeLimit = mode === "full" ? LC_LIMIT_SECONDS + RC_SECONDS : mode === "lc" ? LC_LIMIT_SECONDS : mode === "rc" ? RC_SECONDS : 0;
  const examAudio = (mode === "full" || mode === "lc") && hasLC;

  // โหลด draft (รอ sync รอบแรกก่อน เพื่อให้ทำต่อจากเครื่องอื่นได้)
  useEffect(() => {
    if (!test || !hydrated || ready || resumeDraft) return;
    const d = storage.getDraft(key);
    if (d && Object.keys(d.answers).length > 0) setResumeDraft(d);
    else start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test, hydrated]);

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

  // โหมดสอบจริง: ตามเสียงไปยังข้อปัจจุบันอัตโนมัติ — เลื่อน "ไปข้างหน้า" เท่านั้น
  // (เดิมเลื่อนย้อนได้: ตอบ Part 2 เสร็จแล้วกดข้อถัดไปก่อนเสียงถึง → เสียงเข้าช่วงข้อเดิมแล้วดึงหน้ากลับ)
  const lastAuto = useRef(-1);
  const onAudioTime = (t: number) => {
    if (!follow) return;
    const idx = groups.findIndex((g) => g.audio && t >= g.audio[0] - 0.5 && t < g.audio[1]);
    if (idx < 0 || idx === lastAuto.current) return;
    lastAuto.current = idx;
    setScreen((s) => (idx > s ? idx : s));
  };

  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!test) return <div className="p-8 text-center text-gray-500">{t("run.loading")}</div>;
  if (!questions.length)
    return (
      <div className="p-8 text-center">
        {t("run.none")} · <Link href="/" className="text-brand-600 underline">{t("run.backHome")}</Link>
      </div>
    );

  if (resumeDraft)
    return (
      <div className="mx-auto mt-16 max-w-md px-4">
        <div className="card p-6 text-center">
          <h2 className="text-lg font-bold">{t("run.resumeTitle")}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {t("run.resumeInfo")} {Object.values(resumeDraft.answers).filter(Boolean).length} · {t("run.time")} {fmtTime(resumeDraft.elapsedSec)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => start()}>{t("run.restart")}</button>
            <button className="btn-primary" onClick={() => start(resumeDraft)}>{t("run.resume")}</button>
          </div>
          {examAudio && <p className="mt-3 text-xs text-gray-500">{t("run.resumeNote")}</p>}
        </div>
      </div>
    );

  const g = groups[screen];
  const gQuestions = questions.filter((q) => g.questionNumbers.includes(q.number));
  const answered = qNums.filter((n) => answers[n]).length;
  const remaining = timeLimit ? timeLimit - elapsed : 0;
  const lcLeft = mode === "full" && elapsed < LC_LIMIT_SECONDS;
  const isLastScreen = screen === groups.length - 1;
  const firstRC = groups.findIndex((x) => x.part >= 5);

  return (
    <div className="min-h-screen pb-40">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <Link href={`/book/${test.book}`} className="rounded-lg px-2 py-1 text-lg text-gray-500 hover:bg-gray-100" aria-label="Exit">
            ✕
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">
              {testTitle(testId, lang)} · {mode === "part" ? `Part ${part} ${partInfo(part!).name}` : t(`mode.${mode}` as "mode.full")}
            </div>
            <div className="text-xs text-gray-500">
              {t("run.answered")} {answered}/{qNums.length}
            </div>
          </div>
          <div
            className={`rounded-lg px-2.5 py-1 font-mono text-sm font-bold tabular-nums ${
              timeLimit && remaining < 300 ? "bg-red-100 text-red-700" : "bg-gray-100"
            }`}
            title={timeLimit ? t("run.remaining") : t("run.elapsed")}
          >
            ⏱ {fmtTime(timeLimit ? remaining : elapsed)}
          </div>
          <div className="hidden sm:block"><LangToggle compact /></div>
          <button className="btn-primary px-3 py-1.5" onClick={() => setConfirmSubmit(true)}>
            {t("run.submit")}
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
            Part {g.part} · {lang === "en" ? partInfo(g.part).name : partInfo(g.part).th}
          </span>
          <span className="chip bg-gray-100 text-gray-600">
            {t("run.questions")} {g.questionNumbers[0]}
            {g.questionNumbers.length > 1 ? `–${g.questionNumbers[g.questionNumbers.length - 1]}` : ""}
          </span>
          {examAudio && g.part <= 4 && (
            <label className="ml-auto flex items-center gap-1.5 text-gray-600">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
              {t("run.follow")}
            </label>
          )}
          {mode === "part" && (
            <label className="ml-auto flex items-center gap-1.5 text-gray-600">
              <input type="checkbox" checked={instant} onChange={(e) => setInstant(e.target.checked)} />
              {t("run.instant")}
            </label>
          )}
          {lcLeft && firstRC > 0 && g.part <= 4 && (
            <button onClick={() => go(firstRC)} className="rounded-lg px-2 py-1 text-rc-600 ring-1 ring-rc-500/30">
              {t("run.skipToRC")}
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
              label={`${t("run.audioFor")} ${g.questionNumbers.join(", ")}`}
              compact
            />
          )}
          <div className="flex items-center gap-2">
            <button className="btn-ghost flex-1" onClick={() => go(screen - 1)} disabled={screen === 0}>
              {t("run.prev")}
            </button>
            <button className="btn-ghost px-3" onClick={() => setShowGrid(true)} aria-label="Questions">
              ☷ {screen + 1}/{groups.length}
            </button>
            {isLastScreen ? (
              <button className="btn-primary flex-1" onClick={() => setConfirmSubmit(true)}>
                {t("run.submitAnswers")}
              </button>
            ) : (
              <button className="btn-primary flex-1" onClick={() => go(screen + 1)}>
                {t("run.next")}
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
              <h3 className="font-bold">{t("run.pick")}</h3>
              <div className="flex gap-3 text-xs text-gray-500">
                <span>■ <span className="text-brand-500">{t("run.legendAnswered")}</span></span>
                <span>⚑ {t("run.legendFlag")}</span>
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
            <h3 className="text-lg font-bold">{t("run.confirmTitle")}</h3>
            <p className="mt-1 text-sm text-ink-soft">
              {t("run.answered")} {answered} {t("run.confirmBody")} {qNums.length}
              {answered < qNums.length && <span className="block text-amber-600">{qNums.length - answered} {t("run.unanswered")}</span>}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setConfirmSubmit(false)}>{t("run.keepGoing")}</button>
              <button className="btn-primary" onClick={submit}>{t("run.submitView")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
