"""Check Soseono's crimson cloth and gold trim against her eight walking poses."""
import json
import sys
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw

REALM = Path(__file__).resolve().parents[2] / 'public/realm'
CHANNEL_LIMIT = {'red': 20, 'gold': 18}

def materials(frame, back_pose=None):
    visible = frame.getchannel('A').point(lambda a: 255 if a >= 150 else 0)
    bounds = visible.getbbox()
    if not bounds:
        return {}
    left, top, right, bottom = bounds
    height = bottom - top
    garment = frame.crop((left, top + int(height * .29), right, top + int(height * .89)))
    if back_pose is not None:
        # Once prone, the horizontal torso puts the hair and boots in the vertical band used for standing poses.
        garment = frame.crop(bounds)
        width = right - left
        region = Image.new('L', garment.size)
        ink = ImageDraw.Draw(region)
        if back_pose < 3:
            ink.rectangle((0, height * .33, width, height * .86), fill=255)
        elif back_pose == 3:
            ink.rectangle((0, height * .36, width * .86, height), fill=255)
        else:
            ink.rectangle((width * .40, 0, width * .84, height), fill=255)
            ink.rectangle((0, height * .64, width * .40, height), fill=255)
        region.paste(0, mask=garment.getchannel('A').point(lambda a: 255 if a < 150 else 0))
        garment.putalpha(region)
    hsv = garment.convert('RGB').convert('HSV')
    samples = {'red': [], 'gold': []}
    for (r, g, b, a), (h, s, v) in zip(garment.getdata(), hsv.getdata()):
        if a < 150:
            continue
        angle = h * 360 / 255
        if (angle <= 19 or angle >= 346) and s > 135 and v > 54:
            samples['red'].append((r, g, b))
        elif 26 <= angle <= 56 and s > 132 and v > 95:
            samples['gold'].append((r, g, b))
    return {name: tuple(map(median, zip(*group))) for name, group in samples.items() if len(group) >= 12}

def hair_tones(frame, scale):
    # The top of the hair bun anchors these two patches even as the head moves during a lunge.
    alpha = frame.getchannel('A').point(lambda a: 255 if a > 165 else 0)
    bounds = alpha.getbbox()
    if not bounds:
        return {}
    top = bounds[1]
    crown = alpha.crop((0, top, frame.width, top + 12 * scale))
    xs = [x for y in range(crown.height) for x in range(bounds[0], bounds[2]) if crown.getpixel((x, y))]
    if not xs:
        return {}
    mid = int(median(xs))
    hair = []
    for j in range(23 * scale):
        for k in range(-16 * scale, 10 * scale):
            x, y = k / scale, j / scale
            bun = ((x + 7.5) / 8) ** 2 + ((y - 7) / 6) ** 2 < 1
            fringe = ((x - 1.5) / 7.5) ** 2 + ((y - 17) / 4.5) ** 2 < 1
            if not (bun or fringe) or not (0 <= mid + k < frame.width and top + j < frame.height):
                continue
            r, g, b, a = frame.getpixel((mid + k, top + j))
            if a > 200 and 18 < r < 176 and g < 81 and b < 78 and r > g + 6 and r >= b and g - b < 24:
                hair.append((r, g, b))
    if len(hair) < 10:
        return {}
    channels = [sorted(c) for c in zip(*hair)]
    return {tone: tuple(c[round((len(c) - 1) * q)] for c in channels)
            for tone, q in [('shadow', .25), ('midtone', .50), ('highlight', .80)]}

def hair_differences(pose, reference):
    if not pose or not reference:
        return ['hair patches not found']
    failures = []
    for tone, tolerance in [('shadow', 18), ('midtone', 20), ('highlight', 22)]:
        if max(abs(a - b) for a, b in zip(pose[tone], reference[tone])) > tolerance:
            failures.append(f'hair {tone}: {pose[tone]} vs walking {reference[tone]}')
    return failures

