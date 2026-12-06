"""Voiceover for the film: speaks each beat's "vo" line from video.json with Kokoro (open-weight TTS, Apache-2.0,
runs offline) and writes pangeai-video/vo/<beat id>.wav. Usage: python3 voiceover.py <work dir> [voice] [speed]
Model files (kokoro-v1.0.onnx, voices-v1.0.bin) from github.com/thewh1teagle/kokoro-onnx releases, path in KOKORO_DIR."""
import json, os, sys
import soundfile as sf
from kokoro_onnx import Kokoro

d = sys.argv[1]; voice = sys.argv[2] if len(sys.argv) > 2 else "af_heart"; speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.05
md = os.environ.get("KOKORO_DIR", os.path.expanduser("~/tts"))
k = Kokoro(os.path.join(md, "kokoro.onnx"), os.path.join(md, "voices.bin"))
v = json.load(open(os.path.join(d, "video.json")))
os.makedirs(os.path.join(d, "vo"), exist_ok=True)
for b in v["beats"]:
    if not b.get("vo"):
        continue
    parts = b["vo"] if isinstance(b["vo"], list) else [[0, b["vo"]]]   # a line, or [[offset s, line], ...]
    for i, (at, line) in enumerate(parts):
        s, sr = k.create(line, voice=voice, speed=speed, lang="en-us")
        name = b["id"] + ("" if i == 0 else "_%d" % i)
        sf.write(os.path.join(d, "vo", name + ".wav"), s, sr)
        print("%-14s at %4.1f  %.2f s  %s" % (name, at, len(s) / sr, line))
