"use client";
import type { Choice, Question } from "@/lib/types";

const LETTERS: Choice[] = ["A", "B", "C", "D"];

export default function Explanation({
  q,
  picked,
  showOptions = true,
}: {
  q: Question;
  picked?: Choice | null;
  showOptions?: boolean;
}) {
  const e = q.explanation;
  const letters = LETTERS.filter((l) => q.options[l] !== undefined);
  const correct = picked === q.answer;
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      <div className="flex flex-wrap items-center gap-2">
        {picked !== undefined && (
          <span className={`chip ${correct ? "bg-green-100 text-green-700" : picked ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}>
            {correct ? "✓ ตอบถูก" : picked ? `✗ คุณตอบ (${picked})` : "ไม่ได้ตอบ"}
          </span>
        )}
        <span className="chip bg-green-600 text-white">คำตอบที่ถูก: ({q.answer})</span>
      </div>

      {showOptions && (
        <ul className="space-y-1.5">
          {letters.map((l) => {
            const isAns = l === q.answer;
            const isPick = l === picked;
            return (
              <li
                key={l}
                className={`rounded-xl px-3 py-2 ring-1 ${
                  isAns
                    ? "bg-green-50 ring-green-300"
                    : isPick
                      ? "bg-red-50 ring-red-300"
                      : "bg-white ring-black/5"
                }`}
              >
                <div className="font-semibold">
                  ({l}) {q.options[l]}
                  {isAns && <span className="ml-2 text-green-700">✓</span>}
                  {isPick && !isAns && <span className="ml-2 text-red-600">✗</span>}
                </div>
                {isAns ? (
                  <p className="mt-1 text-green-800">{e.why}</p>
                ) : (
                  e.distractors[l] && <p className="mt-1 text-gray-700">{e.distractors[l]}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!showOptions && <p className="rounded-xl bg-green-50 p-3 text-green-900 ring-1 ring-green-200">{e.why}</p>}

      {e.evidence && (
        <div className="rounded-xl bg-yellow-50 p-3 ring-1 ring-yellow-200">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-yellow-800">หลักฐาน / จุดที่ตอบคำถาม</div>
          <p className="italic text-ink">“{e.evidence}”</p>
        </div>
      )}

      {e.grammar && (
        <div className="rounded-xl bg-brand-50 p-3 ring-1 ring-brand-100">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-brand-700">
            ไวยากรณ์: {e.grammar.topic}
          </div>
          <p className="whitespace-pre-line">{e.grammar.rule}</p>
          {e.grammar.examples.length > 0 && (
            <div className="mt-2">
              <div className="text-xs font-bold text-brand-700">ประโยคตัวอย่าง</div>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {e.grammar.examples.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {e.vocab && e.vocab.length > 0 && (
        <div className="rounded-xl bg-gray-50 p-3 ring-1 ring-black/5">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-600">คำศัพท์</div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {e.vocab.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
