"use client";
import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { storage } from "./storage";
import { type Card, type Rating, XP_FOR, levelOf, schedule, type Level, newCard } from "./srs";

/**
 * ความคืบหน้าคำศัพท์ + โปรไฟล์ผู้ใช้ (local-first เหมือน lib/storage.ts)
 *
 * localStorage:  guest → toeic.vocab.v1   ·   login → toeic.u.<uid>.vocab
 * Supabase:      vocab_progress · daily_activity · profiles   (supabase/002_profiles_vocab.sql)
 * การรวมข้อมูล:  แต่ละแถวมี updated ms → ใครแก้ล่าสุดชนะ (last-write-wins)
 */
export interface Day {
  xp: number;
  reviews: number;
  newWords: number;
  matches: number;
  /** ตัวนับเสริม (sync ในคอลัมน์ daily_activity.games): จำนวนรอบต่อเกม เช่น {type: 2},
   *  "_q" = XP โบนัสจากภารกิจ, "c:<questId>" = รับรางวัลภารกิจนั้นแล้ว (นับเฉพาะในช่วงเวลาของภารกิจ) */
  g?: Record<string, number>;
  u: number;
}
export interface Activity {
  xp: number;
  vocabXp: number;
  testXp: number;
  reviews: number;
  newWords: number;
  matches: number;
  tests: number;
  questions: number;
}
export interface Profile {
  displayName?: string;
  targetScore?: number;
  examDate?: string; // YYYY-MM-DD
  settings: { newPerDay: number; dailyGoal: number; best: Record<string, number> };
  u: number;
}
interface Data {
  cards: Record<string, Card>;
  days: Record<string, Day>;
  profile: Profile;
  dirty: { cards: string[]; days: string[]; profile: boolean };
}

const DEFAULT_PROFILE: Profile = { settings: { newPerDay: 20, dailyGoal: 50, best: {} }, u: 0 };
const emptyData = (): Data => ({
  cards: {},
  days: {},
  profile: structuredClone(DEFAULT_PROFILE),
  dirty: { cards: [], days: [], profile: false },
});
const G_KEY = "toeic.vocab.v1";
const keyFor = (uid: string | null) => (uid ? `toeic.u.${uid}.vocab` : G_KEY);

export const today = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
type Counter = "xp" | "reviews" | "newWords" | "matches";
const emptyDay = (): Day => ({ xp: 0, reviews: 0, newWords: 0, matches: 0, u: 0 });

