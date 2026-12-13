# -*- coding: utf-8 -*-
"""한 장수의 여러 시트를 한 결로 맞춘다 (검사 L8 「칸마다 결」 · 형 12-07 「idle 이랑 걷기랑 그림체도 다르고」).
시트마다 새로 받은 그림이라 테두리 진하기와 안쪽 질감이 조금씩 다르다. 모양은 그대로 두고 밝기만 만진다.
  1) 모든 칸의 바깥 테두리를 그 장수의 시트 가운데 가장 또렷한(어두운) 것에 맞춘다
  2) 그래도 서기 첫 칸과 합격선 넘게 다른 시트는 질감·명암·채도를 가장 덜 바꾸는 값으로 맞춘다
  py -3 -X utf8 tools/sprite-kit/order/harmonize.py 장수…|all   (register.py 뒤 · to-battle.py 앞)
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, uniform_filter
ROOT = Path(__file__).resolve().parents[3]; REALM = ROOT / 'public/realm'
LIM = dict(outline=18, contrast=9, texture=4.5, dark=.12, sat=.08)  # tools/asset-cellstyle.mjs CELL_LIMITS 와 같은 값
LUM = np.array([.299, .587, .114])
def met(c):
    m = np.pad(c[..., 3] > 110, 1); rgb = np.pad(c[..., :3].astype(float), ((1, 1), (1, 1), (0, 0))); L = rgb @ LUM; e = binary_erosion(m); i = binary_erosion(e); ed = m & ~e; mx, mn = rgb.max(2), rgb.min(2)
    v = np.abs(np.diff(L, axis=1))[i[:, 1:] & i[:, :-1]]; h = np.abs(np.diff(L, axis=0))[i[1:] & i[:-1]]
    return dict(outline=L[ed].mean(), contrast=L[i].std(), texture=(v.sum() + h.sum()) / (v.size + h.size), dark=(L[m] < 70).mean(), sat=((mx - mn) / np.maximum(mx, 1))[m].mean())
gap = lambda c, r: max(abs(met(c)[k] - r[k]) / LIM[k] for k in LIM)
def edge(c, want):
    m = np.pad(c[..., 3] > 110, 1); ed = (m & ~binary_erosion(m))[1:-1, 1:-1]; now = met(c)['outline']; out = c.copy()
    if now > want: out[ed, :3] = (c[ed, :3] * max(want / now, .4)).round()
    return out
def inner(c, g, k, u, v=1):  # 질감 g 배 · 명암 k 배 · 채도 u 배 · 어두운 쪽 굽이 v(1 보다 작으면 밝아진다 · 뒷다리 그늘이 든 걷기)
    m = c[..., 3] > 0; rgb = c[..., :3].astype(float); rgb = 255 * (rgb / 255) ** v if v != 1 else rgb; L = rgb @ LUM; w = uniform_filter(m.astype(float), 3); B = uniform_filter(L * m, 3) / np.maximum(w, 1e-6); mid = L[m].mean()
    N = np.clip(mid + (B + g * (L - B) - mid) * k, 0, 255); out = rgb * np.where(L > 1, N / np.maximum(L, 1), 1)[..., None]; y = (out @ LUM)[..., None]; out = y + (out - y) * u; d = c.copy(); d[..., :3] = np.where(m[..., None], np.clip(out, 0, 255), c[..., :3]).round(); return d
def legs(c, g, k, u, v):  # 그늘진 다리만 만진다. 저고리까지 밝히면 주황 옷이 살빛으로 잡혀 걷기 검사가 얼굴을 못 찾는다(노을)
    d = inner(c, g, k, u, v); ys = np.nonzero(c[..., 3])[0]; w = np.clip(((np.arange(len(c)) - ys.min()) / (ys.max() - ys.min()) - .56) / .08, 0, 1)[:, None, None]; o = c.copy(); o[..., :3] = (c[..., :3] * (1 - w) + d[..., :3] * w).round(); return o
def walks(a, w, h):  # 걷기 검사(walk-lint)의 흠이 있나
    with tempfile.TemporaryDirectory(dir=ROOT / 'tools/out') as t:
        f = Path(t) / 'walk.png'; Image.fromarray(a).save(f)
        return subprocess.run([sys.executable, '-X', 'utf8', str(ROOT / 'tools/sprite-kit/walk-lint.py'), '--sheet', str(f), '--cell', f'{w}x{h}', '--cols', str(a.shape[1] // w)], capture_output=True).returncode != 1
def tight(c):
    ys, xs = np.nonzero(c[..., 3]); return c[max(ys.min() - 2, 0):ys.max() + 3, max(xs.min() - 2, 0):xs.max() + 3]
cast = {a['sprite']: a for a in json.loads((REALM / 'omake/new-cast/motions.json').read_text('utf8'))}
for n in (list(cast) if sys.argv[1:] == ['all'] else sys.argv[1:]):
    cells = {}
    for frames in cast[n]['actions'].values():
        for f in frames: cells.setdefault(f['source'], set()).add(tuple(f['crop']))
    sheet = {s: np.array(Image.open(REALM / s).convert('RGBA')) for s in cells}; cut = lambda s, q: sheet[s][q[1]:q[1] + q[3], q[0]:q[0] + q[2]]
    raw = {s: a.copy() for s, a in sheet.items()}
    want = min(np.median([met(cut(s, q))['outline'] for q in qs]) for s, qs in cells.items()) + 3; note = []
    for s, qs in cells.items():
        for q in qs: cut(s, q)[:] = edge(cut(s, q), want)
    f0 = cast[n]['actions']['idle'][0]; ref = met(cut(f0['source'], tuple(f0['crop'])))
    for s, qs in cells.items():
        groups = [[q] for q in qs if tuple(f0['crop']) != q] if 'idle' in s or 'fall' in s or 'react' in s else [list(qs)]
        for g in groups:
            far = sorted(((gap(cut(s, q), ref), q) for q in g), reverse=True); x = far[0][0]
            if x < .93: continue
            # 값 고르기는 가장 먼 세 칸의 몸 둘레만으로 (모든 칸으로 하면 한 사람에 7분) · 고른 값은 아래에서 모든 칸으로 다시 잰다
            few = [tight(cut(s, q)) for _, q in far[:3]]
            best = min(((abs(np.log(t)) + abs(np.log(k)) + abs(u - 1) + 2 * abs(v - 1) + (0 if (y := max(gap(inner(c, t, k, u, v), ref) for c in few)) < .93 else 50 * y), t, k, u, v, y) for v in (1, .94, .88, .82) for t in (.5, .65, .8, .9, 1, 1.12, 1.3, 1.6) for k in (.8, .88, .94, 1, 1.07, 1.15, 1.25) for u in (.8, .9, 1, 1.12, 1.25)), key=lambda v: v[0])
            new = {q: inner(cut(s, q).copy(), *best[1:5]) for q in g}; y = max(gap(c, ref) for c in new.values())
            # 세 칸만 보고 고른 값이 다른 칸을 더 나쁘게 만들면(고은 필살기 1.27→1.62) 모든 칸의 몸 둘레로 다시 고른다 · 그래도 나쁘면 손대지 않는다
            if y >= x:
                few = [tight(cut(s, q)) for q in g]
                y, t, k, u, v = min((max(gap(inner(c, t, k, u, v), ref) for c in few), t, k, u, v) for v in (1, .9, .8) for t in (.7, .85, 1, 1.15, 1.35) for k in (.88, 1, 1.12) for u in (.85, 1, 1.18))
                new = {q: inner(cut(s, q).copy(), t, k, u, v) for q in g}; y = max(gap(c, ref) for c in new.values())
            if y >= x: note.append(f"{Path(s).stem} {x:.2f} 그대로"); continue
            for q, c in new.items(): cut(s, q)[:] = c
            best = (*best[:5], y)
            note.append(f"{Path(s).stem}{'' if len(groups) == 1 else ':%d' % (g[0][0] // g[0][2])} {x:.2f}→{best[5]:.2f}")
    for s in {f['source'] for f in cast[n]['actions']['walk']}:  # 빛깔을 만지다 걷기가 깨지면 덜 만진 판으로 물러난다 (아령 허벅지 · 노을 얼굴)
        qs = [tuple(f['crop']) for f in cast[n]['actions']['walk'] if f['source'] == s]; w, h = qs[0][2:]; one = lambda a, q: a[q[1]:q[1] + q[3], q[0]:q[0] + q[2]]
        if len(qs) != 8 or len(cells[s]) != 8 or walks(sheet[s], w, h): continue
        tries = [lambda c: c, lambda c: edge(c, (met(c)['outline'] + ref['outline']) / 2)] + [lambda c, t=t, k=k, u=u, v=v: legs(edge(c, want), t, k, u, v) for v in (.9, .86, .8) for u in (1, 1.15, 1.25) for t, k in ((1.3, 1), (1.4, 1.05))]; done = False
        for i, fn in enumerate(tries):
            new = raw[s].copy()
            for q in qs: one(new, q)[:] = fn(one(new, q))
            if max(gap(one(new, q), ref) for q in qs) < .96 and walks(new, w, h): sheet[s] = new; note.append(f'{Path(s).stem} 걷기 검사 때문에 {i + 1}번 판'); done = True; break
        done or note.append(f'{Path(s).stem} 걷기 검사에 걸린다 · 손으로 볼 것')
    for s, a in sheet.items(): Image.fromarray(a).save(REALM / s, optimize=True)
    print(n, f'테두리 {want:.0f}', ' · '.join(note) or '안쪽은 그대로', flush=True)
