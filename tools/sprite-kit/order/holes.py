# -*- coding: utf-8 -*-
"""배경을 지울 때 옷과 몸에 뚫린 바늘구멍을 둘레 빛깔로 메운다(12-14 바람의 바지, 비라의 쓰러짐).
  py -3 -X utf8 tools/sprite-kit/order/holes.py            감상실 새 장수 전부를 재기만 한다 (칸당 5개 넘는 동작이 있으면 종료 코드 1)
  py -3 -X utf8 tools/sprite-kit/order/holes.py --fix <그림.png>... [--small=60]   그 그림만 메운다
몸에 온전히 둘러싸인 12화소 이하의 빈 곳만 구멍으로 본다. 팔과 허리 사이 같은 큰 틈은 건드리지 않는다.
"""
import json, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
SMALL, LIMIT = 12, 5
PUB = Path(__file__).resolve().parents[3] / 'public/realm'

def find(al, small=SMALL):
    n, lab, st, _ = cv2.connectedComponentsWithStats((al < 60).astype(np.uint8), connectivity=4)
    ids = [i for i in range(1, n) if st[i, 4] <= small]; return np.isin(lab, ids), len(ids)

def fill(im, small=SMALL):
    a = np.asarray(im.convert('RGBA')).copy(); hole, n = find(a[..., 3], small)
    if not n: return im, 0
    out = a.copy()
    for y, x in zip(*np.where(hole)):
        for r in (1, 2, 3, 5):
            box = np.s_[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1]; ok = (a[box][..., 3] > 200) & ~hole[box]
            if ok.sum() >= 3:
                c = a[box][ok][:, :3].astype(int); m = np.median(c, 0); out[y, x] = (*c[np.abs(c - m).sum(1).argmin()], 255); break  # 섞은 빛깔을 새로 만들지 않고 이웃 화소 하나를 쓴다
    return Image.fromarray(out), n

if __name__ == '__main__':
    if '--fix' in sys.argv:
        big = next((int(a[8:]) for a in sys.argv if a.startswith('--small=')), SMALL)
        for f in [a for a in sys.argv[sys.argv.index('--fix') + 1:] if a[0] != '-']: im, n = fill(Image.open(f), big); n and im.save(f, optimize=True); print(Path(f).parent.name, Path(f).name, '메움', n)
        sys.exit(0)
    bad = 0
    for a in json.loads((PUB / 'omake/new-cast/motions.json').read_text('utf8')):
        for act, fs in a['actions'].items():
            n = 0
            for q in fs: x, y, w, h = q['crop']; n += find(np.asarray(Image.open(PUB / q['source']).convert('RGBA').crop((x, y, x + w, y + h)))[..., 3])[1]
            if n / len(fs) > LIMIT: bad += 1; print('✗', a['sprite'], act, f'칸당 구멍 {n / len(fs):.1f}')
    print('구멍 난 동작', bad); sys.exit(bad > 0)
