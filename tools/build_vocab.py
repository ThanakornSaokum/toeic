"""content/vocab/*.txt -> public/vocab/words.json + lib/vocabDecks.json"""
import json, re, unicodedata, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "vocab"

def slug(w):
    w = unicodedata.normalize("NFKD", w).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", w).strip("-")

words, decks, errors = {}, [], []
pending_bare = []
for f in sorted((p for p in SRC.glob("*.txt") if p.name != "examples.txt"), key=lambda p: (p.name != "core.txt", p.name)):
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
        if e:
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

# related forms: share a stem prefix
ids = sorted(words)
for wid, e in words.items():
    if " " in e["w"] or len(wid) < 5: continue
    k = 6 if len(wid) >= 7 else len(wid)
    stem = wid[:k]
    rel = [o for o in ids if o != wid and o.startswith(stem) and "-" not in o]
    if rel: e["r"] = rel[:6]
# which decks each word is in
for d in decks:
    for wid in d["words"]:
        words[wid].setdefault("d", []).append(d["id"])

if errors:
    print("\n".join(errors)); sys.exit(1)
(ROOT / "public/vocab/words.json").write_text(json.dumps(list(words.values()), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
meta = [{"id": d["id"], "en": d["en"], "th": d["th"], "group": d["group"], "words": d["words"]} for d in decks]
(ROOT / "lib/vocabDecks.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(words), "words;", ", ".join(f"{d['id']}={len(d['words'])}" for d in decks))
