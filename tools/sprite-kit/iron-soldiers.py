"""철갑 병졸 굽기 (형 12-25 「철제 강화한 병졸들은 에셋도 별도로」) — 다섯 배로 받은 초록 바탕 원본 → 전장 띠.
받은 것: <원본>/h1225i-<병종>/out/{idle,walk,attack,hurt,fall,rise,run,hold,extra}.png (칸 크기는 본 병졸 칸의 정확히 5배)
내는 것: <나갈 곳>/realm/anim-px/field-units/iron-<병종>{,-mask,-extra,-extra-mask}.png + manifest.json(본 manifest 에 줄을 더한 것) · 지도 띠는 map-soldiers.py 의 같은 길
칸 차례: 본 띠 20 = 서기 4 · 걷기 8 · 공격 6 · 맞음 · 누움 / 덧 띠 22 = 맞음 4 · 쓰러짐 4 · 일어남 4 · 달리기 8 · 버팀 2
쓰기: py -3 -X utf8 tools/sprite-kit/iron-soldiers.py <원본 폴더> <본 public> <나갈 곳> [병종…]
"""
import json, os, sys
import numpy as np
from PIL import Image
SRC, PUB, OUT = sys.argv[1:4]
KINDS = sys.argv[4:] or ['spear', 'shield', 'axe', 'bow', 'horse']
UNITS = 'realm/anim-px/field-units'
os.makedirs(f'{OUT}/{UNITS}', exist_ok=True)
man = json.load(open(f'{PUB}/{UNITS}/manifest.json', encoding='utf8'))
had = f'{OUT}/{UNITS}/manifest.json'
if os.path.exists(had): man = {**man, **{k: v for k, v in json.load(open(had, encoding='utf8')).items() if k.startswith('iron-')}}

def cells(path, n, W, H):
    a = np.array(Image.open(path).convert('RGB')).astype(float)
    assert a.shape[0] == H * 5 and a.shape[1] == W * 5 * n, (path, a.shape, (W * 5 * n, H * 5))
    out = []
    for i in range(n):
        c = a[:, i * W * 5:(i + 1) * W * 5]
        bg = (c[..., 1] > 150) & (c[..., 1] - np.maximum(c[..., 0], c[..., 2]) > 70)
        al = (~bg).astype(float)
        f = lambda z: z.reshape(H, 5, W, 5, -1).mean((1, 3))
        A = f(al[..., None])[..., 0]
        C = f(c * al[..., None]) / np.maximum(A, 1e-6)[..., None]
        spill = C[..., 1] - np.maximum(C[..., 0], C[..., 2])
        C[..., 1] = np.where(spill > 12, np.maximum(C[..., 0], C[..., 2]), C[..., 1])
        r = np.zeros((H, W, 4), np.uint8); m = A >= .5
        r[m, :3] = np.clip(C[m], 0, 255); r[m, 3] = 255
        out.append(r)
    return out

def shine(c):
    """전장에서는 몸이 서른 화소라 비늘 사이 어두운 금이 섞여 쇠가 천처럼 잿빛이 된다 — 쇠를 밝히고 쇠 안쪽의 금만 옅게 한다 (바깥 테두리·옷·가죽은 그대로)"""
    v = c[..., :3].astype(float); on = c[..., 3] > 0
    hi, lo = v.max(2), v.min(2)
    cold = v[..., 2] >= v[..., 0] - 6
    metal = on & (hi > 95) & (hi - lo < np.maximum(26, hi * .30)) & cold
    pad = lambda z: np.pad(z.astype(float), 2)
    near = sum(pad(metal)[2 + y:2 + y + c.shape[0], 2 + x:2 + x + c.shape[1]] for y in (-1, 0, 1) for x in (-1, 0, 1))
    mean = sum(np.pad(v * metal[..., None], ((2, 2), (2, 2), (0, 0)))[2 + y:2 + y + c.shape[0], 2 + x:2 + x + c.shape[1]] for y in (-1, 0, 1) for x in (-1, 0, 1)) / np.maximum(near, 1)[..., None]
    solid = sum(pad(on)[2 + y:2 + y + c.shape[0], 2 + x:2 + x + c.shape[1]] for y in (-2, -1, 0, 1, 2) for x in (-2, -1, 0, 1, 2)) >= 25
    seam = on & ~metal & solid & (near >= 3) & (hi < 95) & (hi - lo < 45)
    out = v.copy()
    out[seam] = v[seam] * .5 + mean[seam] * .5
    out[metal] = np.maximum(v[metal], np.minimum(222, v[metal] * 1.12 + 10))
    r = c.copy(); r[..., :3] = out.round().astype(np.uint8)
    return r

def save(L, name, W, H):
    L = [shine(c) for c in L]
    a = np.concatenate(L, 1)
    im = Image.fromarray(a)
    im.save(f'{OUT}/{UNITS}/{name}.png', optimize=True)
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    # 쇠도 푸른 회색이라 빛깔이 짙은 파랑만 옷으로 친다
    m = (a[..., 3] > 0) & (b - r > np.maximum(18, b * SAT)) & (b > g + 6) & (b > 36)
    Image.fromarray((m * 255).astype(np.uint8), 'L').save(f'{OUT}/{UNITS}/{name}-mask.png', optimize=True)
    feet = [int(np.where((c[..., 3] > 0).any(1))[0].max()) for c in L]
    top = [int(np.where((c[..., 3] > 0).any(1))[0].min()) for c in L]
    edge = [i for i, c in enumerate(L) if (c[:, 0, 3] > 0).any() or (c[:, -1, 3] > 0).any() or (c[0, :, 3] > 0).any()]
    print(name, a.shape, '발', feet, '머리', top, '가장자리', edge, '옷', int(m.sum()))

SAT = .30
for kind in KINDS:
    W, H = man[kind]['cell']
    d = f'{SRC}/h1225i-{kind}/out/'
    c = lambda n, k: cells(d + n + '.png', k, W, H)
    save(c('idle', 4) + c('walk', 8) + c('attack', 6) + c('extra', 2), f'iron-{kind}', W, H)
    save(c('hurt', 4) + c('fall', 4) + c('rise', 4) + c('run', 8) + c('hold', 2), f'iron-{kind}-extra', W, H)
    man[f'iron-{kind}'] = dict(man[kind])
json.dump(man, open(had, 'w', encoding='utf8', newline='\n'), indent=2)
