"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";

export default function UserMenu() {
  const { enabled, user, status, signOut, syncNow } = useAuth();
  const { t } = useLang();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // ยังไม่ได้ตั้งค่า Supabase ก็ยังแสดงปุ่ม Sign in — หน้า /login จะบอกว่ายังไม่ได้เปิดระบบบัญชี
  if (enabled && status === "loading") return null;

  if (!user) {
    if (path === "/login" || path === "/signup") return null;
    const next = path && path !== "/" ? `?next=${encodeURIComponent(path)}` : "";
    return (
      <Link href={`/login${next}`} className="btn-primary shrink-0 px-3 py-1.5 text-xs">
        {t("auth.signIn")}
      </Link>
    );
  }

  const dot = status === "synced" ? "bg-emerald-500" : status === "syncing" ? "bg-amber-400 animate-pulse" : "bg-slate-400";
  const label = status === "synced" ? t("sync.synced") : status === "syncing" ? t("sync.syncing") : t("sync.offline");

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-600 text-sm font-bold uppercase text-white"
        aria-label="Account"
        aria-expanded={open}
      >
        {user.email.charAt(0) || "U"}
        <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white ${dot}`} />
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-64 p-3 text-sm">
          <div className="truncate px-2 font-semibold" title={user.email}>
            {user.email}
          </div>
          <div className="mt-1 flex items-center gap-2 px-2 text-xs text-ink-soft">
            <span className={`h-2 w-2 rounded-full ${dot}`} />
            {label}
          </div>
          <div className="my-2 border-t border-slate-900/5" />
          <button
            onClick={() => void syncNow()}
            disabled={status === "syncing"}
            className="w-full rounded-xl px-2 py-2 text-left hover:bg-slate-50 disabled:opacity-50"
          >
            {t("sync.now")}
          </button>
          <button
            onClick={async () => {
              setOpen(false);
              await signOut();
              router.push("/");
            }}
            className="w-full rounded-xl px-2 py-2 text-left text-red-600 hover:bg-red-50"
          >
            {t("auth.signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
