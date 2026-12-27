"""Turns dictionary pinyin with numbers (ni3 hao3) into marked pinyin (nǐhǎo)."""
import re

MARKS = {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ"}


def syllable(text):
    match = re.match(r"^([A-Za-zü:]+)([1-5])$", text)
    if not match:
        return text
    base = match[1].replace("u:", "ü").replace("U:", "Ü")
    tone = int(match[2])
    if tone == 5:
        return base
    low = base.lower()
    if "a" in low:
        at = low.find("a")
    elif "e" in low:
        at = low.find("e")
    elif "ou" in low:
        at = low.find("o")
    else:
        at = max(low.rfind(v) for v in "iouü")
    if at < 0:
        return base
    mark = MARKS[low[at]][tone - 1]
    return base[:at] + (mark.upper() if base[at].isupper() else mark) + base[at + 1 :]


def word(numbered, chinese=""):
    """Joins the syllables, and writes 不 and 一 the way they are said."""
    parts = numbered.split()
    if len(parts) == len(chinese):
        for i, char in enumerate(chinese):
            after = parts[i + 1][-1] if i + 1 < len(parts) else ""
            if char == "不" and parts[i] == "bu4" and after == "4":
                parts[i] = "bu2"
            before = chinese[i - 1] if i else ""
            if char == "一" and parts[i] == "yi1" and after and (not before or before not in "第十期"):
                parts[i] = "yi2" if after == "4" else "yi4" if after != "5" else "yi1"
    out = ""
    for part in parts:
        said = syllable(part)
        if out and out[-1].isalpha() and said and said[0].lower() in "aāáǎàeēéěèoōóǒò":
            out += "'"
        out += said
    return out
