from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from cueloom import parse
from cueloom.cli import main

SRT = "1\n00:00:00,000 --> 00:00:01,500\nOn y va !\n"


class Batch(unittest.TestCase):
    def setUp(self):
        root = TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.input = Path(root.name, "source")
        self.output = Path(root.name, "converted")
        self.input.mkdir()
        (self.input / "clip.srt").write_text(SRT)

    def batch(self, expected=0):
        out, err = StringIO(), StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            status = main(["batch", str(self.input), str(self.output), "-f", "vtt", "--shift-ms", "500"])
        self.assertEqual(status, expected, err.getvalue())
        if expected:
            self.assertTrue(err.getvalue())
        return out.getvalue()

    def test_nested_layout(self):
        (self.input / "episode").mkdir()
        (self.input / "episode/clip.SRT").write_text(SRT)
        (self.input / "ignore.md").write_text("skip me")
        self.assertEqual(self.batch(), "Converted 2 tracks\n")
        shifted = (self.output / "episode/clip.vtt").read_text()
        self.assertTrue(shifted.startswith("WEBVTT"))
        self.assertEqual(parse(shifted)[0].start, 500)
        self.assertFalse((self.output / "ignore.md").exists())
        self.assertEqual((self.input / "clip.srt").read_text(), SRT)

    def test_existing_destination(self):
        self.output.mkdir()
        self.batch(2)
        self.assertEqual(list(self.output.iterdir()), [])

    def test_conflicting_targets(self):
        (self.input / "CLIP.vtt").write_text(SRT)
        self.batch(2)
        self.assertFalse(self.output.exists())

    def test_malformed_last_track(self):
        (self.input / "z.srt").write_text("broken")
        self.batch(2)
        self.assertFalse(self.output.exists())
        self.assertEqual(list(self.input.parent.iterdir()), [self.input])

    def test_nested_destination(self):
        self.output = self.input / "copy"
        self.batch(2)
        self.assertFalse(self.output.exists())

    def test_symlink_skipped(self):
        try:
            (self.input / "link.srt").symlink_to(self.input / "clip.srt")
        except OSError:
            self.skipTest("Cannot create symlinks on this system")
        self.assertEqual(self.batch(), "Converted 1 tracks\n")
