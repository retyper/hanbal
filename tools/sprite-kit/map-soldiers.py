"""지도 위 군대의 병졸 띠를 실시간 전장과 같은 그림으로 굽는다 (형 12-25 「같은 그림으로 맞춰」).
field-units/<병종>.png (20칸) → realm/map-units/<병종>.png. 칸 높이 160 · 칸 폭과 몸 키 · 발 줄은 옛 지도 띠(anim2)와 같아서 화면 쪽 크기 값(art.ts SOL_ANIM2 · SOL_BODY)을 그대로 쓴다.
띠는 둘: <병종>.png 는 파란 옷(우리 · 내 땅 빛), <병종>-foe.png 는 삼베 옷(남). 물들일 자리는 전장의 -mask.png 그대로.
쓰기: py -3 -X utf8 tools/sprite-kit/map-soldiers.py [public 폴더] [앞 글자]
  앞 글자를 주면 그 병종만 (iron- = 철갑 병졸 · 크기 값은 iron- 을 뗀 본 병종의 것)
"""
import json, re, os, sys
import numpy as np
from PIL import Image
PUB, ONLY = (sys.argv[1:] + ['public', ''][len(sys.argv) - 1:])[:2]
U = f'{PUB}/realm/anim-px/field-units'
OUT = f'{PUB}/realm/map-units'
N, H = 20, 160
FEET = 126 / 128 * H
art = open('src/realm/data/art.ts', encoding='utf8').read()
def table(name):
    body = re.search(r'export const %s[^{]*\{([^}]*)\}' % name, art).group(1)
    return {k: eval(v) for k, v in re.findall(r'(\w+): ([\d./ ]+)', body)}
AR, BODY = table('SOL_ANIM2'), table('SOL_BODY')
HEMP = np.array([214, 188, 146], float)
def hemp(im, mask):
    a = np.asarray(im.convert('RGBA')).astype(float)
    m = np.asarray(mask.convert('L')).astype(float)[..., None] / 255
    v = a[..., :3].max(axis=2)
    top = np.percentile(v[(m[..., 0] > .5) & (a[..., 3] > 200)], 97)  # 가장 밝은 천이 삼베 빛이 되게
    cloth = np.clip(v / top, 0, 1.1)[..., None] * HEMP
    a[..., :3] = np.clip(a[..., :3] * (1 - m) + cloth * m, 0, 255)
    return Image.fromarray(a.round().astype('uint8'), 'RGBA')
os.makedirs(OUT, exist_ok=True)
for kind, m in json.load(open(f'{U}/manifest.json', encoding='utf8')).items():
    if not kind.startswith(ONLY): continue
    like = kind.removeprefix('iron-')
    base = Image.open(f'{U}/{kind}.png').convert('RGBA')
    cw, ch = m['cell']
    s = BODY.get(like, 1) * H / m['bodyPx']
    # 세운 장창이 칸 위로 나가면 다 들어갈 만큼만 줄인다 (서기·걷기 칸)
    top = base.crop((0, 0, cw * 12, ch)).getchannel('A').point(lambda v: 255 * (v > 40)).getbbox()[1]
    s = min(s, (FEET - 1) / (m['feet'] - top))
    W = round(AR[like] * H)
    for tail, pic in (('', base), ('-foe', hemp(base, Image.open(f'{U}/{kind}-mask.png')))):
        src = pic.convert('RGBa')  # 곱한 알파로 줄여야 테두리가 안 물든다
        out = Image.new('RGBa', (W * N, H))
        lost = 0
        for i in range(N):
            c = src.crop((i * cw, 0, (i + 1) * cw, ch)).resize((round(cw * s), round(ch * s)), Image.LANCZOS)
            cell = Image.new('RGBa', (W, H))
            x, y = round((W - c.width) / 2), round(FEET - m['feet'] * s)
            cell.paste(c, (x, y))
            if i < 12:  # 지도는 서기·걷기만 늘 보인다 — 그 칸이 잘리면 멈춘다
                a, b = c.getchannel('a').point(lambda v: 255 * (v > 40)).getbbox(), cell.getchannel('a').point(lambda v: 255 * (v > 40)).getbbox()
                lost = max(lost, (a[2] - a[0]) - (b[2] - b[0]), (a[3] - a[1]) - (b[3] - b[1]))
            out.paste(cell, (i * W, 0))
        out.convert('RGBA').quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(f'{OUT}/{kind}{tail}.png', optimize=True)
        print(kind + tail, out.size, '배율 %.2f' % s, '잘림', lost)
