"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang, type DictKey } from "@/lib/i18n";

/** แถบเมนูด้านล่างบนมือถือ (แบบแอป) — กดถึงง่ายด้วยนิ้วโป้ง และไม่ล้นจอเหมือนเมนูแนวนอนเดิม */
const ICONS: Record<string, React.ReactNode> = {
  home: <path d="M4 5a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2V5Zm0 14a2 2 0 0 1 2-2h12" />,
  vocab: <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h6M9 12h6M9 16h3" />,
  guide: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v.01M12 13a2 2 0 1 0-2-2" />,
  stats: <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />,
  mistakes: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3-12 6 6m0-6-6 6" />,
};

export const NAV_ITEMS: { href: string; key: DictKey; icon: string }[] = [
  { href: "/", key: "nav.home", icon: "home" },
  { href: "/vocab", key: "nav.vocab", icon: "vocab" },
  { href: "/dashboard", key: "nav.stats", icon: "stats" },
  { href: "/mistakes", key: "nav.mistakes", icon: "mistakes" },
  { href: "/guide", key: "nav.guide", icon: "guide" },
];

export const isActive = (path: string | null, href: string) =>
  href === "/" ? path === "/" || !!path?.startsWith("/book") : !!path?.startsWith(href);

/** หน้าที่ต้องการพื้นที่เต็มจอ (ทำข้อสอบ / ฝึกการ์ด / เกม) */
export const isFocusPage = (path: string | null) =>
  !!path && (path.startsWith("/test/") || path.startsWith("/vocab/study") || path.startsWith("/vocab/match"));

export default function MobileTabBar() {
  const path = usePathname();
  const { t } = useLang();
  if (isFocusPage(path)) return null;
  return (
    <>
      {/* กันเนื้อหาท้ายหน้าถูกแถบบัง */}
      <div className="h-20 md:hidden" aria-hidden />
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-900/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.map((it) => {
            const on = isActive(path, it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${on ? "text-brand-600" : "text-slate-500"}`}
              >
                <svg viewBox="0 0 24 24" className={`h-6 w-6 ${on ? "stroke-[2.2]" : "stroke-[1.8]"}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                  {ICONS[it.icon]}
                </svg>
                <span className="max-w-full truncate px-0.5">{t(it.key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
