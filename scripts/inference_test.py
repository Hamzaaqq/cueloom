"""Exercise real local inference in Chromium against the staged browser runtime."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import subprocess
import threading
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SHOT = ROOT / "build" / "demo"
SHOT.mkdir(exist_ok=True, parents=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def recording():
    speech = SHOT / "speech.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                    "flite=text='The first train leaves at sunrise. We cross the valley in silence.':voice=slt",
                    "-af", "adelay=300:all=1,apad=pad_dur=0.5", "-ar", "16000", str(speech)], check=True)
    subprocess.run(["rsvg-convert", "-o", SHOT / "art.png", ROOT / "web/atlas.svg"], check=True)
    clip = SHOT / "Atlas.webm"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-framerate", "10", "-i",
                    SHOT / "art.png", "-i", speech, "-c:v", "libvpx", "-b:v", "800k", "-pix_fmt",
                    "yuv420p", "-c:a", "libopus", "-shortest", clip], check=True)
    return clip


def run(url):
    clip = recording()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1360, "height": 920}, locale="en-US")
        page.set_default_timeout(10000)
        errors = []
        sent = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda r: sent.append(r.method) if r.method not in {"GET", "HEAD"} else None)
        page.on("requestfailed", lambda r: print("Request issue", urlsplit(r.url).hostname, r.failure))
        page.on("response", lambda r: print("Response", r.status, urlsplit(r.url).hostname,
                                             urlsplit(r.url).path.split("/")[-1][:50]) if r.status >= 400 else None)
        page.on("console", lambda m: print(m.type, re.sub(r"https?://\S+", "[URL]", m.text)[:240])
                if m.type in {"error", "warning"} else None)

        def shot(name):
            page.screenshot(path=SHOT / (name + ".png"))

        def generate():
            page.click("#aiRun")
            expect(page.locator("#aiCancel")).to_be_hidden(timeout=240000)
            print("Outcome", page.inner_text("#aiStatus"))
            if not page.is_visible("#aiApply"):
                shot("failure")
                raise AssertionError("No usable draft")
            result = page.inner_text("#aiPreview")
            print("Sample", result[:340])
            return result

        page.goto(url)
        expect(page.locator("#ai")).to_be_visible()
        shot("01-editor")
        page.set_input_files("#movie", clip)
        expect(page.locator("#seek")).not_to_have_attribute("max", "21400")
        page.click("#ai")
        page.select_option("#aiLang", "en")
        shot("02-speech")
        result = generate()
        assert any(word in result.lower() for word in ["train", "sunrise", "valley", "silence"]), result
        shot("03-draft")
        page.click("#aiApply")
        expect(page.locator("#filename")).to_have_text("Atlas.srt")
        shot("04-captioned")
        page.click("#undo")
        expect(page.locator("#filename")).to_have_text("Atlas Express.srt")
        page.click("#redo")
        page.fill("#text", "The first train leaves at sunrise.\nWe cross the valley in silence.")
        page.locator("#text").blur()
        shot("04-edited")
        # Split at the sentence boundary so each cue shows one line per language.
        page.locator("#text").evaluate("el => el.setSelectionRange(el.value.indexOf('\\n'), el.value.indexOf('\\n'))")
        page.click("#split")
        expect(page.locator(".cue")).to_have_count(2)
        page.locator(".cue").first.click()
        shot("04-split")
        page.click("#ai")
        page.select_option("#aiMode", "translate")
        page.select_option("#aiPair", "en-fr")
        shot("05-translate")
        result = generate()
        assert re.search(r"\b(le|la|nous|soleil|premier|vallée|silence)\b", result.lower()), result
        shot("06-bilingual")
        page.click("#aiApply")
        assert "\n" in page.input_value("#text")
        shot("07-final")
        page.locator(".cue").last.click()
        shot("07-second")
        page.click("#export")
        page.select_option("#format", "vtt")
        shot("08-export")
        with page.expect_download() as event:
            page.click("#save")
        content = Path(event.value.path()).read_text("utf-8")
        assert content.startswith("WEBVTT") and content.count("-->") == 2
        print("Generated", content[:300])
        page.click("#undo")
        page.locator(".cue").first.click()
        page.click("#merge")
        expect(page.locator(".cue")).to_have_count(1)
        # Exercise the remaining directions, including replacement and RTL input.
        for pair, source in [
            ("fr-en", "Le train part demain."),
            ("en-ar", "The train leaves tomorrow."),
            ("ar-en", "يغادر القطار غدًا."),
            ("en-es", "The train leaves tomorrow."),
            ("es-en", "El tren sale mañana."),
        ]:
            print("Checking pair", pair)
            page.fill("#text", source)
            page.click("#ai")
            page.select_option("#aiMode", "translate")
            page.select_option("#aiPair", pair)
            page.uncheck("#aiKeep")
            generate()
            page.click("#aiApply")
            text = page.input_value("#text")
            assert text.strip() and text != source and source not in text, text
            if pair.endswith("-ar"):
                assert re.search(r"[\u0600-\u06ff]", text), text
            page.click("#undo")
            expect(page.locator("#text")).to_have_value(source)
        assert not errors, errors
        assert not sent, sent
        browser.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "web"))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
