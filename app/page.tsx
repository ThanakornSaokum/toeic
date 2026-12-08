import Link from "next/link";
import tests from "@/lib/tests.json";
import type { TestMeta } from "@/lib/types";
import { PARTS } from "@/lib/toeic";
import LastScore from "@/components/LastScore";

export default function Home() {
  const list = tests as TestMeta[];
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <section className="mb-6 rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-6 text-white shadow-lg">
        <h1 className="text-2xl font-bold sm:text-3xl">ฝึกทำข้อสอบ TOEIC</h1>
        <p className="mt-1 text-white/85">
          ชุดเขียวฟ้า · Listening & Reading · เฉลยละเอียดภาษาไทยทุกข้อ พร้อมคำอธิบายไวยากรณ์
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="chip bg-white/15">Full Test 200 ข้อ / 120 นาที</span>
          <span className="chip bg-white/15">ฝึกแยก Part 1–7</span>
          <span className="chip bg-white/15">บันทึกสถิติในเครื่อง</span>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {list.map((t) => (
          <div key={t.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t.title}</h2>
                <p className="text-sm text-ink-soft">
                  {t.hasListening && t.hasReading
                    ? "Listening 100 + Reading 100 ข้อ"
                    : t.hasListening
                      ? "Listening 100 ข้อ (เล่ม RC ไม่มีชุดนี้)"
                      : "Reading 100 ข้อ"}
                </p>
              </div>
              <LastScore testId={t.id} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {t.hasListening && t.hasReading && (
                <Link href={`/test/${t.id}?mode=full`} className="btn-primary sm:col-span-3">
                  ▶ Full Simulation · 120 นาที
                </Link>
              )}
              {t.hasListening && (
                <Link href={`/test/${t.id}?mode=lc`} className="btn-lc">
                  🎧 Listening · 45 นาที
                </Link>
              )}
              {t.hasReading && (
                <Link href={`/test/${t.id}?mode=rc`} className="btn-rc">
                  📖 Reading · 75 นาที
                </Link>
              )}
            </div>

            <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
              ฝึกราย Part (ไม่จับเวลา)
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {PARTS.filter((p) => t.parts.includes(p.part)).map((p) => (
                <Link
                  key={p.part}
                  href={`/test/${t.id}?mode=part&part=${p.part}`}
                  title={`${p.name} (${p.count} ข้อ)`}
                  className={`rounded-xl px-2 py-2 text-center text-sm font-semibold ring-1 transition hover:-translate-y-0.5 ${
                    p.section === "LC"
                      ? "bg-lc-50 text-lc-600 ring-lc-500/20"
                      : "bg-rc-50 text-rc-600 ring-rc-500/20"
                  }`}
                >
                  P{p.part}
                  <span className="block text-[10px] font-normal opacity-80">{p.th}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      <section className="card mt-6 p-5 text-sm text-ink-soft">
        <h3 className="mb-2 font-bold text-ink">วิธีใช้</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Full Simulation</b> — จับเวลาจริง กดปุ่ม “เริ่มเล่นเสียง” แล้วเสียงจะเล่นต่อเนื่องทั้ง Part 1–4
            เหมือนห้องสอบ (ทำ Reading ได้ทันทีที่เสียงจบหรือกดข้ามไป)
          </li>
          <li>
            <b>ฝึกราย Part</b> — เล่นเสียงรายข้อ/รายชุดคำถาม ปรับความเร็วและเลื่อนเวลาได้
          </li>
          <li>ส่งคำตอบแล้วดูเฉลย: คำตอบที่เลือก vs ที่ถูก, Script พร้อมไฮไลต์, เหตุผลทุกตัวเลือก, ไวยากรณ์ + ประโยคตัวอย่าง</li>
          <li>ทำข้อสอบค้างไว้ได้ ระบบบันทึกคำตอบอัตโนมัติ (เก็บในเบราว์เซอร์เครื่องนี้)</li>
        </ul>
      </section>
    </main>
  );
}
