"""Stage the browser runtime from the published npm tarball without running install scripts."""
import base64
import hashlib
import io
import json
from pathlib import Path
import tarfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "web" / "vendor"
VERSION = "3.7.2"
FILES = ("transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm")


def fetch(url):
    with urlopen(url, timeout=90) as response:
        return response.read()


def stage():
    url = f"https://registry.npmjs.org/@huggingface/transformers/-/transformers-{VERSION}.tgz"
    data = fetch(url)
    digest = base64.b64encode(hashlib.sha512(data).digest()).decode()
    print("Transformers.js", VERSION, "sha512-" + digest)
    info = json.loads(fetch(f"https://registry.npmjs.org/@huggingface%2ftransformers/{VERSION}"))
    if info["dist"]["integrity"] != "sha512-" + digest:
        raise ValueError("Unexpected Transformers.js archive")
    TARGET.mkdir(exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        for filename in FILES:
            (TARGET / filename).write_bytes(archive.extractfile("package/dist/" + filename).read())
        for name in archive.getnames():
            if name.lower() in {"package/license", "package/license.txt", "package/license.md"}:
                (TARGET / "transformers-license.txt").write_bytes(archive.extractfile(name).read())
    print("ONNX runtime", info["dependencies"].get("onnxruntime-web"))
    for repo, name in [("microsoft/onnxruntime", "LICENSE"), ("microsoft/onnxruntime", "ThirdPartyNotices.txt")]:
        (TARGET / ("onnx-" + name)).write_bytes(fetch(f"https://raw.githubusercontent.com/{repo}/main/{name}"))


if __name__ == "__main__":
    stage()
