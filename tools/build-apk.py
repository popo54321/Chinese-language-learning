"""Builds the Android app: everything in docs/, packed so it never needs the internet.

    python3 tools/build-apk.py --key FOLDER   the real one, signed so phones accept it as an update
    python3 tools/build-apk.py --test         a test build with a throwaway key

FOLDER holds speak-chinese.p12 and password.txt. Both are secret: they are kept
outside this repository, which is public. A phone only accepts an update signed
with the same key, so never make a new one for a real build.

Before each real build, raise the number in android/version.txt. The real one goes to
docs/download/, so pushing it puts it on the website, always at the same address.
Needs: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java, a JDK and Pillow.
"""
import pathlib
import shutil
import subprocess
import sys
import tempfile
import zipfile

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
JAR = "/usr/lib/android-sdk/platforms/android-23/android.jar"
# Only for the web version. The app has all its files already.
WEB_ONLY = {"sw.js", "manifest.webmanifest", ".nojekyll", "download"}


def run(*command, **more):
    subprocess.run([str(c) for c in command], check=True, **more)


def front(size, path):
    """The icon's front layer. Phones cut off the outer third, so the picture is smaller than the layer."""
    layer = Image.new("RGBA", (size, size), "#ffb8a0")
    inner = round(size * 0.72)
    picture = Image.open(ROOT / "docs/icons/icon-mask-512.png").convert("RGBA").resize((inner, inner), Image.LANCZOS)
    layer.alpha_composite(picture, ((size - inner) // 2,) * 2)
    path.parent.mkdir(parents=True)
    layer.save(path)


def main():
    test = "--test" in sys.argv
    if not test and "--key" not in sys.argv:
        sys.exit(__doc__)
    number = (ANDROID / "version.txt").read_text().strip()
    out = ROOT / ("build/speak-chinese-test.apk" if test else "docs/download/speak-chinese.apk")
    out.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        work = pathlib.Path(folder)
        if test:
            key, password = work / "test.p12", "throwaway"
            run("keytool", "-genkeypair", "-keystore", key, "-storetype", "PKCS12", "-storepass", password,
                "-alias", "app", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=Test")
        else:
            safe = pathlib.Path(sys.argv[sys.argv.index("--key") + 1])
            key, password = safe / "speak-chinese.p12", (safe / "password.txt").read_text().strip()

        shutil.copytree(ROOT / "docs", work / "assets/docs", ignore=lambda _, names: WEB_ONLY & set(names))
        shutil.copytree(ANDROID / "res", work / "res")
        front(432, work / "res/mipmap-xxxhdpi/icon_front.png")
        (work / "classes").mkdir()
        run("javac", "-nowarn", "-source", "8", "-target", "8", "-bootclasspath", JAR, "-encoding", "UTF-8",
            "-d", work / "classes", *ANDROID.rglob("*.java"))
        run("dalvik-exchange", "--dex", "--min-sdk-version=26", f"--output={work}/classes.dex", work / "classes")
        run("aapt", "package", "-f", "-M", ANDROID / "AndroidManifest.xml", "-S", work / "res", "-A", work / "assets",
            "-I", JAR, "--version-code", number, "--version-name", number, "-0", "bin", "-0", "woff2",
            *(["--debug-mode"] if test else []), "-F", work / "raw.apk")
        with zipfile.ZipFile(work / "raw.apk", "a", zipfile.ZIP_DEFLATED) as apk:
            apk.write(work / "classes.dex", "classes.dex")
        run("zipalign", "-f", "4", work / "raw.apk", work / "even.apk")
        run("apksigner", "sign", "--ks", key, "--ks-pass", "stdin", "--min-sdk-version", "26", "--v4-signing-enabled", "false", "--out", out, work / "even.apk",
            input=password.encode())
        run("apksigner", "verify", "--min-sdk-version", "26", "--print-certs", out)
    packed = {n[len("assets/docs/"):] for n in zipfile.ZipFile(out).namelist() if n.startswith("assets/docs/")}
    wanted = {p.relative_to(ROOT / "docs").as_posix() for p in (ROOT / "docs").rglob("*") if p.is_file() and p.relative_to(ROOT / "docs").parts[0] not in WEB_ONLY}
    if packed != wanted:
        sys.exit(f"Files missing from the app: {sorted(wanted ^ packed)}")
    print(out, round(out.stat().st_size / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
