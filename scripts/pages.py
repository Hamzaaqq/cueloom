"""Stage only public editor assets and the single-file offline download."""
from pathlib import Path
import shutil
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

from portable import bundle, ROOT, WEB

OUTPUT = ROOT / "build" / "pages"
ASSETS = ("ai.js", "engine.js", "atlas.svg", "core.js", "index.html", "languages.js", "studio.css", "studio.js")


def stage():
    # Use a fresh directory so unrelated workspace files cannot be published.
    OUTPUT.mkdir(exist_ok=False, parents=True)
    for name in ASSETS:
        shutil.copyfile(WEB / name, OUTPUT / name)
    for name in ("demo.html", "demo.vtt", "CueLoom-demo.mp4"):
        shutil.copyfile(ROOT / "docs" / name, OUTPUT / name)
    shutil.copytree(WEB / "vendor", OUTPUT / "vendor")
    with ZipFile(OUTPUT / "CueLoom.zip", "w") as archive:
        archive.writestr(ZipInfo("CueLoom.html"), bundle().encode("utf-8"), compress_type=ZIP_DEFLATED)
    print("Staged editor in", OUTPUT)


if __name__ == "__main__":
    stage()
