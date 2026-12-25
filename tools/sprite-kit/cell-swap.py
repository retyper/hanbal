"""띠의 한 칸만 새 그림으로 갈아 끼운다 — 초록 바탕 큰 그림을 게임 크기로 줄이고 그 띠의 빛깔에 맞춘다.
  py tools/sprite-kit/cell-swap.py <칸 번호> <옛 띠 보관 폴더> <새 칸 폴더>...   (파일 이름 = gen- 뺀 띠 이름)
발바닥 줄은 0번 칸(서기)에 맞춘다. 반투명 가장자리를 남기지 않는다."""
import glob, os, shutil, sys
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, uniform_filter
from scipy.spatial import cKDTree

def grain(a):
    """이웃 화소 밝기 차 평균 (asset-cellstyle 의 질감)"""
    v = a[..., :3] @ np.array([.299, .587, .114]); m = a[..., 3] > 127
    d = [np.abs(np.diff(v, axis=x))[(m[1:] & m[:-1]) if x == 0 else (m[:, 1:] & m[:, :-1])] for x in (0, 1)]
    return float(np.concatenate(d).mean())

def rim(a):
    m = a[..., 3] > 127; e = m & ~binary_erosion(m)
    return float((a[..., :3] @ np.array([.299, .587, .114]))[e].mean())

CELLS, DIR = 20, 'public/realm/anim-px/'
cell, keep, dirs = int(sys.argv[1]), sys.argv[2], sys.argv[3:]
for p in sorted(q for d in dirs for q in glob.glob(d + '/*.png')):
    name = os.path.basename(p); dst = f'{DIR}gen-{name}'
    base = np.array(Image.open(dst).convert('RGBA')); H, w = base.shape[0], base.shape[1] // CELLS
    src = np.array(Image.open(p).convert('RGB')).astype(float); f = src.shape[0] // H
    if src.shape[:2] != (H * f, w * f): print('크기 다름 · 건너뜀', name, src.shape); continue
    rest = np.delete(base, np.s_[cell * w:(cell + 1) * w], axis=1)
    pal = np.unique(rest[rest[..., 3] > 236][:, :3], axis=0)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    al = 1 - np.clip((g - np.maximum(r, b) - 40) / 60, 0, 1)
    pre = np.dstack([np.dstack([r, np.minimum(g, np.maximum(r, b) + 12), b]) * al[..., None], al * 255])
    s = pre.reshape(H, f, w, f, 4).mean(axis=(1, 3)); solid = s[..., 3] >= 140
    rgb = np.zeros((H, w, 3)); rgb[solid] = s[solid][:, :3] / (s[solid][:, 3:] / 255)
    # 줄이면서 뭉개진 결을 서기 칸만큼 되살린다 (관문 L8 질감) — 이웃 평균과의 차를 키우고 띠의 빛깔로 옮긴다
    m = solid.astype(float); blur = lambda a: uniform_filter(a, 3, mode='constant')
    mean = np.dstack([blur(rgb[..., c] * m) for c in range(3)]) / np.maximum(blur(m), 1e-6)[..., None]
    tree, want, best = cKDTree(pal.astype(float)), grain(base[:, :w]), None
    for k in np.arange(0, 2.05, .1):
        t = np.zeros((H, w, 4), np.uint8)
        t[solid, :3] = pal[tree.query(np.clip(rgb + k * (rgb - mean), 0, 255)[solid])[1]]; t[solid, 3] = 255
        gap = abs(grain(t) - want)
        if best is None or gap < best[0]: best = (gap, k, t)
    gap, k, out = best
    # 바깥 테두리의 밝기도 서기 칸에 맞춘다 (관문 L8 윤곽)
    d = rim(base[:, :w]) - rim(out)
    if abs(d) > 10:
        e = solid & ~binary_erosion(solid); out[e, :3] = pal[tree.query(np.clip(out[e, :3].astype(float) + d, 0, 255))[1]]
    foot = lambda a: int(np.where(a[..., 3] > 127)[0].max())
    dy = foot(base[:, :w]) - foot(out)
    if abs(dy) > 4: print('발 줄이 멀다', name, dy)
    out = np.roll(out, dy, axis=0)
    top0, top1 = np.where(base[:, :w, 3] > 127)[0].min(), np.where(out[..., 3] > 127)[0].min()
    edge = int(out[:, 0, 3].any()) + int(out[:, -1, 3].any())
    if not os.path.exists(f'{keep}/gen-{name}'): shutil.copy(dst, keep)
    base[:, cell * w:(cell + 1) * w] = out
    Image.fromarray(base).save(dst, optimize=True)
    print(f'{name[:-4]:34s} 결 {k:.1f}(차 {gap:.1f}) · 발 {dy:+d} · 머리 {top1 - top0:+d}{" · 가장자리 닿음" if edge else ""}')
