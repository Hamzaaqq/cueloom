# CueLoom

[![Checks](https://github.com/Hamzaaqq/cueloom/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Hamzaaqq/cueloom/actions/workflows/checks.yml)
[![License](https://img.shields.io/badge/license-MIT-126b53)](LICENSE)

**Edit and sync subtitles without uploading your recording.** Fix the timing of a lecture, combine two languages for a class or convert a folder of captions for the web. CueLoom reads plain UTF-8 SubRip and WebVTT files.

**[Open the editor](https://hamzaaqq.github.io/cueloom/)** · **[Download the offline ZIP](https://hamzaaqq.github.io/cueloom/CueLoom.zip)** · [Get the source](https://github.com/Hamzaaqq/cueloom/archive/refs/heads/main.zip)

[English](docs/editor.md) · [العربية](docs/ar.md) · [Français](docs/fr.md) · [Español](docs/es.md)

![The offline studio with the Atlas Express sample, playback timeline and editable captions](docs/editor.png)

## Try a bilingual track in one minute

1. Open the editor. The silent **Atlas Express** sample is ready to play.
2. Save the [Arabic sample](https://raw.githubusercontent.com/Hamzaaqq/cueloom/main/examples/atlas.ar.vtt) as `atlas.ar.vtt`. It also comes in the [examples folder](examples) of the source ZIP.
3. Choose **Tools → Pair subtitles** and select the Arabic sample. The editor checks the cue count and timing before stacking each translation under its English line.
4. Press **Play**, then **Export → WebVTT → Download**. Open your export again to check both lines.

To work offline, extract the offline ZIP and open `CueLoom.html` in a modern desktop browser. From a source checkout, open `web/index.html` directly. The editor needs no account, package manager or local server. Edits stay in memory, so **export before closing the tab**.

## Pick the tool for your workflow

| Tool | Use it for | Requirements |
| --- | --- | --- |
| [Browser editor](docs/editor.md) | Preview local media, edit, split, merge, search, undo and review reading speed | A modern browser |
| [Python CLI](docs/cli.md) | Shift timing, fix drift, extract a clip, join recordings, pair tracks and convert whole folders | Python 3.10+ |
| [Python API](docs/api.md) | Integrate captions and machine-readable findings into another app | Python standard library |
| [Waveform tool](docs/waveform.md) | Generate an audio envelope for the editor without loading a full WAV into memory | C++17 compiler |

## From the terminal

Run these commands at the project root. On Windows, use `py` if your Python launcher is named that way.

```sh
python -m cueloom check examples/atlas.en.srt
python -m cueloom edit examples/atlas.en.srt --shift-ms 500 -o later.vtt
python -m cueloom pair examples/atlas.en.srt examples/atlas.ar.vtt -o bilingual.srt
python -m cueloom batch examples converted -f vtt
```

Existing output files are protected by default. Batch conversion requires a new destination folder. For an optional installed command, run `python -m pip install .` in a virtual environment.

## What to expect

- Input is plain SRT or WebVTT. Text and timing are preserved during simple conversion. Cue IDs are regenerated or omitted. WebVTT styling, positioning and metadata blocks are unsupported.
- Pairing requires an existing translation. CueLoom does not generate speech transcripts or translate dialogue.
- The browser reads up to 10,000 cues and 5 MB per subtitle file. Local video playback depends on the codecs available in your browser.
- Checks flag overlaps, out-of-order cues, long lines and fast reading. The defaults are adjustable in the CLI. Review flagged cues in context.

## Build and contribute

```sh
make test
python scripts/portable.py
```

The full suite uses Python 3.10+, Node.js 22+, a C++17 compiler and Playwright for optional browser checks. See [contributing](CONTRIBUTING.md) for individual commands, [architecture](docs/architecture.md) for the shared format contract and [security](SECURITY.md) for private reporting.

[Changelog](CHANGELOG.md) · [MIT license](LICENSE)
