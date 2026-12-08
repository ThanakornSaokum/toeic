"use client";
import { useSyncExternalStore } from "react";
import type { Attempt, Choice, Mode, PartNo } from "./types";

/**
 * ชั้นจัดเก็บข้อมูล (local-first)
 *
 * - อ่าน/เขียนแบบ synchronous จาก localStorage เสมอ → UI เร็ว ใช้ได้แม้ offline
 * - แยก "scope" ตามผู้ใช้:
 *     guest            → toeic.attempts.v1, toeic.draft.v1.<key>   (คีย์เดิม รองรับข้อมูลเก่า)
 *     ผู้ใช้ที่ login แล้ว → toeic.u.<uid>.attempts, toeic.u.<uid>.draft.<key>
 * - เมื่อ login การเปลี่ยนแปลงทุกครั้งจะถูกใส่ "outbox" แล้ว lib/sync.ts ส่งขึ้น Supabase
 * - เมื่อ guest login ครั้งแรก ข้อมูล guest ในเครื่องจะถูกย้ายเข้าบัญชี (และอัปโหลด) อัตโนมัติ
 */
export interface StorageAdapter {
  listAttempts(): Attempt[];
  getAttempt(id: string): Attempt | undefined;
  saveAttempt(a: Attempt): void;
  deleteAttempt(id: string): void;
  clearAll(): void;
  saveDraft(key: string, d: Draft): void;
  getDraft(key: string): Draft | undefined;
  clearDraft(key: string): void;
}

export interface Draft {
  testId: string;
  mode: Mode;
  part?: PartNo;
  startedAt: number;
  answers: Record<number, Choice | null>;
  screen: number;
  elapsedSec: number;
  flagged: number[];
}

/** งานที่รอส่งขึ้น server (n = ลำดับ ใช้ ack ให้ตรงตัว) */
export type Op =
  | { n: number; t: "putA"; id: string }
  | { n: number; t: "delA"; id: string }
  | { n: number; t: "putD"; key: string }
  | { n: number; t: "delD"; key: string }
  | { n: number; t: "clear" };
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type OpInput = DistOmit<Op, "n">;

const G_ATTEMPTS = "toeic.attempts.v1";
const G_DRAFT = "toeic.draft.v1.";
const userPrefix = (uid: string) => `toeic.u.${uid}.`;

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function safeSet(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage full / private mode */
  }
}
function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
function keysWithPrefix(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}
/** migrate รุ่นเก่าที่ testId เป็นตัวเลข (ชุดเขียวฟ้า) → "gb1" */
const normalize = (a: Attempt): Attempt =>
  typeof a.testId === "number" ? { ...a, testId: `gb${a.testId}` } : a;

class LocalFirstStorage implements StorageAdapter {
  private uid: string | null = null;
  private listeners = new Set<() => void>();
  private version = 0;
  /** ถูกเรียกเมื่อมีงานใหม่ใน outbox (lib/auth.tsx ใช้ตั้งเวลา sync) */
  onOutbox: (() => void) | null = null;

  // ---------- keys ตาม scope ----------
  private get kAttempts() {
    return this.uid ? userPrefix(this.uid) + "attempts" : G_ATTEMPTS;
  }
  private get kDraft() {
    return this.uid ? userPrefix(this.uid) + "draft." : G_DRAFT;
  }
  private get kOutbox() {
    return this.uid ? userPrefix(this.uid) + "outbox" : null;
  }

  // ---------- subscribe (ให้หน้าเว็บ re-render หลัง sync) ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  // ---------- scope ----------
  get userId() {
    return this.uid;
  }

  /** สลับไปใช้ข้อมูลของผู้ใช้ (null = guest). ถ้ามีข้อมูล guest ค้างอยู่ จะย้ายเข้าบัญชีนี้ */
  setUser(uid: string | null) {
    if (uid === this.uid) return;
    this.uid = uid;
    if (uid) this.adoptGuestData();
    this.emit();
  }

  private adoptGuestData() {
    const guest = safeGet<Attempt[]>(G_ATTEMPTS, []).map(normalize);
    const guestDraftKeys = keysWithPrefix(G_DRAFT);
    if (guest.length === 0 && guestDraftKeys.length === 0) return;

    const mine = new Map(this.readAttempts().map((a) => [a.id, a]));
    for (const a of guest) {
      if (!mine.has(a.id)) {
        mine.set(a.id, a);
        this.enqueue({ t: "putA", id: a.id });
      }
    }
    this.writeAttempts([...mine.values()]);
    safeRemove(G_ATTEMPTS);

    for (const gk of guestDraftKeys) {
      const key = gk.slice(G_DRAFT.length);
      const d = safeGet<Draft | undefined>(gk, undefined);
      if (d && !this.getDraft(key)) {
        safeSet(this.kDraft + key, d);
        this.enqueue({ t: "putD", key });
      }
      safeRemove(gk);
    }
  }

