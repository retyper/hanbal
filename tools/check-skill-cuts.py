"""Check the actual published skill cutouts against their reviewed source/crop pairs.

After visually comparing individual full-size sources and cutouts, record just their
IDs (one per line) with --record-list FILE. A changed painting, recipe or cutout
requires a fresh comparison. --only ID tests a single form without recording it.
"""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageStat


TOOLS = Path(__file__).resolve().parent
BODY = TOOLS.parent / 'public/realm/skill-body'
REVIEW = TOOLS / 'skill-cut-reviewed.json'
SIZE = (440, 500)


def catalog():
    pairs = {}
    for form in ('', 'aw1', 'aw2'):
        root = BODY / form
        for name in sorted({p.stem for p in root.glob('*.jpg')} |
                           {p.stem for p in (root / 'cut').glob('*.webp')}):
            key = f'{form}/{name}' if form else name
            pairs[key] = root / (name + '.jpg'), root / 'cut' / (name + '.webp')
    return pairs


def average(image, x, y, radius):
    return ImageStat.Stat(image.crop((x-radius, y-radius, x+radius+1, y+radius+1))).mean


def inspect(source, cut, recipe):
    if not source.is_file() or not cut.is_file():
        raise ValueError('missing source or cutout')
    with Image.open(cut) as art:
        if art.size != SIZE or art.mode != 'RGBA':
            raise ValueError(f'{art.size} {art.mode}, expected {SIZE} RGBA')
        alpha = art.getchannel('A')
        if alpha.getextrema() != (0, 255) or not alpha.getbbox():
            raise ValueError('missing silhouette or transparency')
        upper = alpha.crop((0, 0, art.width, art.height * 3 // 5))
        if sum(upper.histogram()[128:]) < upper.width * upper.height * 0.12:
            raise ValueError('upper 60% nearly empty; check face placement')
        if recipe.get('checks'):
            # Paired interior landmarks were marked on the painting and its approved framing.
            # A face can disappear into the side feather while the asset still has a valid bounding box.
            with Image.open(source) as painting:
                for sx, sy, x, y in recipe['checks']:
                    origin = average(painting, sx, sy, 4)
                    visible = average(art, x, y, 2)
                    if visible[3] < 225 or max(abs(a-b) for a, b in zip(origin, visible)) > 30:
                        raise ValueError(f'landmark {sx},{sy} -> {x},{y} differs, alpha {visible[3]:.0f}')
    digest = hashlib.sha256()
    for part in (source.read_bytes(), cut.read_bytes(), json.dumps(recipe, sort_keys=True).encode()):
        digest.update(hashlib.sha256(part).digest())
    return digest.hexdigest()


def main():
    args = argparse.ArgumentParser(description=__doc__)
    subset = args.add_mutually_exclusive_group()
    subset.add_argument('--only', action='append')
    subset.add_argument('--record-list', type=Path)
    opt = args.parse_args()
    pairs = catalog()
    recipes = json.loads((TOOLS / 'skill-cut-override.json').read_text(encoding='utf-8'))
    signed = json.loads(REVIEW.read_text(encoding='utf-8')) if REVIEW.exists() else {}
    if opt.record_list:
        keys = opt.record_list.read_text(encoding='utf-8-sig').splitlines()
        if not keys:
            args.error('empty review list')
    else:
        keys = opt.only or sorted(set(pairs) | set(signed))
    problems = []
    for key in keys:
        if key not in pairs:
            problems.append(f'{key}: no such source/cutout pair')
            continue
        try:
            digest = inspect(*pairs[key], recipes.get(key, {}))
            if opt.record_list:
                signed[key] = digest
            elif signed.get(key) != digest:
                problems.append(f'{key}: source, cutout or crop recipe needs visual review')
        except (OSError, ValueError) as err:
            problems.append(f'{key}: {err}')
    if problems:
        print('\n'.join(problems))
        raise SystemExit(1)
    if opt.record_list:
        REVIEW.write_text(json.dumps(signed, sort_keys=True, indent=1) + '\n', encoding='utf-8')
    print(f'{len(keys)} skill cutout pairs checked')


if __name__ == '__main__':
    main()
