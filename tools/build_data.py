#!/usr/bin/env python3
"""
สร้างไฟล์ข้อมูลข้อสอบ public/data/test{N}.json จาก
  - content/test{N}-*.txt   (ข้อสอบ + เฉลย ในรูปแบบ DSL อ่านง่าย)
  - tools/src/script{N}.txt (Audio script)
  - tools/src/keys/*.txt    (คีย์คำตอบสำหรับตรวจทาน)
  - tools/src/timing.json   (เวลาเริ่ม/จบของแต่ละข้อในไฟล์เสียง)
ใช้:  python3 tools/build_data.py
"""
import json, os, re, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools", "src"))
from parse_script import parse  # noqa: E402

from asr_parse import parse_asr  # noqa: E402

# รายการข้อสอบทั้งหมด: id, หมวด (book), ลำดับ, prefix ของไฟล์ content, คีย์, แหล่ง script
TESTS = [
    {"id": "gb1", "book": "green-blue", "num": 1, "content": "test1-", "img": "t1-", "keyL": "L1", "keyR": "R1", "script": "script1.txt", "timing": "1"},
    {"id": "gb2", "book": "green-blue", "num": 2, "content": "test2-", "img": "t2-", "keyL": "L2", "keyR": "R2", "script": "script2.txt", "timing": "2"},
    {"id": "gb3", "book": "green-blue", "num": 3, "content": "test3-", "img": "t3-", "keyL": "L3", "keyR": None, "script": "script3.txt", "timing": "3"},
] + [
    {"id": f"gg{i}", "book": "grey-grey", "num": i, "content": f"gg{i}-", "img": f"gg{i}-", "keyL": f"GL{i}", "keyR": f"GR{i}", "asr": f"asr/gg{i}.jsonl"}
    for i in range(1, 6)
] + [
    # 4 เล่มใหม่: ไฟล์ใน public/data สร้างจาก OCR + ถอดเสียงไว้แล้ว สคริปต์นี้ไม่เขียนทับ แค่อ่านมาทำรายการ
    {"id": f"{pre}{i}", "book": book, "num": i, "prebuilt": True}
    for pre, book in (("rw", "red-white"), ("pw", "pink-white"), ("bp", "blue-purple"), ("ob", "orange-blue"))
    for i in range(1, 6)
]


def is_prebuilt(cfg):
    """ใช้ public/data เดิม: เล่มที่ไม่มีไฟล์ content หรือชุดที่ไฟล์ถอดเสียงต้นทางไม่ได้อยู่ใน repo (กันบทพูด/เวลาเสียงหาย)"""
    if cfg.get("prebuilt"):
        return True
    return bool(cfg.get("asr")) and not os.path.exists(os.path.join(ROOT, "tools", "src", cfg["asr"]))


PART_RANGES = [(1, 1, 6), (2, 7, 31), (3, 32, 70), (4, 71, 100), (5, 101, 130), (6, 131, 146), (7, 147, 200)]
LETTERS = "ABCD"
TAGS = {"S", "A", "B", "C", "D", "ANS", "EV", "WHY", "XA", "XB", "XC", "XD", "GT", "GR", "GE", "VOC"}


def part_of(n):
    for p, a, b in PART_RANGES:
        if a <= n <= b:
            return p
    raise ValueError(n)


def load_key(name):
    p = os.path.join(ROOT, "tools", "src", "keys", name + ".txt")
    if not os.path.exists(p):
        return {}
    return {int(m[0]): m[1] for m in re.findall(r"(\d+)([ABCD])", open(p).read())}


def parse_dsl(path):
    groups, qs = [], {}
    cur_g = cur_q = None
    last = None  # (obj, key)
    block = None
    buf = []
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        if block:
            if line.strip() == "@end":
                cur_g[block] = "\n".join(buf).strip("\n")
                block, buf = None, []
            else:
                buf.append(line)
            continue
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        m = re.match(r"^GROUP\s+(\d+)(?:-(\d+))?\s*(?:\|\s*(.*))?$", s)
        if m:
            a = int(m[1]); b = int(m[2] or m[1])
            cur_g = {"range": list(range(a, b + 1)), "title": (m[3] or "").strip()}
            groups.append(cur_g)
            cur_q = None
            continue
        if s.startswith("@"):
            name = s[1:].strip()
            if name in ("passage", "graphic", "transcript"):
                block, buf = name, []
                continue
        m = re.match(r"^IMG\s+(\S+)$", s)
        if m and cur_g is not None:
            cur_g["image"] = m[1]
            continue
        m = re.match(r"^Q\s+(\d+)$", s)
        if m:
            n = int(m[1])
            cur_q = qs.setdefault(n, {"number": n})
            last = None
            continue
        m = re.match(r"^([A-Z]{1,3}):\s?(.*)$", s)
        if m and m[1] in TAGS and cur_q is not None:
            k, v = m[1], m[2].strip()
            if k == "GE":
                cur_q.setdefault("GE", []).append(v)
                last = (cur_q["GE"], len(cur_q["GE"]) - 1)
            else:
                cur_q[k] = v
                last = (cur_q, k)
            continue
        # continuation
        if last is not None:
            obj, k = last
            sep = "\n" if k in ("GR",) else " "
            obj[k] = (obj[k] + sep + s).strip()
            continue
        print(f"  ! ignored line in {os.path.basename(path)}: {s[:60]}")
    return groups, qs


