"""Verify that guard and basic-attack plates retain the idle art at native size."""
from collections import Counter
from pathlib import Path
from math import dist
from statistics import median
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


def guard_reads_as_defense(actor, guard, pose):
    head, neck, hip, _, _, near_hand, _, _, far_hand, _, foot, _, back_foot = pose['j']
    weapon = pose['w']
    alpha = guard.getchannel('A')
    for x, y in (near_hand, far_hand, *weapon):
        if alpha.crop((x-2, y-2, x+3, y+3)).getextrema()[1] < 90:
            return False
    if abs(foot[0]-back_foot[0]) < 50:
        return False
    if actor == 'jumong':
        return max(near_hand[1], far_hand[1]) <= head[1]+18 and min(y for _, y in weapon) <= head[1]-18
    if actor == 'base-g-38-chopal-palmae':
        return near_hand[1] <= neck[1] and far_hand[1] <= neck[1]+16 and near_hand[0] > head[0]+8
    if actor == 'gaon':
        # The bronze bell guards the chest; the ward must be visible in front of the open palm.
        if far_hand[0] < head[0]+28 or near_hand[1] >= hip[1]-12:
            return False
        area = guard.crop((far_hand[0]+5, far_hand[1]-39, guard.width, far_hand[1]+29))
        return sum(a>140 and r>155 and r>g and g>b+14 for r,g,b,a in area.getdata()) >= 12
    return max(near_hand[1], far_hand[1]) <= neck[1]+7 and min(near_hand[0], far_hand[0]) > head[0]


