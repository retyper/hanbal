"""Validate registered art and the traced gait before admitting a new cast to the gallery."""
from __future__ import annotations

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

ACTIONS = {"idle": 4, "walk": 8, "basicA": 5, "basicB": 5,
           "guard": 1, "hit": 2, "fall": 8, "skill": 16}
PHASE = ("contact", "load", "pass", "push") * 2
# These gallery sets predate the trace contract. Every later addition requires a trace.
LEGACY = frozenset(("hwalmi", "irang", "hojin", "onjo", "gureum", "halla", "bira", "oi", "goeun"))
PRE_PROGRESSION = LEGACY | {"danbi", "areum", "mari", "byeol"}
REAR_FALL_REQUIRED = {"byeol", "noeul"}


def fail(message):
    raise ValueError(message)


def read_cels(actor, root):
    atlases = {}
    cels = {}
    if set(actor["actions"]) != set(ACTIONS):
        fail(f"{actor['sprite']}: required actions differ")
    for action, count in ACTIONS.items():
        frames = actor["actions"][action]
        if len(frames) != count:
            fail(f"{actor['sprite']} {action}: expected {count} frames")
        seen = set()
        for index, frame in enumerate(frames):
            source = frame["source"]
            if source not in atlases:
                with Image.open(root / source) as image:
                    atlases[source] = image.convert("RGBA")
            atlas = atlases[source]
            x, y, width, height = frame["crop"]
            if min(x, y) < 0 or (width, height) != (360, 224) or x + width > atlas.width or y + height > atlas.height:
                fail(f"{actor['sprite']} {action} {index + 1}: crop outside atlas")
            image = atlas.crop((x, y, x + width, y + height))
            alpha = np.asarray(image)[:, :, 3] >= 136
            if alpha.sum() < 500 or (alpha[0].any() or alpha[-1].any() or alpha[:, 0].any() or alpha[:, -1].any()):
                fail(f"{actor['sprite']} {action} {index + 1}: empty or clipped cell")
            if frame["ticks"] < 1:
                fail(f"{actor['sprite']} {action} {index + 1}: invalid frame duration")
            digest = sha256(image.tobytes()).digest()
            if action in ("walk", "fall", "skill") and digest in seen:
                fail(f"{actor['sprite']} {action} {index + 1}: repeated exact drawing")
            seen.add(digest)
            cels[action, index] = alpha
            if action == "fall":
                cels["fall-digest", index] = digest.hex()
            if action == "walk":
                paint = np.asarray(image)[94:140, 108:149]
                luma = paint[:, :, :3] @ np.array([.2126, .7152, .0722])
                samples = luma[paint[:, :, 3] > 165]
                if samples.size < 150:
                    fail(f"{actor['sprite']} walk {index + 1}: upper body falls outside the common position")
                cels["style", index] = (float(np.median(samples)), int(alpha[90:140, 102:162].sum()))
                cels["paint", index] = np.asarray(image)
    return cels


def point_near_ink(mask, point, radius):
    x, y = point
    if not (0 <= x < mask.shape[1] and 0 <= y < mask.shape[0]):
        return False
    return bool(mask[max(0, y-radius):y+radius+1, max(0, x-radius):x+radius+1].any())


def traced_arm_chain(actor, index, arm, mask):
    for a, b in zip(arm, arm[1:]):
        if not all(point_near_ink(mask, [round(a[k] + t * (b[k] - a[k])) for k in (0, 1)], 3)
                   for t in (0, .25, .5, .75, 1)):
            fail(f"{actor} walk {index + 1}: marked arm chain leaves the painted silhouette")


def held_weapon(actor, index, info, mask):
    right, left = info["rightArm"], info["leftArm"]
    traced_arm_chain(actor, index, right, mask)
    traced_arm_chain(actor, index, left, mask)
    start, end = (np.asarray(p) for p in info["shaft"])
    shaft = end - start
    length = np.linalg.norm(shaft)
    if length < 24 or not all(point_near_ink(mask, p, 3) for p in info["shaft"]):
        fail(f"{actor} walk {index + 1}: weapon mark is outside the painted weapon")

    def grip_distance(point):
        offset = np.asarray(point) - start
        along = np.clip(np.dot(offset, shaft) / length**2, 0, 1)
        return np.linalg.norm(offset - shaft * along)

    holding = (right, left) if actor == "mari" else (right,)
    if any(grip_distance(arm[-1]) > 6 for arm in holding):
        fail(f"{actor} walk {index + 1}: walking grip breaks contact with the shaft")
    if actor == "byeol" and np.linalg.norm(np.subtract(right[-1], left[-1])) < 15:
        fail(f"{actor} walk {index + 1}: free hand merges with the sword grip")
    if actor == "mari" and np.linalg.norm(np.subtract(right[-1], left[-1])) < 13:
        fail(f"{actor} walk {index + 1}: the spear hands merge into one grip")


