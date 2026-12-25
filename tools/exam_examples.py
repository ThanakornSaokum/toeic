"""
หาประโยคจากข้อสอบจริง (public/data/*.json) มาเป็นตัวอย่างให้คำใน content/vocab/exam/*.txt

    pip install nltk wordfreq
    python -m nltk.downloader averaged_perceptron_tagger_eng punkt_tab wordnet
    python tools/exam_examples.py          # หาเฉพาะคำที่ยังไม่มีใน examples.tsv
    python tools/exam_examples.py --all    # เลือกใหม่ทุกคำ
    python tools/build_vocab.py            # รวมเข้า public/vocab/words.json

ผลลัพธ์: content/vocab/exam/examples.tsv   รูปแบบ: word-id <TAB> ประโยค <TAB> ชุด-ข้อ (เช่น rw1-45)
คำที่ไม่พบในข้อสอบเลยจะพิมพ์รายชื่อออกมา (ไม่เขียนลงไฟล์)
"""
import collections, functools, json, pathlib, re, sys
from nltk import pos_tag, sent_tokenize
from nltk.corpus import wordnet as wn
from wordfreq import zipf_frequency as zipf

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "vocab" / "exam"
OUT = SRC / "examples.tsv"
TAGS = {"n": "N", "v": "V", "phr v": "V", "adj": "JV", "adv": "R", "prep": "", "conj": "", "phr": "", "adj phr": ""}
SKIP = {"sth", "sb", "someone", "something", "one's", "one", "s"}
OBJ = {"my", "your", "his", "her", "our", "their", "the", "a", "an", "it", "them", "you", "us", "me", "him", "any", "some", "this", "that", "all"}


@functools.lru_cache(None)
def morphy(w, p):
    return wn.morphy(w, p)


def slug(w):
    return re.sub(r"[^a-z0-9]+", "-", w.lower()).strip("-")


def clean(s):
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)|<[^>]+>", " ", s)
    s = re.sub(r"\*\*\([A-D]\)\*\*|\*\*[^*:]{1,28}:\*\*|^\s*\([A-D]\)", " ", s)
    s = re.sub(r"\[+\d\]+|^\s*\((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[^)]*\)", " ", s)  # ป้าย [[3]] / วันที่ข่าว
    s = re.sub(r"[*#`>]+", " ", s)
    return re.sub(r"\s+", " ", s).strip(" -–•·")


