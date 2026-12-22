"""Exercise the local voice worker with synthetic in-memory AAC recordings."""
import io
import random
import unittest

import av

from voice import LIMIT, RATE, decode


def recording(fragmented=False, seconds=4):
    buffer = io.BytesIO()
    options = {"movflags": "frag_keyframe+empty_moov"} if fragmented else {}
    rng = random.Random(1)
    with av.open(buffer, "w", format="mp4", options=options) as container:
        audio = container.add_stream("aac", rate=44100)
        audio.cctx.layout = "stereo"
        audio.cctx.bit_rate = 128000
        for _ in range(seconds * 10):
            frame = av.AudioFrame(format="s16", layout="stereo", samples=4410)
            frame.sample_rate = 44100
            frame.planes[0].update(rng.randbytes(frame.planes[0].buffer_size))
            container.mux(audio.encode(frame))
        container.mux(audio.encode(None))
    return buffer.getvalue()


class VoiceTest(unittest.TestCase):
    def test_mobile_and_browser_recordings(self):
        for fragmented in (False, True):
            with self.subTest(fragmented=fragmented):
                data = recording(fragmented)
                self.assertEqual(data.index(b"moov") < data.index(b"mdat"), fragmented)
                self.assertGreater(len(data), 32768)
                samples = decode(data)
                self.assertAlmostEqual(len(samples) / (RATE * 2), 4, delta=0.1)
                self.assertTrue(any(samples))

    def test_rejects_invalid_inputs(self):
        for invalid in (b"", bytes(LIMIT + 1), b"not a recording"):
            with self.assertRaises(ValueError):
                decode(invalid)

    def test_rejects_long_clips(self):
        with self.assertRaisesRegex(ValueError, "too long"):
            decode(recording(seconds=32))
