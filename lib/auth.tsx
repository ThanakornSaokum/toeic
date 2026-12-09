"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { authEnabled, getSupabase } from "./supabase";
import { storage } from "./storage";
import { flushOutbox, pullAll } from "./sync";
import { vocab } from "./vocabStore";

export type SyncStatus = "loading" | "guest" | "syncing" | "synced" | "offline";

export interface AuthUser {
  id: string;
  email: string;
}

interface AuthCtx {
  /** ตั้งค่า Supabase แล้วหรือยัง */
  enabled: boolean;
  user: AuthUser | null;
  status: SyncStatus;
  /** true หลังจากรู้สถานะ login และ sync รอบแรกจบแล้ว (สำเร็จหรือไม่ก็ตาม) */
  hydrated: boolean;
  signIn(email: string, password: string): Promise<{ error?: string }>;
  signUp(email: string, password: string): Promise<{ error?: string; needsConfirm?: boolean }>;
  signOut(): Promise<void>;
  syncNow(): Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

const PUSH_DEBOUNCE_MS = 1500;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<SyncStatus>("loading");
  const [hydrated, setHydrated] = useState(false);
  const busy = useRef<Promise<void> | null>(null);
  /** มีคำขอ sync เข้ามาระหว่างที่กำลัง sync อยู่ (null = ไม่มี, true = ต้อง pull ด้วย) */
  const again = useRef<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** push outbox แล้ว pull (ถ้า pull=true). กันรันซ้อน */
  const sync = useCallback(async (pull: boolean) => {
    const sb = getSupabase();
    const uid = storage.userId;
    if (!sb || !uid) return;
    if (busy.current) {
      again.current = Boolean(again.current) || pull;
      return busy.current;
    }
    const run = async () => {
      if (pull) setStatus("syncing");
      let ok = await flushOutbox(sb, uid);
      if (ok) ok = await vocab.flush(sb, uid).catch(() => false);
      if (ok && pull) ok = await pullAll(sb, uid);
      if (ok && pull) ok = await vocab.pull(sb, uid).catch(() => false);
      if (storage.userId === uid) setStatus(ok ? "synced" : "offline");
    };
    busy.current = run().finally(() => {
      busy.current = null;
      if (again.current !== null) {
        const p = again.current;
        again.current = null;
        void sync(p);
      }
    });
    return busy.current;
  }, []);

  const applySession = useCallback(
    async (session: Session | null) => {
      const u = session?.user;
      const uid = u?.id ?? null;
      if (uid !== storage.userId) {
        storage.setUser(uid); // ถ้ามีข้อมูล guest จะย้ายเข้าบัญชีนี้
        vocab.adoptGuest();
        setUser(u ? { id: u.id, email: u.email ?? "" } : null);
        if (uid) await sync(true);
        else setStatus("guest");
      } else if (!uid) {
        setStatus("guest"); // เปิดเว็บมาแบบยังไม่ login
      } else {
        await busy.current; // อีเวนต์ซ้ำของผู้ใช้เดิมระหว่าง sync รอบแรก
      }
      setHydrated(true);
    },
    [sync],
  );

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      storage.setUser(null);
      setStatus("guest");
      setHydrated(true);
      return;
    }
    // onAuthStateChange ส่ง INITIAL_SESSION ให้ทันทีตอนเริ่ม (ไม่ต้องเรียก getSession แยก)
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      // ห้าม await คำสั่ง supabase ใน callback นี้โดยตรง (อาจ deadlock) → เลื่อนไป tick ถัดไป
      setTimeout(() => void applySession(session), 0);
    });

    // มีการบันทึกใหม่ → รอสักครู่แล้ว push
    storage.onOutbox = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void sync(false), PUSH_DEBOUNCE_MS);
    };
    // กลับมาออนไลน์ / กลับมาที่แท็บ → sync เต็มรอบ (ดึงข้อมูลจากเครื่องอื่นด้วย)
    const onOnline = () => void sync(true);
    const onVisible = () => document.visibilityState === "visible" && void sync(true);
    const onHide = () => document.visibilityState === "hidden" && void sync(false);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      sub.subscription.unsubscribe();
      storage.onOutbox = null;
      clearTimeout(timer.current);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [applySession, sync]);

  const signIn = useCallback(async (email: string, password: string) => {
    const sb = getSupabase();
    if (!sb) return { error: "Auth is not configured" };
    const { error } = await sb.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const sb = getSupabase();
    if (!sb) return { error: "Auth is not configured" };
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) return { error: error.message };
    // เปิด "Confirm email" ไว้ใน Supabase → ยังไม่มี session จนกว่าจะกดลิงก์ในอีเมล
    return { needsConfirm: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    const sb = getSupabase();
    const uid = storage.userId;
    if (!sb || !uid) return;
    clearTimeout(timer.current);
    await busy.current;
    const flushed =
      (await flushOutbox(sb, uid).catch(() => false)) && (await vocab.flush(sb, uid).catch(() => false)) && !vocab.hasDirty();
    await sb.auth.signOut();
    storage.setUser(null);
    // sync ครบแล้ว → ลบแคชออกจากเครื่อง (เครื่องสาธารณะจะไม่เหลือข้อมูล)
    // ถ้ายังส่งไม่ครบ (offline) เก็บไว้ก่อน แล้วจะส่งเมื่อ login ครั้งหน้า
    if (flushed) storage.purgeUser(uid);
    setUser(null);
    setStatus("guest");
  }, []);

  const syncNow = useCallback(() => sync(true), [sync]);

  return (
    <Ctx.Provider value={{ enabled: authEnabled, user, status, hydrated, signIn, signUp, signOut, syncNow }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside <AuthProvider>");
  return c;
}
