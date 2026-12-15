# -*- coding: utf-8 -*-
"""구운 동작 띠의 밝은 끝과 살빛을 서기 띠에 맞춘다(온조 각성 12-14: 가운데 밝기는 같은데 살이 동작마다 4~12 밝아 서기로 돌아올 때 깜빡였다).
  py -3 -X utf8 tools/sprite-kit/order/tonematch.py <fit 폴더> walk attack react skill fall   → 고친 만큼과 남은 차이를 적는다. 남은 차이가 3 을 넘으면 종료 코드 1
bake.py 는 온몸의 가운데 밝기 하나로 맞춘다. 맨살·흰 깃·금이 많은 각성은 자세마다 재료 몫이 달라 그것으로 모자라다. 한 띠 안의 칸끼리 차이(걷기의 먼 다리 그늘)는 그대로 둔다."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
KNEE = 50
def lab(a): return cv2.cvtColor(a[..., :3].astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
def kinds(v, m):
    L, C, h = v[..., 0], np.hypot(v[..., 1], v[..., 2]), np.degrees(np.arctan2(v[..., 2], v[..., 1])) % 360
    return {'살': m & (L > 45) & (h > 35) & (h < 66) & (C > 15) & (C < 42), '흰': m & (L > 65) & (C < 16), '금': m & (h >= 66) & (h < 92) & (C > 28), '풀': m & (h > 110) & (h < 190) & (C > 8) & (L > 35), '붉': m & ((h < 30) | (h > 310)) & (C > 20) & (L > 30)}
def ends(v, m, few=150): return {k: np.percentile(v[..., 0][g], (50, 85)) for k, g in kinds(v, m).items() if g.sum() > few}
def face(m):
    c = np.zeros_like(m); h, w = idle.shape[0], idle.shape[1] // 4; ys = np.flatnonzero(m[:h, :w].any(1)); e = ys[0] + int((ys[-1] - ys[0]) * .23); c[ys[0]:e, :w] = m[ys[0]:e, :w]; return c
fit = Path(sys.argv[1]); idle = np.asarray(Image.open(fit / ('idle-bare.png' if (fit / 'idle-bare.png').exists() else 'idle.png')).convert('RGBA')); whole = ends(lab(idle), idle[..., 3] > 200); fail = False
over = next((float(x[7:]) for x in sys.argv if x.startswith('--over=')), 0)  # 살빛이나 흰 옷감의 밝은 끝이 이만큼 넘게 다를 때만 고친다
for act in [x for x in sys.argv[2:] if x[0] != '-']:
    p = fit / f'{act}.png'; a = np.asarray(Image.open(p).convert('RGBA')).copy(); v = lab(a); m = a[..., 3] > 200
    ref, few = whole, 150
    if act == 'fall': few = 40; m, ref = face(m), ends(lab(idle), face(idle[..., 3] > 200), few)  # 엎드린 칸은 맨살이 손끝뿐이라 나무 소품과 가죽신이 살빛으로 세어진다. 서기와 자세가 같은 첫 칸의 머리만 잰다
    now = ends(v, m, few); both = [k for k in now if k in ref]
    if not both: print('✗', act, '잴 빛깔이 없다 · 손으로 볼 것'); fail = True; continue
    if over and not ('살' in both and abs(float((ref['살'] - now['살']).mean())) > over or '흰' in both and abs(float(ref['흰'][1] - now['흰'][1])) > over): print('✓', act, '그대로'); continue
    k = float(np.clip(np.median([(ref[q][1] - KNEE) / max(now[q][1] - KNEE, 5) for q in both]), .7, 1.15)); L = v[..., 0]; v[..., 0] = np.where(L > KNEE, KNEE + (L - KNEE) * k, L); note = ''
    if '살' in both:
        mid = ends(v, m, few); d = float(np.clip((ref['살'] - mid['살']).mean(), -8, 8)) if '살' in mid else 0; C, h = np.hypot(v[..., 1], v[..., 2]), np.degrees(np.arctan2(v[..., 2], v[..., 1]))
        soft = np.clip((v[..., 0] - 42) / 12, 0, 1) * np.clip((h - 30) / 6, 0, 1) * np.clip((70 - h) / 6, 0, 1) * np.clip((C - 12) / 4, 0, 1) * np.clip((46 - C) / 5, 0, 1); v[..., 0] += d * soft; note = f' 살 {d:+.1f}'
    a[..., :3] = (cv2.cvtColor(v, cv2.COLOR_LAB2RGB).clip(0, 1) * 255).round(); Image.fromarray(a).save(p, optimize=True); left = ends(lab(a), m, few); gap = {q: round(float((left[q] - ref[q]).mean()), 1) for q in left if q in ref}; bad = abs(gap.get('살', 0)) > 3; fail |= bad
    print('✗' if bad else '✓', act, f'밝은 끝 {k:.2f}배{note} · 남은 차이', gap)
sys.exit(fail)
