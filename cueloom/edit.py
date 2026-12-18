"""Composable operations. All transformations return new lists."""
from dataclasses import dataclass, replace
from fractions import Fraction
from typing import Sequence

from .core import Cue

Track = Sequence[Cue]


def retime(cues: Track, shift_ms: int = 0, scale: Fraction = Fraction(1)) -> list[Cue]:
    """Scale about zero, round half up, then move every boundary equally."""
    if scale <= 0 or type(shift_ms) is not int:
        raise ValueError("Scale must be positive and shift must be an integer")

    def move(value: int) -> int:
        return int(value * scale + Fraction(1, 2)) + shift_ms

    return [Cue(move(c.start), move(c.end), c.text) for c in cues]


def clip(cues: Track, start: int, end: int) -> list[Cue]:
    """Intersect with [start, end) and rebase the result to zero."""
    if start < 0 or end <= start:
        raise ValueError("Invalid clip interval")
    out = [Cue(max(c.start, start) - start, min(c.end, end) - start, c.text)
           for c in cues if c.start < end and c.end > start]
    if not out:
        raise ValueError("No captions inside this clip")
    return out


def wrap(cues: Track, width: int) -> list[Cue]:
    """Wrap each existing line separately to preserve intentional breaks."""
    if width < 1:
        raise ValueError("Width must be positive")
    out = []
    for cue in cues:
        lines = []
        for source in cue.text.split("\n"):
            line = ""
            for word in source.split():
                if line and len(line) + 1 + len(word) > width:
                    lines.append(line)
                    line = ""
                line = f"{line} {word}" if line else word
            lines.append(line)
        out.append(replace(cue, text="\n".join(lines)))
    return out


def pair(primary: Track, translation: Track, tolerance_ms: int = 250) -> list[Cue]:
    """Pair corresponding cues only if both boundaries agree within tolerance."""
    if len(primary) != len(translation):
        raise ValueError("Tracks have different cue counts")
    out = []
    for i, (a, b) in enumerate(zip(primary, translation), 1):
        if max(abs(a.start - b.start), abs(a.end - b.end)) > tolerance_ms:
            raise ValueError(f"Cue {i} exceeds timing tolerance")
        out.append(replace(a, text=a.text + "\n" + b.text))
    return out


def concat(tracks: Sequence[Track], gap_ms: int = 0) -> list[Cue]:
    """Keep the first timeline, then align each next first cue after the last end."""
    if gap_ms < 0 or not tracks or any(not t for t in tracks):
        raise ValueError("Expected nonempty tracks and a nonnegative gap")
    out = list(tracks[0])
    end = max(c.end for c in out)
    for track in tracks[1:]:
        segment = retime(track, end + gap_ms - min(c.start for c in track))
        out.extend(segment)
        end = max(c.end for c in segment)
    return out


@dataclass(frozen=True, slots=True)
class Finding:
    cue: int
    code: str
    value: int


def review(cues: Track, width: int = 42, cps: int = 20) -> list[Finding]:
    """Review in source order. Cue numbers are one-based."""
    if width <= 0 or cps <= 0:
        raise ValueError("Review limits must be positive")
    findings = []
    frontier = 0
    for i, cue in enumerate(cues, 1):
        duration = cue.end - cue.start
        lines = cue.text.split("\n")
        longest = max(map(len, lines))
        # Count Unicode code points including spaces but excluding line breaks.
        count = sum(map(len, lines))
        if i > 1 and cue.start < cues[i - 2].start:
            findings.append(Finding(i, "order", cue.start))
        elif cue.start < frontier:
            findings.append(Finding(i, "overlap", min(frontier, cue.end) - cue.start))
        if longest > width:
            findings.append(Finding(i, "width", longest))
        if len(lines) > 2:
            findings.append(Finding(i, "lines", len(lines)))
        if count * 1000 > cps * duration:
            findings.append(Finding(i, "speed", (count * 1000 + duration - 1) // duration))
        frontier = max(frontier, cue.end)
    return findings
