import tests from "./tests.json";
import type { TestMeta } from "./types";

export interface Book {
  slug: string;
  name: { en: string; th: string };
  short: string;
  blurb: { en: string; th: string };
  /** tailwind gradient classes */
  gradient: string;
  accent: string;
}

export const BOOKS: Book[] = [
  {
    slug: "green-blue",
    name: { en: "Green-Blue Book", th: "เล่มเขียวฟ้า" },
    short: "เขียวฟ้า",
    blurb: {
      en: "ETS New Format 2026 · 3 Listening tests + 2 Reading tests",
      th: "ETS New Format 2026 · Listening 3 ชุด + Reading 2 ชุด",
    },
    gradient: "from-emerald-400 via-teal-500 to-sky-600",
    accent: "text-teal-600",
  },
  {
    slug: "grey-grey",
    name: { en: "Grey-Grey Book", th: "เล่มเทาเทา" },
    short: "เทาเทา",
    blurb: {
      en: "ETS New Format · 5 full tests (Listening + Reading)",
      th: "ETS New Format · Full Test 5 ชุด (Listening + Reading)",
    },
    gradient: "from-slate-500 via-slate-700 to-zinc-900",
    accent: "text-slate-700",
  },
  {
    slug: "red-white",
    name: { en: "Red-White Book", th: "เล่มขาวแดง" },
    short: "ขาวแดง",
    blurb: {
      en: "5 full tests (Listening + Reading) · answer key + audio scripts, no explanations yet",
      th: "Full Test 5 ชุด (Listening + Reading) · มีคำตอบ + บทพูด ยังไม่มีคำอธิบายรายข้อ",
    },
    gradient: "from-rose-400 via-red-500 to-red-700",
    accent: "text-red-600",
  },
  {
    slug: "pink-white",
    name: { en: "Pink-White Book", th: "เล่มชมพูขาว" },
    short: "ชมพูขาว",
    blurb: {
      en: "5 full tests (Listening + Reading) · answer key + audio scripts, no explanations yet",
      th: "Full Test 5 ชุด (Listening + Reading) · มีคำตอบ + บทพูด ยังไม่มีคำอธิบายรายข้อ",
    },
    gradient: "from-pink-300 via-pink-500 to-fuchsia-600",
    accent: "text-pink-600",
  },
  {
    slug: "blue-purple",
    name: { en: "Blue-Purple Book", th: "เล่มฟ้าม่วง" },
    short: "ฟ้าม่วง",
    blurb: {
      en: "5 full tests (Listening + Reading) · answer key + audio scripts, no explanations yet",
      th: "Full Test 5 ชุด (Listening + Reading) · มีคำตอบ + บทพูด ยังไม่มีคำอธิบายรายข้อ",
    },
    gradient: "from-sky-400 via-indigo-500 to-violet-700",
    accent: "text-indigo-600",
  },
  {
    slug: "orange-blue",
    name: { en: "Orange-Blue Book", th: "เล่มส้มฟ้า" },
    short: "ส้มฟ้า",
    blurb: {
      en: "5 full tests (Listening + Reading) · answer key + audio scripts, no explanations yet",
      th: "Full Test 5 ชุด (Listening + Reading) · มีคำตอบ + บทพูด ยังไม่มีคำอธิบายรายข้อ",
    },
    gradient: "from-amber-400 via-orange-500 to-sky-600",
    accent: "text-orange-600",
  },
];

export const ALL_TESTS = tests as TestMeta[];
export const testsOf = (slug: string) => ALL_TESTS.filter((t) => t.book === slug);
export const bookOf = (slug: string) => BOOKS.find((b) => b.slug === slug);
export const testMeta = (id: string) => ALL_TESTS.find((t) => t.id === id);
export const testTitle = (id: string, lang: "en" | "th") => {
  const m = testMeta(id);
  const b = m && bookOf(m.book);
  if (!m || !b) return id;
  return `${lang === "en" ? b.name.en.replace(" Book", "") : b.short} · Test ${m.number}`;
};
