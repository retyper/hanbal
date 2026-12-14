"""마네킹 관절이 실제 몸 위에 찍혔는지 잰다 (형 12-14 「마네퀸만 팔이 고무고무처럼 늘어나있음」).
  py -3 -X utf8 tools/sprite-kit/joint-lint.py [장수…]
가리지 않은 관절이 몸 화소에서 칸 배율 6px 넘게 떨어졌거나, 팔이 서기의 1.7배를 넘거나, 걷는 동안 손~무기 끝 거리가 4px 넘게 흔들리면 걸린다."""
import json, math, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
REALM = Path(__file__).resolve().parents[2] / 'public/realm'; R = json.loads((REALM / 'omake/rigs.json').read_text('utf8'))['actors']; M = json.loads((REALM / 'omake/motions.json').read_text('utf8'))
bad, art = {}, {}
for a in M['actors']:
    n = a['sprite']
    if sys.argv[1:] and n not in sys.argv[1:]: continue
    arm = lambda j, s: math.dist(j[s + 'Shoulder'], j[s + 'Elbow']) + math.dist(j[s + 'Elbow'], j[s + 'Hand'])
    r = R[n]['idle']['0']['joints']; rest = max(arm(r, 'right'), arm(r, 'left')); seen, grip = set(), []
    for k, frames in a['actions'].items():
        for i, f in enumerate(frames):
            g = R[n][k].get(str(i))
            if not g or (k, f['id'], f['source']) in seen: continue
            seen.add((k, f['id'], f['source'])); j = g['joints']; x, y, w, h = f['crop']
            im = art.setdefault(f['source'], None) or Image.open(REALM / f['source']).convert('RGBA'); art[f['source']] = im
            on = np.asarray(im.crop((x, y, x + w, y + h)))[..., 3] > 40
            if f['flip']: on = on[:, ::-1]
            far = cv2.distanceTransform((~on).astype(np.uint8), cv2.DIST_L2, 5); s = f['rect'][2] / w; hide = g.get('occluded', [])
            why = [f"{q} {far[min(h - 1, max(0, round((p[1] - f['rect'][1]) / s))), min(w - 1, max(0, round((p[0] - f['rect'][0]) / s)))]:.0f}px" for q, p in j.items()
                   if q not in hide and far[min(h - 1, max(0, round((p[1] - f['rect'][1]) / s))), min(w - 1, max(0, round((p[0] - f['rect'][0]) / s)))] > 6]
            why += [f'{s_} 팔 {arm(j, s_) / rest:.2f}배' for s_ in ('right', 'left') if arm(j, s_) > rest * 1.7 and k != 'fall']
            if k == 'walk' and g['weapon']: grip.append(math.dist(g['weapon'][-1], j['leftHand' if n == 'jumong' else 'rightHand']))  # 활은 왼손이 쥔다
            if why: bad.setdefault(n, []).append(f"{k} {i + 1}번(id {f['id']}): " + ' · '.join(why))
    if grip and max(grip) - min(grip) > 4: bad.setdefault(n, []).append(f'걷기 손~무기 끝이 {min(grip):.0f}~{max(grip):.0f}px 로 흔들린다')
for n, rows in bad.items(): print(n, len(rows)); [print('  ', r) for r in rows]
print('걸린 칸', sum(map(len, bad.values()))); sys.exit(bool(bad))
