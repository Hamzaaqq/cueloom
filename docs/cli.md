# Command-line recipes

Run examples from the repository root with Python 3.10 or later. Use `python -m cueloom --help` or append `--help` to a subcommand. An installation from this checkout also exposes `cueloom` as a command.

## Review captions before delivery

```sh
python -m cueloom check examples/review.srt --json
python -m cueloom check examples/atlas.en.srt --width 38 --cps 17
```

The first command intentionally reports four findings on two cues. It exits with code 1. A clean run exits with 0. Invalid arguments, invalid files and I/O failures exit with 2. The JSON report includes the cue count, last end time in ms and a list of findings with a one-based cue number, code and value.

| Code | Value |
| --- | --- |
| order | Start time in ms earlier than the preceding cue's start |
| overlap | Milliseconds inside the previous occupied interval, assuming source order |
| width | Longest line in Unicode code points, default limit 42 |
| lines | Number of lines when more than two |
| speed | Characters per second, rounded up for display, default limit 20 |

Spaces count toward speed and line length. Line breaks are excluded from speed. These heuristics do not measure pixel width or comprehension. Fix ordering before interpreting overlap results.

## Convert, adjust timing and clip

```sh
python -m cueloom edit examples/atlas.en.srt -o captions.vtt
python -m cueloom edit examples/atlas.en.srt --scale 25/24 --shift-ms 350 -o adjusted.srt
python -m cueloom edit examples/atlas.en.srt --clip 00:00:02.000 00:00:08.000 --wrap 25 -o excerpt.vtt
python -m cueloom edit examples/atlas.en.srt -f txt
```

The sequence is scale, shift, clip, then wrap. Scaling multiplies each boundary about zero and rounds half milliseconds up. A subtitle that appears 350 ms early needs a positive shift of 350. For drift, divide the desired elapsed time by the original elapsed time. Check the result near both ends of the recording.

Negative times and zero-duration cues reject the operation. Clipping takes the intersection with a half-open interval and rebases it to zero. Wrapping normalizes whitespace within each existing line and never splits a word.

Use `-` as one input to read standard input. Without `-o`, output goes to standard output as SRT unless `-f` specifies another format. Otherwise the output suffix determines the format. Choose `srt`, `vtt`, `json` or `txt`. File creation refuses an existing path unless you pass `--force`. Keep a backup before replacing a file.

## Pair or concatenate

```sh
python -m cueloom pair examples/atlas.en.srt examples/atlas.ar.vtt --tolerance-ms 100 -o class.srt
python -m cueloom concat examples/atlas.en.srt examples/atlas.ar.vtt --gap-ms 750 -o parts.vtt
```

Pair checks matching counts and both endpoints before adding the second text below the first. Concat keeps the first timeline and moves each subsequent track to start after the previous track ends. It preserves internal gaps. The example plays the two languages in succession.

## Convert a folder

```sh
python -m cueloom batch examples converted -f vtt --shift-ms 200
```

Batch reads SRT and VTT files recursively, skipping symbolic links. Relative paths are retained and extensions are changed. The destination's parent must exist. Use a new folder outside the source. An invalid input or a name collision cancels the operation before the output folder is published. The same timing and wrapping flags work as in `edit`.
