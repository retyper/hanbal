# -*- coding: utf-8 -*-
"""전장 함정 그림 다섯 장의 배경을 떼어 게임 크기로 넣는다. py -3 -X utf8 tools/sprite-kit/cut-traps.py <그림 폴더>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import label, binary_erosion
SRC = Path(sys.argv[1]); OUT = Path(__file__).resolve().parents[2] / 'public/realm'
def cut(n):
    a = np.array(Image.open(SRC / f'{n}.png').convert('RGB')).astype(float)
    edge = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)])
    d = np.abs(a - np.median(edge, 0)).max(2)
    lab, _ = label(d < 13); ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    solid = ~np.isin(lab, list(ids)); solid = binary_erosion(solid)
    blobs, k = label(solid); size = np.bincount(blobs.ravel()); solid &= size[blobs] > 400
    return np.dstack([a, solid * 255.]).astype(np.uint8)
def fit(a, box, w):
    im = Image.fromarray(a[box[1]:box[3], box[0]:box[2]]); p = np.array(im).astype(np.float32); al = p[..., 3:] / 255
    h = round(im.height * w / im.width); rs = lambda x: np.array(Image.fromarray(x).resize((w, h), Image.LANCZOS))
    A = np.clip(rs(al[..., 0]), 0, 1); rgb = np.dstack([rs(p[..., c] * al[..., 0]) for c in range(3)]) / np.maximum(A, 1e-3)[..., None]
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), A * 255]).round().astype(np.uint8))
def box(*cells):
    ys, xs = np.nonzero(np.any([c[..., 3] > 0 for c in cells], 0)); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
a, b, c = cut('pit-set'), cut('pit-open'), cut('caltrop'); pit = box(a, b)
for n, x, bx in (('pit-set', a, pit), ('pit-open', b, pit), ('caltrop', c, box(c))): fit(x, bx, 320).save(OUT / f'field-riverfort/{n}.webp', lossless=True)
for n in ('pit', 'caltrop'):
    x = cut(f'icon-{n}'); x0, y0, x1, y1 = box(x); s = max(x1 - x0, y1 - y0) + 24; cx, cy = (x0 + x1) // 2, (y0 + y1) // 2; big = np.zeros((s, s, 4), np.uint8)
    ox, oy = s // 2 - (cx - x0), s // 2 - (cy - y0); big[oy:oy + y1 - y0, ox:ox + x1 - x0] = x[y0:y1, x0:x1]; fit(big, (0, 0, s, s), 96).save(OUT / f'icon/settle-{n}.png')
