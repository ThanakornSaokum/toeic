"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import LangToggle from "./LangToggle";
import UserMenu from "./UserMenu";

export default function NavBar() {
  const path = usePathname();
  const { t } = useLang();
  if (path?.startsWith("/test/")) return null;
  const item = (href: string, label: string) => {
    const active = href === "/" ? path === "/" || path?.startsWith("/book") : path?.startsWith(href);
    return (
      <Link
        href={href}
        className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 sm:text-sm transition ${
          active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        {label}
      </Link>
    );
  };
  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/5 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
        <Link href="/" className="mr-auto flex items-center gap-2 font-extrabold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-sm text-white shadow-glow">
            T
          </span>
          <span className="hidden sm:inline">TOEIC<span className="text-brand-600"> Practice</span></span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {item("/", t("nav.home"))}
          {item("/vocab", t("nav.vocab"))}
          {item("/guide", t("nav.guide"))}
          {item("/dashboard", t("nav.stats"))}
          {item("/mistakes", t("nav.mistakes"))}
        </nav>
        <LangToggle />
        <UserMenu />
      </div>
      <nav className="flex items-center justify-around gap-0.5 overflow-x-auto border-t border-slate-900/5 px-2 py-1.5 md:hidden">
        {item("/", t("nav.home"))}
        {item("/vocab", t("nav.vocab"))}
        {item("/guide", t("nav.guide"))}
        {item("/dashboard", t("nav.stats"))}
        {item("/mistakes", t("nav.mistakes"))}
      </nav>
    </header>
  );
}
