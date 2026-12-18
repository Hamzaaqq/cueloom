# Python library

The public types and functions are exported from `cueloom`. A track is a sequence of immutable `Cue(start, end, text)` objects. Boundaries are integer milliseconds and the end is exclusive. Editing functions return new lists.

```python
from fractions import Fraction
from pathlib import Path
from cueloom import clip, parse, render, retime, review

source = Path("examples/atlas.en.srt").read_text(encoding="utf-8")
track = parse(source)
adjusted = retime(track, shift_ms=250, scale=Fraction(25, 24))
excerpt = clip(adjusted, 1000, 7000)
print(render(excerpt, "vtt"))
for issue in review(excerpt, width=38, cps=18):
    print(issue.cue, issue.code, issue.value)
```

| Function | Output |
| --- | --- |
| `timestamp("01:20.125")` | 80125 |
| `clock(80125)` | `00:01:20.125` |
| `parse(source)` | List of cues from plain SRT or VTT text |
| `render(cues, fmt)` | String in srt, vtt, txt or json format with a final newline |
| `retime(cues, shift_ms=0, scale=Fraction(1))` | Adjusted track, rounded before shifting |
| `clip(cues, start, end)` | Cues intersecting the window, with timestamps relative to start |
| `wrap(cues, width)` | Lines wrapped at whitespace |
| `pair(primary, translation, tolerance_ms=250)` | Two texts per cue, using the primary clock |
| `concat(tracks, gap_ms=0)` | Combined track in argument order |
| `review(cues, width=42, cps=20)` | List of immutable Finding objects, indexed from 1 |

Handle `ValueError` for invalid input, impossible time transformations or incompatible translations. Handle file and encoding errors at the I/O boundary. For machine output, `render(cues, "json")` returns a list of objects with start, end and text. JSON is an export format only.
