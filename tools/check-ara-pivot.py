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


def blade_tip(frame):
    """The furthest bright steel pixel in front of Ara, using the contact cel itself."""
    steel = []
    for y in range(12, 140):
        for x in range(CELL[0] // 2, CELL[0]):
            red, green, blue, alpha = frame.getpixel((x, y))
            if alpha >= 110 and min(red, green, blue) >= 125 and max(red, green, blue) - min(red, green, blue) <= 62:
                steel.append((x, y))
    assert steel, 'no blade tip visible in the forward arc'
    return max(steel)


def check_followup_reach(frames):
    forward_tip, rising_tip, recoil_tip = [blade_tip(frames[i]) for i in (4, 12, 13)]
    forward_reach = forward_tip[0] - PIVOT
    rising_reach = rising_tip[0] - PIVOT
    assert rising_reach >= .90 * forward_reach, f'second swing loses reach: {rising_reach} vs {forward_reach}'
    assert recoil_tip[1] < rising_tip[1] and recoil_tip[0] < rising_tip[0], 'blade does not rise and retract after contact'


def check():
    neutral = cell(Image.open(ROOT/'anim-px/gen-ara.png').convert('RGBA'),0,20)
    strip = Image.open(ROOT/'raid/basic-ara.webp').convert('RGBA')
    frames = [cell(strip,i,8) for i in range(16)]
    check_followup_reach(frames)
    xs = [round(head_x(frames[i])-PIVOT,1) for i in (0,7,8,15)]
    expected = (head_x(neutral)-104)*100/135
    assert max(abs(x-expected) for x in xs)<=2, f'idle / swing boundary head offsets {xs}, expected {expected:.1f}'
    for row in (0,8):
        boots=[back_boot(im) for im in frames[row:row+8]]
        # 둘째 평타는 한 발 내디디며 올려 벤다(12-12 새 동작). 시작과 끝만 제자리면 된다. 첫째는 뒷발을 박고 벤다.
        planted = boots if row == 0 else [boots[0], boots[-1]]
        assert max(planted)-min(planted)<=4, f'support-foot excursion {boots}'
        for i,im in enumerate(frames[row:row+8]):
            left,top,right,bottom=im.getchannel('A').getbbox()
            assert left>=5 and top>=5 and 208-right>=6 and bottom<=154, f'cell {i+row} margin'
        print(f'stroke {row//8+1}: rear boot {boots}, boundary head {xs}')
if __name__=='__main__': check()