  /** ลบแคชของผู้ใช้ออกจากเครื่อง (ใช้ตอน logout เมื่อ sync ครบแล้ว) */
  purgeUser(uid: string) {
    keysWithPrefix(userPrefix(uid)).forEach(safeRemove);
  }

  // ---------- attempts ----------
  private readAttempts(): Attempt[] {
    return safeGet<Attempt[]>(this.kAttempts, []).map(normalize);
  }
  private writeAttempts(list: Attempt[]) {
    safeSet(this.kAttempts, list);
  }

  listAttempts() {
    return this.readAttempts().sort((a, b) => b.finishedAt - a.finishedAt);
  }
  getAttempt(id: string) {
    return this.readAttempts().find((a) => a.id === id);
  }
  saveAttempt(a: Attempt) {
    this.writeAttempts([...this.readAttempts().filter((x) => x.id !== a.id), a]);
    this.enqueue({ t: "putA", id: a.id });
    this.emit();
  }
  deleteAttempt(id: string) {
    this.writeAttempts(this.readAttempts().filter((x) => x.id !== id));
    this.enqueue({ t: "delA", id });
    this.emit();
  }
  clearAll() {
    safeRemove(this.kAttempts);
    keysWithPrefix(this.kDraft).forEach(safeRemove);
    this.enqueue({ t: "clear" });
    this.emit();
  }

  // ---------- drafts ----------
  saveDraft(key: string, d: Draft) {
    safeSet(this.kDraft + key, d);
    this.enqueue({ t: "putD", key });
  }
  getDraft(key: string) {
    return safeGet<Draft | undefined>(this.kDraft + key, undefined);
  }
  clearDraft(key: string) {
    safeRemove(this.kDraft + key);
    this.enqueue({ t: "delD", key });
  }
  listDraftKeys(): string[] {
    const p = this.kDraft;
    return keysWithPrefix(p).map((k) => k.slice(p.length));
  }

  // ---------- outbox (ใช้โดย lib/sync.ts) ----------
  outbox(): Op[] {
    return this.kOutbox ? safeGet<Op[]>(this.kOutbox, []) : [];
  }
  private enqueue(op: OpInput) {
    const k = this.kOutbox;
    if (!k) return; // guest: ไม่ต้อง sync
    const same = (o: Op) =>
      op.t === "clear" ||
      (("id" in op && "id" in o && o.id === op.id) || ("key" in op && "key" in o && o.key === op.key));
    const list = this.outbox().filter((o) => !same(o));
    const n = Math.max(0, ...list.map((o) => o.n), safeGet<number>(k + ".n", 0)) + 1;
    safeSet(k + ".n", n);
    list.push({ ...op, n } as Op);
    safeSet(k, list);
    this.onOutbox?.();
  }
  ack(n: number) {
    const k = this.kOutbox;
    if (k) safeSet(k, this.outbox().filter((o) => o.n !== n));
  }

  /** แทนที่แคชด้วยข้อมูลจาก server แต่เก็บรายการที่ยังรอส่ง (outbox) ไว้ */
  replaceFromServer(attempts: Attempt[], drafts: Record<string, Draft>) {
    const ops = this.outbox();
    if (ops.some((o) => o.t === "clear")) return; // ยังล้างข้อมูลบน server ไม่สำเร็จ
    const putA = new Set(ops.flatMap((o) => (o.t === "putA" ? [o.id] : [])));
    const delA = new Set(ops.flatMap((o) => (o.t === "delA" ? [o.id] : [])));
    const pendD = new Set(ops.flatMap((o) => (o.t === "putD" || o.t === "delD" ? [o.key] : [])));

    const local = this.readAttempts();
    const merged = new Map<string, Attempt>();
    for (const a of attempts) if (!delA.has(a.id)) merged.set(a.id, normalize(a));
    for (const a of local) if (putA.has(a.id)) merged.set(a.id, a);
    this.writeAttempts([...merged.values()]);

    for (const key of this.listDraftKeys()) if (!pendD.has(key) && !(key in drafts)) safeRemove(this.kDraft + key);
    for (const [key, d] of Object.entries(drafts)) if (!pendD.has(key)) safeSet(this.kDraft + key, d);
    this.emit();
  }
}

export const storage = new LocalFirstStorage();

/** ค่าเปลี่ยนทุกครั้งที่ข้อมูลเปลี่ยน (เช่นหลัง sync) — ใส่ไว้ใน deps ของ useEffect เพื่ออ่านใหม่ */
export function useStorageVersion() {
  return useSyncExternalStore(storage.subscribe, storage.getVersion, () => 0);
}

export const draftKey = (testId: string, mode: Mode, part?: number) =>
  `${testId}-${mode}${part ? "-" + part : ""}`;

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
