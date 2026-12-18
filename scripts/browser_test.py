"""Optional, offline end-to-end suite. Run after portable.py."""
import os
from pathlib import Path
import sys
import tempfile
import unittest
import wave

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from cueloom import parse  # noqa: E402

EXAMPLES = ROOT / "examples"


class Editor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = sync_playwright().start()
        cls.browser = cls.engine.chromium.launch(
            executable_path=os.getenv("CHROMIUM")
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.engine.stop()

    def setUp(self):
        self.errors = []
        self.context = self.browser.new_context(offline=True, locale="en-US", viewport={"width": 1360, "height": 960})
        self.p = self.context.new_page()
        self.p.set_default_timeout(3500)
        self.p.on("pageerror", lambda e: self.errors.append(str(e)))
        self.p.on("console", lambda msg: self.errors.append(msg.text) if msg.type == "error" else None)
        self.p.on("request", lambda req: self.errors.append(req.url) if req.url.startswith("http") else None)
        self.p.goto((ROOT / "web/index.html").as_uri())

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def test_source_and_portable(self):
        p = self.p
        for source in ["web/index.html", "dist/CueLoom.html"]:
            p.goto((ROOT / source).as_uri())
            self.assertEqual(p.locator(".cue").count(), 6)
            self.assertTrue(p.locator("#art").evaluate("el => el.naturalWidth > 0"))
            self.assertEqual(p.inner_text("#caption"), "The first train leaves at sunrise.")
            if os.getenv("CAPTURE") and source.startswith("web/"):
                (ROOT / "docs").mkdir(exist_ok=True)
                p.screenshot(path=str(ROOT / "docs/editor.png"), full_page=True)
            p.click("#play")
            p.wait_for_function("document.querySelector('#seek').value > 50")
            p.click("#play")
            p.click("#next")
            self.assertEqual(p.input_value("#text"), "We cross the valley in silence.")
            p.click("#prev")

    def test_mobile_locales(self):
        p = self.p
        for locale in ["ar", "fr", "es", "en"]:
            p.select_option("#lang", locale)
            self.assertEqual(p.get_attribute("html", "dir"), "rtl" if locale == "ar" else "ltr")
            for width in [320, 390, 768, 820, 1024, 1360]:
                p.set_viewport_size({"width": width, "height": 870})
                self.assertTrue(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), (locale, width))
                if os.getenv("CAPTURE") and width == 390 and locale == "ar":
                    (ROOT / "build").mkdir(exist_ok=True)
                    p.screenshot(path=str(ROOT / "build/arabic.png"), full_page=True)

    def test_export(self):
        p = self.p
        p.click("#tools")
        p.set_input_files("#translation", EXAMPLES / "atlas.ar.vtt")
        p.wait_for_selector("#options", state="hidden")
        p.click("#export")
        p.select_option("#format", "vtt")
        with p.expect_download() as result:
            p.click("#save")
        output = parse(Path(result.value.path()).read_text(encoding="utf-8"))
        self.assertEqual(len(output), 6)
        self.assertEqual(output[0].text, "The first train leaves at sunrise.\nينطلق أول قطار عند شروق الشمس.")
        self.assertEqual(output[-1].end, 21400)

    def test_history_and_edit(self):
        p = self.p
        p.fill("#text", "bonjour monde")
        p.click("#next")
        p.click("#prev")
        self.assertEqual(p.input_value("#text"), "bonjour monde")
        p.locator("#text").evaluate("el => { el.focus(); el.setSelectionRange(7, 7); }")
        p.click("#split")
        self.assertEqual(p.locator(".cue").count(), 7)
        p.click("#prev")
        p.click("#merge")
        self.assertEqual(p.input_value("#text"), "bonjour\nmonde")
        p.click("#undo")
        self.assertEqual(p.locator(".cue").count(), 7)
        p.click("#redo")
        self.assertEqual(p.locator(".cue").count(), 6)
        p.click("#add")
        self.assertEqual(p.locator(".cue").count(), 7)
        p.click("#remove")
        self.assertEqual(p.locator(".cue").count(), 6)

    def test_media(self):
        p = self.p
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "silent.wav"
            with wave.open(str(path), "wb") as f:
                f.setparams((1, 2, 8000, 0, "NONE", ""))
                f.writeframes(bytes(16000))
            p.set_input_files("#movie", path)
            p.wait_for_function("document.querySelector('#seek').max === '1000'")
            p.click("#play")
            p.wait_for_function("document.querySelector('#seek').value > 0")
            p.click("#tools")
            p.set_input_files("#audio", {"name":"wave.json","mimeType":"application/json",
                                       "buffer":b'{"version":1,"stepMs":500,"peaks":[128,255]}'})
            p.wait_for_selector("#options", state="hidden")
            p.click("#tools")
            p.click("#detach")
            self.assertEqual(p.get_attribute("#seek", "max"), "21400")

    def test_filters(self):
        p = self.p
        p.set_input_files("#source", EXAMPLES / "review.srt")
        p.wait_for_function("document.querySelector('#count').textContent === '3'")
        p.click("#filter")
        self.assertEqual(p.locator(".cue").count(), 2)
        p.fill("#search", "corner")
        p.click(".cue")
        self.assertIn("150", p.inner_text("#warnings"))
        p.click("#tools")
        p.fill("#offset", "150")
        p.click("#shift")
        self.assertEqual(p.input_value("#start"), "00:00:03.000")

    def test_invalid_draft_and_literal_text(self):
        p = self.p
        p.fill("#end", "00:00:00.000")
        p.click("#next")
        self.assertEqual(p.inner_text("#number"), "#1")
        p.click("#undo")
        p.fill("#text", "<img src=x onerror=alert(1)>")
        p.click("#next")
        self.assertEqual(p.locator("#rows img").count(), 0)
        self.assertIn("<img", p.inner_text("#rows"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
