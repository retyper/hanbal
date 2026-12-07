"""83-BREACH 목책 돌파 판의 그림 — Codex 86 의 분홍(#fa02fc) 바탕 그림을 투명으로 따서 작은 PNG 로 낸다.

  /d/VS/Shared/Python39_64/python.exe -I tools/sprite-kit/siege-art.py --src D:/에셋창고/codex86 [--out public/realm/raid]

법: ① 분홍 바탕과 가까운 화소를 모두 투명으로 (TOL 안은 다 · SOFT 까지는 먼 만큼만 남긴다 · 둘러싸인 구멍도)
    ② 테두리에 번진 분홍을 뺀다 (r·b 가 g 보다 큰 만큼 · 투명한 곳에서 EDGE 화소 안만)
    ③ 궁수(1×4: 서기 · 당김 · 쏨 · 쓰러짐)는 네 칸을 같은 상자로 잘라(발 자리가 칸마다 같게) 한 줄로 다시 붙인다
    ④ 화면 크기(HAEBI_BREACH.view)의 STORE 배로 줄인다.
"""
import argparse
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOL, SOFT, EDGE, PAD = 8, 46, 4, 4
# 낸 그림의 높이(px) — 화면 크기의 약 2배 (HAEBI_BREACH.view: 궁수 키 74 · 막사 폭 230 · 벼랑 폭 360)
OUT = {
    'siege_archer.png': ('breach-archer.png', 150),
    'siege_tent.png': ('breach-tent.png', 330),
    'siege_tent-burn.png': ('breach-tent-burn.png', 300),
    'siege_cliff-l.png': ('breach-cliff-l.png', 520),
    'siege_cliff-r.png': ('breach-cliff-r.png', 520),
}


def key_out(a):
    corners = np.concatenate([a[:8, :8].reshape(-1, 3), a[:8, -8:].reshape(-1, 3), a[-8:, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    dist = np.abs(a - bg).max(axis=2)
    # 분홍은 그림 안에 쓰지 않는 빛이라 둘러싸인 구멍(활 안 · 막사 문 · 바위 틈)도 같이 딴다 — 바탕과 가까운 만큼 옅게
    alpha = (np.clip((dist - TOL) / float(SOFT - TOL), 0, 1) * 255).astype(np.uint8)
    # 작은 티끌(바탕 안에 떠 있는 점) 지우기
    lab, n = ndimage.label(alpha > 0)
    if n:
        sizes = ndimage.sum(np.ones_like(alpha), lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 300])
        alpha = np.where(keep, alpha, 0).astype(np.uint8)
    return alpha


def despill(a, alpha):
    near = ndimage.binary_dilation(alpha < 250, iterations=EDGE) & (alpha > 0)
    spill = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None)
    out = a.copy()
    out[..., 0] = np.where(near, a[..., 0] - spill, a[..., 0])
    out[..., 2] = np.where(near, a[..., 2] - spill, a[..., 2])
    return np.clip(out, 0, 255).astype(np.uint8)


def rgba(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    alpha = key_out(a)
    return np.dstack([despill(a, alpha), alpha])


def bbox(alpha):
    ys, xs = np.nonzero(alpha > 0)
    return max(0, ys.min() - PAD), max(0, xs.min() - PAD), min(alpha.shape[0], ys.max() + 1 + PAD), min(alpha.shape[1], xs.max() + 1 + PAD)


def shrink(im, height):
    w = max(1, round(im.width * height / im.height))
    return im.resize((w, height), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default='D:/에셋창고/codex86')
    ap.add_argument('--out', default=os.path.join(ROOT, 'public', 'realm', 'raid'))
    args = ap.parse_args()
    for name, (out, height) in OUT.items():
        px = rgba(os.path.join(args.src, name))
        if name == 'siege_archer.png':
            cw = px.shape[1] // 4
            cells = [px[:, i * cw:(i + 1) * cw] for i in range(4)]
            boxes = [bbox(c[..., 3]) for c in cells]
            t, l, b, r = min(x[0] for x in boxes), min(x[1] for x in boxes), max(x[2] for x in boxes), max(x[3] for x in boxes)
            frames = [shrink(Image.fromarray(c[t:b, l:r]), height) for c in cells]
            sheet = Image.new('RGBA', (frames[0].width * 4, height))
            for i, f in enumerate(frames):
                sheet.paste(f, (i * f.width, 0))
            im = sheet
        else:
            t, l, b, r = bbox(px[..., 3])
            im = shrink(Image.fromarray(px[t:b, l:r]), height)
        dst = os.path.join(args.out, out)
        im.save(dst, optimize=True)
        print(f'{name} -> {dst} {im.size} {os.path.getsize(dst)}B')


if __name__ == '__main__':
    main()
