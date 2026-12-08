"""Parse an auto-transcribed TOEIC LC script into P1/P2 options and P3/P4 set transcripts + stems."""
import re, json, sys


def clean(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([?.!,])", r"\1", s)
    s = s.replace("Go on to the next page.", "").strip()
    return s


def cap(s):
    return s[:1].upper() + s[1:] if s else s


def parse(path):
    t = open(path, encoding="utf-8").read()
    t = t.replace("\r", "")
    # P3/P4 turns are separated by "\n. " -> mark as turn break
    t = re.sub(r"\n\.[ \t]*\n", ".\n", t)
    t = re.sub(r"\n\?[ \t]*\n", "?\n", t)
    t = re.sub(r"\n\.[ \t]*", ". ⏎ ", t)
    t = re.sub(r"\n\?[ \t]*", "? ⏎ ", t)
    t = re.sub(r"\n+", "\n", t)
    out = {"p12": {}, "sets": []}
    p3 = t.find("Part 3")
    head, tail = t[:p3], t[p3:]
    # Part 1/2
    blocks = re.split(r"\nNumber (\d+)\. ", head)
    for i in range(1, len(blocks), 2):
        n = int(blocks[i])
        body = blocks[i + 1]
        body = body.split("\nPart 2")[0]
        lines = body.split("\n")
        stem = clean(lines[0].replace("⏎", ""))
        opts = {}
        cur = None
        for ln in lines[1:]:
            m = re.match(r"\s*([ABCD])\.\s*(.*)", ln)
            if m:
                cur = m.group(1)
                opts[cur] = m.group(2)
            elif cur:
                opts[cur] += " " + ln
        for k in opts:
            v = clean(opts[k].replace("⏎", ""))
            v = re.split(r" Statement [A-D]\.", v)[0]
            opts[k] = cap(v)
        out["p12"][n] = {"stem": cap(stem) if n >= 7 else "", "options": opts}
    # Part 3/4
    parts = re.split(r"\n(Questions \d+(?: through |-)\d+ refer to [^\n]*)", tail)
    for i in range(1, len(parts), 2):
        title = parts[i].strip()
        body = parts[i + 1].split("\nPart 4")[0]
        nums = list(map(int, re.findall(r"\d+", title)[:2]))
        segs = re.split(r"\nNumber (\d+)\.\s*", body)
        transcript = segs[0]
        turns = [clean(x) for x in transcript.split("⏎") if clean(x)]
        stems = {}
        for j in range(1, len(segs), 2):
            stems[int(segs[j])] = cap(clean(segs[j + 1].replace("⏎", "")))
        out["sets"].append({"title": title, "range": nums, "turns": turns, "stems": stems})
    return out


if __name__ == "__main__":
    d = parse(sys.argv[1])
    json.dump(d, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
    print(len(d["p12"]), "p12;", len(d["sets"]), "sets")
    for s in d["sets"]:
        print(s["range"], len(s["turns"]), list(s["stems"].keys()))
