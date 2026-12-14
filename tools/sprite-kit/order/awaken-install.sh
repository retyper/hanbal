#!/bin/sh
# 다 구운 각성 장수를 게임에 넣는다: 감상실 자료 → 결 맞추기 → 전투 띠와 각성 표 → 대시 → 무기 궤적. 먼저 src/duel/cast-roster.ts 의 awakened 에 이름을 적는다
#   sh tools/sprite-kit/order/awaken-install.sh <구운 폴더> aw1-이름...
set -e
L="$1"; shift; P="py -3 -X utf8"; O=tools/sprite-kit/order
$P $O/register.py "$L" "$@"
$P $O/harmonize.py "$@"
$P $O/settle.py "$@"
$P $O/to-battle.py "$@"
for n in "$@"; do cp "$L/$n/fit/dash.png" "public/realm/anim-px/dash/gen-$n.png"; done
node tools/sprite-kit/headgear.mjs
node tools/sprite-kit/dash-install.mjs | tail -1
node tools/measure-weapon-lines.mjs | grep "각성" || true
for t in bake-omake-motions bake-duel-effect-landmarks bake-weapon-trails; do node --experimental-strip-types tools/$t.ts; done
