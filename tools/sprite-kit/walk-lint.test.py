#!/usr/bin/env python3
"""walk-lint.py 시험: 도형 인형으로 깨끗한 걷기를 그리고, 한 군데씩 망가뜨려 제 규칙이 켜지는지 본다.
그리고 형이 돌려보낸 실물 두 장이 빨간불인지 본다.   py -3 -X utf8 -B tools/sprite-kit/walk-lint.test.py"""
import contextlib, importlib.util, io, json, math, sys, tempfile, unittest
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('walk_lint', HERE / 'walk-lint.py'); wl = importlib.util.module_from_spec(spec); spec.loader.exec_module(wl)
CW, CH, GX, GY = 240, 200, 110, 180       # 칸 크기와 뿌리
# (디딘 발, 무릎), (반대 발, 무릎): 뿌리에서 앞·위로 몇 px. 5~8 은 두 다리만 맞바꾼다
POSE = [((32, 0, 6, 34), (-34, 0, -12, 32)), ((8, 0, 9, 36), (-28, 12, -2, 34)),
        ((-2, 0, 2, 36), (2, 18, 16, 40)), ((-16, 0, -4, 35), (20, 14, 22, 42))]
NEAR = dict(pants=(120, 92, 160), boot=(176, 118, 70)); FAR = dict(pants=(74, 56, 104), boot=(104, 68, 42))


def poly(im, pts, col): cv2.fillPoly(im, [np.round(np.array(pts) * 8).astype(np.int32)], (*col, 255), cv2.LINE_8, 3)


def limb(im, a, b, w, col):
    d = np.subtract(b, a); n = np.array([-d[1], d[0]]) / (np.hypot(*d) + 1e-6) * w / 2; poly(im, [a + n, b + n, b - n, a - n], col)
    for p in (a, b): cv2.circle(im, (round(p[0]), round(p[1])), round(w / 2), (*col, 255), -1)


def leg(im, p, col):
    fx, fy, kx, ky = p; hip = (GX, GY - 66); knee = (GX + kx, GY - ky); foot = (GX + fx, GY - fy)
    limb(im, hip, knee, 17, col['pants']); limb(im, knee, (foot[0], foot[1] - 8), 12, col['boot'])
    poly(im, [(foot[0] - 6, foot[1] - 11), (foot[0] + 6, foot[1] - 11), (foot[0] + 15, foot[1] - 4), (foot[0] + 15, foot[1]), (foot[0] - 6, foot[1])], col['boot'])


def doll(i, swap=False, head=1.0, blade=12.0, lift=0, near=NEAR, far=FAR, head_flip=False):
    im = np.zeros((CH, CW, 4), np.uint8); st, sw = POSE[i % 4]; a, b = (near, far) if i < 4 else (far, near)
    if swap: a, b = b, a
    order = [(st, a), (sw, b)]
    for p, c in sorted(order, key=lambda q: q[1] is near): leg(im, p, c)          # 먼 다리 먼저, 가까운 다리가 위
    poly(im, [(GX - 17, GY - 112), (GX + 15, GY - 112), (GX + 18, GY - 58), (GX - 20, GY - 58)], (60, 110, 120))
    h = np.zeros_like(im); hx, hy = GX + 3, GY - 127
    cv2.circle(h, (hx, hy), 16, (64, 40, 30, 255), -1); cv2.ellipse(h, (hx + 5, hy + 3), (10, 12), 0, 0, 360, (240, 186, 146, 255), -1)
    cv2.rectangle(h, (hx + 8, hy), (hx + 10, hy + 3), (30, 24, 24, 255), -1); cv2.line(h, (hx + 7, hy + 9), (hx + 11, hy + 9), (150, 70, 60, 255), 1); cv2.ellipse(h, (hx - 1, hy - 9), (14, 6), -20, 0, 360, (90, 58, 40, 255), -1)
    if head != 1: h = cv2.warpAffine(h, np.float32([[head, 0, hx * (1 - head)], [0, head, (hy + 14) * (1 - head)]]), (CW, CH), flags=cv2.INTER_NEAREST)
    if head_flip: h = cv2.warpAffine(h, np.float32([[-1, 0, 2 * hx], [0, 1, 0]]), (CW, CH), flags=cv2.INTER_NEAREST)
    im[h[..., 3] > 0] = h[h[..., 3] > 0]
    g = np.array([GX + 8, GY - 72]); t = math.radians(blade); u = np.array([math.cos(t), -math.sin(t)]); limb(im, g - u * 8, g + u * 2, 5, (90, 60, 40)); limb(im, g + u * 3, g + u * 46, 4, (226, 230, 236))
    if lift: im = np.roll(im, -lift, 0)
    return im


