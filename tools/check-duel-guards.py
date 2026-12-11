"""Verify that guard and basic-attack plates retain the idle art at native size."""
from collections import Counter
from pathlib import Path
import json
from PIL import Image

REALM = Path(__file__).resolve().parents[1] / 'public/realm'
ACTORS = ('jumong', 'base-g-38-chopal-palmae', 'gaon', 'malgalgi')
CELL = (208, 160)
TILE = 5


def solid_bounds(image):
    return image.getchannel('A').point(lambda alpha: 255 if alpha >= 192 else 0).getbbox()


def tiles(image, region):
    """Collect detailed opaque patches, excluding transparent canvas and flat fills."""
    left, top, right, bottom = region
    for y in range(top, bottom - TILE + 1):
        for x in range(left, right - TILE + 1):
            patch = image.crop((x, y, x + TILE, y + TILE))
            if patch.getchannel('A').getextrema()[0] < 200 or len(patch.getcolors()) < 8:
                continue
            yield (x, y), patch.tobytes()


def rigid_matches(original, guard, region, neutral_to_guard):
    """Count source patches that survived at the same scale and share one translation."""
    dx, dy = neutral_to_guard
    offsets = Counter()
    left, top, right, bottom = region
    search = (max(0,left+dx-25), max(0,top+dy-16),
              min(guard.width,right+dx+25), min(guard.height,bottom+dy+16))
    matches = {}
    for pos, value in tiles(guard, search):
        matches.setdefault(value, []).append(pos)
    for (x, y), value in tiles(original, region):
        for gx, gy in matches.get(value, ()):
            if abs(gx-x-dx) <= 25 and abs(gy-y-dy) <= 16:
                offsets[gx-x,gy-y] += 1
    return max(offsets.values(), default=0)


def check():
    manifest = json.loads((REALM/'anim-px/manifest.json').read_text(encoding='utf8'))
    atlas = Image.open(REALM/'duel/representative-guards.webp').convert('RGBA')
    assert atlas.size == (8 * CELL[0], CELL[1])
    failures = []
    for column, actor in enumerate(ACTORS, start=4):
        entry = manifest['gen-' + actor]
        w, h = entry['cell']
        base = Image.open(REALM/f'anim-px/gen-{actor}.png').convert('RGBA')
        idle = base.crop((0,0,w,h))
        # The archer steps out with his walking boots; the slinger plants his attack stance.
        leg_cel = {'jumong': 4, 'base-g-38-chopal-palmae': 12}.get(actor, 0)
        leg_source = base.crop((leg_cel*w,0,(leg_cel+1)*w,h))
        guard = atlas.crop((column*CELL[0],0,(column+1)*CELL[0],CELL[1]))
        l,t,r,b = solid_bounds(idle)
        gl,gt,gr,gb = solid_bounds(guard)
        height = b-t
        neutral_to_guard = (83-w//2,150-entry['feet'])
        # Decorative hats, hair, facial features and boot materials should survive changing arms.
        head = rigid_matches(idle,guard,(l,t,r,t+round(.43*height)),neutral_to_guard)
        ll,lt,lr,lb = solid_bounds(leg_source)
        leg = rigid_matches(leg_source,guard,(ll,lb-round(.30*height),lr,lb),neutral_to_guard)
        ratio = (gb-gt)/height
        print(f'{actor}: height {gb-gt}/{height} ({ratio:.3f}), rigid head {head}, lower leg {leg}')
        if not (.87 <= ratio <= 1.07 and head >= 8 and leg >= 8 and
                abs(gb - (b + neutral_to_guard[1])) <= 2 and gl > 0 and gr < CELL[0]):
            failures.append(actor)
        basic = Image.open(REALM/f'raid/basic-{actor}.webp').convert('RGBA')
        assert basic.size == (8*CELL[0],2*CELL[1])
        for idx,cel in enumerate((0,7,8,15)):
            x, y = cel%8*CELL[0], cel//8*CELL[1]
            pose = basic.crop((x,y,x+CELL[0],y+CELL[1]))
            bx,bt,br,bb = solid_bounds(pose)
            # Each stroke begins and settles on an authored idle or ready pose.
            ref_cel = {
                'jumong': (0,1,2,3), 'base-g-38-chopal-palmae': (0,1,2,3),
                'gaon': (0,0,0,0), 'malgalgi': (0,1,17,17),
            }[actor][idx]
            neutral = base.crop((ref_cel*w,0,(ref_cel+1)*w,h))
            head_matches = rigid_matches(neutral,pose,(l,t,r,t+round(.43*height)),
                                         (104-w//2,150-entry['feet']))
            if not (.88 <= (bb-bt)/height <= 1.07 and head_matches >= 8):
                failures.append(f'{actor} basic {cel} height={bb-bt}, rigid head={head_matches}')
    if failures:
        raise SystemExit('Guard identity/registration failed: ' + ', '.join(failures))


if __name__ == '__main__':
    check()
