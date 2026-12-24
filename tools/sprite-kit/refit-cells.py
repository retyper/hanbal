"""다시 그린 칸 줄(초록 바탕 · 가로로 N칸 · 칸마다 4배쯤 큰 그림)을 게임 띠의 칸에 맞춰 끼운 후보 띠를 만든다 (12-24 노을 · 물새 · 부들).

  py -3 -X utf8 tools/sprite-kit/refit-cells.py <띠 열쇠> <다시 그린 png> <첫 칸> <칸 수> <나갈 폴더> [줄 json]
    · 초록을 걷고(번짐 포함) 칸 크기로 줄인 뒤, 본 띠의 서기·걷기 칸 물감(앞 12칸)에서 가장 가까운 색으로 맞춘다 → 테두리는 불투명/빈 칸 둘뿐
    · 물감을 맞추면 모든 화소가 본 띠 색이 되어 옷 색 검사(hero-consistency-lint R1)가 늘 통과한다 → 맞추기 전의 색 겹침을 따로 찍는다(낮으면 다른 옷을 그려 온 것)
    · 발 줄을 서기 칸 0 의 발 줄에 맞춘다(세로로만 옮김) · 서 있는 첫 칸의 몸 키(무기 뺀)가 서기 몸 키와 2px 넘게 다르면 그 비율로 전체를 맞춘다
      한계: 칸마다 가장 아래 화소를 발 줄에 붙인다 — 뛰어오른 칸·발보다 아래로 내려온 무기 끝·끌리는 옷자락이 있는 칸은 발이 아니라 그 화소가 발 줄에 놓인다(view.png 로 확인)
    · --no-fit — 키를 서기에 맞추지 않는다. 받은 그림이 띠 칸의 딱 몇 배(칸 폭 × N)로 왔을 때 · 누운 칸이나 웅크린 칸이 첫 칸일 때(키로 맞추면 커진다)
    · 줄 json: {"0":{"string":[[x,y],...],"arrow":[[x0,y0],[x1,y1]]}} — 활시위·화살을 칸 좌표로 그려 넣는다
  나갈 폴더에 gen-<열쇠>.png(후보 띠)와 view.png(서기 0 + 새 칸 · 3배)를 쓴다. 본 띠는 건드리지 않는다.
  끝 값: 0 · 경고(키 비율이 ±8% 밖 · 원본 칸 경계에 그림이 걸침)가 있으면 2 — 후보 띠는 그래도 쓴다(눈으로 보고 정한다)
"""
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from scipy.spatial import cKDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
STRIPS = os.path.join(ROOT, 'public', 'realm', 'anim-px')
FIT_WARN = .08  # 키 맞추는 비율이 이만큼 넘게 벗어나면 다른 등신을 그려 온 것일 수 있다
OPEN = 9        # 무기처럼 가는 것을 걷는 열기 창(px · hero-consistency-lint LIMIT.open 4 와 같은 9×9)

NOFIT = '--no-fit' in sys.argv; sys.argv = [a for a in sys.argv if a != '--no-fit']
key, src, first, n, outdir = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
STR = json.loads(sys.argv[6]) if len(sys.argv) > 6 else {}
entry = json.load(open(os.path.join(STRIPS, 'manifest.json'), encoding='utf8'))['gen-' + key]
cw, H = entry['cell']
base = Image.open(os.path.join(STRIPS, f'gen-{key}.png')).convert('RGBA'); B = np.array(base)
pal = np.unique(B[:, :12 * cw][B[:, :12 * cw, 3] > 236][:, :3], axis=0); tree = cKDTree(pal.astype(float))
warns = []

def tex(a):
    a = a.astype(float); al = a[..., 3] > 200; lum = a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114
    dx = np.abs(lum[:, 1:] - lum[:, :-1])[al[:, 1:] & al[:, :-1]]; dy = np.abs(lum[1:] - lum[:-1])[al[1:] & al[:-1]]
    return float(np.concatenate([dx, dy]).mean())

def box(a):
    ys, xs = np.where(a[..., 3] > 0); return xs.min(), ys.min(), xs.max(), ys.max()

def body_h(a):
    """무기 뺀 몸 키 — 가는 것을 걷어낸 뒤 남은 것의 세로 길이 (남는 것이 없으면 전체 상자)"""
    m = ndimage.binary_opening(a[..., 3] > 0, np.ones((OPEN, OPEN), bool)); ys = np.where(m.any(1))[0]
    if not len(ys): b = box(a); return b[3] - b[1] + 1
    return int(ys.max() - ys.min() + 1)