def sentences():
    out, seen = [], set()

    def add(text, tid, n, part, kind):
        for s in sent_tokenize(clean(text)):
            s = re.sub(r"\s+([,.;:?!])", r"\1", s.strip(" -–•·—"))
            if s and s.lower() not in seen:
                seen.add(s.lower())
                out.append((s, tid, n, part, kind))

    for f in sorted((ROOT / "public" / "data").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        tid = d["id"]
        for q in d["questions"]:
            if q["part"] == 5:
                add(re.sub(r"[-_]{3,}", lambda _: q["options"][q["answer"]], q["stem"]), tid, q["number"], 5, "p5")
            else:
                add(q["stem"], tid, q["number"], q["part"], "q")
                for o in q["options"].values():
                    add(o, tid, q["number"], q["part"], "opt")
        ans = {str(q["number"]): q["options"][q["answer"]] for q in d["questions"] if q["part"] == 6}
        for g in d["groups"]:
            n = g["questionNumbers"][0]
            for line in g.get("transcript") or []:
                add(line, tid, n, g["part"], "lc")
            for k in ("passage", "graphic"):
                text = re.sub(r"[-_]*\s*[\[(](1[34]\d)[\])]\s*[-_]*", lambda m: f" {ans[m[1]]} " if m[1] in ans else m[0], g.get(k) or "")
                for line in text.split("\n"):
                    if "|" not in line:
                        add(line, tid, n, g["part"], "rc")
    return out


rarity = functools.lru_cache(None)(lambda w: zipf(w, "en"))


def lemma_ok(tok, base, pos):
    """tok เป็นรูปผันของ base หรือไม่"""
    t, b = tok.lower(), base.lower()
    if t == b:
        return True
    if "n" in pos and (morphy(t, "n") == b or t in (b + "s", b + "es")):
        return True
    if ("v" in pos or "phr v" in pos or "phr" in pos or "adj phr" in pos) and morphy(t, "v") == b:
        return True
    if "adj" in pos and morphy(t, "a") == b and t.startswith(b[:3]) and t.endswith(("er", "est")):
        return True
    return False


def find_game(sentence, head):
    """กติกาเดียวกับ findInSentence ใน lib/games.ts — ต้องชี้ไปคำเดียวกัน ไม่งั้นเกมเติมคำจะเว้นช่องผิดที่"""
    parts = [p for p in re.findall(r"[a-z]+", head.lower()) if p not in SKIP]
    stem = lambda p: (p[:-1] if p[-1] in "ey" else p) if len(p) > 4 else p
    m = re.search(r"\b" + r"[\s-]+(?:\w+\s+)?".join(re.escape(stem(p)) + "[a-z]*" for p in parts), sentence, re.I)
    return m.span() if m else None


def main():
    entries = []
    for f in sorted(SRC.glob("*.txt")):
        for line in f.read_text(encoding="utf-8").splitlines():
            p = [x.strip() for x in line.split(";", 2)]
            if len(p) == 3 and line[0] not in "#@":
                entries.append((slug(p[0]), p[0], [x.strip() for x in p[1].split("/")]))
    done = {}
    if OUT.exists() and "--all" not in sys.argv:
        done = dict((l.split("\t")[0], l) for l in OUT.read_text(encoding="utf-8").splitlines() if l.count("\t") == 2)

    # คำที่เขียนประโยคเองไว้ใน content/vocab/examples.txt แล้ว → ไม่ต้องหาจากข้อสอบ
    hand = {l.split("|")[0].strip() for l in (SRC.parent / "examples.txt").read_text(encoding="utf-8").splitlines() if l.count("|") == 2}
    entries = [e for e in entries if e[0] not in hand]
    done = {k: v for k, v in done.items() if k not in hand}

    sents = sentences()
    toks = [[(m.group(), m.start(), m.end()) for m in re.finditer(r"[A-Za-z]+(?:'[a-z]+)?", s[0])] for s in sents]
    index = collections.defaultdict(list)
    for i, ts in enumerate(toks):
        for j, t in enumerate(ts):
            w = t[0].lower()
            for key in {w, *(morphy(w, p) for p in "nva")} - {None}:
                index[key].append((i, j))

    quality = []
    for (s, _, _, part, kind), ts in zip(sents, toks):
        n = len(ts)
        q = 0.0
        q += 3 if s[0].isupper() and s[-1] in ".?!" else 0
        q += 3 if 7 <= n <= 18 else 1.5 if 5 <= n <= 24 else 0
        q += {"p5": 2, "lc": 1, "rc": 0.5}.get(kind, 0) + (1 if part == 1 else 0)
        q -= 0.4 * sum(1 for t in ts[1:] if t[0][0].isupper() and t[0] != "I")
        q -= 3 * sum(1 for t in ts if rarity(t[0]) < 1.8 and t[0][0].islower())
        q -= 5 if re.search(r"--|__|\[|\]|\(\d|[|{}\\=@]|https?:|www\.|[A-Za-z]\d[a-z]|[^\x00-\x7f‘’“”–—é£€°]", s) else 0
        q -= 0.3 * len(re.findall(r"\d+", s)) + (1 if s.count('"') % 2 else 0)
        quality.append(q)

    tagged = {}
    def tag(i):
        if i not in tagged:
            tagged[i] = [t for _, t in pos_tag([t[0] for t in toks[i]])] if toks[i] else []
        return tagged[i]

    used, rows, missing, weak = collections.Counter(), {}, [], []
    for wid, head, pos in entries:
        if wid in done:
            rows[wid] = done[wid]; continue
        if wid in rows:
            continue
        parts = [p for p in re.findall(r"[a-z]+(?:'[a-z]+)?", head.lower()) if p not in SKIP]
        cand = []
        for i, j in index[parts[0]]:
            ts, k, ok = toks[i], j, lemma_ok(toks[i][j][0], parts[0], pos)
            for a, b in zip(parts, parts[1:]):
                if not ok:
                    break
                k += 1
                if k < len(ts) and not lemma_ok(ts[k][0], b, pos) and ts[k][0].lower() in OBJ and ("phr v" in pos or "phr" in pos):
                    k += 1  # turn it off / meet the deadline
                ok = k < len(ts) and lemma_ok(ts[k][0], b, pos) and not re.search(r"[.,;:?!]", sents[i][0][ts[k - 1][2]:ts[k][1]])
            if ok and len(ts) >= 4 and not ("n" not in pos and ts[j][0][0].isupper() and j > 0):
                cand.append((quality[i], i, j, k))
        if not cand:
            missing.append(head); continue
        cand.sort(reverse=True)
        best, bs = None, -99
        want = "".join(TAGS.get(p, "") for p in pos)
        for q, i, j, k in cand[:40]:
            span = find_game(sents[i][0], head)
            sc = q - 1.5 * used[i]
            if not span or span[0] != toks[i][j][1]:
                sc -= 4
            if want and len(parts) == 1:
                t = tag(i)[j][0]
                sc -= 0 if t in want and not (t == "V" and pos == ["adj"] and not head.endswith(("ed", "ing"))) else 4
            if len(parts) == 1 and pos[0] == "n" and toks[i][j][0][0].isupper() and j > 0:
                sc -= 3
            if sc > bs:
                best, bs = i, sc
        used[best] += 1
        s, tid, n, _, _ = sents[best]
        rows[wid] = f"{wid}\t{s}\t{tid}-{n}"
        if bs < 3.5:
            weak.append((round(bs, 1), head, "/".join(pos), s[:150]))
    OUT.write_text("\n".join(rows[w] for w in dict.fromkeys(e[0] for e in entries) if w in rows) + "\n", encoding="utf-8")
    print(len(rows), "examples;", len(missing), "not found in the tests;", len(weak), "weak")
    print("MISSING:", " | ".join(missing))
    for w in sorted(weak):
        print("WEAK", *w, sep=" ~ ")


if __name__ == "__main__":
    main()