def arm_carry(actor, index, info, mask):
    right = info["rightArm"]
    left = info["leftArm"]
    for arm in (right, left):
        traced_arm_chain(actor, index, arm, mask)
    if left[2][1] < right[2][1] + 17:
        fail(f"{actor} walk {index + 1}: free left hand reaches the hammer instead of hanging below the shoulder")
    if right[1][1] < right[0][1] + 8 or right[2][1] > right[1][1] - 7:
        fail(f"{actor} walk {index + 1}: hammer arm lacks the shoulder-to-elbow-to-grip bend")
    if left[1][1] < left[0][1] + 7 or left[2][1] < left[1][1] + 5:
        fail(f"{actor} walk {index + 1}: free left arm does not hang through elbow and wrist")


def hand_behind_leg(actor, index, samples, paint):
    for x, y, expected in samples:
        pixel = paint[y, x].astype(int)
        if pixel[3] < 235 or np.abs(pixel[:3] - expected).max() > 8:
            fail(f"{actor} walk {index + 1}: far hand covers painted foreground clothing or thigh at ({x}, {y})")


def pant_fabric(actor, index, points, paint):
    for x, y in points:
        patch = paint[y-2:y+3, x-2:x+3].reshape(-1, 4)
        pixels = patch[patch[:, 3] >= 180, :3]
        if len(pixels) < 9:
            fail(f"{actor} walk {index + 1}: trouser sample lies outside the painted leg")
        color = np.median(pixels, axis=0)
        luma = float(color @ np.array([.2126, .7152, .0722]))
        if luma > 113 or color[2] - color[0] > 5:
            fail(f"{actor} walk {index + 1}: trousers drifted to light gray or blue ({luma:.1f})")


def gait(actor, trace, cels):
    if len(trace) != 8:
        fail(f"{actor}: trace all eight walk cels")
    support = []
    head = []
    walks = []
    for index, (phase, info) in enumerate(zip(PHASE, trace)):
        if info["phase"] != phase:
            fail(f"{actor} walk {index + 1}: wrong phase")
        near, far, crown = info["near"], info["far"], info["crown"]
        if near == far:
            fail(f"{actor} walk {index + 1}: the two feet are marked in the same position")
        cell = cels["walk", index]
        for point in (near, far, crown):
            if not point_near_ink(cell, point, 4):
                fail(f"{actor} walk {index + 1}: mark lies outside painted silhouette")
        if actor == "areum":
            arm_carry(actor, index, info, cell)
            if index in (3, 4, 5):
                hand_behind_leg(actor, index, info["handOcclusion"], cels["paint", index])

        if actor == "danbi":
            pant_fabric(actor, index, info["trousers"], cels["paint", index])
        if actor in ("mari", "byeol"):
            held_weapon(actor, index, info, cell)
        stance = near if index < 4 else far
        swing = far if index < 4 else near
        support.append(stance[1])
        head.append(crown)
        walks.append([near, far])
        if phase == "contact" and stance[0] <= swing[0] + 9:
            fail(f"{actor} walk {index + 1}: wrong leg leads at contact")
        if phase == "push":
            hip, knee = info["swingHip"], info["swingKnee"]
            if not all(point_near_ink(cell, point, 4) for point in (hip, knee)):
                fail(f"{actor} walk {index + 1}: swing joint lies outside the painted figure")
            if knee[0] - hip[0] < 8 or knee[1] - hip[1] < 9:
                fail(f"{actor} walk {index + 1}: swinging thigh rises into an exaggerated high step")

    if max(support) - min(support) > 7 or sum(y >= 201 for y in support) < 6:
        fail(f"{actor} walk: support height jitters or loses the floor")
    if max(x for x, _ in head) - min(x for x, _ in head) > 11 or max(y for _, y in head) - min(y for _, y in head) > 13:
        fail(f"{actor} walk: head jumps within the cycle")
    last, first = np.array(walks[-1]), np.array(walks[0])
    if np.linalg.norm(last - first, axis=1).max() > 57:
        fail(f"{actor} walk: discontinuity between frames 8 and 1")
    result = {"supportY": support, "crown": head, "nearLead": walks[0], "farLead": walks[4]}
    if ("style", 0) in cels:
        halves = [np.median([cels["style", i] for i in range(start, start + 4)], axis=0) for start in (0, 4)]
        luma_change = abs(halves[1][0] - halves[0][0])
        area_change = abs(halves[1][1] / halves[0][1] - 1)
        if luma_change > 8 or area_change > .12:
            fail(f"{actor} walk: upper body changes across stride halves (luma {luma_change:.1f}, footprint {area_change:.1%})")
        result.update(lumaChange=round(luma_change, 2), footprintChange=round(float(area_change), 4))
    return result


