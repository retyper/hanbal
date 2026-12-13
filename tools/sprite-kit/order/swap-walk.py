"""이미 게임에 있는 스무 칸 띠(gen-*.png 와 두 배 띠 gen-*_hd.png)의 걷기 여덟 칸(4~11번)만 새 원화로 갈아 끼운다.
다른 칸은 한 화소도 건드리지 않는다. 키와 머리 자리와 발바닥 줄은 지금 띠의 서기에 맞춘다.
  py -3 -X utf8 tools/sprite-kit/order/swap-walk.py <원화.png> <장수> [--write]   (--write 없으면 시험판만 만든다)
"""
import subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image
HERE = Path(__file__).resolve().parent; ANIM = HERE.parents[2] / 'public/realm/anim-px'; src, n = sys.argv[1:3]; write = '--write' in sys.argv; bad = 0; first = None
GRID = {'ara': (8, 464), 'haebi': (10, 400), 'sori': (9, 416), 'haesol': (8, 364), 'jumong': (10, 384), 'base-g-38-chopal-palmae': (10, 384), 'gaon': (9, 416), 'aw1-soseono': (7, 544)}
def torso(a):
    k = max(3, round(a.shape[0] * .05)) | 1; ys, _ = np.where(a); a = a[ys.min():ys.max() + 1]; k = max(3, round(a.shape[0] * .05)) | 1
    o = cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))); m, l, s, c = cv2.connectedComponentsWithStats(o); i = 1 + int(np.argmax(s[1:, 4])); return s[i, 3]
for z, name in ((1, f'gen-{n}.png'), (2, f'gen-{n}_hd.png')):
    f = ANIM / name
    if not f.exists(): continue
    strip = np.asarray(Image.open(f).convert('RGBA')).copy(); ch = 160 * z
    cols = strip.shape[1] // GRID[n][1] if z == 2 else 20; cw = strip.shape[1] // cols
    at = lambda k: (k // cols * ch, k % cols * cw); cell = lambda k: strip[at(k)[0]:at(k)[0] + ch, at(k)[1]:at(k)[1] + cw]
    old = [cell(k) for k in range(4, 12)]; high = float(np.median([torso(c[..., 3] > 0) for c in old])); floor = int(np.where((cell(0)[..., 3] > 0).any(1))[0].max() + 1)
    whole = float(np.ptp(np.where((cell(0)[..., 3] > 0).any(1))[0]))
    if first: high = first[0] * whole / first[1]  # 두 배 띠는 첫 띠와 같은 몸 크기(깃털 같은 가는 것이 키에 섞여 재이는 것을 막는다)
    else: first = (high, whole)
    big = np.zeros((224 * z, 360 * z, 4), np.uint8); dx, dy = 132 * z - cw // 2, 207 * z - floor; c0 = cell(0); x0 = max(0, -dx); x1 = min(cw, 360 * z - dx)
    y0 = max(0, -dy); y1 = min(ch, 224 * z - dy); big[dy + y0:dy + y1, dx + x0:dx + x1] = c0[y0:y1, x0:x1]
    tmp = Path(sys.argv[1]).resolve().parents[1] / 'fit'; tmp.mkdir(exist_ok=True); Image.fromarray(big).save(tmp / f'same{z}.png'); out = tmp / f'walk{z}.png'
    r = subprocess.run([sys.executable, '-X', 'utf8', HERE / 'bake.py', src, 'walk', out, '--same', tmp / f'same{z}.png', '--height', str(high), '--zoom', str(z)], capture_output=True, text=True, encoding='utf8')
    print(f'== {name} 키 {high:.0f} 바닥 {floor}', r.stdout.replace('\n', ' | ')[:700], r.stderr[-300:]); bad += r.returncode != 0
    new = np.asarray(Image.open(out))
    for i in range(8):
        a = new[i // 4 * 224 * z:(i // 4 + 1) * 224 * z, i % 4 * 360 * z:(i % 4 + 1) * 360 * z]; t = np.zeros((ch, cw, 4), np.uint8); t[y0:y1, x0:x1] = a[dy + y0:dy + y1, dx + x0:dx + x1]
        if (t[..., 3] > 0).sum() != (a[..., 3] > 0).sum(): print(f'✗ {i+1}번이 칸에서 {(a[..., 3] > 0).sum() - (t[..., 3] > 0).sum()} 화소 잘린다'); bad += 1
        yy, xx = at(i + 4); strip[yy:yy + ch, xx:xx + cw] = t
    Image.fromarray(strip).save(f if write else tmp / name, optimize=True)
sys.exit(bool(bad))
