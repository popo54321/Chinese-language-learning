"""Records every word and phrase in data/ that docs/data/sound.json lacks.

    python3 tools/make-recordings.py WORK_DIR

WORK_DIR must hold kokoro-v1.1-zh.onnx and voices-v1.1-zh.bin (from the
kokoro-onnx releases, model-files-v1.1) and the unpacked speech recogniser
sherpa-onnx-paraformer-zh-2024-03-09. Needs kokoro-onnx, misaki, pypinyin,
sherpa-onnx, soundfile and ffmpeg.

Each recording is played to the speech recogniser. It is kept only when the
recogniser hears the same syllables; tones are not checked. Anything that
fails is listed at the end and left out, so it needs a person to look at it.
"""
import csv
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "docs" / "data"
VOICES = [("zf_017", 0.9), ("zf_017", 1.0), ("zf_017", 0.8), ("zf_006", 0.85), ("zf_006", 1.0), ("zf_002", 0.85), ("zf_019", 0.85)]
# Words the voice software reads with the wrong tone, written out by hand.
SAY = {"长": "ㄔㄤ2.", "脏": "ㄗㄤ1.", "肚子疼": "ㄉㄨ4ㄗㄭ5/ㄊㄥ2.", "拉肚子": "ㄌㄚ1/ㄉㄨ4ㄗㄭ5.", "照片": "ㄓㄠ4ㄆ言4.",
       "流血": "ㄌ又2ㄒ月4.", "手流血了": "ㄕㄡ3/ㄌ又2ㄒ月4/ㄌㄜ5.",
       "她头发很长": "ㄊㄚ1/ㄊㄡ2ㄈㄚ5/ㄏㄣ3ㄔㄤ2.", "裤子太长了": "ㄎㄨ4ㄗㄭ5/ㄊㄞ4/ㄔㄤ2/ㄌㄜ5.", "落在车上": "ㄌㄚ4/ㄗㄞ4/ㄔㄜ1ㄕㄤ4.",
       "包落在车上了": "ㄅㄠ1/ㄌㄚ4/ㄗㄞ4/ㄔㄜ1ㄕㄤ4/ㄌㄜ5.", "我没收到验证码": "我3/ㄇㄟ2/ㄕㄡ1ㄉㄠ4/言4ㄓㄥ4ㄇㄚ3.",
       "她是我老婆": "ㄊㄚ1/ㄕ十4/我2ㄌㄠ3ㄆㄛ2.", "老婆": "ㄌㄠ3ㄆㄛ2."}


MARKS = {"\u0304": "1", "\u0301": "2", "\u030c": "3", "\u0300": "4"}


def tones(pinyin):
    """The tone of each syllable: "nǐ hǎo ma" gives 3, 3, 5."""
    plain = unicodedata.normalize("NFD", pinyin.lower())
    groups = re.findall("(?:[aeiou][\u0300\u0301\u0304\u0308\u030c]*)+", plain)
    return [next((MARKS[c] for c in g if c in MARKS), "5") for g in groups]


def corrected(sounds, pinyin):
    """The reader guesses tones from the characters. Ours are written down, so ours win.
    A third tone the reader has raised before another third tone is left alone."""
    ours, theirs = tones(pinyin), re.findall("[1-5]", sounds)
    if len(ours) != len(theirs):
        raise ValueError(f"{sounds} does not fit {pinyin}")
    right = iter(t if (o, t) == ("3", "2") else o for o, t in zip(ours, theirs))
    return re.sub("[1-5]", lambda _: next(right), sounds)


def wanted():
    out = {}
    for path in sorted((ROOT / "data").glob("*.csv")):
        with open(path, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                out.setdefault(row["chinese"].split(" / ")[0], row["pinyin"].split(" / ")[0])
    return out


def pack(folder):
    """Adds every mp3 in the folder (named by its Chinese text) to the sound file."""
    where, blob = {}, b""
    if (DATA / "sound.json").exists():
        old, places = (DATA / "sound.bin").read_bytes(), json.loads((DATA / "sound.json").read_text(encoding="utf-8"))
    else:
        old, places = b"", {}
    clips = {t: old[a : a + n] for t, (a, n) in places.items()}
    clips.update({p.stem: p.read_bytes() for p in folder.glob("*.mp3")})
    for text in wanted():
        if text in clips:
            where[text] = [len(blob), len(clips[text])]
            blob += clips[text]
    (DATA / "sound.bin").write_bytes(blob)
    (DATA / "sound.json").write_text(json.dumps(where, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(where), "recordings,", len(blob) // 1024, "KB. Missing:", [t for t in wanted() if t not in where])


def to_mp3(wav, mp3):
    trim = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", trim + ",adelay=60,apad=pad_dur=0.12,loudnorm=I=-17:TP=-1.5",
                    "-ar", "24000", "-ac", "1", "-b:a", "48k", str(mp3)], check=True)


def main():
    work = pathlib.Path(sys.argv[1])
    clips = work / "clips"
    clips.mkdir(exist_ok=True)
    have = json.loads((DATA / "sound.json").read_text(encoding="utf-8")) if (DATA / "sound.json").exists() else {}
    todo = [t for t in wanted() if t not in have and not (clips / f"{t}.mp3").exists()]
    failed = []
    if todo:
        import numpy as np
        import sherpa_onnx
        import soundfile as sf
        from kokoro_onnx import Kokoro
        from misaki import zh
        from pypinyin import lazy_pinyin

        voice = Kokoro(str(work / "kokoro-v1.1-zh.onnx"), str(work / "voices-v1.1-zh.bin"))
        reader = zh.ZHG2P(version="1.1")
        model = work / "sherpa-onnx-paraformer-zh-2024-03-09"
        ear = sherpa_onnx.OfflineRecognizer.from_paraformer(paraformer=str(model / "model.int8.onnx"), tokens=str(model / "tokens.txt"))
        for text in todo:
            sounds = SAY.get(text) or corrected(reader(text + "。")[0], wanted()[text])
            target = lazy_pinyin(re.sub("[，。]", "", text))
            for name, speed in VOICES:
                audio, rate = voice.create(sounds, voice=name, speed=speed, is_phonemes=True)
                gap = np.zeros(rate // 3, "float32")
                stream = ear.create_stream()
                stream.accept_waveform(rate, np.concatenate([gap, audio.astype("float32"), gap]))
                ear.decode_stream(stream)
                if lazy_pinyin(stream.result.text.replace(" ", "")) == target:
                    sf.write(clips / "now.wav", audio, rate)
                    to_mp3(clips / "now.wav", clips / f"{text}.mp3")
                    break
            else:
                failed.append(text)
    pack(clips)
    if failed:
        print("The recogniser heard something else for:", failed)


if __name__ == "__main__":
    main()
