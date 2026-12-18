# Contributing to CueLoom

A short, reproducible example is especially useful for subtitle bugs. Please use invented dialogue and remove names or details from recordings.

## Choose a first change

- **Translation** — improve a phrase in [web/languages.js](web/languages.js). Include the language and screen width in your pull request.
- **Timed text** — add a small example to [tests/contract.json](tests/contract.json) and cover the expected behavior in both Python and JavaScript.
- **Accessibility** — test a keyboard-only editing session or a screen reader. Describe the control, expected announcement and actual result.
- **Documentation** — run a recipe on your operating system and clarify any step that needed extra context.

## Local checks

Fork the repository, create a branch and make one focused change. The editor opens from `web/index.html`. No Node dependency installation is required for unit tests.

| Area | Command |
| --- | --- |
| Python 3.10+ | `python -m unittest discover -s tests -p "test_python*.py"` |
| Node.js 22+ | `node --test tests/*.test.cjs` |
| C++17 | `make native-test` |
| All three | `make test` |
| Standalone HTML | `python scripts/portable.py` |

For browser tests, run the following in a virtual environment. The installation steps require internet access. The browser suite itself runs offline.

```sh
python -m pip install playwright==1.55.0
python -m playwright install chromium
python scripts/portable.py
python scripts/browser_test.py
```

If you already have a compatible Chromium build, set the `CHROMIUM` environment variable to its executable. Set `CAPTURE=1` only when updating screenshots. Review the changes to the sample preview before committing it.

## Optional model and Windows checks

Run `python scripts/runtime.py` to verify and stage the runtime, then `python -m http.server 8000 --bind 127.0.0.1 --directory web`. Visit <http://127.0.0.1:8000/>. Opening the HTML file directly hides the AI controls.

With Playwright Chromium, FFmpeg with Flite, and rsvg-convert installed, run `python scripts/inference_test.py` to exercise speech, all six translation directions, undo and export. This separate test downloads real models and can use over a gigabyte of data. It uses synthetic speech. For desktop development see [Windows builds](docs/windows.md#build-from-source).

## Before opening a pull request

1. Run checks for the parts you changed. Include a regression test for bug fixes.
2. Keep the offline editor self-contained. Do not introduce external scripts, web fonts or telemetry.
3. For interface changes, check a narrow phone layout and Arabic directionality.
4. Explain what changed, how you verified it and any remaining limitations.

Use [private security reporting](SECURITY.md) for vulnerabilities. Contributions are accepted under the [MIT license](LICENSE).
