import io
import json
from pathlib import Path
import struct
import subprocess
import tempfile
import unittest
import wave

ROOT = Path(__file__).resolve().parents[1]


def wav(values, channels=1, rate=1000, width=2):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as f:
        f.setnchannels(channels)
        f.setframerate(rate)
        f.setsampwidth(width)
        f.writeframes(struct.pack(f"<{len(values)}h", *values))
    return buffer.getvalue()


class Peaks(unittest.TestCase):
    def call(self, data, *args, invalid=False):
        with tempfile.TemporaryDirectory() as temp:
            audio = Path(temp, "test audio.wav")
            audio.write_bytes(data)
            r = subprocess.run([ROOT / "build/cueloom-peaks", audio, *args], capture_output=True)
            if invalid:
                self.assertEqual(r.returncode, 2)
                self.assertFalse(r.stdout)
                self.assertTrue(r.stderr)
            else:
                self.assertEqual(r.returncode, 0, r.stderr)
                return json.loads(r.stdout)

    def test_mono(self):
        data = wav([0] * 50 + [-32768] * 50 + [16384])
        self.assertEqual(self.call(data), {"version": 1, "stepMs": 50, "peaks": [0, 255, 128]})

    def test_stereo(self):
        self.assertEqual(self.call(wav([0, 32767] * 10, 2), "10")["peaks"], [255])

    def test_fractional_windows(self):
        data = wav([0] * 11025 + [20000], rate=11025)
        peaks = self.call(data, "10")["peaks"]
        self.assertEqual(peaks, [0] * 100 + [156])

    def test_odd_chunk(self):
        raw = wav([32767])
        padded = raw[:4] + struct.pack("<I", len(raw) + 2) + raw[8:12] + b"JUNK\1\0\0\0x\0" + raw[12:]
        self.assertEqual(self.call(padded)["peaks"], [255])

    def test_bad_wav(self):
        good = wav([3, 4])
        for data in [b"", b"NOTWAV" * 9, good[:-1], wav([]), wav([0], width=1),
                     good[:16] + b"\xff" * 4 + good[20:], wav([0] * 3, channels=3)]:
            with self.subTest(length=len(data)):
                self.call(data, invalid=True)

    def test_step_limits(self):
        for step in ["-10", "0", "10s", "1001", "20.1"]:
            self.call(wav([0]), step, invalid=True)
