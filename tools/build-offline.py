"""Writes the list of files, with fingerprints, into docs/sw.js.

    python3 tools/build-offline.py          write it
    python3 tools/build-offline.py --check  only say whether it is up to date
"""
import hashlib
import json
import pathlib
import re
import sys

DOCS = pathlib.Path(__file__).resolve().parent.parent / "docs"


def main():
    files, sizes = {}, {}
    for path in sorted(DOCS.rglob("*")):
        name = path.relative_to(DOCS).as_posix()
        if path.is_file() and name != "sw.js" and not name.startswith("download/") and not name.startswith("."):
            files[name] = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
            sizes[name] = path.stat().st_size
    text = (DOCS / "sw.js").read_text(encoding="utf-8")
    rules = re.sub(r"^const (FILES|SIZES|VERSION) = .*;$", "", text, flags=re.M)
    version = hashlib.sha256((json.dumps(files) + rules).encode()).hexdigest()[:10]
    new = re.sub(r"^const FILES = .*;$", lambda _: "const FILES = " + json.dumps(files) + ";", text, flags=re.M)
    new = re.sub(r"^const SIZES = .*;$", lambda _: "const SIZES = " + json.dumps(sizes) + ";", new, flags=re.M)
    new = re.sub(r"^const VERSION = .*;$", f"const VERSION = '{version}';", new, flags=re.M)
    if "--check" in sys.argv:
        if new != text:
            sys.exit("docs/sw.js is out of date. Run: python3 tools/build-offline.py")
        print("up to date,", version)
        return
    (DOCS / "sw.js").write_text(new, encoding="utf-8")
    print(len(files), "files, version", version)


if __name__ == "__main__":
    main()
