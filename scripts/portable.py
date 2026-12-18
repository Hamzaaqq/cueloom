"""Bundle the self-contained editor into one HTML file for offline use."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"


def bundle():
    page = (WEB / "index.html").read_text(encoding="utf-8")
    css = (WEB / "studio.css").read_text(encoding="utf-8")
    page = page.replace('<link rel="stylesheet" href="studio.css">', f"<style>{css}</style>")
    hashes, scripts = [], []
    for name in ["core", "languages", "ai", "studio"]:
        script = (WEB / f"{name}.js").read_text(encoding="utf-8")
        if "</script" in script.lower():
            raise ValueError(f"Unescaped closing script in {name}.js")
        digest = b64encode(sha256(script.encode("utf-8")).digest()).decode("ascii")
        hashes.append(f"'sha256-{digest}'")
        scripts.append(f"<script>{script}</script>")
        page = page.replace(f'<script defer src="{name}.js"></script>', "")
    page = page.replace("script-src 'self'", "script-src " + " ".join(hashes))
    art = b64encode((WEB / "atlas.svg").read_bytes()).decode("ascii")
    page = page.replace('src="atlas.svg"', f'src="data:image/svg+xml;base64,{art}"')
    return page.replace("</body>", "\n".join(scripts) + "\n</body>")


if __name__ == "__main__":
    out = ROOT / "dist" / "CueLoom.html"
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(bundle().encode("utf-8"))
    print(out)