QWORDS = r"^(who|what|when|where|why|how|which|whose|do|does|did|is|are|was|were|will|would|could|can|should|have|has|shall|may|according)\b"


def fix_stem(stem, p):
    stem = re.sub(r"\b(\w+) \1\b", r"\1", stem, flags=re.I)
    if re.match(QWORDS, stem, re.I) and stem.endswith("."):
        if p != 2 or not re.search(r"\b(I|we)'m not sure\b", stem):
            stem = stem[:-1] + "?"
    if re.search(r"\. Right\.$", stem):
        stem = stem[: -len(". Right.")] + ", right?"
    if p in (3, 4) and not stem.endswith(("?", '"')):
        stem += "?"
    return stem


def turns_to_text(turns):
    return turns


def build(cfg):
    tid = cfg["id"]
    files = sorted(glob.glob(os.path.join(ROOT, "content", f"{cfg['content']}*.txt")))
    if not files:
        return None
    dsl_groups, dsl_qs = [], {}
    for f in files:
        g, q = parse_dsl(f)
        dsl_groups += g
        for n, v in q.items():
            dsl_qs.setdefault(n, {}).update(v)

    # OCR fallback: stems/options extracted from the book scan
    for part in ("lc", "rc"):
        of = os.path.join(ROOT, "tools", "src", "ocr", f"{tid}-{part}.json")
        if os.path.exists(of):
            for k, v in json.load(open(of)).items():
                n = int(k)
                if n in dsl_qs:
                    for kk, vv in v.items():
                        dsl_qs[n].setdefault(kk, vv)

    src_dir = os.path.join(ROOT, "tools", "src")
    timing = None
    if cfg.get("script") and os.path.exists(os.path.join(src_dir, cfg["script"])):
        sc = parse(os.path.join(src_dir, cfg["script"]))
        timing = json.load(open(os.path.join(src_dir, "timing.json"))).get(cfg["timing"])
    elif cfg.get("asr") and os.path.exists(os.path.join(src_dir, cfg["asr"])):
        sc = parse_asr(os.path.join(src_dir, cfg["asr"]))
        timing = sc["timing"]
    else:
        sc = {"p12": {}, "sets": []}
    keyL = load_key(cfg["keyL"]) if cfg.get("keyL") else {}
    keyR = load_key(cfg["keyR"]) if cfg.get("keyR") else {}
    key = {**keyL, **keyR}

    has_lc = any(n <= 100 for n in dsl_qs)
    has_rc = any(n > 100 for n in dsl_qs)

    # กลุ่มที่ระบุใน DSL
    gmap = {}
    for g in dsl_groups:
        for n in g["range"]:
            gmap[n] = g
    groups_out, questions_out = [], []
    seen_groups = set()
    problems = []
    numbers = sorted(dsl_qs)
    set_idx = {s["range"][0]: s for s in sc["sets"]}

    for n in numbers:
        p = part_of(n)
        src = dsl_qs[n]
        g = gmap.get(n)
        gid = f"t{tid}-g{(g['range'][0] if g else n)}"
        if gid not in seen_groups:
            seen_groups.add(gid)
            rng = g["range"] if g else [n]
            go = {"id": gid, "part": p, "section": "LC" if p <= 4 else "RC", "questionNumbers": rng}
            if g and g.get("title"):
                go["title"] = g["title"]
            if p == 1:
                go["image"] = f"/images/{cfg['img']}p{n}.jpg"
            if g and g.get("image"):
                go["image"] = "/images/" + g["image"]
            if p in (1, 2):
                s12 = sc["p12"].get(n, {})
                lines = []
                if p == 2 and src.get("S", s12.get("stem")):
                    lines.append(f"**Q:** {src.get('S', s12.get('stem'))}")
                for L in LETTERS:
                    v = src.get(L, s12.get("options", {}).get(L))
                    if v:
                        lines.append(f"**({L})** {v}")
                go["transcript"] = lines
                if timing and str(n) in timing["q"]:
                    go["audio"] = timing["q"][str(n)]
            if p in (3, 4):
                st = set_idx.get(rng[0])
                if g and g.get("transcript"):
                    go["transcript"] = [x for x in g["transcript"].split("\n") if x.strip()]
                elif st:
                    go["transcript"] = st["turns"]
                k = (rng[0] - 32) // 3
                if timing and k < len(timing["sets"]):
                    go["audio"] = timing["sets"][k]
            if g:
                for k in ("graphic", "passage"):
                    if g.get(k):
                        go[k] = g[k]
            groups_out.append(go)

        # คำถาม
        stem = src.get("S", "")
        if not stem and p == 2:
            stem = sc["p12"].get(n, {}).get("stem", "")
        if not stem and p in (3, 4):
            for s in sc["sets"]:
                if n in s["stems"] or str(n) in s["stems"]:
                    stem = s["stems"].get(n) or s["stems"].get(str(n)) or ""
        if not src.get("S") and stem:
            stem = fix_stem(stem, p)
        opts = {}
        for L in LETTERS:
            v = src.get(L)
            if v is None and p in (1, 2):
                v = sc["p12"].get(n, {}).get("options", {}).get(L)
            if v is not None:
                opts[L] = v
        ans = key.get(n) or src.get("ANS")
        if src.get("ANS") and key.get(n) and src["ANS"] != key[n]:
            problems.append(f"Q{n}: DSL ANS {src['ANS']} != key {key[n]}")
        if not ans:
            problems.append(f"Q{n}: no answer")
        exp = {"why": src.get("WHY", ""), "distractors": {}}
        if src.get("EV"):
            exp["evidence"] = src["EV"]
        for L in opts:
            if L != ans:
                if src.get("X" + L):
                    exp["distractors"][L] = src["X" + L]
                else:
                    problems.append(f"Q{n}: missing X{L}")
        if src.get("GT"):
            exp["grammar"] = {"topic": src["GT"], "rule": src.get("GR", ""), "examples": src.get("GE", [])}
        if src.get("VOC"):
            exp["vocab"] = [x.strip() for x in src["VOC"].split(";") if x.strip()]
        if not exp["why"]:
            problems.append(f"Q{n}: missing WHY")
        need = 3 if p == 2 else 4
        if len(opts) != need:
            problems.append(f"Q{n}: has {len(opts)} options")
        if p in (5, 6) and not src.get("GT") and p == 5:
            pass
        questions_out.append({
            "id": f"t{tid}-{n}", "number": n, "part": p, "groupId": gid,
            "stem": stem, "options": opts, "answer": ans, "explanation": exp,
        })

    expected = (list(range(1, 101)) if has_lc else []) + (list(range(101, 201)) if has_rc else [])
    missing = sorted(set(expected) - set(numbers))
    if missing:
        problems.append(f"missing questions: {missing[:15]}{'…' if len(missing) > 15 else ''} ({len(missing)})")

    data = {
        "id": tid, "book": cfg["book"], "number": cfg["num"], "title": f"Test {cfg['num']}",
        "audio": f"/audio/{tid}.mp3" if has_lc else None,
        "hasListening": has_lc, "hasReading": has_rc,
        "groups": groups_out, "questions": questions_out,
    }
    return data, problems