def walk(**broken):
    """broken: 칸 번호(1부터) → doll 에 넘길 것"""
    return [doll(i, **broken.get(f'c{i + 1}', {})) for i in range(8)]


def cells(frames): return [wl.place(Image.fromarray(f), -GX, -GY) for f in frames]


def lint(frames): return wl.lint('doll', '인형', cells(frames))[0]


def red(d): return {k for k, v in d['rules'].items() if v['state'] == 'fail'}


def hit(d, rule): return {c for q in d['rules'][rule]['findings'] for c in q['cells']}


def say(d): return json.dumps({k: v['findings'] or v.get('unknown') for k, v in d['rules'].items()}, ensure_ascii=False)


class Doll(unittest.TestCase):
    def test_clean(self):
        d = lint(walk()); self.assertEqual(d['state'], 'ok', say(d))

    def test_shifted_phase(self):      # 지나감에서 시작하는 띠도 차례를 찾아 맞춘다
        f = walk(); d = lint(f[2:] + f[:2]); self.assertEqual(d['state'], 'ok', say(d)); self.assertEqual(d['contact'], 3)

    def test_w2_copy_of_first(self):
        f = walk(); f[7] = f[0].copy(); d = lint(f); self.assertEqual(hit(d, 'W2'), {8, 1}, say(d)); self.assertEqual(hit(d, 'W1'), {4, 8}, say(d))

    def test_w3_swapped_shade(self):   # 자세는 그대로, 4번의 두 다리 명암만 바꾼다
        d = lint(walk(c4=dict(swap=True))); self.assertEqual(hit(d, 'W3'), {4}, say(d)); self.assertEqual(red(d), {'W3'}, say(d))

    def test_w3_second_half_not_swapped(self):     # 형이 돌려보낸 꼴: 5~7번에서도 앞쪽 다리가 그대로
        d = lint(walk(c5=dict(swap=True), c6=dict(swap=True), c7=dict(swap=True))); self.assertEqual(hit(d, 'W3'), {5, 6, 7}, say(d))

    def test_w3_same_legs_is_not_a_pass(self):     # 두 다리가 똑같이 밝으면 바뀐 줄 알 수 없다
        f = [doll(i, near=NEAR, far=dict(NEAR)) for i in range(8)]; self.assertIn('W3', red(lint(f)))

    def robe(self, hem, far):
        f = [doll(i, far=far) for i in range(8)]
        for x in f: poly(x, [(GX - 22, GY - 70), (GX + 20, GY - 70), (GX + 50, GY - hem), (GX - 50, GY - hem)], (60, 110, 120))
        return lint(f)

    def test_robe_half_covering(self):      # 신만 보이는 도포: 신이 뒤집히면 잰 것, 안 뒤집히면 못 잰 것
        self.assertEqual(self.robe(20, FAR)['rules']['W3']['state'], 'ok'); d = self.robe(20, dict(NEAR)); self.assertEqual(d['rules']['W3']['state'], 'unknown', say(d))

    def test_robe_to_the_floor(self):       # 발까지 덮으면 걸음 규칙 셋은 모두 못 잰 것. 통과가 아니다
        d = self.robe(0, FAR); self.assertEqual({d['rules'][k]['state'] for k in ('W1', 'W2', 'W3')}, {'unknown'}, say(d)); self.assertNotEqual(d['state'], 'ok')

    def test_w4_bare_legs(self):
        bare = dict(pants=(236, 180, 140), boot=NEAR['boot']); shade = dict(pants=(196, 140, 104), boot=FAR['boot'])
        d = lint(walk(**{f'c{i}': dict(near=bare, far=shade) for i in (5, 6, 7)})); self.assertEqual(hit(d, 'W4'), {5, 6, 7}, say(d)); self.assertEqual(red(d), {'W4'}, say(d))

    def test_w5_blade(self):
        d = lint(walk(c6=dict(blade=-8))); self.assertEqual(hit(d, 'W5'), {5, 6, 7}, say(d)); self.assertEqual(red(d), {'W5'}, say(d))

    def test_w6_bigger_head(self):
        d = lint(walk(c5=dict(head=1.08))); self.assertEqual(hit(d, 'W6'), {5}, say(d)); self.assertEqual(red(d), {'W6'}, say(d))

    def test_w6_other_face(self):
        d = lint(walk(**{f'c{i}': dict(head_flip=True) for i in (5, 6, 7, 8)})); self.assertIn('W6', red(d), say(d))

    def test_w7_floating(self):
        d = lint(walk(c3=dict(lift=3))); self.assertEqual(hit(d, 'W7'), {3}, say(d)); self.assertEqual(red(d), {'W7'}, say(d))


