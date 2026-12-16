"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import LangToggle from "./LangToggle";
import UserMenu from "./UserMenu";
import StreakChip from "./StreakChip";
import LevelChip, { Badge, useQuestBadge } from "./LevelChip";
import { NAV_ITEMS, isActive, isFocusPage } from "./MobileTabBar";

export default function NavBar() {
  const path = usePathname();
  const { t } = useLang();
  const focus = isFocusPage(path);
  const badge = useQuestBadge();
  if (path?.startsWith("/test/")) return null;
  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/5 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
        <Link href="/" className="mr-auto flex items-center gap-2 font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-sm text-white shadow-glow">
            T
          </span>
          <span className="hidden sm:inline">TOEIC<span className="text-brand-600"> Practice</span></span>
        </Link>
        {/* เมนูแนวนอนเฉพาะจอกว้าง (lg+) — มือถือใช้ MobileTabBar ด้านล่าง */}
        {!focus && (
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className={`relative whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                  isActive(path, it.href) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {it.href === "/quests" && "🏆 "}
                {t(it.key)}
                {it.href === "/quests" && <Badge n={badge} className="absolute -right-1 -top-1" />}
              </Link>
            ))}
          </nav>
        )}
        <LevelChip />
        <StreakChip />
        <LangToggle />
        <UserMenu />
      </div>
    </header>
  );
}
