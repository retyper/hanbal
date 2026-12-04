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
                if old.size != new.size or meta['cell'] != manifest[key]['cell']:
                    row['state'] = 'atlas-size-changed'
                elif old.tobytes() == new.tobytes():
                    row['state'] = 'same-pixels'
                else:
                    with candidate.open('xb') as output:
                        output.write(baked.read_bytes())
                    row['state'] = 'ready-for-review'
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
