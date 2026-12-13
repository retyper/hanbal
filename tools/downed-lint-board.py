# 쓰러짐 린트 — 볼 띠의 쓰러짐(19) 칸 하나를 몸 둘레만 잘라 5배로 (견본 판은 따로 그대로 보낸다)
# py -3 -X utf8 -I tools/downed-lint-board.py <manifest> <키> <띠.png> <out.png>
import json, sys
from PIL import Image
def save(c, out):
    bb = c.getbbox() or (0, 0, *c.size)
    c = c.crop((max(0, bb[0] - 4), max(0, bb[1] - 4), min(c.width, bb[2] + 4), min(c.height, bb[3] + 4)))
    c = c.resize((c.width * 5, c.height * 5), Image.NEAREST)
    bg = Image.new('RGBA', c.size, (46, 54, 64, 255)); bg.alpha_composite(c); bg.convert('RGB').save(out)

if sys.argv[1] == '--crop':  # --crop <판.png> <x,y,w,h> <out.png> : 감상실 판의 한 칸
    x, y, w, h = map(int, sys.argv[3].split(','))
    save(Image.open(sys.argv[2]).convert('RGBA').crop((x, y, x + w, y + h)), sys.argv[4]); sys.exit(0)
man, key, png, out = sys.argv[1:5]
M = json.load(open(man, encoding='utf-8'))
cw, ch = M[key]['cell'][:2] if key in M else (208, 160)
im = Image.open(png).convert('RGBA')
if im.width % 20 == 0 and key not in M: cw = im.width // 20
c = im.crop((19 * cw, 0, 20 * cw, ch))
save(c, out)