class Files(unittest.TestCase):
    def run_main(self, *a):
        o = io.StringIO()
        with contextlib.redirect_stdout(o), contextlib.redirect_stderr(o): code = wl.main(list(a))
        return code, o.getvalue()

    def sheet(self, dir, frames, flip=False):
        im = Image.new('RGBA', (CW * 4, CH * 2))
        for i, f in enumerate(frames): im.paste(Image.fromarray(f[:, ::-1] if flip else f), (i % 4 * CW, i // 4 * CH))
        p = Path(dir) / 'doll.png'; im.save(p); return str(p)

    def test_sheet_json_report_and_codes(self):
        with tempfile.TemporaryDirectory(dir=HERE.parent.parent / 'tools') as t:
            good = self.sheet(t, walk()); code, o = self.run_main('--sheet', good, '--cell', f'{CW}x{CH}'); self.assertEqual(code, 0, o)
            f = walk(); f[7] = f[0]; code, o = self.run_main('--sheet', self.sheet(t, f), '--cell', f'{CW}x{CH}', '--json', f'{t}/r.json', '--report', f'{t}/r', '--approved', 'doll')
            self.assertEqual(code, 1, o); self.assertIn('승인됨 · 그래도 이 흠', o); self.assertEqual(json.loads(Path(t, 'r.json').read_text('utf-8'))['actors'][0]['state'], 'fail'); self.assertTrue(Path(t, 'r', 'doll.png').exists())
            code, o = self.run_main('--sheet', self.sheet(t, walk(), flip=True), '--cell', f'{CW}x{CH}', '--facing', 'left'); self.assertEqual(code, 0, o)

    def test_bad_input(self):
        self.assertEqual(self.run_main('--sheet', 'no-such.png')[0], 3); self.assertEqual(self.run_main()[0], 3)

    def test_no_names_in_rules(self):  # 이름 예외가 다시 스며들지 않게: 장수 id 는 주석 말고 어디에도 없어야 한다
        root = HERE.parent.parent / 'public/realm/omake/motions.json'; d = json.loads(root.read_text('utf-8')); src = (HERE / 'walk-lint.py').read_text('utf-8')
        for m in d['actors'] + d['additionalActors']:
            for q in "'\"": self.assertNotIn(f'{q}{m["sprite"]}{q}', src)


class Rejected(unittest.TestCase):
    """형이 돌려보낸 실물(2026-12-13 「5번 프레임부터 다리 이상」). 이것이 초록이 되면 문턱이 틀린 것이다."""
    def lint_file(self, name): return wl.lint(name, name, wl.from_sheet(HERE / 'walk-src' / name, (360, 224), 4))[0]

    def test_areum_before(self):
        d = self.lint_file('areum-before.png'); self.assertLessEqual({5, 6, 7}, hit(d, 'W3'), say(d)); self.assertIn('W2', red(d))

    def test_areum_cell8(self):
        d = self.lint_file('areum-cell8.png'); self.assertEqual({5, 6, 7}, hit(d, 'W3'), say(d))


if __name__ == '__main__': unittest.main(verbosity=1)
