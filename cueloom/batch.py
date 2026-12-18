"""Process a folder of tracks into a new destination, one track at a time."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Callable
from unicodedata import normalize

from .core import FORMATS, Cue, parse, render


def _walk_error(error):
    raise error


def transform_directory(
    source: Path,
    dest: Path,
    fmt: str,
    transform: Callable[[list[Cue]], list[Cue]],
) -> int:
    """Keep the relative folder layout. Never merge an existing output tree."""
    if fmt not in FORMATS:
        raise ValueError("Unknown output format")
    if source.is_symlink() or not source.is_dir():
        raise ValueError("Input must be a directory, not a symlink")
    if dest.exists() or dest.is_symlink():
        raise ValueError("Batch output directory already exists")
    source, dest = source.resolve(), dest.resolve()
    if dest.is_relative_to(source):
        raise ValueError("Choose a destination outside the source tree")
    targets = {}
    seen = set()
    for folder, dirs, names in os.walk(source, onerror=_walk_error, followlinks=False):
        dirs.sort()
        for name in sorted(names):
            path = Path(folder, name)
            if path.suffix.lower() not in {".srt", ".vtt"} or path.is_symlink() or not path.is_file():
                continue
            relative = path.relative_to(source).with_suffix("." + fmt)
            key = normalize("NFC", relative.as_posix()).casefold()
            if key in seen:
                raise ValueError(f"Multiple input names map to {relative}")
            seen.add(key)
            targets[path] = relative
    if not targets:
        raise ValueError("No SRT or VTT tracks in the source folder")

    # Stage on the same filesystem. A failure leaves no partially converted folder.
    with TemporaryDirectory(dir=dest.parent, prefix=".cueloom-") as scratch:
        staging = Path(scratch, "tracks")
        for path, relative in targets.items():
            try:
                rows = parse(path.read_bytes().decode("utf-8-sig"))
                data = render(transform(rows), fmt).encode("utf-8")
            except ValueError as exc:
                raise ValueError(f"{path}: {exc}") from exc
            out = staging / relative
            out.parent.mkdir(parents=True, exist_ok=True)
            with out.open("xb") as stream:
                stream.write(data)
        if dest.exists() or dest.is_symlink():
            raise ValueError("Batch output appeared during conversion")
        staging.rename(dest)
    return len(targets)
