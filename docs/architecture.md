# How CueLoom fits together

The editor and CLI can run independently. Neither launches a server. The two implementations share a small test contract in [tests/contract.json](../tests/contract.json).

| Component | Responsibility |
| --- | --- |
| [cueloom/core.py](../cueloom/core.py) | Immutable cues, strict timing parser and canonical output |
| [cueloom/edit.py](../cueloom/edit.py) | Transformations and readability checks |
| [cueloom/batch.py](../cueloom/batch.py) | Directory traversal, collision detection and staged conversion |
| [web/core.js](../web/core.js) | Browser codec, editing operations and waveform validation |
| [web/studio.js](../web/studio.js) | Drafts, bounded undo history, playback, file input and export |
| [web/languages.js](../web/languages.js) | Interface strings indexed by locale |
| [web/ai.js](../web/ai.js) | Audio decoding, candidate validation, cancellation and draft previews |
| [web/engine.js](../web/engine.js) | Dedicated worker for speech recognition and translation |
| [windows/Program.cs](../windows/Program.cs) | WebView2 desktop host, local assets and close confirmation |
| [native/peaks.cpp](../native/peaks.cpp) | Streaming RIFF reader and fixed-interval audio peaks |

## Timed text contract

Each cue has integer start and end milliseconds in the interval from zero to 35,999,999,999. The end is strictly greater than the start. Input uses UTF-8 with an optional byte-order mark and LF or CRLF. An empty line separates cues. Each payload line needs visible text. The parser rejects NUL characters and timing arrows inside the payload to catch missing block separators.

SRT numbers may be omitted. Plain WebVTT begins with a standalone WEBVTT line and a blank line. Optional cue identifiers are discarded. Comments, settings after timestamps, regions and style blocks are outside the supported subset. Text tags are shown literally in the editor. Another subtitle player may interpret them as markup. Use plain dialogue for predictable results.

The shared fixtures check decoding, normalization, integer clocks, diagnostics and failures. When changing a format rule, start with a fixture that both runtimes consume. Human-language translations are maintained separately from subtitle data.

## Editing and playback

The editor retains a list of frozen cue objects. Replacing one cue copies the list and shares unchanged objects with earlier versions. The last 40 changes can be undone. A field group stays editable while invalid. Committing checks all three fields together. Playback time is independent from the selected cue.

The list displays at most 80 matching cues at a time. The canvas shows the full timeline. Waveform peaks are reduced to screen width and cached until the source, duration or dimensions change. Media files use object URLs, which are revoked on detachment.

## Local inference

The editor decodes a recording to mono 16 kHz audio and transfers its buffer to a worker, or passes the current caption text for translation. The worker loads the self-hosted runtime and requests model assets from Hugging Face. A generation counter rejects late callbacks. Applying a preview verifies that the track and media are still current before saving the entire change as one undo operation. Cancel terminates the worker. See [AI tools](ai.md) for practical limits.

## Distribution

The source editor runs directly from disk. [portable.py](../scripts/portable.py) embeds the stylesheet, illustration and scripts into one document and calculates hashes for the inline scripts. [pages.py](../scripts/pages.py) stages public assets, the runtime from [runtime.py](../scripts/runtime.py) and the portable ZIP in a fresh folder.

GitHub Actions runs the CLI, JavaScript and native tests on Python 3.10 and 3.13. A separate Chromium job builds the portable document and tests it offline. Only a successful push to the upstream main branch may deploy the staged assets to Pages. Pull requests have read-only repository access.
