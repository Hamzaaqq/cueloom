"""Immutable captions and a deliberately small, strict timed text codec."""
from __future__ import annotations

from dataclasses import asdict, dataclass
import json
import re
from typing import Iterable

MAX_TIME = 35_999_999_999
STAMP = re.compile(r"(?:([0-9]{2,4}):)?([0-5][0-9]):([0-5][0-9])[.,]([0-9]{3})")
SPAN = re.compile(r"([^ \t]+)[ \t]+-->[ \t]+([^ \t]+)")
FORMATS = ("srt", "vtt", "txt", "json")


def timestamp(value: str) -> int:
    """Parse a complete clock stamp without floating point arithmetic."""
    match = STAMP.fullmatch(value.strip())
    if not match:
        raise ValueError(f"Invalid timestamp {value!r}, use HH:MM:SS.mmm")
    hour, minute, second, ms = map(int, match.groups("0"))
    return ((hour * 60 + minute) * 60 + second) * 1000 + ms


def clock(ms: int, separator: str = ".") -> str:
    if type(ms) is not int or not 0 <= ms <= MAX_TIME:
        raise ValueError("Timestamp out of range")
    seconds, millis = divmod(ms, 1000)
    minutes, secs = divmod(seconds, 60)
    hours, mins = divmod(minutes, 60)
    return f"{hours:02}:{mins:02}:{secs:02}{separator}{millis:03}"


@dataclass(frozen=True, slots=True)
class Cue:
    start: int
    end: int
    text: str

    def __post_init__(self):
        if type(self.start) is not int or type(self.end) is not int:
            raise ValueError("Use integer milliseconds")
        if not 0 <= self.start < self.end <= MAX_TIME:
            raise ValueError("Expected 0 <= start < end, within 10,000 hours")
        if not isinstance(self.text, str) or any(not s.strip() for s in self.text.split("\n")):
            raise ValueError("Empty caption or blank line")
        if "\x00" in self.text or "\r" in self.text or "-->" in self.text:
            raise ValueError("Unexpected control character or timing line in caption")


def parse(source: str) -> list[Cue]:
    """Read SRT or plain WebVTT. Never skip unrecognized blocks."""
    source = source.removeprefix("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    blocks = re.split(r"\n(?:[ \t]*\n)+", source.strip("\n"))
    vtt = blocks[0].rstrip(" \t") == "WEBVTT"
    if vtt:
        blocks.pop(0)
    result = []
    for number, block in enumerate(blocks, 1):
        lines = block.split("\n")
        if "-->" not in lines[0] and (vtt or re.fullmatch("[0-9]+", lines[0].strip())):
            if vtt and re.match(r"^(NOTE|STYLE|REGION)(?:[ \t]|$)", lines[0]):
                raise ValueError(f"Block {number}: metadata is unsupported")
            lines.pop(0)
        span = SPAN.fullmatch(lines[0].strip()) if lines else None
        if not span:
            raise ValueError(f"Block {number}: expected plain START --> END")
        try:
            start, end = map(timestamp, span.groups())
            result.append(Cue(start, end, "\n".join(lines[1:])))
        except ValueError as error:
            raise ValueError(f"Block {number}: {error}") from error
    if not result:
        raise ValueError("No subtitles found")
    return result


def render(cues: Iterable[Cue], fmt: str) -> str:
    rows = list(cues)
    if not rows or fmt not in FORMATS:
        raise ValueError("Expected captions and a supported format")
    if fmt == "json":
        return json.dumps([asdict(c) for c in rows], ensure_ascii=False, indent=2) + "\n"
    if fmt == "txt":
        return "\n".join(c.text for c in rows) + "\n"
    sep = "," if fmt == "srt" else "."
    blocks = ["WEBVTT"] if fmt == "vtt" else []
    for i, cue in enumerate(rows, 1):
        tag = f"{i}\n" if fmt == "srt" else ""
        blocks.append(f"{tag}{clock(cue.start, sep)} --> {clock(cue.end, sep)}\n{cue.text}")
    return "\n\n".join(blocks) + "\n"
