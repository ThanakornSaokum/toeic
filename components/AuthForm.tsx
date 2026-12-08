"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";

/** ป้องกัน open redirect: ยอมเฉพาะ path ภายในเว็บ */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export default function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const { t } = useLang();
  const { enabled, user, hydrated, signIn, signUp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // login สำเร็จ (และ sync รอบแรกเสร็จ) → ไปหน้าถัดไป
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (submitted && user && hydrated) router.replace(next);
  }, [submitted, user, hydrated, next, router]);

  const isUp = mode === "signup";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) return setError(t("auth.pwShort"));
    if (isUp && password !== password2) return setError(t("auth.pwMismatch"));
    setBusy(true);
    const r = isUp ? await signUp(email.trim(), password) : await signIn(email.trim(), password);
    setBusy(false);
    if (r.error) return setError(r.error);
    if ("needsConfirm" in r && r.needsConfirm) return setSent(true);
    setSubmitted(true);
  };

  const input =
    "w-full rounded-2xl bg-white px-4 py-2.5 text-sm ring-1 ring-slate-900/10 outline-none transition focus:ring-2 focus:ring-brand-500";

  let body: React.ReactNode;
  if (!enabled) {
    body = <p className="text-sm text-ink-soft">{t("auth.disabled")}</p>;
  } else if (user && !submitted) {
    body = (
      <div className="space-y-4 text-sm">
        <p>
          {t("auth.already")} <b>{user.email}</b>
        </p>
        <Link href="/dashboard" className="btn-primary w-full">
          {t("auth.toDash")}
        </Link>
      </div>
    );
  } else if (sent) {
    body = <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{t("auth.checkEmail")}</p>;
  } else {
    body = (
      <form onSubmit={onSubmit} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t("auth.email")}</span>
          <input
            className={input}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">{t("auth.password")}</span>
          <input
            className={input}
            type="password"
            autoComplete={isUp ? "new-password" : "current-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {isUp && (
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">{t("auth.password2")}</span>
            <input
              className={input}
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
            />
          </label>
        )}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy || submitted}>
          {busy || submitted ? t("auth.wait") : isUp ? t("auth.signUp") : t("auth.signIn")}
        </button>
        <p className="text-xs text-ink-soft">{t("auth.guestNote")}</p>
      </form>
    );
  }

  const q = params.get("next") ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-10">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold">{isUp ? t("auth.signUpTitle") : t("auth.signInTitle")}</h1>
        <p className="mb-6 mt-1 text-sm text-ink-soft">{t("auth.sub")}</p>
        {body}
      </div>
      {enabled && !user && (
        <p className="mt-4 text-center text-sm text-ink-soft">
          {isUp ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
          <Link href={(isUp ? "/login" : "/signup") + q} className="font-semibold text-brand-600 underline">
            {isUp ? t("auth.signIn") : t("auth.signUp")}
          </Link>
        </p>
      )}
    </main>
  );
}
