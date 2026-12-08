"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ต้องอ้าง process.env.NEXT_PUBLIC_* แบบตรง ๆ เพื่อให้ Next.js ฝังค่าตอน build
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** false = ยังไม่ได้ตั้งค่า Supabase → เว็บทำงานแบบ guest (localStorage อย่างเดียว) */
export const authEnabled = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!authEnabled || typeof window === "undefined") return null;
  client ??= createClient(url!, anonKey!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
