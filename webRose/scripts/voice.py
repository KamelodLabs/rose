"""Local development only. Never persist audio or log transcripts."""
import json
import subprocess
import sys

from vosk import KaldiRecognizer, Model, SetLogLevel

SetLogLevel(-1)
pcm = subprocess.run(
    ["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "pipe",
     "-f", "mov", "-i", "pipe:0", "-t", "31", "-vn", "-ac", "1",
     "-ar", "16000", "-f", "s16le", "pipe:1"],
    input=sys.stdin.buffer.read(1048576), stdout=subprocess.PIPE, timeout=8, check=True,
).stdout
engine = KaldiRecognizer(Model(sys.argv[1]), 16000)
words = []
for start in range(0, len(pcm), 8000):
    if engine.AcceptWaveform(pcm[start:start + 8000]):
        words.append(json.loads(engine.Result())["text"])
words.append(json.loads(engine.FinalResult())["text"])
print(json.dumps({"text": " ".join(words).strip()}))
