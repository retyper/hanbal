# -*- coding: utf-8 -*-
"""걷기에서 손이 무기 위를 미끄러지는 칸을 고친다(형 12-14 「손이 무기를 잡은지점이 흔들려선 안됨」).
제대로 쥔 칸(good)의 목 아래 ~ 갑옷 자락 위(몸통·두 팔·무기)를 미끄러진 칸에 옮긴다. 머리와 치마 아래 다리는 제 칸 것이다.
칸마다 위아래·앞뒤 어긋남은 머리를 맞춰 찾고, 잇는 줄은 이음새가 가장 덜 튀는 높이를 고른다.
  py -3 -X utf8 tools/sprite-kit/fix-grip-walk.py <띠.png> <칸너비> <칸높이> <good> <고칠 칸,…> <목 줄> <자락 줄 처음> <자락 줄 끝> [가로:세로 = 이 세로줄 왼쪽은 이 높이에서 잇는다]
"""
import sys
import numpy as np
from PIL import Image
path, W, H, good, bad, neck, h0, h1 = sys.argv[1], *map(int, sys.argv[2:5]), [int(x) for x in sys.argv[5].split(',')], *map(int, sys.argv[6:9])
side, left = map(int, sys.argv[9].split(':')) if len(sys.argv) > 9 else (0, h0)
im = np.array(Image.open(path).convert('RGBA')); cols = im.shape[1] // W
def view(k): r, c = divmod(k, cols); return im[r * H:r * H + H, c * W:c * W + W]
def move(a, dx, dy):
    o = np.zeros_like(a); y0, y1, x0, x1 = max(0, dy), min(H, H + dy), max(0, dx), min(W, W + dx); o[y0:y1, x0:x1] = a[y0 - dy:y1 - dy, x0 - dx:x1 - dx]; return o
flat = lambda a: np.where(a[..., 3:] > 0, a[..., :3], 90).astype(int)
src = view(good).copy()
for k in bad:
    dst = view(k); best = None
    for dy in range(-8, 9):
        for dx in range(-8, 9):
            m = move(src, dx, dy); e = np.abs(flat(m)[:neck - 4] - flat(dst)[:neck - 4]).mean(); best = min(best or (1e9,), (e, dx, dy))
    _, dx, dy = best; m = move(src, dx, dy); t = neck + dy
    cut = min(range(h0 + dy, h1 + dy), key=lambda y: np.abs(flat(m)[y - 1:y + 1] - flat(dst)[y - 1:y + 1]).mean())
    low = left + dy; own = dst[low:cut, :side].copy(); dst[t:cut] = m[t:cut]; dst[low:cut, :side] = own; print(f'{k}번 옮김 {dx},{dy} · 잇는 줄 {cut} · 이음새 {np.abs(flat(m)[cut] - flat(dst)[cut]).mean():.1f}')
Image.fromarray(im).save(path, optimize=True)
