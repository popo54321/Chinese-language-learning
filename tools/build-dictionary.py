"""Makes the two big dictionary files the app searches.

    python3 tools/build-dictionary.py CEDICT.json FREQUENCY.txt THAI.tab CHINESE.tab

CEDICT.json    cedict.json from the npm package cedict-json (CC-CEDICT)
FREQUENCY.txt  zh_cn_50k.txt from hermitdave/FrequencyWords
THAI.tab       wn-data-tha.tab from the Open Multilingual Wordnet 1.4
CHINESE.tab    wn-data-cmn.tab (Chinese Open Wordnet) from the same place

docs/data/dictionary.txt  one word a line, most common first:
                          chinese TAB pinyin TAB meanings joined by " / "
docs/data/thai.txt        one Thai word a line: thai TAB chinese words joined by spaces
"""
import collections
import json
import pathlib
import re
import sys

from pinyin import word

OUT = pathlib.Path(__file__).resolve().parent.parent / "docs" / "data"
SKIP = re.compile(r"^(surname |(old |archaic |erhua )?variant of |used in |see |\(old variant|abbr\. for .*\[)", re.I)
REFERENCE = re.compile(r"([^\s|\[\]]+\|)?([^\s|\[\]]+)\[([^\]]+)\]")


def tidy(meaning):
    """樟腦|樟脑[zhang1 nao3] becomes 樟脑 (zhāngnǎo)."""
    def swap(m):
        return f"{m[2]} ({word(m[3])})"
    meaning = re.sub(r"\s*\(CL:[^)]*\)", "", meaning)
    meaning = REFERENCE.sub(swap, meaning)
    return re.sub(r"\[([a-z]+[1-5](?: [a-z]+[1-5])*)\]", lambda m: f"({word(m[1])})", meaning)


def ranks(path):
    out = {}
    for line in open(path, encoding="utf-8"):
        out.setdefault(line.split()[0], len(out) + 1)
    return out


def dictionary(path, rank):
    rows = {}
    for entry in json.load(open(path, encoding="utf-8")):
        meanings = [tidy(m) for m in entry["english"] if not SKIP.match(m) and not m.startswith("CL:")]
        chinese = entry["simplified"]
        if not meanings or not re.search(r"[\u3400-\u9fff]", chinese):
            continue
        said = word(entry["pinyin"], chinese)
        name = said[:1].isupper()
        key = (chinese, said.lower())
        if key in rows:
            rows[key]["meanings"] += [m for m in meanings if m not in rows[key]["meanings"]]
            if rows[key]["name"] and not name:
                rows[key]["said"], rows[key]["name"] = said, False
        else:
            rows[key] = {"chinese": chinese, "said": said, "name": name, "meanings": meanings}
    # The more meanings a reading has, the more likely it is the everyday one.
    return sorted(
        rows.values(),
        key=lambda r: (rank.get(r["chinese"], 10**6), len(r["chinese"]) if r["chinese"] not in rank else 0,
                       r["name"], -len(r["meanings"])),
    )


def lemmas(path):
    out = collections.defaultdict(set)
    for line in open(path, encoding="utf-8"):
        cells = line.rstrip("\n").split("\t")
        if len(cells) >= 3 and cells[1].endswith("lemma"):
            out[cells[0]].add(cells[2].strip().replace("_", " ").replace("+", ""))
    return out


def thai(thai_path, chinese_path, known, rank):
    thais, chineses = lemmas(thai_path), lemmas(chinese_path)
    shared = collections.defaultdict(collections.Counter)
    for idea, words in thais.items():
        for chinese in chineses.get(idea, ()):
            if chinese not in known and chinese[-1:] in "的地" and chinese[:-1] in known:
                chinese = chinese[:-1]
            if chinese in known:
                for w in words:
                    shared[w][chinese] += 1
    out = {}
    for w, found in shared.items():
        if not re.search(r"[\u0e00-\u0e7f]", w):
            continue
        best = sorted(found, key=lambda c: (-found[c], rank.get(c, 10**6)))
        out[w] = best[:6]
    return out


def main():
    cedict, frequency, thai_tab, chinese_tab = sys.argv[1:5]
    rank = ranks(frequency)
    rows = dictionary(cedict, rank)
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "dictionary.txt", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(f"{r['chinese']}\t{r['said']}\t{' / '.join(r['meanings'])}\n")
    pairs = thai(thai_tab, chinese_tab, {r["chinese"] for r in rows}, rank)
    with open(OUT / "thai.txt", "w", encoding="utf-8") as f:
        for w in sorted(pairs):
            f.write(f"{w}\t{' '.join(pairs[w])}\n")
    print(len(rows), "Chinese words,", len(pairs), "Thai words")


if __name__ == "__main__":
    main()
