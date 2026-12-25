"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "th";

const dict = {
  // nav
  "nav.home": { en: "Tests", th: "ข้อสอบ" },
  "nav.vocab": { en: "Vocabulary", th: "คำศัพท์" },
  "nav.guide": { en: "TOEIC Guide", th: "คู่มือ TOEIC" },
  "nav.stats": { en: "Dashboard", th: "สถิติ" },
  "nav.mistakes": { en: "Mistakes", th: "ข้อที่ผิด" },
  "nav.quests": { en: "Quests", th: "ภารกิจ" },
  "nav.more": { en: "More", th: "เพิ่มเติม" },
  // home
  "home.title": { en: "Master the TOEIC, one test at a time", th: "ฝึก TOEIC ให้เก่งขึ้นทีละชุด" },
  "home.subtitle": {
    en: "Full Listening & Reading tests with timed simulation, per-part practice, and a detailed explanation for every question.",
    th: "ข้อสอบ Listening & Reading เต็มชุด จำลองสอบจริงแบบจับเวลา ฝึกแยก Part และมีเฉลยละเอียดทุกข้อ",
  },
  "home.chooseBook": { en: "Choose a test book", th: "เลือกหมวดข้อสอบ" },
  "home.tests": { en: "tests", th: "ชุด" },
  "home.questions": { en: "questions", th: "ข้อ" },
  "home.open": { en: "Open", th: "เข้าดู" },
  "home.feature1": { en: "Real-exam timing (2 h 5 min)", th: "จับเวลาเหมือนสอบจริง 2 ชม. 5 นาที" },
  "home.feature2": { en: "Practice by Part 1–7", th: "ฝึกแยก Part 1–7" },
  "home.feature3": { en: "Official-style score conversion", th: "แปลงคะแนนตามตารางมาตรฐาน" },
  "home.feature4": { en: "Sign in to sync progress across devices", th: "เข้าสู่ระบบเพื่อซิงก์สถิติทุกอุปกรณ์" },
  "home.guideCta": { en: "New to the TOEIC? Read the test guide →", th: "เพิ่งเริ่มสอบ TOEIC? อ่านคู่มือโครงสร้างข้อสอบ →" },
  "home.howto": { en: "How it works", th: "วิธีใช้" },
  "home.how1": {
    en: "Full Simulation — press “Start audio” and the listening track plays continuously, just like the real exam.",
    th: "Full Simulation — กด “เริ่มเล่นเสียง” แล้วเสียงจะเล่นต่อเนื่องเหมือนห้องสอบจริง",
  },
  "home.how2": {
    en: "Part practice — replay each question or set, change speed, and see answers instantly.",
    th: "ฝึกราย Part — เล่นเสียงซ้ำรายข้อ/รายชุด ปรับความเร็ว และดูเฉลยทันที",
  },
  "home.how3": {
    en: "After submitting: your answer vs. the key, highlighted script, reasons for every option, grammar notes with examples.",
    th: "หลังส่ง: คำตอบที่เลือก vs เฉลย, Script พร้อมไฮไลต์, เหตุผลทุกตัวเลือก, ไวยากรณ์ + ประโยคตัวอย่าง",
  },
  "home.how4": { en: "Unfinished tests are auto-saved in your browser.", th: "ทำค้างไว้ได้ ระบบบันทึกอัตโนมัติในเบราว์เซอร์" },
  // book
  "book.back": { en: "All books", th: "หมวดทั้งหมด" },
  "book.full": { en: "Full Simulation · 125 min", th: "Full Simulation · 125 นาที" },
  "book.lc": { en: "Listening · 45 min", th: "Listening · 45 นาที" },
  "book.rc": { en: "Reading · 75 min", th: "Reading · 75 นาที" },
  "book.byPart": { en: "Practice by part (untimed)", th: "ฝึกราย Part (ไม่จับเวลา)" },
  "book.last": { en: "Latest", th: "ล่าสุด" },
  "book.lcOnly": { en: "Listening only (no Reading in this book)", th: "มีเฉพาะ Listening (เล่ม RC ไม่มีชุดนี้)" },
  "book.both": { en: "Listening 100 + Reading 100", th: "Listening 100 + Reading 100 ข้อ" },
  "book.pts": { en: "pts", th: "คะแนน" },
  // runner
  "run.loading": { en: "Loading test…", th: "กำลังโหลดข้อสอบ…" },
  "run.none": { en: "This test has no questions in the selected mode.", th: "ชุดนี้ไม่มีข้อสอบในโหมดที่เลือก" },
  "run.backHome": { en: "Back to home", th: "กลับหน้าแรก" },
  "run.resumeTitle": { en: "You have an unfinished attempt", th: "มีการทำข้อสอบค้างไว้" },
  "run.resumeInfo": { en: "answered", th: "ตอบไปแล้ว" },
  "run.time": { en: "time", th: "เวลา" },
  "run.restart": { en: "Start over", th: "เริ่มใหม่" },
  "run.resume": { en: "Resume", th: "ทำต่อ" },
  "run.resumeNote": {
    en: "* Audio restarts from the beginning — turn off “Follow audio” to pick questions yourself.",
    th: "* เสียงจะเริ่มจากต้นไฟล์ — ปิด “ตามเสียงอัตโนมัติ” แล้วเลือกข้อเองได้",
  },
  "run.answered": { en: "Answered", th: "ตอบแล้ว" },
  "run.submit": { en: "Submit", th: "ส่ง" },
  "run.submitAnswers": { en: "Submit answers ✓", th: "ส่งคำตอบ ✓" },
  "run.prev": { en: "← Prev", th: "← ก่อนหน้า" },
  "run.next": { en: "Next →", th: "ถัดไป →" },
  "run.follow": { en: "Follow audio", th: "ตามเสียงอัตโนมัติ" },
  "run.instant": { en: "Show answer after choosing", th: "เฉลยทันทีหลังเลือก" },
  "run.skipToRC": { en: "Skip to Reading →", th: "ข้ามไป Reading →" },
  "run.questions": { en: "Q", th: "ข้อ" },
  "run.pick": { en: "Jump to question", th: "เลือกข้อ" },
  "run.legendAnswered": { en: "answered", th: "ตอบแล้ว" },
  "run.legendFlag": { en: "flagged", th: "ทำเครื่องหมาย" },
  "run.confirmTitle": { en: "Submit your answers?", th: "ส่งคำตอบ?" },
  "run.confirmBody": { en: "of", th: "จาก" },
  "run.unanswered": { en: "unanswered", th: "ข้อที่ยังไม่ได้ตอบ" },
  "run.keepGoing": { en: "Keep going", th: "ทำต่อ" },
  "run.submitView": { en: "Submit & review", th: "ส่งและดูเฉลย" },
  "run.remaining": { en: "Time remaining", th: "เวลาที่เหลือ" },
  "run.elapsed": { en: "Time used", th: "เวลาที่ใช้" },
  "run.audioFor": { en: "Audio · Q", th: "เสียงข้อ" },
  "run.p1hint": {
    en: "Listen to four statements and choose the one that best describes the picture.",
    th: "ฟังประโยค 4 ประโยค แล้วเลือกประโยคที่บรรยายภาพได้ดีที่สุด",
  },
  "run.p2hint": {
    en: "Listen to the question or statement and choose the best response.",
    th: "ฟังคำถาม/ข้อความ แล้วเลือกคำตอบที่เหมาะสมที่สุด",
  },
  "run.flagTitle": { en: "Flag to review later", th: "ทำเครื่องหมายไว้กลับมาดู" },
  "run.graphic": { en: "Graphic", th: "กราฟิก" },
  "run.docScan": { en: "Original page", th: "ภาพต้นฉบับ" },
  "run.docText": { en: "Text", th: "ข้อความ" },
  "run.docZoom": { en: "Tap the page to open it full size", th: "แตะที่ภาพเพื่อเปิดขนาดเต็ม" },
  "run.docOcr": { en: "Read from a scan. If something looks odd, check the original page.", th: "ข้อความอ่านจากภาพสแกน ถ้าตรงไหนแปลก ๆ ให้ดูภาพต้นฉบับ" },
  "run.script": { en: "Audio script", th: "Audio Script" },
  "run.scriptHint": { en: "(highlight = where the answer is)", th: "(ไฮไลต์ = จุดที่ตอบคำถาม)" },
  // audio
  "audio.start": { en: "▶ Start Listening audio", th: "▶ เริ่มเล่นเสียง Listening" },
  "audio.loading": { en: "Loading audio…", th: "กำลังโหลดเสียง…" },
  "audio.speed": { en: "Speed", th: "ความเร็ว" },
  // explanation
  "exp.correct": { en: "✓ Correct", th: "✓ ตอบถูก" },
  "exp.youChose": { en: "✗ You chose", th: "✗ คุณตอบ" },
  "exp.blank": { en: "Not answered", th: "ไม่ได้ตอบ" },
  "exp.key": { en: "Answer", th: "คำตอบที่ถูก" },
  "exp.evidence": { en: "Evidence", th: "หลักฐาน / จุดที่ตอบคำถาม" },
  "exp.grammar": { en: "Grammar", th: "ไวยากรณ์" },
  "exp.examples": { en: "Example sentences", th: "ประโยคตัวอย่าง" },
  "exp.vocab": { en: "Vocabulary", th: "คำศัพท์" },
  "exp.thaiNote": { en: "Explanations are written in Thai.", th: "" },
  // review
  "rev.loading": { en: "Loading…", th: "กำลังโหลด…" },
  "rev.notFound": { en: "Result not found (it may have been deleted or opened on another device).", th: "ไม่พบผลสอบนี้ (อาจถูกลบหรือเปิดจากเครื่องอื่น)" },
  "rev.toStats": { en: "Go to dashboard", th: "ไปหน้าสถิติ" },
  "rev.total": { en: "Estimated TOEIC score / 990", th: "คะแนน TOEIC (ประมาณการ / 990)" },
  "rev.correctOf": { en: "correct", th: "ถูก" },
  "rev.correctCount": { en: "Correct", th: "ข้อถูก" },
  "rev.timeUsed": { en: "Time used", th: "เวลาที่ใช้" },
  "rev.wrong": { en: "Wrong", th: "ข้อที่ผิด" },
  "rev.all": { en: "All", th: "ทั้งหมด" },
  "rev.right": { en: "Correct", th: "ข้อที่ถูก" },
  "rev.blank": { en: "Unanswered", th: "ไม่ได้ตอบ" },
  "rev.empty": { en: "Nothing in this filter 🎉", th: "ไม่มีข้อในตัวกรองนี้ 🎉" },
  "rev.again": { en: "Retake this test", th: "ทำชุดนี้อีกครั้ง" },
  "rev.allStats": { en: "View dashboard", th: "ดูสถิติทั้งหมด" },
  "rev.raw": { en: "correct answers", th: "ข้อที่ถูก" },
  // dashboard
  "dash.title": { en: "Your progress", th: "สถิติการฝึก" },
  "dash.attempts": { en: "Attempts", th: "ทำไปแล้ว" },
  "dash.times": { en: "", th: "ครั้ง" },
  "dash.accuracy": { en: "Overall accuracy", th: "ความแม่นยำรวม" },
  "dash.best": { en: "Best full-test score", th: "คะแนน Full Test สูงสุด" },
  "dash.studyTime": { en: "Study time", th: "เวลาฝึกรวม" },
  "dash.fullChart": { en: "Full-test score (/990)", th: "คะแนน Full Test (/990)" },
  "dash.accChart": { en: "Accuracy — last 15 attempts (%)", th: "ความแม่นยำ 15 ครั้งล่าสุด (%)" },
  "dash.noData": { en: "No data yet", th: "ยังไม่มีข้อมูล" },
  "dash.byPart": { en: "Accuracy by part (all attempts)", th: "ความแม่นยำราย Part (รวมทุกครั้ง)" },
  "dash.focus": { en: "Focus next on:", th: "จุดที่ควรฝึกเพิ่ม:" },
  "dash.reviewMistakes": { en: "review your mistakes", th: "ทบทวนข้อที่เคยผิด" },
  "dash.history": { en: "History", th: "ประวัติการทำข้อสอบ" },
  "dash.clear": { en: "Clear all data", th: "ล้างข้อมูลทั้งหมด" },
  "dash.noHistory": { en: "No attempts yet —", th: "ยังไม่มีประวัติ —" },
  "dash.start": { en: "start a test", th: "เริ่มทำข้อสอบ" },
  "dash.clearTitle": { en: "Clear all history?", th: "ล้างประวัติทั้งหมด?" },
  "dash.clearBody": { en: "Deletes all results and unfinished tests (on this device, and in your account if signed in). This cannot be undone.", th: "ลบผลสอบและข้อสอบที่ทำค้างไว้ (ในเครื่องนี้ และในบัญชีถ้าเข้าสู่ระบบอยู่) ย้อนกลับไม่ได้" },
  "dash.cancel": { en: "Cancel", th: "ยกเลิก" },
  "dash.delete": { en: "Delete all", th: "ลบทั้งหมด" },
  // mistakes
  "mis.title": { en: "Mistake bank", th: "คลังข้อที่ตอบผิด" },
  "mis.sub": {
    en: "Questions whose latest attempt was wrong or blank. Answer one correctly later and it disappears.",
    th: "รวมข้อที่ผลล่าสุดยังตอบผิด/ไม่ได้ตอบ — ถ้าทำข้อนั้นถูกในครั้งถัดไป จะหายไปจากรายการอัตโนมัติ",
  },
  "mis.none": { en: "No mistakes yet ·", th: "ยังไม่มีข้อที่ผิด ·" },
  "mis.go": { en: "take a test", th: "ไปทำข้อสอบ" },
  "mis.times": { en: "wrong ×", th: "ผิด ×" },
  // auth
  "auth.signIn": { en: "Sign in", th: "เข้าสู่ระบบ" },
  "auth.signUp": { en: "Sign up", th: "สมัครสมาชิก" },
  "auth.signOut": { en: "Sign out", th: "ออกจากระบบ" },
  "auth.signInTitle": { en: "Welcome back", th: "ยินดีต้อนรับกลับมา" },
  "auth.signUpTitle": { en: "Create your account", th: "สร้างบัญชีใหม่" },
  "auth.sub": {
    en: "Sign in to save your scores and mistakes to the cloud and continue on any device.",
    th: "เข้าสู่ระบบเพื่อเก็บคะแนนและข้อที่ผิดไว้บนคลาวด์ ทำต่อได้ทุกอุปกรณ์",
  },
  "auth.email": { en: "Email", th: "อีเมล" },
  "auth.password": { en: "Password", th: "รหัสผ่าน" },
  "auth.password2": { en: "Confirm password", th: "ยืนยันรหัสผ่าน" },
  "auth.pwShort": { en: "Password must be at least 6 characters.", th: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" },
  "auth.pwMismatch": { en: "Passwords do not match.", th: "รหัสผ่านไม่ตรงกัน" },
  "auth.noAccount": { en: "No account yet?", th: "ยังไม่มีบัญชี?" },
  "auth.haveAccount": { en: "Already have an account?", th: "มีบัญชีอยู่แล้ว?" },
  "auth.checkEmail": {
    en: "Almost done! We sent a confirmation link to your email. Open it, then sign in.",
    th: "เกือบเสร็จแล้ว! เราส่งลิงก์ยืนยันไปที่อีเมลของคุณ กดยืนยันแล้วกลับมาเข้าสู่ระบบ",
  },
  "auth.guestNote": {
    en: "Results you made as a guest on this device will be added to your account.",
    th: "ผลสอบที่ทำไว้ในเครื่องนี้ก่อนเข้าสู่ระบบ จะถูกย้ายเข้าบัญชีของคุณอัตโนมัติ",
  },
  "auth.disabled": {
    en: "Accounts are not set up on this site yet — your progress is saved on this device only.",
    th: "เว็บนี้ยังไม่ได้เปิดระบบบัญชี — ความคืบหน้าจะบันทึกในเครื่องนี้เท่านั้น",
  },
  "auth.already": { en: "You are signed in as", th: "คุณเข้าสู่ระบบในชื่อ" },
  "auth.toDash": { en: "Go to dashboard", th: "ไปหน้าสถิติ" },
  "auth.wait": { en: "Please wait…", th: "กรุณารอสักครู่…" },
  "sync.syncing": { en: "Syncing…", th: "กำลังซิงก์…" },
  "sync.synced": { en: "Synced to cloud", th: "ซิงก์กับคลาวด์แล้ว" },
  "sync.offline": { en: "Offline — will sync later", th: "ออฟไลน์ — จะซิงก์ภายหลัง" },
  "sync.now": { en: "Sync now", th: "ซิงก์ตอนนี้" },
  // modes
  "mode.full": { en: "Full Test (200 Q)", th: "Full Test (200 ข้อ)" },
  "mode.lc": { en: "Listening only", th: "Listening เท่านั้น" },
  "mode.rc": { en: "Reading only", th: "Reading เท่านั้น" },
  "mode.part": { en: "Part practice", th: "ฝึกราย Part" },
} as const;

export type DictKey = keyof typeof dict;

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("toeic.lang");
      if (saved === "th" || saved === "en") setLangState(saved);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("toeic.lang", l);
    } catch {}
  };
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const { lang, setLang } = useContext(LangCtx);
  const t = (k: DictKey) => dict[k][lang];
  /** เลือกข้อความจากคู่ {en, th} */
  const pick = (v: { en: string; th: string }) => v[lang];
  return { lang, setLang, t, pick };
}
