from dataclasses import asdict
from fractions import Fraction
import json
from pathlib import Path
import random
import subprocess
import sys
import tempfile
import unittest

from cueloom import Cue, clip, clock, concat, pair, parse, render, retime, review, timestamp, wrap


ROOT = Path(__file__).resolve().parents[1]
CASE = json.loads(Path(__file__).with_name("contract.json").read_text(encoding="utf-8"))
TRACK = parse(CASE["source"])


class Codec(unittest.TestCase):
    def test_shared_example(self):
        self.assertEqual([asdict(c) for c in TRACK], CASE["rows"])
        self.assertEqual(render(TRACK, "srt"), CASE["srt"])
        self.assertEqual([asdict(f) for f in review(TRACK)], CASE["findings"])

    def test_reject_incomplete_input(self):
        for source in CASE["invalid"]:
            with self.subTest(source=source), self.assertRaises(ValueError):
                parse(source)

    def test_generated_clocks(self):
        rng = random.Random(28)
        for _ in range(1500):
            n = rng.randrange(36_000_000_000)
            self.assertEqual(timestamp(clock(n)), n)
            self.assertEqual(timestamp(clock(n, ",")), n)

    def test_cue_invariants(self):
        for start, end in [(True, 4), (0, 2.5), (-1, 0), (0, 36_000_000_000)]:
            with self.assertRaises(ValueError):
                Cue(start, end, "x")

    def test_roundtrip(self):
        for fmt in ("srt", "vtt"):
            self.assertEqual(parse(render(TRACK, fmt)), TRACK)

    def test_exports(self):
        self.assertEqual(json.loads(render(TRACK, "json")), CASE["rows"])
        self.assertEqual(render(TRACK, "txt"), "Hello 👋\nمرحبا\nAu revoir !\n")

    def test_many_cues(self):
        rows = [Cue(i * 2000, i * 2000 + 1000, f"Track {i}") for i in range(10000)]
        self.assertEqual(parse(render(rows, "srt")), rows)
        self.assertFalse(review(rows))


class Editing(unittest.TestCase):
    def test_scale_before_shift(self):
        self.assertEqual(retime([Cue(1, 5, "Hi")], 101, Fraction(1, 2)), [Cue(102, 104, "Hi")])

    def test_no_negative_time(self):
        with self.assertRaises(ValueError):
            retime(TRACK, -1)
        self.assertEqual(TRACK[0].start, 0)

    def test_clip(self):
        out = clip(TRACK, 2300, 3000)
        self.assertEqual([(c.start, c.end) for c in out], [(0, 201), (101, 700)])

    def test_empty_clip(self):
        with self.assertRaises(ValueError):
            clip(TRACK, 4000, 6000)

    def test_wrap_keeps_phrases_and_long_words(self):
        self.assertEqual(wrap(TRACK, 6)[0].text, "Hello\n👋\nمرحبا")
        self.assertEqual(wrap(TRACK, 3)[1].text, "Au\nrevoir\n!")

    def test_pair_tolerance(self):
        self.assertEqual(pair(TRACK, retime(TRACK, 250))[0].text, TRACK[0].text + "\n" + TRACK[0].text)
        for other in (retime(TRACK, 251), TRACK[:1]):
            with self.assertRaises(ValueError):
                pair(TRACK, other)

    def test_concat_gap(self):
        combined = concat([TRACK, retime(TRACK, 5000)], 50)
        self.assertEqual(combined[2].start, 4050)
        self.assertEqual(combined[3].end, 8050)

    def test_nested_overlap(self):
        cues = [Cue(0, 6000, "a"), Cue(100, 1500, "b"), Cue(3000, 5000, "c")]
        self.assertEqual([f.value for f in review(cues)], [1400, 2000])

    def test_review_limits(self):
        self.assertFalse(review([Cue(0, 1000, "🙂" * 20)]))
        self.assertEqual([f.code for f in review([Cue(0, 1000, "x" * 43)])], ["width", "speed"])

    def test_order(self):
        self.assertEqual(review(list(reversed(TRACK)))[0].code, "order")


class CLI(unittest.TestCase):
    def cli(self, *args, data=b"", status=0):
        p = subprocess.run([sys.executable, "-m", "cueloom", *args], cwd=ROOT,
                           input=data, capture_output=True)
        self.assertEqual(p.returncode, status, p.stderr)
        return p.stdout.decode()

    def test_stdin(self):
        self.assertEqual(self.cli("edit", "-", data=CASE["source"].encode()), CASE["srt"])

    def test_report(self):
        output = self.cli("check", "examples/review.srt", "--json", status=1)
        self.assertEqual(len(json.loads(output)["findings"]), 4)

    def test_invalid_encoding(self):
        self.assertEqual(self.cli("edit", "-", data=b"\xff", status=2), "")

    def test_failure_preserves_existing_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp, "test.srt")
            dest.write_bytes(b"original")
            self.cli("edit", "examples/atlas.en.srt", "-o", dest, status=2)
            self.cli("edit", "examples/atlas.en.srt", "--shift-ms=-1", "-o", dest, "--force", status=2)
            self.assertEqual(dest.read_bytes(), b"original")
            self.cli("edit", "examples/atlas.en.srt", "-o", dest, "--force")
            self.assertEqual(len(parse(dest.read_text())), 6)

    def test_scale_input(self):
        for bad in ["0", "10/0", "NaN", "1e100000000"]:
            self.cli("edit", "examples/atlas.en.srt", "--scale", bad, status=2)

    def test_bilingual(self):
        text = self.cli("pair", "examples/atlas.en.srt", "examples/atlas.ar.vtt", "-f", "vtt")
        self.assertIn("ينطلق", parse(text)[0].text)

    def test_concat(self):
        text = self.cli("concat", "examples/atlas.en.srt", "examples/atlas.ar.vtt", "--gap-ms", "150")
        self.assertEqual(parse(text)[6].start, 21550)
