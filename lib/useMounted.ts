"use client";
import { useEffect, useState } from "react";
/** true หลัง mount (ข้อมูลอยู่ใน localStorage → render หลัง hydrate เพื่อกัน mismatch) */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