def hist(rgb):
    """색 분포(8단 × 3 · 합 1) — hero-consistency-lint 와 같은 칸 나누기"""
    q = rgb.astype(np.uint8) >> 5; h = np.bincount(q[:, 0].astype(int) * 64 + q[:, 1] * 8 + q[:, 2], minlength=512).astype(float)
    return h / max(1, h.sum())

b0 = box(B[:, :cw]); foot0 = b0[3]
# 서기 몸 키: 무기 포함 상자로 재면 창 든 장수가 작게 맞춰진다 → 서기 칸 0 과 새 칸을 같은 법(가는 것 걷기)으로 잰다.
# manifest 의 bodyPx(정수리~발 · 관·깃털 뺀 값)는 견줄 값으로만 찍는다 — 새 칸은 관·깃털을 못 빼므로 bodyPx 에 바로 맞추면 관 쓴 장수가 작아진다(시험: 부들 111 → 138 대신 142)
h0 = body_h(B[:, :cw]); body_px = entry.get('bodyPx')
TEX0 = tex(B[:, :cw]); HIST0 = hist(B[:, :cw][B[:, :cw, 3] > 236][:, :3])
im = Image.open(src).convert('RGB')
W = im.size[0] // n * n; im = im.crop((0, 0, W, im.size[1]))

def cut(scale_to_h=None):
    """→ (물감 맞춘 그림, 배율, 또렷하게 한 세기, 물감 맞추기 전 색, 불투명 자리)"""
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
    return best[1], k, best[2], col.clip(0, 255), solid

# 원본을 n 등분한 경계 열에 그림이 있으면 옆 칸에 걸친 것이다 — 등분하면 한쪽은 잘리고 다른 쪽엔 조각이 묻는다
S = np.array(im).astype(int); ink = (S[..., 1] - np.maximum(S[..., 0], S[..., 2])) < 40
for i in range(1, n):
    x = i * W // n; cnt = int(ink[:, x - 1:x + 1].any(1).sum())
    if cnt: warns.append(f'원본 칸 {first + i - 1}|{first + i} 경계(x={x})에 그림이 {cnt}줄 걸쳤다 — 옆 칸으로 넘어간 무기·옷자락이 잘린다')

out, k, pct, raw, solid = cut()
k0 = k; w1 = out.shape[1] // n; h1 = body_h(out[:, :w1])
if abs(h1 - h0) > 2 and not NOFIT: out, k, pct, raw, solid = cut(k * h0 / h1); w1 = out.shape[1] // n
fit = k / k0
if abs(fit - 1) > FIT_WARN: warns.append(f'키 맞추는 비율 {fit:.3f} — 첫 칸 몸 키 {h1}px 를 서기 {h0}px 에 맞추느라 ±{FIT_WARN:.0%} 넘게 늘리거나 줄였다 (등신이 다른 그림이거나 첫 칸이 서 있는 자세가 아니다)')
# 물감 맞추기 전의 색 겹침 (0~1 · 1 이 같음) — 새 칸의 제 색과 서기 칸 0 의 색
pre = []
for i in range(n):
    m = solid[:, i * w1:(i + 1) * w1]; pre.append(float(np.minimum(hist(raw[:, i * w1:(i + 1) * w1][m]), HIST0).sum()) if m.any() else 0.)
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
print('서기', tuple(int(x) for x in b0), '몸 키', h0, f'(manifest bodyPx {body_px})', '· 배율', round(k, 4), f'(키 맞춤 {fit:.3f})', '· 질감', round(TEX0, 1), '→ 새 칸', round(tex(np.array(new)), 1), '· 또렷하게', pct)
print('물감 맞추기 전 색 겹침(서기 칸 0 대 · 번짐 없이 잰 값이라 lint 의 옷 색보다 낮게 나온다):', ' '.join(f'{first + i}:{p:.2f}' for i, p in enumerate(pre)))
for i, c in enumerate(view[1:]):
    bb = box(np.array(c)); print(first + i, tuple(int(x) for x in bb), '잘림' if bb[0] == 0 or bb[2] == cw - 1 or bb[1] == 0 else '')
if warns:
    print('\n' + '!' * 72)
    for w in warns: print('!! 경고:', w)
    print('!' * 72)
    sys.exit(2)
