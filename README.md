# CueLoom

Edit subtitles offline, line up captions with a recording and combine two languages in one track. CueLoom works with plain UTF-8 SRT and WebVTT files. No account or server required.

**[Download the source](https://github.com/Hamzaaqq/cueloom/archive/refs/heads/main.zip)** · [Examples](examples) · [MIT license](LICENSE)

## Open the editor

1. Extract the ZIP and double-click `web/index.html` in a modern desktop browser.
2. Play the silent sample or choose **Open subtitles** and **Open media**.
3. Select a cue, edit its text or timing, and use **Export** to download the result.

English, French, Arabic and Spanish are built in. Media stays on your device. Export before closing or refreshing the tab.

## Run the command line

From the repository root, with Python 3.10 or newer, try these examples.

```sh
python -m cueloom check examples/atlas.en.srt
python -m cueloom edit examples/atlas.en.srt --shift-ms 500 -o later.vtt
python -m cueloom pair examples/atlas.en.srt examples/atlas.ar.vtt -o bilingual.srt
```

## Build and test

Use `make test` with Python 3.10+, Node 22+ and a C++17 compiler. Run `python scripts/portable.py` to package the editor in a single offline HTML file.
