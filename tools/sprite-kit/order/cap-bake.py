"""도읍 지도 그림 굽기 — 한 장에 나란한 단들을 낱장으로.  쓰기: py -3 -X utf8 cap-bake.py <네 단 폴더 cap-1> <목책 두른 1·2단 폴더 cap-2>
자홍 배경을 걷고, 덤불에 밴 분홍 점을 풀빛으로 되돌리고, 단마다 너비를 맞춰 밑동을 같은 높이에 앉힌다."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
FULL, WALL = map(Path, sys.argv[1:3])
OUT, N = Path(__file__).resolve().parents[3] / 'public/realm/icon', 232

def bake(c, width, name):
    """칸 하나 → 투명 낱장. width = 그림 너비 (칸 너비의 몫)"""
    r, g, b = c[..., 0], c[..., 1], c[..., 2]; pink = np.minimum(r, b) - g
    a = np.clip((150 - pink) / 90, 0, 1); spill = pink > 4                # 자홍에 가까울수록 투명
    out = c.copy(); out[..., 0] = np.where(spill, np.minimum(r, g * 1.12 + 6), r); out[..., 2] = np.where(spill, np.minimum(b, g * .72), b)
    lab, k = ndimage.label(a > .1); size = ndimage.sum(a > .1, lab, range(1, k + 1))      # 옆 칸에서 넘어온 조각과 흩어진 점을 지운다
    a = np.where(np.isin(lab, np.flatnonzero(size > size.max() * .02) + 1), a, 0); solid = a > .5
    cols, rows = np.where(solid.any(0))[0], np.where(solid.any(1))[0]
    box = (cols[0], rows[0], cols[-1] + 1, rows[-1] + 1)
    part = np.dstack([out * a[..., None], a * 255])[box[1]:box[3], box[0]:box[2]].astype(np.float32)   # 미리 곱해 줄여야 가장자리에 배경빛이 안 밴다
    tw = round(N * width); th = min(N, round(part.shape[0] * tw / part.shape[1]))
    ch = [np.asarray(Image.fromarray(part[..., i]).resize((tw, th), Image.LANCZOS)) for i in range(4)]
    al = np.clip(ch[3], 0, 255); rgb = np.dstack([np.clip(x / np.maximum(al / 255, 1e-3), 0, 255) for x in ch[:3]])
    cell = Image.new('RGBA', (N, N)); cell.paste(Image.fromarray(np.dstack([rgb, al]).astype(np.uint8)), ((N - tw) // 2, max(0, round(N * .94) - th)))
    cell.quantize(255, method=Image.FASTOCTREE, dither=Image.NONE).save(OUT / f'capital-{name}.png', optimize=True)

for kin in ('mahan', 'jinbyeon', 'goguryeo', 'buyeo', 'dongye'):
    im = np.asarray(Image.open(FULL / kin / 'out/cap.png').convert('RGB')).astype(np.float32); h, w = im.shape[0] // 2, im.shape[1] // 2
    for t, width in enumerate((.80, .88, .95, 1.0)):
        bake(im[t // 2 * h:(t // 2 + 1) * h, t % 2 * w:(t % 2 + 1) * w], width, f'{kin}-{t + 1}')
    im = np.asarray(Image.open(WALL / kin / 'out/cap.png').convert('RGB')).astype(np.float32); w = im.shape[1] // 2
    for t, width in enumerate((.84, .91)): bake(im[:, t * w:(t + 1) * w], width, f'{kin}-{t + 1}w')
