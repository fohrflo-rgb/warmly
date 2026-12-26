"""Speak script.json with the free Kokoro voice, on this computer. Writes one WAV per line and timing.json.
Usage: KOKORO=<folder with kokoro-v1.0.onnx and voices-v1.0.bin> python narrate.py <out dir> [voice]"""
import json, os, pathlib, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = pathlib.Path(__file__).parent; out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); cache = pathlib.Path(os.environ["KOKORO"])
tts = Kokoro(str(cache / "kokoro-v1.0.onnx"), str(cache / "voices-v1.0.bin")); timing = {}
SAY = {"AWS": "A W S"}
for part in json.loads((here / "script.json").read_text()):
    timing[part["id"]] = []
    for n, line in enumerate(part["lines"]):
        spoken = line
        for a, b in SAY.items(): spoken = spoken.replace(a, b)
        x, rate = tts.create(spoken, voice=sys.argv[2] if len(sys.argv) > 2 else "af_heart", speed=1.0, lang="en-us")
        loud = np.flatnonzero(np.abs(x) > .01); x = x[max(0, loud[0] - 800): loud[-1] + 2400]
        name = f"{part['id']}-{n}.wav"; sf.write(out / name, x, rate); timing[part["id"]].append(dict(file=name, text=line, seconds=round(len(x) / rate, 3)))
(out / "timing.json").write_text(json.dumps(timing, indent=1))
print("speech seconds", round(sum(l["seconds"] for p in timing.values() for l in p), 1))
