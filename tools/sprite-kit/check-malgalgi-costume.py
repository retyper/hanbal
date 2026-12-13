"""Check the approved Malgalgi costume across the ordinary battle and duel atlases."""
from pathlib import Path
import json
import sys
from math import hypot
from PIL import Image

PROJECT = Path(__file__).resolve().parents[2]
REALM = PROJECT / 'public/realm'
# Columns, rows, selected cels. Companion ids 20–37 live at columns 0–17.
SHEETS = {
    'anim-px/gen-malgalgi.png': (20, 1, range(20)),
    'anim-px/gen-malgalgi-x.png': (18, 1, range(18)),
    'anim-px/dash/gen-malgalgi.png': (1, 1, [0]),
    'anim-px/gen-aw1-malgalgi.png': (20, 1, range(20)),
    'anim-px/gen-aw1-malgalgi-x.png': (18, 1, range(18)),
    'anim-px/dash/gen-aw1-malgalgi.png': (1, 1, [0]),
    'anim2/gen-malgalgi.png': (20, 1, range(20)),
    'raid/basic-malgalgi.webp': (8, 2, range(16)),
    'raid/ult-malgalgi.webp': (4, 6, range(24)),
    'duel/representative-guards.webp': (8, 1, [7]),
    'raid/reaction-malgalgi.png': (4, 3, range(12)),
    'raid/reaction-aw1-malgalgi.png': (4, 3, range(12)),
}


def ochre_fraction(frame):
    counts = frame.getcolors(frame.width * frame.height)
    opaque = sum(n for n, (_, _, _, a) in counts if a >= 145)
    ochre = sum(n for n, (r, g, b, a) in counts
                if a >= 145 and r > 110 and g > .57*r and b < .42*g and g-b > 39)
    return ochre/max(1, opaque)


def check(realm):
    failures = []
    passed = 0
    idle = json.loads((PROJECT/'tools/sprite-kit/weapon-body-poses.json').read_text('utf8'))['malgalgi']['idle']
    for name, (cols, rows, ids) in SHEETS.items():
        sheet = Image.open(realm / name).convert('RGBA')
        if sheet.width % cols or sheet.height % rows:
            raise ValueError(f'{name} does not fit a {cols}x{rows} grid')
        w, h = sheet.width//cols, sheet.height//rows
        for cel in ids:
            x, y = cel%cols*w, cel//cols*h
            frame = sheet.crop((x,y,x+w,y+h))
            share = ochre_fraction(frame)
            # In the approved standing pose the robe occupies 10.5% of opaque
            # pixels in this narrow ochre band. A folded sleeve can expose less.
            reason = None
            if share < .030:
                reason = f'approved ochre cloth occupies {share:.1%}'
            elif name == 'anim-px/gen-malgalgi.png' and cel < 4:
                top_x, top_y, chin_x, chin_y, _ = idle[str(cel)]['headShape']
                bounds = frame.getchannel('A').getbbox()
                head = hypot(chin_x-top_x, chin_y-top_y)
                # The approved relaxed pose is about 4.2 head lengths tall.
                stature = (bounds[3]-bounds[1])/max(head,1)
                if not 3.7 <= stature <= 5.1:
                    reason = f'neutral stature is {stature:.1f} head lengths'
            if reason:
                failures.append({'id':f'{name}#{cel}', 'msg':f'{name} #{cel}: {reason}'})
            else:
                passed += 1
    return {'pass': passed, 'fails': failures}


if __name__ == '__main__':
    result = check(Path(sys.argv[1]) if len(sys.argv)>1 else REALM)
    print(json.dumps(result))
    sys.exit(bool(result['fails']))
