"""장수 한결같음 린트(R4)의 jpg 색 분포 — 표준 입력으로 파일 길을 줄마다 받아 {길: [512 칸 색 분포]} JSON 을 찍는다.
그림 가운데(가로 20~80% · 세로 10~90%)만 본다: 초상·승리 그림 모두 사람이 가운데 있고 가장자리는 배경이다.
tools/hero-consistency-lint.ts 가 부른다. PIL · numpy 만 쓴다."""
import json
import sys

import numpy as np
from PIL import Image

BINS = 8


def hist(path):
    im = Image.open(path)
    im.draft('RGB', (240, 320))
    im = im.convert('RGB')
    w, h = im.size
    im = im.crop((int(w * .2), int(h * .1), int(w * .8), int(h * .9))).resize((96, 96), Image.BILINEAR)
    a = np.asarray(im).reshape(-1, 3).astype(np.int64)
    key = (a[:, 0] >> 5) * BINS * BINS + (a[:, 1] >> 5) * BINS + (a[:, 2] >> 5)
    raw = np.bincount(key, minlength=BINS ** 3).astype(np.float64).reshape(BINS, BINS, BINS)
    # 이웃 칸으로 조금 퍼뜨린다 (그늘 한 단 차이를 다른 색으로 치지 않게)
    soft = raw * .4
    for axis in range(3):
        for step in (1, -1):
            moved = np.roll(raw, step, axis)
            edge = [slice(None)] * 3
            edge[axis] = 0 if step == 1 else -1
            moved[tuple(edge)] = 0
            soft += moved * .1
    return [round(float(v), 5) for v in (soft / soft.sum()).ravel()]


def main():
    files = [line.strip() for line in sys.stdin.read().splitlines() if line.strip()]
    print(json.dumps({f: hist(f) for f in dict.fromkeys(files)}))


main()