class VocabStore {
  private data: Data | null = null;
  private loadedFor: string | null | undefined = undefined;
  private listeners = new Set<() => void>();
  private version = 0;
  /** ยังไม่ได้รัน migration บน Supabase → ข้ามการ sync คำศัพท์ (แต่ยังใช้งานในเครื่องได้) */
  serverMissing = false;
  /** ยังไม่ได้รัน 003_quests.sql (ไม่มีคอลัมน์ games) → sync แบบเดิม ภารกิจยังเก็บในเครื่องได้ */
  private noGamesCol = false;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    const un = storage.subscribe(fn); // เปลี่ยนผู้ใช้ → อ่านใหม่
    return () => {
      this.listeners.delete(fn);
      un();
    };
  };
  getVersion = () => this.version + storage.getVersion() * 100000;
  private emit() {
    this.version++;
    this.listeners.forEach((f) => f());
  }

  private get d(): Data {
    const uid = storage.userId;
    if (this.loadedFor !== uid || !this.data) {
      this.loadedFor = uid;
      this.data = this.read(keyFor(uid));
    }
    return this.data;
  }
  private read(k: string): Data {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return emptyData();
      const v = JSON.parse(raw) as Partial<Data>;
      const base = emptyData();
      return {
        cards: v.cards ?? {},
        days: v.days ?? {},
        profile: { ...base.profile, ...v.profile, settings: { ...base.profile.settings, ...v.profile?.settings } },
        dirty: { ...base.dirty, ...v.dirty },
      };
    } catch {
      return emptyData();
    }
  }
  private save(markDirty = true) {
    try {
      localStorage.setItem(keyFor(storage.userId), JSON.stringify(this.d));
    } catch {}
    this.emit();
    if (markDirty && storage.userId) storage.onOutbox?.();
  }
  private dirtyCard(id: string) {
    if (!storage.userId) return;
    const s = new Set(this.d.dirty.cards);
    s.add(id);
    this.d.dirty.cards = [...s];
  }
  private dirtyDay(day: string) {
    if (!storage.userId) return;
    if (!this.d.dirty.days.includes(day)) this.d.dirty.days.push(day);
  }

  // ---------- read ----------
  card(id: string): Card | undefined {
    return this.d.cards[id];
  }
  cards() {
    return this.d.cards;
  }
  days() {
    return this.d.days;
  }
  day(day = today()) {
    return this.d.days[day] ?? emptyDay();
  }
  profile() {
    return this.d.profile;
  }
  level(id: string): Level {
    return levelOf(this.d.cards[id]);
  }
  /**
   * กิจกรรมรายวันรวมทุกอย่าง: XP คำศัพท์ + XP จากการทำข้อสอบ (1 XP ต่อข้อที่ตอบถูก)
   * ข้อสอบ sync ผ่านตาราง attempts อยู่แล้ว จึงคำนวณสดได้โดยไม่ต้องเก็บซ้ำ
   */
  activity(): Record<string, Activity> {
    const out: Record<string, Activity> = {};
    const get = (k: string) => (out[k] ??= { xp: 0, vocabXp: 0, testXp: 0, reviews: 0, newWords: 0, matches: 0, tests: 0, questions: 0 });
    for (const [k, d] of Object.entries(this.d.days)) {
      const a = get(k);
      a.vocabXp += d.xp;
      a.xp += d.xp;
      a.reviews += d.reviews;
      a.newWords += d.newWords;
      a.matches += d.matches;
    }
    for (const t of storage.listAttempts()) {
      const a = get(today(t.finishedAt));
      a.tests++;
      a.questions += t.questionNumbers.length;
      a.testXp += t.correctNumbers.length;
      a.xp += t.correctNumbers.length;
    }
    return out;
  }
  todayXp() {
    return this.activity()[today()]?.xp ?? 0;
  }
  /** streak ปัจจุบัน (นับถึงวันนี้ หรือเมื่อวานถ้าวันนี้ยังไม่ได้ทำ) + streak ยาวสุด */
  streakInfo() {
    const act = this.activity();
    const on = (k: string) => (act[k]?.xp ?? 0) > 0 || (act[k]?.tests ?? 0) > 0;
    let current = 0;
    const t = new Date();
    const todayDone = on(today(t.getTime()));
    if (!todayDone) t.setDate(t.getDate() - 1);
    while (on(today(t.getTime()))) {
      current++;
      t.setDate(t.getDate() - 1);
    }
    const keys = Object.keys(act).filter(on).sort();
    let longest = 0;
    let run = 0;
    let prev = 0;
    for (const k of keys) {
      const ms = new Date(k + "T00:00:00").getTime();
      run = prev && Math.round((ms - prev) / 86_400_000) === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = ms;
    }
    return { current, longest: Math.max(longest, current), activeDays: keys.length, todayDone };
  }
  streak(): number {
    return this.streakInfo().current;
  }
  totalXp() {
    return Object.values(this.activity()).reduce((s, d) => s + d.xp, 0);
  }
  /** สรุปสถานะของกลุ่มคำ */
  stats(ids: string[], now = Date.now()) {
    const r = { new: 0, learning: 0, young: 0, mastered: 0, due: 0, total: ids.length };
    for (const id of ids) {
      const c = this.d.cards[id];
      r[levelOf(c)]++;
      if (c && c.s !== 0 && c.due <= now) r.due++;
    }
    return r;
  }

  // ---------- write ----------
  private bump(patch: Partial<Record<Counter, number>>) {
    const k = today();
    const cur = this.d.days[k] ?? emptyDay();
    const n = { ...cur, u: Date.now() };
    for (const [f, v] of Object.entries(patch) as [Counter, number][]) n[f] = (n[f] ?? 0) + v;
    this.d.days[k] = n;
    this.dirtyDay(k);
  }
  /** ให้คะแนนการ์ด → คืนการ์ดใหม่และ XP ที่ได้ */
  review(id: string, r: Rating): { card: Card; xp: number } {
    const prev = this.d.cards[id] ?? newCard();
    const card = schedule(prev, r);
    this.d.cards[id] = card;
    this.dirtyCard(id);
    const isNew = prev.s === 0;
    const xp = XP_FOR[r] + (isNew ? 2 : 0);
    this.bump({ xp, reviews: 1, newWords: isNew ? 1 : 0 });
    this.save();
    return { card, xp };
  }
  /** ฝึกเพิ่มเติม (ไม่เลื่อนรอบทบทวน) */
  practice(xp: number) {
    this.bump({ xp, reviews: 1 });
    this.save();
  }
  /** จบเกมจับคู่ */
  finishMatch(key: string, ms: number, xp: number): { best: boolean } {
    const best = this.d.profile.settings.best;
    const isBest = !best[key] || ms < best[key];
    if (isBest) {
      best[key] = ms;
      this.touchProfile();
    }
    this.bump({ xp, matches: 1 });
    this.bumpG({ match: 1 });
    this.save();
    return { best: isBest };
  }
  /** จบเกมอื่น ๆ (พิมพ์ศัพท์ / เติมคำ / จับคู่ 3 อย่าง) — นับเป็นเกมที่เล่นจบในวันนั้น */
  finishGame(xp: number, game: string) {
    this.bump({ xp, matches: 1 });
    this.bumpG({ [game]: 1 });
    this.save();
  }
  private bumpG(patch: Record<string, number>) {
    const k = today();
    const cur = this.d.days[k] ?? emptyDay();
    const g = { ...cur.g };
    for (const [f, v] of Object.entries(patch)) g[f] = (g[f] ?? 0) + v;
    this.d.days[k] = { ...cur, g, u: Date.now() };
    this.dirtyDay(k);
  }
  /** รับรางวัลภารกิจ → XP โบนัสเข้าวันนี้ + บันทึกว่ารับแล้ว */
  claimQuest(questId: string, xp: number) {
    this.bump({ xp });
    this.bumpG({ _q: xp, ["c:" + questId]: 1 });
    this.save();
  }
  updateProfile(p: Partial<Omit<Profile, "u" | "settings">> & { settings?: Partial<Profile["settings"]> }) {
    const cur = this.d.profile;
    this.d.profile = { ...cur, ...p, settings: { ...cur.settings, ...p.settings }, u: Date.now() };
    this.touchProfile();
    this.save();
  }
  private touchProfile() {
    this.d.profile.u = Date.now();
    if (storage.userId) this.d.dirty.profile = true;
  }

  // ---------- account switch ----------
  /** เรียกหลัง login: ย้ายความคืบหน้าตอนเป็น guest เข้าบัญชี */
  adoptGuest() {
    const uid = storage.userId;
    if (!uid) return;
    const g = this.read(G_KEY);
    if (!Object.keys(g.cards).length && !Object.keys(g.days).length && !g.profile.u) return;
    const d = this.d;
    for (const [id, c] of Object.entries(g.cards))
      if (!d.cards[id] || d.cards[id].u < c.u) {
        d.cards[id] = c;
        this.dirtyCard(id);
      }
    for (const [k, v] of Object.entries(g.days)) {
      const cur = d.days[k];
      d.days[k] = cur
        ? {
            xp: cur.xp + v.xp,
            reviews: cur.reviews + v.reviews,
            newWords: cur.newWords + v.newWords,
            matches: cur.matches + v.matches,
            g: mergeG(cur.g, v.g),
            u: Date.now(),
          }
        : v;
      this.dirtyDay(k);
    }
    if (g.profile.u > d.profile.u) {
      d.profile = g.profile;
      d.dirty.profile = true;
    }
    try {
      localStorage.removeItem(G_KEY);
    } catch {}
    this.save();
  }

  // ---------- sync (ใช้โดย lib/auth.tsx) ----------
  hasDirty() {
    const x = this.d.dirty;
    return x.cards.length > 0 || x.days.length > 0 || x.profile;
  }

  async flush(sb: SupabaseClient, uid: string): Promise<boolean> {
    if (this.serverMissing || storage.userId !== uid || !this.hasDirty()) return true;
    const d = this.d;
    const sentCards = d.dirty.cards.map((id) => [id, d.cards[id]?.u] as const);
    const sentDays = d.dirty.days.map((k) => [k, d.days[k]?.u] as const);
    const sentProfile = d.dirty.profile ? d.profile.u : null;
    const now = new Date().toISOString();

    for (let i = 0; i < sentCards.length; i += 500) {
      const rows = sentCards
        .slice(i, i + 500)
        .filter(([id]) => d.cards[id])
        .map(([id]) => {
          const c = d.cards[id];
          return {
            user_id: uid,
            word_id: id,
            state: c.s,
            due: c.due,
            interval_d: c.ivl,
            ease: c.ease,
            reps: c.reps,
            lapses: c.lapses,
            step: c.step,
            last_review: c.last ?? null,
            updated_ms: c.u,
            updated_at: now,
          };
        });
      if (rows.length && !(await this.ok(sb.from("vocab_progress").upsert(rows)))) return false;
      if (this.serverMissing) return true;
    }
    if (sentDays.length) {
      const rows = sentDays
        .filter(([k]) => d.days[k])
        .map(([k]) => {
          const v = d.days[k];
          const row = { user_id: uid, day: k, xp: v.xp, reviews: v.reviews, new_words: v.newWords, matches: v.matches, updated_ms: v.u, updated_at: now };
          return this.noGamesCol ? row : { ...row, games: v.g ?? {} };
        });
      if (rows.length) {
        let r = await sb.from("daily_activity").upsert(rows);
        if (r.error && !this.noGamesCol && isMissingCol(r.error)) {
          this.warnGamesCol();
          r = await sb.from("daily_activity").upsert(rows.map(({ games: _g, ...rest }: Record<string, unknown>) => rest));
        }
        if (!(await this.ok(Promise.resolve(r)))) return false;
      }
      if (this.serverMissing) return true;
    }
    if (sentProfile !== null) {
      const p = d.profile;
      const row = {
        user_id: uid,
        display_name: p.displayName ?? null,
        target_score: p.targetScore ?? null,
        exam_date: p.examDate || null,
        settings: { ...p.settings, u: p.u },
        updated_at: now,
      };
      if (!(await this.ok(sb.from("profiles").upsert(row)))) return false;
      if (this.serverMissing) return true;
    }
    if (storage.userId !== uid) return false;
    // ล้างเฉพาะรายการที่ไม่ได้ถูกแก้ซ้ำระหว่างส่ง
    const x = this.d;
    x.dirty.cards = x.dirty.cards.filter((id) => !sentCards.some(([sid, u]) => sid === id && x.cards[id]?.u === u));
    x.dirty.days = x.dirty.days.filter((k) => !sentDays.some(([sk, u]) => sk === k && x.days[k]?.u === u));
    if (sentProfile !== null && x.profile.u === sentProfile) x.dirty.profile = false;
    this.save(false);
    return true;
  }

  async pull(sb: SupabaseClient, uid: string): Promise<boolean> {
    if (this.serverMissing) return true;
    const cards: Record<string, Card> = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb
        .from("vocab_progress")
        .select("word_id,state,due,interval_d,ease,reps,lapses,step,last_review,updated_ms")
        .eq("user_id", uid)
        .order("word_id")
        .range(from, from + 999);
      if (error) return this.fail(error);
      for (const r of data)
        cards[r.word_id] = {
          s: r.state,
          due: Number(r.due),
          ivl: r.interval_d,
          ease: r.ease,
          reps: r.reps,
          lapses: r.lapses,
          step: r.step,
          last: r.last_review == null ? undefined : Number(r.last_review),
          u: Number(r.updated_ms),
        };
      if (data.length < 1000) break;
    }
    const cols = "day,xp,reviews,new_words,matches,updated_ms";
    let { data: days, error: e2 } = await sb
      .from("daily_activity")
      .select<string, { day: string; xp: number; reviews: number; new_words: number; matches: number; updated_ms: number; games?: Record<string, number> | null }>(
        this.noGamesCol ? cols : cols + ",games",
      )
      .eq("user_id", uid);
    if (e2 && !this.noGamesCol && isMissingCol(e2)) {
      this.warnGamesCol();
      ({ data: days, error: e2 } = await sb.from("daily_activity").select<string, { day: string; xp: number; reviews: number; new_words: number; matches: number; updated_ms: number; games?: Record<string, number> | null }>(cols).eq("user_id", uid));
    }
    if (e2) return this.fail(e2);
    const { data: prof, error: e3 } = await sb
      .from("profiles")
      .select("display_name,target_score,exam_date,settings")
      .eq("user_id", uid)
      .maybeSingle();
    if (e3) return this.fail(e3);
    if (storage.userId !== uid) return false;

    const d = this.d;
    const dc = new Set(d.dirty.cards);
    for (const [id, c] of Object.entries(cards)) if (!dc.has(id) || (d.cards[id]?.u ?? 0) < c.u) d.cards[id] = c;
    const dd = new Set(d.dirty.days);
    for (const r of days ?? []) {
      const local = d.days[r.day];
      const v: Day = {
        xp: r.xp,
        reviews: r.reviews,
        newWords: r.new_words,
        matches: r.matches,
        // ไม่มีคอลัมน์ games บนเซิร์ฟเวอร์ → เก็บตัวนับในเครื่องไว้
        g: r.games ?? local?.g,
        u: Number(r.updated_ms),
      };
      if (!dd.has(r.day) || (d.days[r.day]?.u ?? 0) < v.u) d.days[r.day] = v;
    }
    if (prof) {
      const s = (prof.settings ?? {}) as Partial<Profile["settings"]> & { u?: number };
      const su = Number(s.u ?? 0);
      if (!d.dirty.profile || su > d.profile.u) {
        d.profile = {
          displayName: prof.display_name ?? undefined,
          targetScore: prof.target_score ?? undefined,
          examDate: prof.exam_date ?? undefined,
          settings: {
            newPerDay: s.newPerDay ?? DEFAULT_PROFILE.settings.newPerDay,
            dailyGoal: s.dailyGoal ?? DEFAULT_PROFILE.settings.dailyGoal,
            best: { ...(s.best ?? {}) },
          },
          u: su || d.profile.u,
        };
      }
    }
    this.save(false);
    return true;
  }

  private warnGamesCol() {
    this.noGamesCol = true;
    console.warn("[vocab] daily_activity.games missing — run supabase/003_quests.sql to sync quests");
  }
  private async ok(q: PromiseLike<{ error: unknown }>): Promise<boolean> {
    const { error } = await q;
    return error ? this.fail(error) : true;
  }
  /** ตารางยังไม่มี (ยังไม่ได้รัน SQL) → ใช้งานแบบออฟไลน์ต่อไป ไม่ถือว่า sync ล้มเหลว */
  private fail(error: unknown): boolean {
    const e = error as { code?: string; message?: string };
    if (e?.code === "PGRST205" || e?.code === "42P01" || /schema cache|does not exist/i.test(e?.message ?? "")) {
      if (!this.serverMissing) console.warn("[vocab] Supabase tables missing — run supabase/002_profiles_vocab.sql");
      this.serverMissing = true;
      return true;
    }
    console.warn("[vocab] sync failed", error);
    return false;
  }
}

export const vocab = new VocabStore();

export function useVocabVersion() {
  return useSyncExternalStore(vocab.subscribe, vocab.getVersion, () => 0);
}

function mergeG(a?: Record<string, number>, b?: Record<string, number>) {
  if (!a && !b) return undefined;
  const out = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) out[k] = k.startsWith("c:") ? Math.max(out[k] ?? 0, v) : (out[k] ?? 0) + v;
  return out;
}
/** คอลัมน์ไม่มี (PostgREST PGRST204 / Postgres 42703) */
function isMissingCol(e: unknown) {
  const x = e as { code?: string; message?: string };
  return x?.code === "PGRST204" || x?.code === "42703" || /column .*games|games.*column/i.test(x?.message ?? "");
}
