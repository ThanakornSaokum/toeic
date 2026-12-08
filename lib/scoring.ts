import type { Attempt, Choice, Mode, PartNo, TestData } from "./types";
import { scaleLC, scaleRC } from "./toeic";

export function selectQuestions(test: TestData, mode: Mode, part?: PartNo) {
  return test.questions.filter((q) => {
    if (mode === "full") return true;
    if (mode === "lc") return q.part <= 4;
    if (mode === "rc") return q.part >= 5;
    return q.part === part;
  });
}

export function grade(
  test: TestData,
  numbers: number[],
  answers: Record<number, Choice | null>,
) {
  const set = new Set(numbers);
  const correct: number[] = [];
  let lc = 0, rc = 0, lcTotal = 0, rcTotal = 0;
  for (const q of test.questions) {
    if (!set.has(q.number)) continue;
    const ok = answers[q.number] === q.answer;
    if (q.part <= 4) { lcTotal++; if (ok) lc++; } else { rcTotal++; if (ok) rc++; }
    if (ok) correct.push(q.number);
  }
  return {
    correct,
    lcRaw: lcTotal ? lc : undefined,
    rcRaw: rcTotal ? rc : undefined,
    lcScaled: lcTotal === 100 ? scaleLC(lc) : undefined,
    rcScaled: rcTotal === 100 ? scaleRC(rc) : undefined,
    lcTotal,
    rcTotal,
  };
}

export function partBreakdown(test: TestData, a: Attempt) {
  const set = new Set(a.questionNumbers);
  const ok = new Set(a.correctNumbers);
  const res: Record<number, { total: number; correct: number; answered: number }> = {};
  for (const q of test.questions) {
    if (!set.has(q.number)) continue;
    const r = (res[q.part] ??= { total: 0, correct: 0, answered: 0 });
    r.total++;
    if (ok.has(q.number)) r.correct++;
    if (a.answers[q.number]) r.answered++;
  }
  return res;
}

/** คะแนนรวมประมาณการ (เฉพาะเมื่อทำครบ section นั้น) */
export function totalScaled(a: Attempt) {
  if (a.lcScaled != null && a.rcScaled != null) return a.lcScaled + a.rcScaled;
  return undefined;
}
