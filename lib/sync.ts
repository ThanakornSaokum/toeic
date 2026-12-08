"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Attempt } from "./types";
import { storage, type Draft } from "./storage";

/** ส่งงานใน outbox ขึ้น server ตามลำดับ. คืน true ถ้าส่งครบ */
export async function flushOutbox(sb: SupabaseClient, uid: string): Promise<boolean> {
  for (const op of storage.outbox()) {
    if (storage.userId !== uid) return false; // ผู้ใช้เปลี่ยนระหว่างทาง
    let error: unknown = null;
    switch (op.t) {
      case "putA": {
        const a = storage.getAttempt(op.id);
        if (a)
          ({ error } = await sb.from("attempts").upsert({
            user_id: uid,
            id: a.id,
            test_id: a.testId,
            mode: a.mode,
            finished_at: a.finishedAt,
            data: a,
            updated_at: new Date().toISOString(),
          }));
        break;
      }
      case "delA":
        ({ error } = await sb.from("attempts").delete().eq("user_id", uid).eq("id", op.id));
        break;
      case "putD": {
        const d = storage.getDraft(op.key);
        if (d)
          ({ error } = await sb
            .from("drafts")
            .upsert({ user_id: uid, key: op.key, data: d, updated_at: new Date().toISOString() }));
        break;
      }
      case "delD":
        ({ error } = await sb.from("drafts").delete().eq("user_id", uid).eq("key", op.key));
        break;
      case "clear": {
        const r1 = await sb.from("attempts").delete().eq("user_id", uid);
        const r2 = r1.error ? r1 : await sb.from("drafts").delete().eq("user_id", uid);
        error = r2.error;
        break;
      }
    }
    if (error) {
      console.warn("[sync] push failed", op, error);
      return false;
    }
    storage.ack(op.n);
  }
  return true;
}

const PAGE = 1000;

/** ดึงข้อมูลทั้งหมดของผู้ใช้จาก server มาแทนแคชในเครื่อง */
export async function pullAll(sb: SupabaseClient, uid: string): Promise<boolean> {
  const attempts: Attempt[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("attempts")
      .select("data")
      .eq("user_id", uid)
      .order("finished_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) {
      console.warn("[sync] pull attempts failed", error);
      return false;
    }
    attempts.push(...data.map((r) => r.data as Attempt));
    if (data.length < PAGE) break;
  }

  const { data: dr, error } = await sb.from("drafts").select("key, data").eq("user_id", uid);
  if (error) {
    console.warn("[sync] pull drafts failed", error);
    return false;
  }
  if (storage.userId !== uid) return false;
  const drafts: Record<string, Draft> = Object.fromEntries(dr.map((r) => [r.key as string, r.data as Draft]));
  storage.replaceFromServer(attempts, drafts);
  return true;
}
