export type Choice = "A" | "B" | "C" | "D";
export type PartNo = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Section = "LC" | "RC";

export interface Grammar {
  topic: string;
  rule: string;
  examples: string[];
}

export interface Explanation {
  /** หลักฐานจาก script / บทความ (ภาษาอังกฤษ) */
  evidence?: string;
  /** เหตุผลที่ข้อถูก (ว่างได้ ถ้าชุดนั้นยังไม่มีคำอธิบาย) */
  why: string;
  /** เหตุผลที่ตัวเลือกอื่นผิด */
  distractors: Partial<Record<Choice, string>>;
  grammar?: Grammar;
  /** คำศัพท์น่ารู้ */
  vocab?: string[];
}

export interface Question {
  id: string; // e.g. "t1-32"
  number: number;
  part: PartNo;
  groupId: string;
  /** โจทย์ (Part 2 คือประโยคที่ได้ยิน — ซ่อนระหว่างสอบ) */
  stem: string;
  options: Partial<Record<Choice, string>>;
  answer: Choice;
  explanation: Explanation;
}

export interface Group {
  id: string;
  part: PartNo;
  section: Section;
  questionNumbers: number[];
  title?: string;
  /** Part 1 */
  image?: string;
  /** Part 3/4 (และ Part 1/2 ในหน้าเฉลย) */
  transcript?: string[];
  /** กราฟิกประกอบ Part 3/4 หรือเอกสาร Part 6/7 (markdown แบบง่าย) */
  graphic?: string;
  passage?: string;
  /** ภาพสแกนหน้าต้นฉบับของเอกสาร Part 7 */
  scans?: { src: string; w: number; h: number }[];
  /** เปิดภาพต้นฉบับก่อน (ตาราง/ฟอร์ม/แชต ที่ข้อความจาก OCR จัดหน้าไม่ครบ) */
  scanFirst?: boolean;
  /** [start, end] วินาทีในไฟล์เสียง */
  audio?: [number, number];
}

export interface TestData {
  id: string;
  book: string;
  number: number;
  title: string;
  audio?: string;
  hasListening: boolean;
  hasReading: boolean;
  groups: Group[];
  questions: Question[];
}

export interface TestMeta {
  id: string;
  book: string;
  number: number;
  title: string;
  hasListening: boolean;
  hasReading: boolean;
  questionCount: number;
  parts: PartNo[];
}

export type Mode = "full" | "lc" | "rc" | "part";

export interface Attempt {
  id: string;
  testId: string;
  mode: Mode;
  part?: PartNo;
  startedAt: number;
  finishedAt: number;
  durationSec: number;
  /** หมายเลขข้อที่อยู่ในรอบนี้ */
  questionNumbers: number[];
  answers: Record<number, Choice | null>;
  /** cache ผลลัพธ์ */
  correctNumbers: number[];
  lcRaw?: number;
  rcRaw?: number;
  lcScaled?: number;
  rcScaled?: number;
}