def check_whip_figure(frame, pose, standing, idle_pose, guard=False):
    """Measure the hand-painted figure against its own standing proportions and materials."""
    bounds = solid_bounds(frame)
    if bounds is None or min(bounds[0], bounds[1], CELL[0]-bounds[2]) < 3 or abs(bounds[3]-150) > 2:
        return False

    def dimensions(points):
        crown_x, crown_y, chin_x, chin_y, width = points['headShape']
        return dist((crown_x, crown_y), (chin_x, chin_y)), width, dist(points['j'][1], points['j'][2])

    if any(not .75 <= value/reference <= 1.22 for value, reference in zip(dimensions(pose), dimensions(idle_pose))):
        return False

    def pigments(image, points):
        head, neck, hips = points['j'][:3]
        knee, foot = points['j'][11:13]
        middle = lambda a, b: tuple((s+t)//2 for s,t in zip(a,b))
        for x,y in [(head[0]-4,head[1]-5),middle(neck,hips),middle(knee,foot)]:
            patch = image.crop((x-5,y-5,x+6,y+6))
            opaque = [p for p in patch.getdata() if p[3]>=160]
            if len(opaque) < 42:
                yield None
            else:
                yield tuple(median([p[c] for p in opaque]) for c in range(3))

    for ink, original in zip(pigments(frame,pose), pigments(standing,idle_pose)):
        if not ink or not original or min(sum(ink),sum(original)) == 0:
            return False
        if max(abs(a/sum(ink)-b/sum(original)) for a,b in zip(ink,original)) > .095:
            return False
        if abs(sum(ink)-sum(original))/3 > 43:
            return False
    alpha=frame.getchannel('A')
    if any(alpha.crop((x-2,y-2,x+3,y+3)).getextrema()[1]<140
           for x,y in [pose['j'][5],pose['j'][8],pose['j'][10],pose['j'][12]]):
        return False
    # The whip can be braced across the face with the hips lowered.
    return not guard or (pose['j'][2][1] > idle_pose['j'][2][1]+8 and guard_reads_as_defense('malgalgi',frame,pose))


def check_gaon_supporting_hand(basic, poses):
    """Use the painted joints to check the new full-body attack cels."""
    from collections import deque

    def connects(alpha, start, finish, margin=4):
        left = max(0, min(start[0], finish[0])-margin)
        right = min(CELL[0], max(start[0], finish[0])+margin+1)
        top = max(0, min(start[1], finish[1])-margin)
        bottom = min(CELL[1], max(start[1], finish[1])+margin+1)
        visiting = deque([start])
        seen = {start}
        while visiting:
            x, y = visiting.popleft()
            if alpha.getpixel((x, y)) < 128:
                continue
            if (x, y) == finish:
                return True
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                near = x + dx, y + dy
                if near not in seen and left <= near[0] < right and top <= near[1] < bottom:
                    visiting.append(near)
                    seen.add(near)
        return False

    bell_tips = {}
    for cel in (*range(1, 7), *range(9, 15)):
        x, y = cel % 8 * CELL[0], cel // 8 * CELL[1]
        frame = basic.crop((x, y, x + CELL[0], y + CELL[1]))
        alpha = frame.getchannel('A')
        bounds = solid_bounds(frame)
        if not bounds or min(bounds[0], bounds[1], CELL[0]-bounds[2], CELL[1]-bounds[3]) < 6:
            yield f'gaon basic {cel} reaches the cell margin'
            continue

        pose = poses[str(cel)]
        _, neck, hip, _, right_elbow, right_hand, _, left_elbow, left_hand, _, rear_boot, _, front_boot = map(tuple, pose['j'])
        grip, throat, mouth = map(tuple, pose['w'])

        if not connects(alpha, left_hand, left_elbow):
            yield f'gaon basic {cel} supporting fingers are disconnected from the sleeve'
        bell_connections = ((right_elbow, right_hand), (right_hand, grip), (grip, throat), (throat, mouth))
        if not all(connects(alpha, a, b) for a, b in bell_connections):
            yield f'gaon basic {cel} bell, hand and sleeve must stay connected'
        if not all(alpha.getpixel(boot) >= 192 for boot in (rear_boot, front_boot)):
            yield f'gaon basic {cel} missing a boot at the foot line'

        if cel in (4, 12):
            bell_tips[cel] = mouth
            if mouth[0] - neck[0] < 40 or abs(right_hand[1] - left_hand[1]) < 14:
                yield f'gaon basic {cel} needs a forward bell and a distinct supporting hand'
            if cel == 4 and mouth[1] >= neck[1] or cel == 12 and not neck[1] < mouth[1] <= hip[1]:
                yield f'gaon basic {cel} bell does not match the height of the attack'
    if len(bell_tips) == 2 and bell_tips[12][1] - bell_tips[4][1] < 25:
        yield 'gaon basic A and B bell paths must visibly separate in height'

def check():
    manifest = json.loads((REALM/'anim-px/manifest.json').read_text(encoding='utf8'))
    atlas = Image.open(REALM/'duel/representative-guards.webp').convert('RGBA')
    assert atlas.size == (8 * CELL[0], CELL[1])
    failures = []
    rig = json.loads((REALM.parents[1]/'tools/sprite-kit/weapon-basic-poses.json').read_text(encoding='utf8'))
    for column, actor in enumerate(ACTORS, start=4):
        entry = manifest['gen-' + actor]
        w, h = entry['cell']
        base = Image.open(REALM/f'anim-px/gen-{actor}.png').convert('RGBA')
        idle = base.crop((0,0,w,h))
        # The four new braces retain their own neutral boot materials under the bent knees.
        leg_source = idle
        guard = atlas.crop((column*CELL[0],0,(column+1)*CELL[0],CELL[1]))
        if not guard_reads_as_defense(actor,guard,rig[actor]['guard']):
            failures.append(f'{actor}: guard silhouette or weapon does not cover front')
        l,t,r,b = solid_bounds(idle)
        gl,gt,gr,gb = solid_bounds(guard)
        height = b-t
        neutral_to_guard = (83-w//2,150-entry['feet'])
        if actor == 'malgalgi':
            body_poses=json.loads((REALM.parents[1]/'tools/sprite-kit/weapon-body-poses.json').read_text('utf8'))
            idle_pose=body_poses[actor]['idle']['0']
            if not check_whip_figure(guard,rig[actor]['guard'],idle,idle_pose,guard=True):
                failures.append('malgalgi guard proportions, materials or planted feet')
            basic=Image.open(REALM/f'raid/basic-{actor}.webp').convert('RGBA')
            assert basic.size == (8*CELL[0],2*CELL[1])
            for cel in (0,7,8,15):
                x,y=cel%8*CELL[0],cel//8*CELL[1]
                frame=basic.crop((x,y,x+CELL[0],y+CELL[1]))
                if not check_whip_figure(frame,rig[actor][str(cel)],idle,idle_pose):
                    failures.append(f'{actor} basic {cel} proportions, materials or planted feet')
            continue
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
        if actor == 'gaon':
            failures.extend(check_gaon_supporting_hand(basic, rig[actor]))
        for idx,cel in enumerate((0,7,8,15)):
            x, y = cel%8*CELL[0], cel//8*CELL[1]
            pose = basic.crop((x,y,x+CELL[0],y+CELL[1]))
            bx,bt,br,bb = solid_bounds(pose)
            # Each stroke begins and settles on an authored idle or ready pose.
            ref_cel = {
                'jumong': (0,1,2,3), 'base-g-38-chopal-palmae': (0,1,2,3),
                'gaon': (0,0,0,0),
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
