"use client";
import { useState } from "react";
import type { Choice, Group, Question } from "@/lib/types";
import RichText from "./RichText";
import Explanation from "./Explanation";
import PassagePanel from "./PassagePanel";
import { partInfo } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";

const LETTERS: Choice[] = ["A", "B", "C", "D"];

interface Props {
  group: Group;
  questions: Question[];
  answers: Record<number, Choice | null>;
  onAnswer?: (n: number, c: Choice) => void;
  /** แสดงเฉลยทั้งหมด (หน้า review) */
  review?: boolean;
  /** เฉลยทันทีเฉพาะข้อที่ตอบแล้ว (โหมดฝึก) */
  instant?: boolean;
  flagged?: number[];
  onFlag?: (n: number) => void;
}

function Choices({
  q,
  picked,
  onPick,
  showText,
  locked,
  reveal,
}: {
  q: Question;
  picked: Choice | null | undefined;
  onPick?: (c: Choice) => void;
  showText: boolean;
  locked: boolean;
  reveal: boolean;
}) {
  const letters = LETTERS.filter((l) => q.options[l] !== undefined);
  if (!showText) {
    // Part 1/2 ในระหว่างสอบ: แสดงเฉพาะตัวอักษร
    return (
      <div className={`grid gap-2 ${letters.length === 3 ? "grid-cols-3" : "grid-cols-4"}`}>
        {letters.map((l) => {
          const sel = picked === l;
          const color = reveal
            ? l === q.answer
              ? "bg-green-500 text-white ring-green-600"
              : sel
                ? "bg-red-500 text-white ring-red-600"
                : "bg-white ring-black/10"
            : sel
              ? "bg-brand-500 text-white ring-brand-600"
              : "bg-white ring-black/10 hover:bg-gray-50";
          return (
            <button
              key={l}
              disabled={locked}
              onClick={() => onPick?.(l)}
              className={`h-14 rounded-2xl text-xl font-bold ring-1 transition active:scale-95 ${color}`}
            >
              {l}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {letters.map((l) => {
        const sel = picked === l;
        const color = reveal
          ? l === q.answer
            ? "bg-green-50 ring-green-400"
            : sel
              ? "bg-red-50 ring-red-400"
              : "bg-white ring-black/10"
          : sel
            ? "bg-brand-50 ring-brand-500 ring-2"
            : "bg-white ring-black/10 hover:bg-gray-50";
        return (
          <button
            key={l}
            disabled={locked}
            onClick={() => onPick?.(l)}
            className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] ring-1 transition active:scale-[0.99] ${color}`}
          >
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                sel ? "bg-brand-500 text-white" : "bg-gray-100 text-ink"
              } ${reveal && l === q.answer ? "!bg-green-600 !text-white" : ""}`}
            >
              {l}
            </span>
            <span className="pt-0.5">{q.options[l]}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function GroupView({ group, questions, answers, onAnswer, review, instant, flagged, onFlag }: Props) {
  const [showScript, setShowScript] = useState(false);
  const { t, lang } = useLang();
  const p = group.part;
  const isLC = p <= 4;
  const hideText = (p === 1 || p === 2) && !review;
  const hasDoc = !!group.passage;
  const evidences = review ? questions.map((q) => q.explanation.evidence).filter(Boolean) as string[] : undefined;

  const questionList = (
    <div className="space-y-5">
      {questions.map((q) => {
        const picked = answers[q.number];
        const reveal = !!review || (!!instant && !!picked);
        return (
          <div key={q.number} id={`q-${q.number}`} className="scroll-mt-28">
            <div className="mb-2 flex items-start gap-2">
              <span className={`chip shrink-0 ${isLC ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}>{q.number}</span>
              <div className="flex-1 text-[15px] font-semibold leading-snug">
                {p === 1 && !review && <span className="text-ink-soft">{t("run.p1hint")}</span>}
                {p === 2 && !review && <span className="text-ink-soft">{t("run.p2hint")}</span>}
                {p === 2 && review && <span>{q.stem}</span>}
                {p !== 1 && p !== 2 && <RichText text={q.stem} className="[&_p]:mb-0" />}
              </div>
              {onFlag && !review && (
                <button
                  onClick={() => onFlag(q.number)}
                  className={`shrink-0 rounded-lg px-2 py-1 text-xs ring-1 ${
                    flagged?.includes(q.number) ? "bg-amber-100 text-amber-700 ring-amber-300" : "ring-black/10 text-gray-500"
                  }`}
                  title={t("run.flagTitle")}
                >
                  ⚑
                </button>
              )}
            </div>
            {reveal ? (
              <div className="rounded-2xl bg-gray-50 p-3 ring-1 ring-black/5">
                <Explanation q={q} picked={picked ?? null} showOptions />
              </div>
            ) : (
              <Choices
                q={q}
                picked={picked}
                onPick={(c) => onAnswer?.(q.number, c)}
                showText={!hideText}
                locked={false}
                reveal={false}
              />
            )}
          </div>
        );
      })}
    </div>
  );

  const transcript = group.transcript && (review || (instant && questions.every((q) => answers[q.number]))) && (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
      <button onClick={() => setShowScript((s) => !s)} className="flex w-full items-center justify-between text-sm font-bold">
        <span>📝 {t("run.script")} {review && <span className="font-normal text-gray-500">{t("run.scriptHint")}</span>}</span>
        <span>{showScript || review ? "−" : "+"}</span>
      </button>
      {(showScript || review) && (
        <div className="mt-2 space-y-1.5 text-[15px]">
          {group.transcript.map((line, i) => (
            <RichText key={i} text={line} evidence={evidences} className="[&_p]:mb-0" />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {group.title && (
        <div className="text-sm font-semibold text-ink-soft">
          Part {p} · {lang === "en" ? partInfo(p).name : partInfo(p).th} — {group.title}
        </div>
      )}

      {p === 1 && group.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={group.image}
          alt={`Photo ${group.questionNumbers[0]}`}
          className="mx-auto max-h-[45vh] w-auto rounded-2xl object-contain shadow ring-1 ring-black/10"
        />
      )}

      {hasDoc ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 lg:sticky lg:top-28 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto">
            {group.scans?.length ? (
              <PassagePanel key={group.id} group={group} evidence={evidences} />
            ) : (
              <div className="rounded-2xl bg-white p-4 text-[15px] ring-1 ring-black/5">
                <RichText text={group.passage!} evidence={evidences} />
              </div>
            )}
          </div>
          <div className="min-w-0">{questionList}</div>
        </div>
      ) : group.graphic || (group.image && p !== 1) ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-4 text-[15px] ring-1 ring-black/5 lg:sticky lg:top-28 lg:self-start">
            <div className="eyebrow mb-2">{t("run.graphic")}</div>
            {group.image && p !== 1 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={group.image} alt="Graphic" className="mx-auto max-h-[40vh] w-auto object-contain" />
            )}
            {group.graphic && <RichText text={group.graphic} />}
          </div>
          <div>{questionList}</div>
        </div>
      ) : (
        questionList
      )}

      {transcript}
    </div>
  );
}
