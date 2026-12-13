"""받은 걷기 원화에서 한 칸의 발만 몇 화소 옮긴다(다시 그리게 하기엔 작은 흠). 부드럽게 당기므로 옷자락이 끊기지 않는다.
  py -3 -X utf8 tools/sprite-kit/order/nudge.py <원화> <나갈> front:<칸>:<아래로 몇 px> ...  앞으로 나간 발을 내리거나(+) 올린다(-)
                                                                     ankle:<칸>:<몇 배>  디딘 발목의 가장 가는 곳을 그만큼 넓게
                                                                     arm:<칸>:<몇 px>  빈손과 아래팔을 앞뒤로
"""
import sys
import cv2, numpy as np
from PIL import Image
im = np.array(Image.open(sys.argv[1]).convert('RGB')); H, W = im.shape[:2]; bg = np.median(im[:8].reshape(-1, 3), 0)
st = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
for job in sys.argv[3:]:
    what, k, d = job.split(':'); k, d = int(k) - 1, float(d); x0, x1, y0, y1 = k % 4 * W // 4, (k % 4 + 1) * W // 4, k // 4 * H // 2, (k // 4 + 1) * H // 2
    c = im[y0:y1, x0:x1]; m = np.abs(c.astype(int) - bg).max(-1) > 24; n, l, s, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); i = 1 + int(np.argmax(s[1:, 4])); ys, xs = np.where(l == i); top, floor = ys.min(), ys.max(); T = floor - top
    yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]].astype(np.float32)
    if what == 'front':
        hip = xs[(ys > top + T * .5) & (ys < top + T * .56)]; mid = float(np.median(hip)); q = yy - d * st(xx, mid, mid + T * .12) * st(yy, top + T * .56, top + T * .85)
    elif what == 'arm':  # 앞으로 나온 빈손과 아래팔을 앞(+)이나 뒤(-)로 d 만큼. 팔이 거의 안 흔들리는 걸음에 쓴다
        mid = float(np.median(xs[ys < top + T * .2])); q = yy; xx = xx - d * st(yy, top + T * .37, top + T * .5) * (1 - st(yy, top + T * .57, top + T * .64)) * st(xx, mid + T * .06, mid + T * .12)
    else:  # 디딘 발목에서 가장 가는 줄 둘레를 가로로 d 배 넓힌다
        rows = range(int(floor - T * .08), int(floor - T * .03)); foot = xs[ys > floor - T * .02]; lo, hi = foot.min() - 4, foot.max() + 4
        span = {y: xs[(ys == y) & (xs >= lo) & (xs <= hi)] for y in rows}; y = min(span, key=lambda r: len(span[r])); mid = float(span[y].mean()); near = np.exp(-((yy - y) / (T * .022)) ** 2) * (1 - st(np.abs(xx - mid), len(span[y]) * .9, len(span[y]) * 1.9))
        xx = mid + (xx - mid) / (1 + (d - 1) * near); q = yy
    im[y0:y1, x0:x1] = cv2.remap(c, xx.astype(np.float32), q.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
Image.fromarray(im).save(sys.argv[2])
