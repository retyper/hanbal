"""Check Jumong's approach to each heel strike in the eight displayed walk cels."""
import json
from pathlib import Path
import sys

from PIL import Image


def boot_span(public, frame):
    x, y, width, height = frame["crop"]
    with Image.open(public / frame["source"]) as source:
        alpha = source.convert("RGBA").getchannel("A").crop((x, y, x + width, y + height))
    mask = alpha.resize(tuple(map(round, frame["rect"][2:])), Image.Resampling.NEAREST)
    mask = mask.point(lambda value: 255 if value >= 144 else 0)
    bounds = mask.getbbox()
    if bounds is None:
        raise ValueError("empty walk cel")
    # The bottom 20 display pixels includes lifted toes but excludes the coat.
    sole = bounds[3]
    feet = mask.crop((0, sole - 20, mask.width, sole)).getbbox()
    return feet[2] - feet[0]


def check(public):
    actors = json.loads((public / "omake/motions.json").read_text("utf-8-sig"))["actors"]
    frames = next(actor for actor in actors if actor["sprite"] == "jumong")["actions"]["walk"]
    spans = [boot_span(public, frame) for frame in frames]
    failures = []
    if len(spans) != 8:
        failures.append({"id": "jumong-walk-count", "msg": f"expected 8 poses, got {len(spans)}"})
    else:
        for passing in (2, 6):
            narrow, approach, contact = (spans[(passing + n) % 8] for n in range(3))
            # Allow asymmetrical steps, but the approach must visibly split the extension.
            margin = max(2, round((contact - narrow) * 0.18))
            if not narrow + margin <= approach <= contact - margin:
                failures.append({"id": f"jumong-walk-{passing+1}",
                                 "msg": f"boot span passing/approach/contact: {narrow}/{approach}/{contact}px"})
    return {"pass": 2 - len(failures) if len(spans) == 8 else 0, "fails": failures, "bootSpans": spans}


if __name__ == "__main__":
    public = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "public/realm"
    result = check(public)
    print(json.dumps(result))
    sys.exit(bool(result["fails"]))

