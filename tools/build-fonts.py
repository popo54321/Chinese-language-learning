"""Makes the small font files in docs/fonts from the free originals.

    python3 tools/build-fonts.py NUNITO_DIR THAI_DIR SIGNS_DIR

Each folder is an unpacked npm package: @fontsource/nunito,
@fontsource/noto-sans-thai-looped and @fontsource/zcool-kuaile.
Needs fonttools and brotli.

Nunito has no ǐ ǒ ǖ ǘ ǚ ǜ, so a phone shows those letters in another font.
This script draws them from Nunito's own letters and marks.
"""
import glob
import json
import pathlib
import shutil
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "fonts"


def outline(font, char):
    glyphs = font.getGlyphSet()
    name = font.getBestCmap()[ord(char)]
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    contours, now = [], []
    for step in pen.value:
        now.append(step)
        if step[0] in ("closePath", "endPath"):
            contours.append(now)
            now = []
    return contours, glyphs[name].width


def box(contours):
    pen = BoundsPen(None)
    for contour in contours:
        for name, args in contour:
            getattr(pen, name)(*args)
    return pen.bounds


def mark_from(font, char, base_top):
    """The contours of an accented letter that sit above its base letter."""
    contours, _ = outline(font, char)
    return [c for c in contours if box([c])[1] > base_top]


def add(font, char, base, base_width, mark, centre, lift):
    pen = TTGlyphPen(None)
    left, _, right, _ = box(mark)
    move = TransformPen(pen, (1, 0, 0, 1, centre - (left + right) / 2, lift))
    for target, contours in ((pen, base), (move, mark)):
        for contour in contours:
            for name, args in contour:
                getattr(target, name)(*args)
    name = "uni%04X" % ord(char)
    font.setGlyphOrder(font.getGlyphOrder() + [name])
    glyph = pen.glyph()
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (round(base_width), glyph.xMin)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[ord(char)] = name


def pinyin_letters(latin, ext):
    top = box(outline(latin, "e")[0])[3]
    marks = {"caron": mark_from(ext, "ě", top), "macron": mark_from(ext, "ē", top),
             "acute": mark_from(latin, "é", top), "grave": mark_from(latin, "è", top)}
    made = []
    o, width = outline(latin, "o")
    l, _, r, _ = box(o)
    made.append(("ǒ", o, width, marks["caron"], (l + r) / 2, 0))
    i, width = outline(latin, "i")
    stem = [c for c in i if box([c])[1] < top / 2]
    l, _, r, _ = box(stem)
    made.append(("ǐ", stem, width, marks["caron"], (l + r) / 2, 0))
    u, width = outline(latin, "ü")
    dots = box([c for c in u if box([c])[1] > top])
    l, _, r, _ = box(u)
    for char, mark in (("ǖ", "macron"), ("ǘ", "acute"), ("ǚ", "caron"), ("ǜ", "grave")):
        lift = dots[3] + 40 - box(marks[mark])[1]
        made.append((char, u, width, marks[mark], (l + r) / 2, lift))
    for item in made:
        add(ext, *item)


def main():
    nunito, thai, signs = (pathlib.Path(p) for p in sys.argv[1:4])
    OUT.mkdir(parents=True, exist_ok=True)
    for weight in (400, 600, 700, 800):
        latin = TTFont(nunito / f"files/nunito-latin-{weight}-normal.woff2")
        ext = TTFont(nunito / f"files/nunito-latin-ext-{weight}-normal.woff2")
        pinyin_letters(latin, ext)
        ext.flavor = "woff2"
        ext.save(OUT / f"nunito-pinyin-{weight}.woff2")
        shutil.copyfile(nunito / f"files/nunito-latin-{weight}-normal.woff2", OUT / f"nunito-{weight}.woff2")
    for weight in (400, 600, 700):
        shutil.copyfile(thai / f"files/noto-sans-thai-looped-thai-{weight}-normal.woff2", OUT / f"thai-{weight}.woff2")
    data = json.loads((ROOT / "docs/data/words.json").read_text(encoding="utf-8"))
    need = sorted({c for row in data["levels"] + data["situations"] for c in row[1]})
    # The original comes in many pieces, each with some of the characters.
    faces = []
    for path in sorted(glob.glob(str(signs / "files/*-normal*.woff2"))):
        font = TTFont(path)
        have = [c for c in need if ord(c) in font.getBestCmap()]
        if not have:
            continue
        need = [c for c in need if c not in have]
        options = Options()
        options.flavor = "woff2"
        cutter = Subsetter(options)
        cutter.populate(text="".join(have))
        cutter.subset(font)
        name = f"signs-{len(faces) + 1}.woff2"
        font.flavor = "woff2"
        font.save(OUT / name)
        faces.append((name, have))
    assert not need, need
    css = []
    basic = "U+0000-00FF,U+2000-206F,U+20AC,U+2122"
    for w in (400, 600, 700, 800):
        css.append(f"@font-face{{font-family:Nunito;font-weight:{w};font-display:swap;src:url(nunito-{w}.woff2) format('woff2');unicode-range:{basic}}}")
        css.append(f"@font-face{{font-family:Nunito;font-weight:{w};font-display:swap;src:url(nunito-pinyin-{w}.woff2) format('woff2');unicode-range:U+0100-02BA}}")
    for w in (400, 600, 700):
        css.append(f"@font-face{{font-family:Thai Looped;font-weight:{w};font-display:swap;src:url(thai-{w}.woff2) format('woff2');unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC}}")
    for name, have in faces:
        css.append(f"@font-face{{font-family:Signs;font-display:swap;src:url({name}) format('woff2');unicode-range:{','.join('U+%04X' % ord(c) for c in have)}}}")
    (OUT / "fonts.css").write_text("\n".join(css) + "\n")
    print(len(faces), "sign files")


if __name__ == "__main__":
    main()
