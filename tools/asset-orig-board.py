# 원화 관문 비교판 — 왼쪽 원화 · 가운데 형 승인 띠 둘(비율·결 기준) · 오른쪽 새 띠 여섯 칸(서기0·걷기6·공격13·15·맞음18·쓰러짐19)
# 형 12-08 「그림체 다른 거랑 괴물 같은 걸 왜 못 찾지 · 기존 거 전달하면서 만들지 말고 원화 기준으로」 · 10번 음즙 즙 = 인면조(목 없이 작은 머리)
# 사용: py -3 -X utf8 -I tools/asset-orig-board.py <manifest.json> <키> <새 띠.png> <원화.jpg> <기준키1> <기준키2> <out.png>
import json, sys
from PIL import Image, ImageDraw
man, key, new, orig, a1, a2, out = sys.argv[1:8]
M = json.load(open(man, encoding='utf-8'))
ROOT = man.rsplit('/', 1)[0] if '/' in man else '.'
BG = (46, 54, 64, 255)
H = 480                     # 한 줄 높이 (칸 160 → 3배)
def cell(png, k, c):
    cw, ch = M[k]['cell'][:2]
    im = Image.open(png).convert('RGBA')
    x = im.crop((c * cw, 0, (c + 1) * cw, ch))
    bb = x.getbbox() or (0, 0, cw, ch)
    x = x.crop((max(0, bb[0] - 4), 0, min(cw, bb[2] + 4), ch)).resize(((min(cw, bb[2] + 4) - max(0, bb[0] - 4)) * 3, ch * 3), Image.NEAREST)
    bg = Image.new('RGBA', x.size, BG); bg.alpha_composite(x); return bg.convert('RGB')
parts = []
o = Image.open(orig).convert('RGB'); o.thumbnail((H, H)); parts.append(('ORIGINAL ART', o))
for k in (a1, a2): parts.append(('APPROVED ' + k, cell(f'{ROOT}/{k}.png', k, 0)))
for c in (0, 6, 13, 15, 18, 19): parts.append((f'NEW cell {c}', cell(new, key, c)))
W = sum(p.width for _, p in parts) + 12 * (len(parts) + 1)
img = Image.new('RGB', (W, H + 30), (20, 20, 24)); d = ImageDraw.Draw(img); x = 12
for label, p in parts:
    img.paste(p, (x, 30 + H - p.height)); d.text((x, 8), label, fill=(240, 220, 170)); x += p.width + 12
img.save(out)
# 확대판 (형 12-08 「신너울 죽었을 때 허리랑 몸통 과하게 뒤틀림 · 린트 돌린 거 맞아?」) — 3배로는 누운 몸이 작아 비틀림을 못 봤다.
# 맞음 18 · 쓰러짐 19 · 공격 13 을 몸 둘레만 잘라 6배로 · 따로 한 장 (out 이름 -zoom.png)
def zoom(c, s=6):
    cw, ch = M[key]['cell'][:2]
    im = Image.open(new).convert('RGBA').crop((c * cw, 0, (c + 1) * cw, ch))
    bb = im.getbbox() or (0, 0, cw, ch)
    im = im.crop((max(0, bb[0] - 3), max(0, bb[1] - 3), min(cw, bb[2] + 3), min(ch, bb[3] + 3)))
    im = im.resize((im.width * s, im.height * s), Image.NEAREST)
    bg = Image.new('RGBA', im.size, BG); bg.alpha_composite(im); return bg.convert('RGB')
zs = [(f'NEW cell {c} (x6)', zoom(c)) for c in (19, 18, 13)]
ZW = sum(p.width for _, p in zs) + 12 * (len(zs) + 1); ZH = max(p.height for _, p in zs)
z = Image.new('RGB', (ZW, ZH + 30), (20, 20, 24)); d = ImageDraw.Draw(z); x = 12
for label, p in zs:
    z.paste(p, (x, 30 + ZH - p.height)); d.text((x, 8), label, fill=(240, 220, 170)); x += p.width + 12
z.save(out.rsplit('.', 1)[0] + '-zoom.png')
