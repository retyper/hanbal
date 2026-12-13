"""Inspect one registered walking cel before assembling the game sheet."""
import hashlib
import json
import math
from pathlib import Path
import runpy
import sys

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def check(contract_path, index):
    config = read_json(contract_path)
    base = contract_path.parent
    row = config['frames'][str(index)]
    current = base / row['candidate']
    meta_path, old_path, *previous_pose = [base / entry for entry in row['metadata']]
    pose = read_json(meta_path)
    with Image.open(current) as artwork, Image.open(old_path) as old, Image.open(base/config['baseline'][0]) as ref:
        frame, previous, anchor = [image.convert('RGBA') for image in (artwork, old, ref)]
    sha = hashlib.sha256(current.read_bytes()).hexdigest()
    faults = []
    if sha != pose['sha']:
        faults.append('pose coordinates do not belong to these image bytes')
    if frame.size != anchor.size or frame.size != previous.size:
        return {'cell': index, 'sha': sha, 'fails': faults + ['inconsistent cell size']}
    alpha = frame.getchannel('A')
    bounds = alpha.point(lambda v: 255 if v > 125 else 0).getbbox()
    if not bounds or min(bounds[:2]) < 1 or bounds[2] >= frame.width or bounds[3] >= frame.height:
        return {'cell': index, 'sha': sha, 'fails': faults + ['empty or clipped cel']}
    # Composite before comparing: transparent RGB or re-encoding an old cel is not a redraw.
    back = Image.new('RGBA', frame.size, '#242934')
    delta = ImageChops.difference(Image.alpha_composite(back, frame).convert('RGB'),
                                  Image.alpha_composite(back, previous).convert('RGB')).convert('L')
    union = ImageChops.lighter(alpha, previous.getchannel('A'))
    ink = sum(union.histogram()[32:])
    changed = sum(delta.histogram()[12:]) / max(1, ink)
    if changed < .025:
        faults.append('visually unchanged from previous walking cel')
    scale = config['nativeScale']
    source_height = (bounds[3]-bounds[1])/scale
    metrics = {'height':source_height,'changedInkRatio':round(changed,3)}
    stand = anchor.getchannel('A').point(lambda v: 255 if v > 125 else 0).getbbox()
    if abs(source_height - (stand[3]-stand[1])/scale) > .035*config['bodyHeight']:
        faults.append('standing-to-walking body height drift')
    support = pose['support']
    if support['side'] != row['support']:
        faults.append('wrong planted leg')
    x,y = support['ground']
    metrics['contactY'] = round(y/scale,2)
    if abs(y/scale - config['floor'])>1.5 or not alpha.crop((round(x)-3,round(y)-3,round(x)+4,round(y)+4)).getbbox():
        faults.append('planted support does not meet the ground in this drawing')
    if index in (4,8) and ((pose['nearMinusFarFootX']>0) != (row['support']=='right')):
        faults.append('wrong leg leads at contact')
    if previous_pose:
        before = read_json(previous_pose[0])
        side = support['side']
        travel = (before['shoe'][side]['ball'][0] - pose['shoe'][side]['ball'][0])/scale
        metrics['plantedBallTravel'] = round(travel,2)
        if not config['minSupportTravel'] <= travel <= config['maxSupportTravel']:
            faults.append(f'planted foot travels {travel:.1f}px between neighboring cels')
    if config['actor'] == 'aw1-soseono':
        gait = runpy.run_path(str(HERE/'check-soseono-walk.py'))
        observed = gait['measure_pose'](frame)
        faults.extend(gait['pose_errors'](observed, index, gait['measure_pose'](anchor)))
        metrics['bootFromPixels'] = observed.get('supportX')
        if index == 7:
            with Image.open(base/config['frames']['6']['candidate']) as neighbor:
                faults.extend(gait['transition_errors'](observed, gait['measure_pose'](neighbor), index))
        costume = runpy.run_path(str(HERE/'check-soseono-costume.py'))
        ends = runpy.run_path(str(HERE/'check-soseono-spear.py'))['visible_ends']
        for density in (1, scale):
            size = tuple(n*density//scale for n in frame.size)
            shown, neutral = [im.resize(size,Image.Resampling.LANCZOS) for im in (frame,anchor)]
            faults.extend(costume['differences'](costume['materials'](shown),costume['materials'](neutral)))
            faults.extend(costume['hair_differences'](costume['hair_tones'](shown,density),costume['hair_tones'](neutral,density)))
            if index in (4,8):
                faults.extend(costume['awakened_outfit'](shown))
            a,b = ends(shown)
            drawn = math.dist(a,b) / density
            expected = pose['spearLength'] / scale
            metrics[f'spearAt{density}x'] = round(drawn,2)
            if abs(drawn-expected) > .14*config['bodyHeight']:
                faults.append('spear artwork disagrees with registered endpoints')
    return {'cell':index,'sha':sha,'metrics':metrics,'fails':faults}


if __name__ == '__main__':
    try:
        result = check(Path(sys.argv[1]).resolve(), int(sys.argv[2]))
    except (KeyError, OSError, ValueError, IndexError) as exc:
        result = {'fails':[str(exc)]}
    print(json.dumps(result, ensure_ascii=True))
    sys.exit(bool(result['fails']))

