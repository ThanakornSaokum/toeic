"""content/vocab/*.txt + content/vocab/exam/*.txt -> public/vocab/words.json + lib/vocabDecks.json

ห้ามลบหรือเปลี่ยนตัวสะกดของคำที่ปล่อยไปแล้ว: id (มาจากตัวสะกด) คือ word_id ใน vocab_progress ของผู้ใช้
สคริปต์จะหยุดถ้ามี id เดิมหายไปจาก words.json"""
import json, re, unicodedata, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "vocab"

def slug(w):
    w = unicodedata.normalize("NFKD", w).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", w).strip("-")

words, decks, errors = {}, [], []
pending_bare = []
main_files = sorted((p for p in SRC.glob("*.txt") if p.name != "examples.txt"), key=lambda p: (p.name != "core.txt", p.name))
base_ids = set()  # คำจาก core/topics — ไฟล์ exam/ ห้ามเขียนทับ
for f in main_files + sorted((SRC / "exam").glob("*.txt")):
    exam = f.parent.name == "exam"
    if exam and not base_ids:
        base_ids = set(words)
    deck = None
    for ln, raw in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            did, en, th = [x.strip() for x in line[1:].split("|")]
            deck = {"id": did, "en": en, "th": th, "group": did.split("-")[0], "words": []}
            decks.append(deck); continue
        if "|" in line:
            p = [x.strip() for x in line.split("|")]
            if len(p) != 6: errors.append(f"{f.name}:{ln} expected 6 fields"); continue
            w, pos, th, syn, ex, exth = p
            e = {"w": w, "p": pos, "m": th, "s": [s.strip() for s in syn.split(",") if s.strip()], "x": ex, "xt": exth}
        elif ";" in line:
            p = [x.strip() for x in line.split(";", 2)]
            if len(p) != 3: errors.append(f"{f.name}:{ln} expected 3 fields"); continue
            e = {"w": p[0], "p": p[1], "m": p[2]}
        else:
            e = None; w = line
        wid = slug(e["w"] if e else w)
        if e and exam:
            if wid in words: errors.append(f"exam/{f.name}:{ln} '{wid}' already exists"); continue
            words[wid] = {"id": wid, **e}
        elif e:
            if wid in words and "x" in words[wid]:
                pass  # keep detailed entry
            else:
                words[wid] = {"id": wid, **e}
        else:
            pending_bare.append((f.name, ln, wid))
        if wid not in deck["words"]:
            deck["words"].append(wid)

for fn, ln, wid in pending_bare:
    if wid not in words: errors.append(f"{fn}:{ln} bare word '{wid}' has no details")

# ประโยคจากข้อสอบจริง (tools/exam_examples.py): id <TAB> ประโยค <TAB> ชุด-ข้อ
EXAM_EX = SRC / "exam" / "examples.tsv"
if EXAM_EX.exists():
    for ln, raw in enumerate(EXAM_EX.read_text(encoding="utf-8").splitlines(), 1):
        wid, ex, src = raw.split("\t")
        if wid in words and wid not in base_ids:
            words[wid]["x"], words[wid]["src"] = ex, src

# ประโยคตัวอย่างเพิ่มเติม (tools/gen_examples.py) — ใช้กับคำที่ยังไม่มีตัวอย่างใน core/topics เท่านั้น
EX = SRC / "examples.txt"
if EX.exists():
    added = 0
    for ln, raw in enumerate(EX.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip() or raw.startswith("#"):
            continue
        p = [x.strip() for x in raw.split("|")]
        if len(p) != 3:
            errors.append(f"examples.txt:{ln} expected 3 fields"); continue
        wid, ex, exth = p
        if wid in words and not words[wid].get("x"):
            words[wid]["x"], words[wid]["xt"] = ex, exth
            added += 1
    print(f"examples.txt: +{added} examples")

# related forms: core/topics ใช้ต้นคำร่วมกัน (เดิม) · คำจากข้อสอบต้องต่างกันแค่คำต่อท้าย (กัน comment/commend ปนกัน)
ids = sorted(base_ids or words)
for wid in ids:
    e = words[wid]
    if " " in e["w"] or len(wid) < 5: continue
    k = 6 if len(wid) >= 7 else len(wid)
    stem = wid[:k]
    rel = [o for o in ids if o != wid and o.startswith(stem) and "-" not in o]
    if rel: e["r"] = rel[:6]
SUFFIX = sorted("ed ing er or ion ation ment ly al ally able ably ible ability ive ively ity ness ful fully less ous ously ant ance ent ently ence ency ist ary ize ship ic ical itive ition itor or ory e y".split(), key=len)
NOT_BASE = {"intern", "apart", "univers", "commun", "minut", "secret", "depart", "moment", "gener", "organ"}
families = {}
for wid in words:
    if "-" in wid: continue
    for b in {wid} | {wid[: -len(x)] for x in SUFFIX if wid.endswith(x)}:
        if len(b) >= 5 and b not in NOT_BASE and wid != "informal":
            families.setdefault(b, set()).add(wid)
for wid, e in words.items():
    if "-" in wid: continue
    rel = {o for b, fam in families.items() if wid in fam for o in fam} - {wid, *e.get("r", [])}
    rel = [o for o in sorted(rel) if wid not in base_ids or o not in base_ids]
    if rel: e["r"] = (e.get("r", []) + rel)[:6]
# which decks each word is in
for d in decks:
    for wid in d["words"]:
        words[wid].setdefault("d", []).append(d["id"])

# ความคืบหน้าของผู้ใช้อ้าง id เหล่านี้อยู่ → ห้ามหาย
OUT = ROOT / "public/vocab/words.json"
if OUT.exists():
    gone = sorted({w["id"] for w in json.loads(OUT.read_text(encoding="utf-8"))} - set(words))
    if gone and "--allow-remove" not in sys.argv:
        errors.append(f"{len(gone)} released word ids would disappear (user progress points to them): {', '.join(gone[:20])} — use --allow-remove to force")
no_ex = [w["w"] for w in words.values() if not w.get("x")]
if no_ex: print("no example:", ", ".join(no_ex))

if errors:
    print("\n".join(errors)); sys.exit(1)
OUT.write_text(json.dumps(list(words.values()), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
meta = [{"id": d["id"], "en": d["en"], "th": d["th"], "group": d["group"], "words": d["words"]} for d in decks]
(ROOT / "lib/vocabDecks.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(words), "words;", ", ".join(f"{d['id']}={len(d['words'])}" for d in decks))
