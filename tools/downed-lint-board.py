# 쓰러짐 린트 — 볼 띠의 쓰러짐(19) 칸 하나를 몸 둘레만 잘라 5배로 (견본 판은 따로 그대로 보낸다)
# py -3 -X utf8 -I tools/downed-lint-board.py <manifest> <키> <띠.png> <out.png>
import json, sys
from PIL import Image
man, key, png, out = sys.argv[1:5]
M = json.load(open(man, encoding='utf-8'))
cw, ch = M[key]['cell'][:2] if key in M else (208, 160)
im = Image.open(png).convert('RGBA')
if im.width % 20 == 0 and key not in M: cw = im.width // 20
c = im.crop((19 * cw, 0, 20 * cw, ch))
bb = c.getbbox() or (0, 0, cw, ch)
c = c.crop((max(0, bb[0] - 4), max(0, bb[1] - 4), min(cw, bb[2] + 4), min(ch, bb[3] + 4)))
c = c.resize((c.width * 5, c.height * 5), Image.NEAREST)
bg = Image.new('RGBA', c.size, (46, 54, 64, 255)); bg.alpha_composite(c); bg.convert('RGB').save(out)