def walk_progression(actor, trace, cels):
    feet = {side: np.array([row[side] for row in trace]) for side in ("near", "far")}
    for side, poses in feet.items():
        lengths = np.linalg.norm(np.roll(poses, -1, axis=0) - poses, axis=1)
        if np.max(lengths) > 34:
            index = int(np.argmax(lengths))
            fail(f"{actor} walk {index + 1}->{(index + 1) % 8 + 1}: {side} foot jumps {lengths[index]:.1f}px")
    for index, row in enumerate(trace):
        mask = cels["walk", index]
        pelvis = row["pelvis"]
        for side in feet:
            hip, knee = row[side + "Hip"], row[side + "Knee"]
            if not all(point_near_ink(mask, point, 3) for point in (pelvis, hip, knee, row[side])):
                fail(f"{actor} walk {index + 1}: {side} leg is outside the painted figure")
            if np.linalg.norm(np.subtract(pelvis, hip)) > 14 or knee[1] - hip[1] < 9:
                fail(f"{actor} walk {index + 1}: {side} thigh does not connect down from its hip")

def action_timing(actor):
    actions = actor["actions"]
    for action, contact in {"basicA": 2, "basicB": 2, "skill": 11}.items():
        marks = [i for i, frame in enumerate(actions[action]) if frame.get("contact")]
        if marks != [contact]:
            fail(f"{actor['sprite']} {action}: wrong contact cel {marks}")
    if actor["kit"] == "bow":
        sequence = actions["skill"]
        floor = sequence[0]["rect"][1]
        lifted = [floor - frame["rect"][1] for frame in sequence]
        if max(lifted[2:7]) < 24 or min(lifted[3:6]) < 17:
            fail(f"{actor['sprite']} skill: no airborne rotation window")
        if any(lifted[8:12]) or lifted[6] <= 0:
            fail(f"{actor['sprite']} skill: arrow release needs a planted landing")


def rear_fall(actor, review, cels):
    if [entry.get("cel") for entry in review] != [4, 5, 6, 7, 8]:
        fail(f"{actor} fall: frames 4-8 need an artwork-linked rear-fall review")
    for entry in review:
        cel = entry["cel"]
        index = cel - 1
        if entry.get("sha256") != cels["fall-digest", index]:
            fail(f"{actor} fall {cel}: artwork differs from the reviewed rear-fall frame")
        if cel < 6:
            continue
        mask = cels["fall", index]
        head, nape, back, hips = (entry[key] for key in ("head", "nape", "back", "hips"))
        if not head[0] < nape[0] < back[0] < hips[0] or abs(head[1] - nape[1]) > 15:
            fail(f"{actor} fall {cel}: head and nape break the line of the back")
        for a, b in zip((head, nape, back), (nape, back, hips)):
            for fraction in (0, .25, .5, .75, 1):
                point = [round(start + (end - start) * fraction) for start, end in zip(a, b)]
                if not point_near_ink(mask, point, 2):
                    fail(f"{actor} fall {cel}: neck or torso landmarks leave the painted silhouette")
        if cel == 8:
            contact = entry["skullContact"]
            floor = np.where(mask)[0].max()
            if (abs(contact[0] - head[0]) > 13 or contact[1] <= head[1] or
                    floor - contact[1] > 7 or not point_near_ink(mask, contact, 2)):
                fail(f"{actor} fall 8: skull does not settle at the ground line")


def validate(root, manifest, traces):
    result = {}
    for actor in manifest:
        sprite = actor["sprite"]
        cels = read_cels(actor, root)
        action_timing(actor)
        result[sprite] = gait(sprite, traces[sprite], cels)
        if sprite not in PRE_PROGRESSION:
            walk_progression(sprite, traces[sprite], cels)
        if sprite in REAR_FALL_REQUIRED or sprite in traces.get("rearFall", {}):
            rear_fall(sprite, traces.get("rearFall", {}).get(sprite, []), cels)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("realm", type=Path)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("traces", type=Path)
    parser.add_argument("--published", action="store_true")
    args = parser.parse_args()
    if args.published:
        report = {"pass": 0, "fails": []}
        manifest = json.loads(args.manifest.read_bytes())
        traces = json.loads(args.traces.read_bytes())
        for actor in manifest:
            key = actor["sprite"]
            if key in LEGACY:
                continue
            try:
                validate(args.realm, [actor], traces)
                report["pass"] += 1
            except (ValueError, OSError, KeyError) as error:
                report["fails"].append({"id": key, "msg": str(error)})
        print(json.dumps(report, ensure_ascii=True))
        return bool(report["fails"])
    try:
        report = validate(args.realm, json.loads(args.manifest.read_bytes()), json.loads(args.traces.read_bytes()))
    except (ValueError, OSError, KeyError) as error:
        print(error, file=sys.stderr)
        return 1
    print(json.dumps(report, ensure_ascii=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
