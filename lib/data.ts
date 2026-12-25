"use client";
import { useEffect, useState } from "react";
import type { TestData } from "./types";

/** ที่อยู่ไฟล์เสียง — ตั้ง NEXT_PUBLIC_AUDIO_BASE เพื่อใช้ไฟล์จากที่อื่น (เช่น Vercel Blob / R2 / GitHub Releases) */
export const AUDIO_BASE = (process.env.NEXT_PUBLIC_AUDIO_BASE || "/audio").replace(/\/$/, "");
export const audioUrl = (id: string) => `${AUDIO_BASE}/${id}.mp3`;
/** ที่อยู่รูปข้อสอบ — ตั้ง NEXT_PUBLIC_IMAGES_BASE (เช่น https://media.example.com/images) เพื่อโหลดรูปจาก R2 ฯลฯ */
export const IMAGES_BASE = (process.env.NEXT_PUBLIC_IMAGES_BASE || "/images").replace(/\/$/, "");
const imageUrl = (src: string) => (src.startsWith("/images/") ? IMAGES_BASE + src.slice("/images".length) : src);

const cache = new Map<string, TestData>();

export async function loadTest(id: string): Promise<TestData> {
  const hit = cache.get(id);
  if (hit) return hit;
  const res = await fetch(`/data/${id}.json`);
  if (!res.ok) throw new Error("Could not load this test / โหลดข้อสอบไม่สำเร็จ");
  const d = (await res.json()) as TestData;
  if (d.audio) d.audio = audioUrl(d.id);
  if (IMAGES_BASE !== "/images")
    for (const g of d.groups) {
      if (g.image) g.image = imageUrl(g.image);
      g.scans?.forEach((s) => (s.src = imageUrl(s.src)));
      if (g.graphic) g.graphic = g.graphic.replaceAll("](/images/", `](${IMAGES_BASE}/`).replaceAll('src="/images/', `src="${IMAGES_BASE}/`);
      if (g.passage) g.passage = g.passage.replaceAll("](/images/", `](${IMAGES_BASE}/`).replaceAll('src="/images/', `src="${IMAGES_BASE}/`);
    }
  cache.set(id, d);
  return d;
}

export function useTest(id: string | null) {
  const [data, setData] = useState<TestData | null>(id ? cache.get(id) ?? null : null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    loadTest(id)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(String(e.message || e)));
    return () => {
      alive = false;
    };
  }, [id]);
  return { data, error };
}
