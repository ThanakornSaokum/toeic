"use client";
import { useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { PARTS, scaleLC, scaleRC } from "@/lib/toeic";

type L = { en: string; th: string };

const FORMAT: Record<number, { what: L; tip: L; time: L }> = {
  1: {
    what: { en: "Look at a photo, hear 4 statements, choose the one that best describes it. Statements are not printed.", th: "ดูภาพ ฟัง 4 ประโยค เลือกประโยคที่บรรยายภาพได้ดีที่สุด (ประโยคไม่พิมพ์ในข้อสอบ)" },
    tip: { en: "Preview the photo before the audio. If no people are visible, be suspicious of “is being + V3” (an action in progress).", th: "ดูภาพก่อนเสียงเริ่ม ถ้าภาพไม่มีคน ระวังตัวเลือก “is being + V3” (กำลังถูกทำ)" },
    time: { en: "~5 sec pause after each", th: "เว้นราว 5 วินาทีต่อข้อ" },
  },
  2: {
    what: { en: "Hear a question or statement and 3 responses (A–C). Choose the best response.", th: "ฟังคำถาม/ประโยค และคำตอบ 3 ตัวเลือก (A–C) เลือกคำตอบที่เหมาะสมที่สุด" },
    tip: { en: "Catch the first word (Who/When/Why…). Similar-sounding words are usually traps; indirect answers (“Let me check”) are often correct.", th: "จับคำแรก (Who/When/Why…) คำที่เสียงคล้ายมักเป็นกับดัก คำตอบอ้อม (“เดี๋ยวเช็กให้”) มักถูก" },
    time: { en: "~5 sec pause after each", th: "เว้นราว 5 วินาทีต่อข้อ" },
  },
  3: {
    what: { en: "13 conversations (2–3 speakers) × 3 questions. Some sets include a graphic or an implied-meaning question.", th: "บทสนทนา 13 ชุด (2–3 คน) ชุดละ 3 ข้อ บางชุดมีกราฟิก หรือถามความหมายแฝง" },
    tip: { en: "Read the 3 questions before each conversation starts. Answers usually come in order.", th: "อ่านคำถาม 3 ข้อก่อนบทสนทนาเริ่ม คำตอบมักมาตามลำดับ" },
    time: { en: "~8 sec per question", th: "ราว 8 วินาทีต่อข้อ" },
  },
  4: {
    what: { en: "10 short talks by one speaker (announcements, messages, ads) × 3 questions.", th: "บทพูดสั้น 10 ชุด โดยผู้พูดคนเดียว (ประกาศ ข้อความ โฆษณา) ชุดละ 3 ข้อ" },
    tip: { en: "Identify speaker/purpose early — the first sentences answer “Who” and “Why” questions.", th: "จับผู้พูดและจุดประสงค์ตั้งแต่ต้น ประโยคแรก ๆ มักตอบคำถาม Who/Why" },
    time: { en: "~8 sec per question", th: "ราว 8 วินาทีต่อข้อ" },
  },
  5: {
    what: { en: "Complete a sentence with the best word or phrase: grammar (part of speech, tense, pronoun…) and vocabulary.", th: "เติมคำในประโยค: ไวยากรณ์ (ชนิดของคำ, tense, สรรพนาม…) และคำศัพท์" },
    tip: { en: "Check the options first: same root, different endings → grammar; different words → vocabulary.", th: "ดูตัวเลือกก่อน: รากศัพท์เดียวกันต่างคำลงท้าย → ไวยากรณ์ / คำต่างกัน → คำศัพท์" },
    time: { en: "Aim ≈ 10–12 min total", th: "ตั้งเป้า ~10–12 นาที" },
  },
  6: {
    what: { en: "4 texts × 4 blanks: words/phrases plus one sentence-insertion per text.", th: "บทความ 4 ชุด ชุดละ 4 ช่อง: คำ/วลี และเติมประโยค 1 ข้อต่อชุด" },
    tip: { en: "Read around the blank — tense and connectors often depend on the previous/next sentence.", th: "อ่านรอบช่องว่าง tense และคำเชื่อมมักขึ้นกับประโยคก่อน/หลัง" },
    time: { en: "Aim ≈ 8 min total", th: "ตั้งเป้า ~8 นาที" },
  },
  7: {
    what: { en: "Single (29 Q), double and triple passages (25 Q): e-mails, ads, articles, chats, forms.", th: "บทความเดี่ยว (29 ข้อ) และบทความคู่/สามชิ้น (25 ข้อ): อีเมล โฆษณา บทความ แชต แบบฟอร์ม" },
    tip: { en: "Read the questions first, scan for keywords, and link information across documents for multi-passage sets.", th: "อ่านคำถามก่อน สแกนคีย์เวิร์ด และเชื่อมข้อมูลข้ามเอกสารในชุดหลายบทความ" },
    time: { en: "Aim ≈ 55 min total", th: "ตั้งเป้า ~55 นาที" },
  },
};

// ETS mapping of TOEIC L&R section scores to CEFR (minimum section score)
const CEFR = [
  { level: "C1", lc: 490, rc: 455 },
  { level: "B2", lc: 400, rc: 385 },
  { level: "B1", lc: 275, rc: 275 },
  { level: "A2", lc: 110, rc: 115 },
  { level: "A1", lc: 60, rc: 60 },
];

export default function Guide() {
  const { lang } = useLang();
  const p = (v: L) => v[lang];
  const [lcRaw, setLc] = useState(75);
  const [rcRaw, setRc] = useState(70);
  const lc = scaleLC(lcRaw), rc = scaleRC(rcRaw);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-6">
      <section className="rounded-[2rem] bg-gradient-to-br from-slate-900 via-indigo-950 to-brand-800 p-6 text-white shadow-glow sm:p-10">
        <p className="eyebrow !text-white/60">{lang === "en" ? "Test guide" : "คู่มือข้อสอบ"}</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">
          {lang === "en" ? "The TOEIC Listening & Reading test" : "โครงสร้างข้อสอบ TOEIC Listening & Reading"}
        </h1>
        <p className="mt-2 max-w-2xl text-white/80">
          {lang === "en"
            ? "A two-hour, paper-based test of workplace English with 200 multiple-choice questions in two timed sections."
            : "ข้อสอบภาษาอังกฤษในบริบทการทำงาน 200 ข้อแบบปรนัย ใช้เวลาราว 2 ชั่วโมง แบ่งเป็น 2 ส่วนจับเวลาแยกกัน"}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["200", lang === "en" ? "questions" : "ข้อ"],
            ["120", lang === "en" ? "minutes" : "นาที"],
            ["10–990", lang === "en" ? "total score" : "ช่วงคะแนน"],
            ["5–495", lang === "en" ? "per section" : "ต่อ section"],
          ].map(([v, k]) => (
            <div key={k} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
              <div className="text-2xl font-extrabold">{v}</div>
              <div className="text-xs text-white/70">{k}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {[
          { sec: "LC", title: "Listening", time: lang === "en" ? "≈ 45 min · 100 questions · Parts 1–4" : "≈ 45 นาที · 100 ข้อ · Part 1–4", color: "from-teal-500 to-emerald-500", note: lang === "en" ? "Audio plays once at a fixed pace; you cannot pause or replay." : "เสียงเล่นครั้งเดียวตามจังหวะ หยุดหรือย้อนฟังไม่ได้" },
          { sec: "RC", title: "Reading", time: lang === "en" ? "75 min · 100 questions · Parts 5–7" : "75 นาที · 100 ข้อ · Part 5–7", color: "from-amber-500 to-orange-500", note: lang === "en" ? "You manage your own time — leave Part 7 enough minutes." : "บริหารเวลาเอง ควรเหลือเวลาให้ Part 7 มากพอ" },
        ].map((s) => (
          <div key={s.sec} className="card overflow-hidden">
            <div className={`bg-gradient-to-r ${s.color} px-5 py-4 text-white`}>
              <div className="text-xl font-extrabold">{s.title}</div>
              <div className="text-sm text-white/85">{s.time}</div>
            </div>
            <div className="p-5 text-sm text-slate-600">{s.note}</div>
          </div>
        ))}
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="p-5 pb-2"><h2 className="text-lg font-bold">{lang === "en" ? "Part by part" : "รายละเอียดแต่ละ Part"}</h2></div>
        <div className="divide-y divide-slate-100">
          {PARTS.map((pt) => {
            const f = FORMAT[pt.part];
            return (
              <div key={pt.part} className="grid gap-3 p-5 md:grid-cols-[150px_1fr_1fr]">
                <div className="flex items-center gap-3 md:block">
                  <span className={`chip ${pt.section === "LC" ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}>{pt.section} · Part {pt.part}</span>
                  <div className="mt-1 font-bold">{pt.name}</div>
                  <div className="text-xs text-slate-500">{pt.count} {lang === "en" ? "questions" : "ข้อ"} · {p(f.time)}</div>
                </div>
                <p className="text-sm text-slate-600">{p(f.what)}</p>
                <p className="rounded-2xl bg-brand-50/60 p-3 text-sm text-slate-700"><b className="text-brand-700">Tip · </b>{p(f.tip)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-lg font-bold">{lang === "en" ? "Score converter" : "แปลงคะแนน"}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {lang === "en" ? "Number of correct answers → scaled score (same table used for your results)." : "จำนวนข้อที่ถูก → คะแนน (ตารางเดียวกับที่ใช้คิดผลสอบในเว็บนี้)"}
          </p>
          {[
            { label: "Listening", raw: lcRaw, set: setLc, val: lc, color: "accent-teal-500" },
            { label: "Reading", raw: rcRaw, set: setRc, val: rc, color: "accent-amber-500" },
          ].map((r) => (
            <div key={r.label} className="mt-5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold">{r.label}: {r.raw}/100 {lang === "en" ? "correct" : "ข้อ"}</span>
                <span className="text-xl font-extrabold">{r.val}</span>
              </div>
              <input type="range" min={0} max={100} value={r.raw} onChange={(e) => r.set(Number(e.target.value))} className={`mt-2 w-full ${r.color}`} />
            </div>
          ))}
          <div className="mt-5 rounded-2xl bg-gradient-to-r from-brand-600 to-violet-600 p-4 text-white">
            <div className="text-xs text-white/75">{lang === "en" ? "Estimated total" : "คะแนนรวมโดยประมาณ"}</div>
            <div className="text-3xl font-extrabold">{lc + rc} <span className="text-base font-semibold text-white/70">/ 990</span></div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="text-lg font-bold">{lang === "en" ? "What do the scores mean?" : "คะแนนเทียบระดับ CEFR"}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {lang === "en" ? "Minimum section scores for each CEFR level (ETS mapping)." : "คะแนนขั้นต่ำของแต่ละ section ที่เทียบกับระดับ CEFR (ตามการเทียบของ ETS)"}
          </p>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500"><th className="py-2">CEFR</th><th>Listening</th><th>Reading</th></tr>
            </thead>
            <tbody>
              {CEFR.map((c) => {
                const meets = lc >= c.lc && rc >= c.rc;
                return (
                  <tr key={c.level} className={`border-t border-slate-100 ${meets ? "font-semibold text-brand-700" : ""}`}>
                    <td className="py-2">{c.level} {meets && "✓"}</td>
                    <td>{c.lc}+</td>
                    <td>{c.rc}+</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-4 text-xs text-slate-500">
            {lang === "en" ? "✓ = level reached with the converter values on the left." : "✓ = ระดับที่ถึงตามค่าที่ตั้งในตัวแปลงคะแนน"}
          </p>
        </section>
      </div>

      <div className="mt-8 text-center">
        <Link href="/" className="btn-primary px-6 py-3">{lang === "en" ? "Start practicing →" : "เริ่มฝึกเลย →"}</Link>
      </div>
    </main>
  );
}
