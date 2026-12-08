"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavBar() {
  const path = usePathname();
  if (path?.startsWith("/test/")) return null; // หน้าทำข้อสอบมี header ของตัวเอง
  const item = (href: string, label: string) => (
    <Link
      href={href}
      className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-semibold sm:px-3 ${
        path === href ? "bg-brand-50 text-brand-600" : "text-ink-soft hover:bg-gray-100"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2.5">
        <Link href="/" className="mr-auto flex items-center gap-2 font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-sm text-white">T</span>
          <span className="hidden sm:inline">TOEIC Practice</span><span className="sm:hidden">TOEIC</span>
        </Link>
        {item("/", "ข้อสอบ")}
        {item("/dashboard", "สถิติ")}
        {item("/mistakes", "ข้อที่ผิด")}
      </div>
    </header>
  );
}
