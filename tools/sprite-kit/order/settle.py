# -*- coding: utf-8 -*-
"""쓰러진 몸을 바닥에 붙인다. 무기를 앞쪽 땅에 내려놓으면 그림 맨 아래가 무기가 되어, 그대로 바닥에 맞추면 몸이 10~24화소 떠오른다(12-14, 여덟 명).
몸(가장 큰 덩어리)의 아래를 바닥에 맞추고, 앞에 놓인 물건은 그 아래에 둔다. 칸 밖으로 나가면 몸 쪽으로 당긴다.
  py -3 -X utf8 tools/sprite-kit/order/settle.py [장수 ...]        감상실 새 장수의 쓰러짐 띠를 고친다(이미 맞으면 손대지 않는다)
  py -3 -X utf8 tools/sprite-kit/order/settle.py --check           뜬 칸이 있으면 종료 코드 1
"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
def settle(cell, floor, slack=3):
    """(고친 칸, 뜬 화소). 뜨지 않았으면 그대로."""
    H = cell.shape[0]; n, l, s, _ = cv2.connectedComponentsWithStats((cell[..., 3] > 60).astype(np.uint8), connectivity=8)
    if n < 2: return cell, 0
    b = 1 + int(np.argmax(s[1:, 4])); low = s[b, 1] + s[b, 3]; up = int(floor - low)
    item = [i for i in range(1, n) if i != b and s[i, 4] > 12 and s[i, 1] + s[i, 3] > low + 2]
    if up <= slack or not item: return cell, 0
    on = np.isin(l, item); ring = cv2.dilate(on.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; on |= ring & (l == 0) & (cell[..., 3] > 0)
    down = min(up, H - 2 - int(max(s[i, 1] + s[i, 3] for i in item))); out = np.zeros_like(cell)
    for m, dy in ((~on & (cell[..., 3] > 0), up), (on, down)):
        ys, xs = np.where(m); k = (ys + dy >= 0) & (ys + dy < H); out[ys[k] + dy, xs[k]] = cell[ys[k], xs[k]]
    return out, up
if __name__ == '__main__':
    R = Path(__file__).resolve().parents[3] / 'public/realm'; names = [a for a in sys.argv[1:] if a[0] != '-']; check = '--check' in sys.argv; hit = 0
    for a in json.load(open(R / 'omake/new-cast/motions.json', encoding='utf8')):
        if names and a['sprite'] not in names: continue
        sheets, done = {}, {}
        for f in a['actions']['fall']:
            X, Y, w, h = f['crop']; p = R / f['source']; im = sheets.setdefault(p, np.array(Image.open(p).convert('RGBA')))
            if (p, X, Y) in done: continue
            new, up = settle(im[Y:Y + h, X:X + w], -f['rect'][1]); done[p, X, Y] = up; im[Y:Y + h, X:X + w] = new
        v = list(done.values())
        if any(v):
            hit += 1; print(a['sprite'], '뜬 화소', v)
            if not check: [Image.fromarray(i).save(p, optimize=True) for p, i in sheets.items()]
    sys.exit(1 if check and hit else 0)
