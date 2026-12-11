"""Inspect Ara's attack atlas against the neutral hero and its planted rear boot (Pillow)."""
from pathlib import Path
from statistics import median
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/realm'
PIVOT = 83
CELL = (208, 160)

def cell(sheet, i, columns):
    w, h = CELL
    x, y = i % columns * w, i // columns * h
    return sheet.crop((x, y, x + w, y + h))

def head_x(im):
    a = im.getchannel('A')
    left, top, right, bottom = a.point(lambda v: 255 if v >= 150 else 0).getbbox()
    return median(x for y in range(top+8,top+20) for x in range(left,right) if a.getpixel((x,y))>=150)

def back_boot(im):
    a = im.getchannel('A')
    ink = [sum(a.getpixel((x, y))>=150 for y in range(140, 152))>=3 for x in range(im.width)]
    spans = []
    start = None
    for x, present in enumerate(ink + [False]):
        if present and start is None: start = x
        if not present and start is not None:
            if x-start >= 5: spans.append((start+x)//2)
            start = None
    assert spans, 'boot missing'
    return spans[0]

def check():
    neutral = cell(Image.open(ROOT/'anim-px/gen-ara.png').convert('RGBA'),0,20)
    strip = Image.open(ROOT/'raid/basic-ara.webp').convert('RGBA')
    frames = [cell(strip,i,8) for i in range(16)]
    xs = [round(head_x(frames[i])-PIVOT,1) for i in (0,7,8,15)]
    expected = (head_x(neutral)-104)*100/135
    assert max(abs(x-expected) for x in xs)<=2, f'idle / swing boundary head offsets {xs}, expected {expected:.1f}'
    for row in (0,8):
        boots=[back_boot(im) for im in frames[row:row+8]]
        assert max(boots)-min(boots)<=4, f'support-foot excursion {boots}'
        for i,im in enumerate(frames[row:row+8]):
            left,top,right,bottom=im.getchannel('A').getbbox()
            assert left>=5 and top>=5 and 208-right>=6 and bottom<=154, f'cell {i+row} margin'
        print(f'stroke {row//8+1}: rear boot {boots}, boundary head {xs}')
if __name__=='__main__': check()
