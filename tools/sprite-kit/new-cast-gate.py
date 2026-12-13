"""새 감상실 장수의 동작 묶음 검사 (asset-lint L20): 칸 수 · 잘림 · 빈 칸 · 같은 그림 되풀이 · 맞는 칸 · 활 도약.

이름 예외와 손으로 찍은 좌표는 두지 않는다. 옛 판은 아홉 명을 통째로 빼 두었고, 손 좌표는 그림이 바뀔 때마다 거짓 경보를 냈으며,
형이 돌려보낸 아름 걷기를 통과시켰다(12-13). 걷기는 walk-lint.py(L22)가, 쓰러짐은 downed-lint.mjs(L21)가 그림을 직접 본다.
py -3 -X utf8 tools/sprite-kit/new-cast-gate.py public/realm public/realm/omake/new-cast/motions.json
"""
import json
from hashlib import sha256
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ACTIONS = {"idle": 4, "walk": 8, "basicA": 5, "basicB": 5, "guard": 1, "hit": 2, "fall": 8, "skill": (16, 20)}
# 누운 몸 길이 / 선 키. 생성 그림은 누우면 몸통·다리만 길어진다: 옛 여덟 장 1.21~1.35 → bake-fall.py --neck 뒤 1.07~1.14 (12-13)
LIE_MAX = 1.18


def lying(actor, root):
    """머리부터 발끝까지. 몸(가장 큰 덩어리)에서 두께가 절반 넘는 열부터 세어 흩어진 머리카락과 뻗은 팔은 뺀다."""
    def body(f):
        x, y, w, h = f["crop"]
        with Image.open(root / f["source"]) as image:
            m = np.asarray(image.convert("RGBA").crop((x, y, x + w, y + h)))[..., 3] > 128
        lab, n = ndimage.label(m, np.ones((3, 3)))
        return lab == 1 + int(np.argmax(ndimage.sum(m, lab, range(1, n + 1))))
    rows = np.where(body(actor["actions"]["idle"][0]).any(1))[0]
    thick = body(actor["actions"]["fall"][-1]).sum(0)
    return (np.where(thick > 0)[0][-1] - np.where(thick >= .5 * thick.max())[0][0] + 1) / (rows[-1] - rows[0] + 1)


def problems(actor, root):
    out, atlases = [], {}
    if set(actor["actions"]) != set(ACTIONS):
        out.append(f"동작이 모자라거나 남는다 {sorted(set(actor['actions']) ^ set(ACTIONS))}")
    for action, frames in actor["actions"].items():
        want = ACTIONS.get(action)
        if len(frames) not in (want if isinstance(want, tuple) else (want,)):
            out.append(f"{action} 칸 수 {len(frames)} (규칙 {want})")
        seen = {}
        for n, f in enumerate(frames, 1):
            if f["source"] not in atlases:
                with Image.open(root / f["source"]) as image:
                    atlases[f["source"]] = np.asarray(image.convert("RGBA"))
            a = atlases[f["source"]]
            x, y, w, h = f["crop"]
            if min(x, y) < 0 or x + w > a.shape[1] or y + h > a.shape[0]:
                out.append(f"{action} {n}번 칸이 그림 밖을 가리킨다"); continue
            cell = a[y:y + h, x:x + w]
            ink = cell[..., 3] >= 136
            if ink.sum() < 500:
                out.append(f"{action} {n}번 칸이 비었다")
            if ink[0].any() or ink[-1].any() or ink[:, 0].any() or ink[:, -1].any():
                out.append(f"{action} {n}번 그림이 칸 끝에서 잘렸다")
            # 실제로 그려지는 발 높이: 땅에 있는 동작은 바닥선(0) 둘레여야 한다. 땅에 놓인 무기는 조금 아래까지
            if action in ("idle", "walk", "guard", "hit", "fall") and ink.any():
                tops = [q[1] for q in f.get("positions", [])] or [f["rect"][1]]
                low = int(np.where(ink.any(1))[0].max()) + 1
                for top in (min(tops), max(tops)):
                    if not -8 <= top + low <= 18:
                        out.append(f"{action} {n}번 발이 바닥에서 {top + low:+d}px 벗어나 그려진다"); break
            if f["ticks"] < 1:
                out.append(f"{action} {n}번 시간이 0")
            key = sha256(cell.tobytes()).digest()
            if action in ("walk", "fall", "skill") and key in seen:
                out.append(f"{action} {seen[key]}번과 {n}번이 같은 그림")
            seen[key] = n
    # 맞는 칸: 준비 칸이 앞에 있고 거두는 칸이 뒤에 있어야 때린 것으로 보인다 (여러 번 때리는 비기는 여럿)
    for action in ("basicA", "basicB", "skill"):
        frames = actor["actions"].get(action, [])
        marks = [i for i, f in enumerate(frames) if f.get("contact")]
        if not marks or marks[0] < 2 or marks[-1] > len(frames) - 2:
            out.append(f"{action} 맞는 칸이 {[m + 1 for m in marks]} · 앞에 준비 둘, 뒤에 거둠 하나가 있어야 한다")
    if not out and (long := lying(actor, root)) > LIE_MAX:
        out.append(f"쓰러지면 몸이 길어진다: 누운 길이가 선 키의 {long:.2f}배 (기준 {LIE_MAX})")
    if actor["kit"] == "bow" and "skill" in actor["actions"]:
        s = actor["actions"]["skill"]
        if any(f.get("contact") and f["rect"][1] != s[0]["rect"][1] for f in s):
            out.append("활을 놓는 칸에서 두 발이 땅에 없다")
    return out


root, manifest = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_bytes())
report = {"pass": 0, "fails": []}
for actor in manifest:
    bad = problems(actor, root)
    if bad: report["fails"].append({"id": actor["sprite"], "msg": f"{actor['sprite']} · " + " / ".join(bad)})
    else: report["pass"] += 1
print(json.dumps(report, ensure_ascii=True))
raise SystemExit(bool(report["fails"]))