def awakened_outfit(frame):
    # Standing and front-facing step poses must retain the open shoulder line and side slit from aw1.
    alpha = frame.getchannel('A').point(lambda a: 255 if a > 150 else 0)
    bounds = alpha.getbbox()
    if not bounds:
        return ['missing awakened costume']
    left, top, right, bottom = bounds
    height = bottom - top
    head = alpha.crop((left, top, right, top + max(1, int(.11 * height))))
    center = left + median(x for y in range(head.height) for x in range(head.width) if head.getpixel((x, y)))
    errors = []
    for label, y0, y1, x0, x1, minimum in [
        ('open shoulders and collar', .29, .445, -.13, .16, .08),
        ('side slit above boots', .615, .81, -.35, .32, .035),
    ]:
        visible = skin = 0
        area = frame.crop((int(center+x0*height), int(top+y0*height), int(center+x1*height), int(top+y1*height)))
        for r, g, b, a in area.getdata():
            if a <= 150:
                continue
            visible += 1
            if r > 155 and .48*r < g < .86*r and .40*r < b < .78*r and g-b < .25*r:
                skin += 1
        ratio = skin / max(1, visible)
        if ratio < minimum:
            errors.append(f'{label} lost ({ratio:.1%} visible skin midtones)')
    return errors

def cel(sheet, index, width, height, columns):
    x, y = index % columns * width, index // columns * height
    return sheet.crop((x, y, x + width, y + height))

def palette(walking):
    if any(set(pose) != set(CHANNEL_LIMIT) for pose in walking):
        raise ValueError('walking reference is missing red cloth or gold trim')
    return {key: tuple(map(median, zip(*(pose[key] for pose in walking)))) for key in CHANNEL_LIMIT}

def differences(pose, reference):
    issues = []
    for key, tolerance in CHANNEL_LIMIT.items():
        actual = pose.get(key)
        if not actual:
            issues.append('missing ' + key)
            continue
        target = reference[key]
        difference = max(abs(a - b) for a, b in zip(actual, target))
        chroma_difference = abs((actual[0] - actual[1]) - (target[0] - target[1]))
        if difference > tolerance or (key == 'red' and chroma_difference > 20):
            issues.append(f'{key} RGB {tuple(map(round, actual))} vs walking {tuple(map(round, target))}')
    return issues

def check(realm):
    errors = []
    passed = 0
    for key in ['soseono', 'aw1-soseono']:
        paths = [(f'anim2/gen-{key}.png', 20, 1, 20),
                 (f'anim-px/gen-{key}.png', 20, 1, 20),
                 (f'anim-px/gen-{key}_hd.png', 7, 3, 20),
                 (f'raid/reaction-{key}.png', 4, 2, 8)]
        if key == 'soseono':  # 12-14 새 그림은 2배 띠와 따로 둔 반응 판이 없다. 맞기와 쓰러짐은 본 띠(-x)에 있다
            paths = paths[1:2]
        reference = None
        for name, columns, rows, cells in paths:
            with Image.open(realm / name) as source:
                sheet = source.convert('RGBA')
            if sheet.width % columns or sheet.height % rows:
                errors.append({'id': name, 'msg': name + ': wrong atlas grid'})
                continue
            poses = [cel(sheet, i, sheet.width // columns, sheet.height // rows, columns) for i in range(cells)]
            stats = [materials(pose, i if cells == 8 else (7 if i == 19 else None)) for i, pose in enumerate(poses)]
            hair = []
            hair_reference = {}
            if cells == 20:
                hair = [hair_tones(pose, pose.height // 160) for pose in poses[:19]]
                if all(hair[4:12]):
                    hair_reference = {tone: tuple(map(median, zip(*(v[tone] for v in hair[4:12])))) for tone in hair[4]}
            if cells == 20:
                try:
                    reference = palette(stats[4:12])
                except ValueError as err:
                    reference = None
                    errors.append({'id': name, 'msg': f'{name}: {err}'})
            if reference is None:
                continue
            for i, pose in enumerate(stats):
                issues = differences(pose, reference)
                if key == 'aw1-soseono' and cells == 20 and i in (0, 4, 8):
                    issues.extend(awakened_outfit(poses[i]))
                if i < len(hair):
                    issues.extend(hair_differences(hair[i], hair_reference))
                if issues:
                    errors.append({'id': f'{name}#{i}', 'msg': f'{name} #{i}: ' + ', '.join(issues)})
                else:
                    passed += 1
    return {'pass': passed, 'fails': errors}

if __name__ == '__main__':
    result = check(Path(sys.argv[1]) if len(sys.argv) > 1 else REALM)
    print(json.dumps(result))
    sys.exit(bool(result['fails']))

