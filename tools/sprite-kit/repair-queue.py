"""Rebuild the queued sprites from archived masters in a review-only directory."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPRITES = ROOT / 'public/realm/anim-px'
spec = importlib.util.spec_from_file_location('repair_pilot', Path(__file__).with_name('repair-pilot.py'))
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)

def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))

def fit_registered_atlas(source, baked, layout):
    """Preserve pose order, horizontal pivots and the feet baseline."""
    cols = layout['cells']
    source_w, source_h = baked['cell']
    target_w, target_h = layout['cell']
    if cols != 20 or baked['cells'] != cols or source.size != (cols * source_w, source_h):
        return None
    source_feet, target_feet = baked['feet'], layout['feet']
    parts = []
    for i in range(cols):
        frame = source.crop((i * source_w, 0, (i + 1) * source_w, source_h))
        box = frame.getchannel('A').getbbox()
        if not box or box[0] < 2 or box[1] < 2 or box[2] > source_w - 2 or box[3] > source_h - 2:
            return None
        parts.append((frame.crop(box), box))
    half_w = max(max(source_w/2 - a, c - source_w/2) for _, (a, b, c, d) in parts)
    above_feet = max(source_feet - b for _, (a, b, c, d) in parts)
    below_feet = max(d - source_feet for _, (a, b, c, d) in parts)
    if above_feet <= 0 or target_feet <= 4 or target_h - target_feet <= 2:
        return None
    desired = layout['bodyPx'] / baked['bodyPx']
    scale = min(desired, (target_w/2 - 3)/half_w, (target_feet - 3)/above_feet)
    if below_feet > 0:
        scale = min(scale, (target_h - target_feet - 3)/below_feet)
    # Require a redraw if fitting would make the actor materially smaller.
    if scale < desired * .92:
        return None
    result = Image.new('RGBA', (target_w * cols, target_h))
    for i, (part, (a, b, c, d)) in enumerate(parts):
        w, h = max(1, round(part.width * scale)), max(1, round(part.height * scale))
        x = round(target_w/2 + (a - source_w/2) * scale)
        y = round(target_feet + (b - source_feet) * scale)
        if x < 2 or y < 2 or x+w > target_w-2 or y+h > target_h-2:
            return None
        if part.size != (w, h):
            part = part.resize((w, h), Image.Resampling.LANCZOS)
        result.alpha_composite(part, (i * target_w + x, y))
    return result

def run(args):
    specs = read_json(Path(__file__).with_name('repair-pilot.json'))
    manifest = read_json(SPRITES / 'manifest.json')
    archive = args.archive.resolve()
    work = args.inbox / 'master-rebuilt'
    work.mkdir(parents=True, exist_ok=True)
    report = []
    for job in read_json(args.inbox / 'plan.json'):
        key = job['key']
        installed = SPRITES / (key + '.png')
        candidate = args.inbox / installed.name
        recipe = specs.get(key.removeprefix('gen-'))
        row = {'key': key}
        report.append(row)
        if candidate.exists():
            row['state'] = 'already-staged'
        elif hashlib.sha1(installed.read_bytes()).hexdigest() != job['source']:
            row['state'] = 'source-changed'
        elif recipe is None:
            row['state'] = 'needs-master'
        else:
            try:
                meta = pilot.build(key.removeprefix('gen-'), recipe, work, source_root=archive)
                baked = work / installed.name
                old, new = (Image.open(p).convert('RGBA') for p in (installed, baked))
                row['cell'] = meta['cell']
                row['sha1'] = hashlib.sha1(baked.read_bytes()).hexdigest()
                needs_fit = old.size != new.size or meta['cell'] != manifest[key]['cell']
                if needs_fit:
                    new = fit_registered_atlas(new, meta, manifest[key])
                if new is None or new.size != old.size:
                    row['state'] = 'atlas-size-changed'
                elif old.tobytes() == new.tobytes():
                    row['state'] = 'same-pixels'
                else:
                    with candidate.open('xb') as output:
                        if needs_fit:
                            new.save(output, format='PNG')
                        else:
                            output.write(baked.read_bytes())
                    row['state'] = 'ready-for-review'
                    if needs_fit:
                        row['fittedCell'] = manifest[key]['cell']
                    row['sha1'] = hashlib.sha1(candidate.read_bytes()).hexdigest()
            except (OSError, KeyError, ValueError, StopIteration) as error:
                row['state'] = 'master-error'
                row['error'] = str(error)
    (work / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return report

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('inbox', type=Path)
    parser.add_argument('archive', type=Path)
    for row in run(parser.parse_args()):
        if row['state'] == 'master-error':
            print(row['key'], row['error'])