def main():
    metas = []
    os.makedirs(os.path.join(ROOT, "public", "data"), exist_ok=True)
    only = sys.argv[1:]
    for cfg in TESTS:
        tid = cfg["id"]
        out = os.path.join(ROOT, "public", "data", f"{tid}.json")
        if is_prebuilt(cfg):
            data, problems = json.load(open(out, encoding="utf-8")), []
            if cfg.get("asr"):
                print(f"{tid}: ไม่พบ tools/src/{cfg['asr']} — ใช้ public/data เดิม ไม่สร้างใหม่")
        else:
            r = build(cfg)
            if not r:
                continue
            data, problems = r
            with open(out, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        parts = sorted({q["part"] for q in data["questions"]})
        if any(pr.startswith("missing questions") for pr in problems):
            print(f"{tid}: incomplete ({len(data['questions'])} questions) — not listed yet")
            continue
        metas.append({"id": tid, "book": cfg["book"], "number": cfg["num"], "title": data["title"], "hasListening": data["hasListening"],
                      "hasReading": data["hasReading"], "questionCount": len(data["questions"]), "parts": parts})
        print(f"{tid}: {len(data['questions'])} questions, {len(data['groups'])} groups, {os.path.getsize(out)//1024} KB")
        if only and tid not in only:
            problems = problems[:3]
        for p in problems[:40]:
            print("   -", p)
        if len(problems) > 40:
            print(f"   … {len(problems)-40} more")
    json.dump(metas, open(os.path.join(ROOT, "lib", "tests.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
