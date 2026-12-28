"""Render the original duel evade Foley. Usage: python tools/duel-evade-sfx.py output.wav."""

import math
import random
import struct
import sys
import wave

if len(sys.argv) != 2:
    raise SystemExit("Pass one output WAV path.")

rate = 44_100
source = random.Random(1422)
low = middle = high = grit = 0
samples = []

for i in range(round(rate * 0.234)):
    t = i / rate
    noise = source.uniform(-1, 1)
    low += (noise - low) * 0.035
    middle += (noise - middle) * (0.24 - 0.09 * min(t / 0.11, 1))
    high += (noise - high) * 0.58
    cloth = (middle - low) * math.exp(-((t - 0.047) / 0.033) ** 2) * 0.70

    dirt = max(0.0, t - 0.110)
    sole = 0.31 * math.sin(2 * math.pi * (118 * dirt - 180 * dirt * dirt))
    step = (sole + 0.9 * low + 0.14 * (high - middle)) * math.exp(-dirt * 42) * min(1, dirt * 190)
    grit += (noise - grit) * 0.20
    toe = grit * math.exp(-((t - 0.156) / 0.022) ** 2) * 0.28

    envelope = min(1, t / 0.005, max(0, (0.233 - t) / 0.014))
    samples.append(round(32767 * envelope * (cloth + step + toe)))

with wave.open(sys.argv[1], "wb") as output:
    output.setparams((1, 2, rate, 0, "NONE", "not compressed"))
    output.writeframes(struct.pack("<" + "h" * len(samples), *samples))
