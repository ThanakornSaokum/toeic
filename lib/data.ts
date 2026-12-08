"use client";
import { useEffect, useState } from "react";
import type { TestData } from "./types";

const cache = new Map<number, TestData>();

export async function loadTest(id: number): Promise<TestData> {
  const hit = cache.get(id);
  if (hit) return hit;
  const res = await fetch(`/data/test${id}.json`);
  if (!res.ok) throw new Error("โหลดข้อสอบไม่สำเร็จ");
  const d = (await res.json()) as TestData;
  cache.set(id, d);
  return d;
}

export function useTest(id: number | null) {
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
