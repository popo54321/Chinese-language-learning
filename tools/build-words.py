"""Makes docs/data/words.json from the lists in data/. Run after changing any list.

    python3 tools/build-words.py
"""
import csv
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEVELS = [
    ("First words", "开口", 'Say yes, no, want, where, how much, and "say it again"'),
    ("Family and being a guest", "家", "Greet relatives, sit down to a meal, say thank you"),
    ("Food and drink", "吃", "Order, refuse, and ask for less spicy"),
    ("Numbers, money and time", "钱", "Understand a price, a time and a date"),
    ("Getting around", "路", "Take a taxi or a train and ask the way"),
    ("Shopping", "买", "Ask for a size or colour, and bargain"),
    ("Small talk", "聊", "Say where you come from, and ask the same"),
    ("Feelings", "心", "Say how you are and what you like or hate"),
    ("Your day", "日", "Say what you do and when"),
    ("Hotel and home", "店", "Check in, and report what is broken"),
    ("Phone and paying", "付", "Ask for the wifi, send a message, pay by phone"),
    ("Body and health", "医", "Tell a doctor or chemist what is wrong"),
    ("Making plans", "约", "Invite, accept, refuse and change a time"),
    ("Weather and places", "天", "Talk about where you have been"),
    ("Describing", "样", "Describe something you have no word for"),
    ("Telling a story", "事", "Say what happened, in order"),
    ("Free time", "玩", "Talk about films, music, sport and games"),
    ("Festivals and visits", "节", "Give good wishes, and know what to bring"),
    ("When things go wrong", "帮", "Complain, explain a problem, ask for help"),
    ("Opinions", "想", "Say what you think and why"),
]
SITUATIONS = [("Taxi", "车"), ("Restaurant", "吃"), ("Shops", "买"), ("Paying", "付"), ("Train and metro", "路"),
              ("Hotel", "店"), ("Help and illness", "医"), ("With family", "家"), ("Time and numbers", "日"), ("Useful words", "说")]
STUCK = ["听不懂", "再说一遍", "慢一点", "帮我", "厕所"]


def rows(name):
    with open(ROOT / "data" / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def main():
    examples = {r["word"]: r for r in rows("examples.csv")}
    cards, seen = [], {}

    def add(card):
        if card["zh"] in seen:
            # The same phrase can belong to a lesson and a place, or two places.
            old = seen[card["zh"]]
            old.setdefault("at", []).extend(card.get("at", []))
            return
        seen[card["zh"]] = card
        cards.append(card)

    for path in sorted((ROOT / "data").glob("level-*.csv")):
        level = int(path.stem.split("-")[1])
        for r in rows(path.name):
            card = {"zh": r["chinese"], "py": r["pinyin"], "th": r["thai"], "en": r["english"], "hint": r["thai_sound"],
                    "level": level, "group": r["group"]}
            ex = examples.get(r["chinese"].split(" / ")[0])
            if ex:
                card["ex"] = [ex["chinese"], ex["pinyin"], ex["english"]] + ([ex["note"]] if ex["note"] else [])
            add(card)
    names = [s[0] for s in SITUATIONS]
    for r in rows("travel-phrases.csv"):
        add({"zh": r["chinese"], "py": r["pinyin"], "th": r["thai"], "en": r["english"], "at": [[names.index(r["situation"]), r["use"]]]})
    for r in rows("travel-words.csv"):
        add({"zh": r["chinese"], "py": r["pinyin"], "th": r["thai"], "en": r["english"], "at": [[names.index(r["situation"]), "word"]]})
    for word in STUCK:
        assert word in seen, word
    out = {"levels": LEVELS, "situations": SITUATIONS, "stuck": STUCK, "cards": cards}
    target = ROOT / "docs" / "data" / "words.json"
    target.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(cards), "cards")


if __name__ == "__main__":
    main()
