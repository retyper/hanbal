"""Regression probes for documented white-background residue on Ara's painted cels."""
import argparse
import json
from pathlib import Path

from PIL import Image


# Cel-local pixels sampled in the source art. None of the probes is on the blade.
GUARD = [(82, 116), (95, 91), (110, 81)]
HITS = [[(90, 171), (120, 111), (141, 107)], [(141, 115), (111, 110)]]
# First and last skill poses had no confirmed paper. The intervening 22 each did.
SKILL = [
    [(58,180), (121,99), (69,177)], [(130,107), (74,153), (59,178)],
    [(67,153), (140,116), (75,182)], [(142,115), (59,153), (139,142)],
    [(58,159), (51,181), (140,132)], [(46,180), (143,137), (56,167)],
    [(144,141), (44,154), (46,188)], [(156,117), (111,124), (113,113)],
    [(161,115), (141,155), (142,95)], [(162,110), (117,121), (156,131)],
    [(157,131), (79,148), (135,92)], [(107,120), (127,87), (65,152)],
    [(63,151), (139,115), (132,125)], [(124,121), (92,113), (119,82)],
    [(144,133), (106,132), (103,114)], [(98,89), (135,97), (128,113)],
    [(123,109), (95,82), (78,180)], [(123,87), (86,79), (84,102)],
    [(87,74), (84,91), (124,82)], [(88,92), (93,60), (123,74)],
    [(92,56), (123,70), (113,89)], [(112,90), (82,85), (122,71)],
]


def check(guard, hits, skill, cropped_hits=False):
    failures = []
    samples = []

    def inspect(image, frame, origin, points):
        paper = []
        for x, y in points:
            r, g, b, alpha = image.getpixel((x + origin[0], y + origin[1]))
            if alpha > 24 and min(r, g, b) > 118 and max(r, g, b) - min(r, g, b) < 42:
                paper.append([x, y])
        samples.append(frame)
        if paper:
            failures.append({"id": frame, "msg": f"pale matte at {paper}"})

    with Image.open(guard) as image:
        inspect(image.convert("RGBA"), "ara-guard", (0, 0), GUARD)
    with Image.open(hits) as image:
        rgba = image.convert("RGBA")
        for i, points in enumerate(HITS):
            offset = i if cropped_hits else i + 14
            inspect(rgba, f"ara-hit-{34 + i}", (offset * 240, 0), points)
    with Image.open(skill) as image:
        rgba = image.convert("RGBA")
        for cel, points in enumerate(SKILL, 1):
            inspect(rgba, f"ara-skill-{cel}", ((cel % 4) * 256, (cel // 4) * 256), points)
    return {"pass": len(samples) - len(failures), "fails": failures}


if __name__ == "__main__":
    realm = Path(__file__).resolve().parents[2] / "public/realm"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--guard", type=Path, default=realm / "duel/representative-guards.webp")
    parser.add_argument("--hit-pair", type=Path, help="Archived 480×224 pair of cels 34 and 35")
    parser.add_argument("--skill", type=Path, default=realm / "raid/ult-ara.webp")
    args = parser.parse_args()
    result = check(args.guard, args.hit_pair or realm / "anim-px/gen-ara-x.png",
                   args.skill, cropped_hits=args.hit_pair is not None)
    print(json.dumps(result))
    raise SystemExit(bool(result["fails"]))

