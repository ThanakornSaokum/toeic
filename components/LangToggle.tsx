"use client";
import { useLang } from "@/lib/i18n";

export default function LangToggle({ compact }: { compact?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`flex shrink-0 rounded-full bg-slate-100 p-0.5 text-xs font-bold ${compact ? "" : "ring-1 ring-slate-900/5"}`} role="group" aria-label="Language">
      {(["en", "th"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`rounded-full px-2.5 py-1 transition ${lang === l ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}
          aria-pressed={lang === l}
        >
          {l === "en" ? "EN" : "ไทย"}
        </button>
      ))}
    </div>
  );
}
