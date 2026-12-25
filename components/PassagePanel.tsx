"use client";
import { useState } from "react";
import type { Group } from "@/lib/types";
import { useLang } from "@/lib/i18n";
import RichText from "./RichText";

/** เอกสาร Part 7 ที่มีทั้งข้อความ (OCR) และภาพสแกนต้นฉบับ — สลับดูได้ */
export default function PassagePanel({ group, evidence }: { group: Group; evidence?: string[] }) {
  const { t } = useLang();
  const [scan, setScan] = useState(!!group.scanFirst);
  const tab = (on: boolean) =>
    `flex-1 rounded-xl px-3 py-2 text-sm font-bold transition ${on ? "bg-white text-brand-700 shadow-sm ring-1 ring-black/5" : "text-slate-500"}`;
  return (
    <div>
      <div className="mb-2 flex gap-1 rounded-2xl bg-slate-100 p-1" role="group">
        <button type="button" aria-pressed={!scan} onClick={() => setScan(false)} className={tab(!scan)}>
          📄 {t("run.docText")}
        </button>
        <button type="button" aria-pressed={scan} onClick={() => setScan(true)} className={tab(scan)}>
          🖼 {t("run.docScan")}
        </button>
      </div>
      {scan ? (
        <div className="space-y-3">
          {group.scans!.map((s, i) => (
            // จอแคบ: ภาพกว้างอย่างน้อย 620px แล้วเลื่อนซ้าย-ขวาได้ ตัวหนังสือจะไม่เล็กเกินอ่าน
            <div key={s.src} className="overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
              <a href={s.src} target="_blank" rel="noreferrer" className="block w-full min-w-[620px] lg:min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.src} width={s.w} height={s.h} alt={`${group.title ?? "Passage"} ${i + 1}`} className="h-auto w-full" />
              </a>
            </div>
          ))}
          <p className="text-center text-xs text-slate-500">{t("run.docZoom")}</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-4 text-[15px] ring-1 ring-black/5">
          <RichText text={group.passage!} evidence={evidence} />
          <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">{t("run.docOcr")}</p>
        </div>
      )}
    </div>
  );
}
