"""Local development only. Never persist audio or log transcripts."""
import io
import json
import sys
from itertools import chain

import av
from vosk import KaldiRecognizer, Model, SetLogLevel

RATE = 16000
LIMIT = 1048576


def decode(data: bytes) -> bytes:
    # Android recorders can finalize the index after the media. The demuxer
    # needs to seek back to the first packet, even for a short recording.
    if not 0 < len(data) <= LIMIT:
        raise ValueError("Invalid recording size")
    samples = bytearray()
    options = {"protocol_whitelist": "pipe", "enable_drefs": "0"}
    with av.open(io.BytesIO(data), format="mov", options=options) as stream:
        resampler = av.AudioResampler("s16", "mono", RATE)
        for frame in chain(stream.decode(audio=0), [None]):
            for chunk in resampler.resample(frame):
                # The end of the plane may contain alignment padding.
                samples.extend(bytes(chunk.planes[0])[:chunk.samples * 2])
                if len(samples) > 31 * RATE * 2:
                    raise ValueError("Recording too long")
    if not samples:
        raise ValueError("Empty recording")
    return bytes(samples)


def transcribe(pcm: bytes, model: str) -> str:
    SetLogLevel(-1)
    engine = KaldiRecognizer(Model(model), RATE)
    words = []
    for start in range(0, len(pcm), 8000):
        if engine.AcceptWaveform(pcm[start:start + 8000]):
            words.append(json.loads(engine.Result())["text"])
    words.append(json.loads(engine.FinalResult())["text"])
    return " ".join(words).strip()


if __name__ == "__main__":
    audio = decode(sys.stdin.buffer.read(LIMIT + 1))
    print(json.dumps({"text": transcribe(audio, sys.argv[1])}))
