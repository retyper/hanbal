"""다시 그린 칸 줄(초록 바탕 · 가로로 N칸 · 칸마다 4배쯤 큰 그림)을 게임 띠의 칸에 맞춰 끼운 후보 띠를 만든다 (12-24 노을 · 물새 · 부들).

  py -3 -X utf8 tools/sprite-kit/refit-cells.py <띠 열쇠> <다시 그린 png> <첫 칸> <칸 수> <나갈 폴더> [줄 json]
    · 초록을 걷고(번짐 포함) 칸 크기로 줄인 뒤, 본 띠의 서기·걷기 칸 물감(앞 12칸)에서 가장 가까운 색으로 맞춘다 → 테두리는 불투명/빈 칸 둘뿐
    · 발 줄을 서기 칸 0 의 발 줄에 맞춘다(세로로만 옮김) · 서 있는 첫 칸의 키가 서기 칸과 2px 넘게 다르면 그 비율로 전체를 맞춘다
    · 줄 json: {"0":{"string":[[x,y],...],"arrow":[[x0,y0],[x1,y1]]}} — 활시위·화살을 칸 좌표로 그려 넣는다
  나갈 폴더에 gen-<열쇠>.png(후보 띠)와 view.png(서기 0 + 새 칸 · 3배)를 쓴다. 본 띠는 건드리지 않는다.
"""
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree

key, src, first, n, outdir = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
STR = json.loads(sys.argv[6]) if len(sys.argv) > 6 else {}
man = json.load(open('public/realm/anim-px/manifest.json', encoding='utf8'))
cw, H = man['gen-' + key]['cell']
base = Image.open(f'public/realm/anim-px/gen-{key}.png').convert('RGBA'); B = np.array(base)
pal = np.unique(B[:, :12 * cw][B[:, :12 * cw, 3] > 236][:, :3], axis=0); tree = cKDTree(pal.astype(float))

def tex(a):
    a = a.astype(float); al = a[..., 3] > 200; lum = a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114
    dx = np.abs(lum[:, 1:] - lum[:, :-1])[al[:, 1:] & al[:, :-1]]; dy = np.abs(lum[1:] - lum[:-1])[al[1:] & al[:-1]]
    return float(np.concatenate([dx, dy]).mean())

def box(a):
    ys, xs = np.where(a[..., 3] > 0); return xs.min(), ys.min(), xs.max(), ys.max()

b0 = box(B[:, :cw]); foot0, h0 = b0[3], b0[3] - b0[1]
TEX0 = tex(B[:, :cw])
im = Image.open(src).convert('RGB')
W = im.size[0] // n * n; im = im.crop((0, 0, W, im.size[1]))

def cut(scale_to_h=None):
    s = np.array(im).astype(float); r, g, b = s[..., 0], s[..., 1], s[..., 2]
    alpha = 1 - np.clip((g - np.maximum(r, b) - 40) / 60, 0, 1)
    rgb = np.dstack([r, np.minimum(g, np.maximum(r, b) + 12), b])
    pre = Image.fromarray(np.dstack([rgb * alpha[..., None], alpha[..., None] * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    k = (cw * n) / W if scale_to_h is None else scale_to_h
    small = np.array(pre.resize((max(1, round(W * k)), max(1, round(im.size[1] * k))), Image.BOX)).astype(float)
    a = small[..., 3]; solid = a >= 140
    col = np.where(a[..., None] > 1, small[..., :3] / np.maximum(a[..., None] / 255, 1e-3), 0)
    # 결 맞추기: 줄이면 서기 칸보다 무르다(각성 띠 41 → 32 · 관문 L8 질감) → 또렷하게 하는 세기를 바꿔 가며 서기 칸 0 의 질감에 가장 가까운 것을 고른다
    best = None
    for pct in (0, 40, 80, 120, 160, 220, 300):
        c8 = Image.fromarray(col.clip(0, 255).astype(np.uint8), 'RGB')
        if pct: c8 = c8.filter(ImageFilter.UnsharpMask(radius=1, percent=pct, threshold=0))
        out = np.zeros(small.shape, np.uint8); out[solid, :3] = pal[tree.query(np.array(c8).astype(float)[solid])[1]]; out[solid, 3] = 255
        gap = abs(tex(out) - TEX0)
        if best is None or gap < best[0]: best = (gap, out, pct)
    cut.pct = best[2]
    return best[1], k

out, k = cut()
w1 = out.shape[1] // n; hb = box(out[:, :w1]); h1 = hb[3] - hb[1]
if abs(h1 - h0) > 2: out, k = cut(k * h0 / h1); w1 = out.shape[1] // n
cells = []
for i in range(n):
    c = out[:, i * w1:(i + 1) * w1]; x0, y0, x1, y1 = box(c); c = c[y0:y1 + 1]
    cell = np.zeros((H, cw, 4), np.uint8)
    top = foot0 - (y1 - y0); dx = (cw - w1) // 2
    sx0, sx1 = max(0, -dx), min(w1, cw - dx); sy0 = max(0, -top)
    cell[max(0, top):foot0 + 1, dx + sx0:dx + sx1] = c[sy0:, sx0:sx1]
    cells.append(Image.fromarray(cell))
new = Image.new('RGBA', (cw * n, H)); [new.paste(c, (i * cw, 0)) for i, c in enumerate(cells)]
d = ImageDraw.Draw(new)
for i, s in STR.items():
    ox = int(i) * cw
    d.line([(ox + x, y) for x, y in s['string']], fill=(146, 150, 158, 255), width=1)
    if 'arrow' in s:
        (x0, y0), (x1, y1) = s['arrow']; d.line([(ox + x0, y0), (ox + x1, y1)], fill=(196, 158, 104, 255), width=1); d.point([(ox + x1, y1), (ox + x1 - 1, y1)], fill=(214, 218, 224, 255))
strip = base.copy()
for i in range(n):
    strip.paste((0, 0, 0, 0), ((first + i) * cw, 0, (first + i + 1) * cw, H)); strip.paste(new.crop((i * cw, 0, (i + 1) * cw, H)), ((first + i) * cw, 0))
os.makedirs(outdir, exist_ok=True); strip.save(f'{outdir}/gen-{key}.png')
view = [base.crop((0, 0, cw, H))] + [new.crop((i * cw, 0, (i + 1) * cw, H)) for i in range(n)]
v = Image.new('RGBA', (len(view) * cw * 3, H * 3), (40, 44, 52, 255))
for i, c in enumerate(view): c3 = c.resize((cw * 3, H * 3), Image.NEAREST); v.paste(c3, (i * cw * 3, 0), c3)
v.save(f'{outdir}/view.png')
print('서기', tuple(int(x) for x in b0), '배율', round(k, 4), '질감', round(TEX0, 1), '→ 새 칸', round(tex(np.array(new)), 1), '· 또렷하게', cut.pct)
for i, c in enumerate(view[1:]):
    bb = box(np.array(c)); print(first + i, tuple(int(x) for x in bb), '잘림' if bb[0] == 0 or bb[2] == cw - 1 or bb[1] == 0 else '')
