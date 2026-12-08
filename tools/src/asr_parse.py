"""แปลงผลถอดเสียง (faster-whisper .jsonl) ของไฟล์ Listening เป็นโครงสร้างเดียวกับ parse_script.parse()
พร้อม timestamp ของแต่ละข้อ (ใช้กับชุดที่ไม่มีไฟล์ script เช่น เทาเทา)"""
import json, re


def _cap(s):
    s = s.strip()
    return s[:1].upper() + s[1:] if s else s


def _clean(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = s.replace(" Go on to the next page.", "").replace("Go on to the next page.", "")
    return s.strip()


def parse_asr(path):
    segs = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
    # build stream with char offsets -> segment start time
    text, starts = "", []
    for sg in segs:
        if text:
            text += " "
        starts.append((len(text), sg["s"], sg["e"]))
        text += sg["t"].strip()

    def time_at(pos):
        t = 0.0
        for off, s, e in starts:
            if off <= pos:
                t = s
            else:
                break
        return t

    out = {"p12": {}, "sets": [], "timing": {"q": {}, "sets": []}}
    # ---- Part 1/2 markers
    marks = {}
    pos = 0
    for n in range(1, 32):
        words = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six"}
        pat = rf"Number (?:{n}|{words.get(n, 'zzz')})\b\.?"
        m = re.compile(pat, re.I if n <= 6 else 0).search(text, pos)
        if n == 7:
            # ข้ามประโยค "let us begin with question number 7"
            mm = re.compile(r"Number 7\b\.?").search(text, pos)
            m = mm or m
        if not m:
            continue
        marks[n] = m
        pos = m.end()
    p3 = re.compile(r"Part 3\b|Questions 32 (?:through|to|-)").search(text, pos)
    p3pos = p3.start() if p3 else len(text)
    for n, m in marks.items():
        end = marks[n + 1].start() if n + 1 in marks else p3pos
        body = text[m.end():end]
        body = re.split(r"\bPart 2\b", body)[0] if n == 6 else body
        parts = re.split(r"(?:^|\s)([ABCD])[.,]\s", " " + body)
        stem = _clean(parts[0])
        opts = {}
        for i in range(1, len(parts) - 1, 2):
            opts[parts[i]] = _cap(_clean(parts[i + 1]))
        if n <= 6:
            stem = ""
            opts = {k: v for k, v in opts.items() if k in "ABCD"}
        else:
            opts = {k: v for k, v in opts.items() if k in "ABC"}
        out["p12"][n] = {"stem": _cap(stem), "options": opts}
        st = time_at(m.start())
        en = time_at(end) - 0.3 if (n + 1 in marks and n not in (6, 31)) else st + (22 if n <= 6 else 16)
        out["timing"]["q"][str(n)] = [round(max(0, st - 0.3), 1), round(en, 1)]

    # ---- Part 3/4 sets
    set_re = re.compile(r"(\d{1,4})\s?(?:through|to|-)\s?(\d{2,3})[,.]?\s+refers? to[^.]*\.", re.I)
    sm = list(set_re.finditer(text, p3pos))
    for i, m in enumerate(sm):
        b = int(m.group(2))
        a = b - 2
        nxt = sm[i + 1].start() if i + 1 < len(sm) else len(text)
        body = text[m.end():nxt]
        body = re.split(r"\bPart 4\b", body)[0]
        qs = list(re.finditer(rf"(?:Number |\s)({a}|{a+1}|{a+2})\.\s|Number ({a}|{a+1}|{a+2})\b", body))
        conv = body[: qs[0].start()] if qs else body
        stems = {}
        for j, q in enumerate(qs):
            qe = qs[j + 1].start() if j + 1 < len(qs) else len(body)
            stem = _clean(body[q.end():qe])
            stem = re.sub(r"\s*(Questions?|Question|As|In)\s*$", "", stem)
            stems[int(q.group(1) or q.group(2))] = _cap(stem)
        # split conversation into turns by sentence groups (~2-3 sentences)
        sents = re.split(r"(?<=[.?!])\s+", _clean(conv))
        turns, cur = [], ""
        for s_ in sents:
            cur = (cur + " " + s_).strip()
            if len(cur) > 160:
                turns.append(cur)
                cur = ""
        if cur:
            turns.append(cur)
        out["sets"].append({"title": m.group(0), "range": [a, b], "turns": turns, "stems": stems})
        st = time_at(m.start())
        en = time_at(nxt) - 0.5 if i + 1 < len(sm) else starts[-1][2]
        out["timing"]["sets"].append([round(max(0, st - 0.3), 1), round(en, 1)])
    return out


if __name__ == "__main__":
    import sys
    d = parse_asr(sys.argv[1])
    print(len(d["p12"]), "p12;", len(d["sets"]), "sets")
    for n in (1, 7, 31):
        print(n, d["p12"].get(n), d["timing"]["q"].get(str(n)))
    for s in d["sets"][:2] + d["sets"][-1:]:
        print(s["range"], s["stems"], s["turns"][:2])
    print([s["range"][0] for s in d["sets"]])
