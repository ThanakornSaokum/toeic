"use client";
import type { Attempt, Choice, Mode, PartNo } from "./types";

/**
 * ชั้นจัดเก็บข้อมูล — ตอนนี้ใช้ localStorage
 * หากต้องการต่อ Database ในอนาคต ให้เขียนคลาสใหม่ที่ implement StorageAdapter
 * (เช่นเรียก API route /api/attempts) แล้วเปลี่ยน `storage` ด้านล่าง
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
  testId: number;
  mode: Mode;
  part?: PartNo;
  startedAt: number;
  answers: Record<number, Choice | null>;
  screen: number;
  elapsedSec: number;
  flagged: number[];
}

const K_ATTEMPTS = "toeic.attempts.v1";
const K_DRAFT = "toeic.draft.v1.";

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

class LocalStorageAdapter implements StorageAdapter {
  listAttempts() {
    return safeGet<Attempt[]>(K_ATTEMPTS, []).sort((a, b) => b.finishedAt - a.finishedAt);
  }
  getAttempt(id: string) {
    return this.listAttempts().find((a) => a.id === id);
  }
  saveAttempt(a: Attempt) {
    const all = safeGet<Attempt[]>(K_ATTEMPTS, []).filter((x) => x.id !== a.id);
    all.push(a);
    safeSet(K_ATTEMPTS, all);
  }
  deleteAttempt(id: string) {
    safeSet(K_ATTEMPTS, safeGet<Attempt[]>(K_ATTEMPTS, []).filter((x) => x.id !== id));
  }
  clearAll() {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("toeic."))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
  }
  saveDraft(key: string, d: Draft) {
    safeSet(K_DRAFT + key, d);
  }
  getDraft(key: string) {
    return safeGet<Draft | undefined>(K_DRAFT + key, undefined);
  }
  clearDraft(key: string) {
    try {
      localStorage.removeItem(K_DRAFT + key);
    } catch {}
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();

export const draftKey = (testId: number, mode: Mode, part?: number) =>
  `${testId}-${mode}${part ? "-" + part : ""}`;

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
