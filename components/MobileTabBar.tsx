"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang, type DictKey } from "@/lib/i18n";
import { Badge, useQuestBadge } from "./LevelChip";

/**
 * แถบเมนูด้านล่างบนมือถือ/แท็บเล็ต (แบบแอปเกม)
 * ข้อสอบ · คำศัพท์ · [ภารกิจ ปุ่มกลางเด่น] · สถิติ · เพิ่มเติม (☰ → ข้อที่ผิด, คู่มือ)
 */
const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M4 5a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2V5Zm0 14a2 2 0 0 1 2-2h12" />,
  vocab: <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h6M9 12h6M9 16h3" />,
  guide: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v.01M12 13a2 2 0 1 0-2-2" />,
  stats: <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />,
  mistakes: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3-12 6 6m0-6-6 6" />,
  quests: <path d="M8 21h8m-4-4v4m-5-17h10v5a5 5 0 0 1-10 0V4Zm10 2h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />,
  more: <path d="M4 7h16M4 12h16M4 17h16" />,
};

export type NavItem = { href: string; key: DictKey; icon: string };
export const NAV_ITEMS: NavItem[] = [
  { href: "/", key: "nav.home", icon: "home" },
  { href: "/vocab", key: "nav.vocab", icon: "vocab" },
  { href: "/quests", key: "nav.quests", icon: "quests" },
  { href: "/dashboard", key: "nav.stats", icon: "stats" },
  { href: "/mistakes", key: "nav.mistakes", icon: "mistakes" },
  { href: "/guide", key: "nav.guide", icon: "guide" },
];
const MORE = NAV_ITEMS.filter((i) => i.href === "/mistakes" || i.href === "/guide");

export const isActive = (path: string | null, href: string) =>
  href === "/" ? path === "/" || !!path?.startsWith("/book") : !!path?.startsWith(href);

/** หน้าที่ต้องการพื้นที่เต็มจอ (ทำข้อสอบ / ฝึกการ์ด / เกม) */
export const isFocusPage = (path: string | null) =>
  !!path && (path.startsWith("/test/") || /^\/vocab\/(study|match|type|cloze|triple)/.test(path));

export function NavIcon({ name, className = "h-6 w-6", bold = false }: { name: string; className?: string; bold?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} ${bold ? "stroke-[2.2]" : "stroke-[1.8]"}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}

export default function MobileTabBar() {
  const path = usePathname();
  const { t } = useLang();
  const badge = useQuestBadge();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  if (isFocusPage(path)) return null;

  const tab = (it: NavItem) => {
    const on = isActive(path, it.href);
    return (
      <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${on ? "text-brand-600" : "text-slate-500"}`}>
        <NavIcon name={it.icon} bold={on} />
        <span className="max-w-full truncate px-0.5">{t(it.key)}</span>
      </Link>
    );
  };
  const questOn = isActive(path, "/quests");
  const moreOn = MORE.some((i) => isActive(path, i.href));

  return (
    <>
      {/* กันเนื้อหาท้ายหน้าถูกแถบบัง */}
      <div className="h-20 lg:hidden" aria-hidden />

      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" />
          <div
            className="absolute inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] mx-auto max-w-md rounded-3xl bg-white p-2 shadow-2xl ring-1 ring-slate-900/5"
            style={{ animation: "pop .18s ease-out" }}
            onClick={(e) => e.stopPropagation()}
          >
            {MORE.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 font-semibold ${isActive(path, it.href) ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-50"}`}
              >
                <NavIcon name={it.icon} className="h-5 w-5" />
                {t(it.key)}
              </Link>
            ))}
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-900/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {tab(NAV_ITEMS[0])}
          {tab(NAV_ITEMS[1])}
          {/* ปุ่มกลาง: ภารกิจ */}
          <Link href="/quests" className="relative flex flex-col items-center pb-2 text-[10.5px] font-bold" aria-label={t("nav.quests")}>
            <span
              className={`-mt-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/30 ring-4 ring-white transition ${
                questOn ? "scale-105" : ""
              }`}
            >
              <NavIcon name="quests" className={`h-7 w-7 ${badge ? "anim-wiggle" : ""}`} bold />
            </span>
            <Badge n={badge} className="absolute right-[18%] top-[-14px]" />
            <span className={`mt-0.5 ${questOn ? "text-orange-600" : "text-slate-600"}`}>{t("nav.quests")}</span>
          </Link>
          {tab(NAV_ITEMS[3])}
          <button
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${more || moreOn ? "text-brand-600" : "text-slate-500"}`}
          >
            <NavIcon name="more" bold={more || moreOn} />
            <span>{t("nav.more")}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
