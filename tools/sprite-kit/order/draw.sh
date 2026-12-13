#!/bin/sh
# 주문서를 Codex 에 한꺼번에 시킨다(늘 새 대화). 쓰기: sh tools/sprite-kit/order/draw.sh <폴더> 장수...
export CODEX_HOME='D:\.codex'; O="$1"; shift
BIN=${CODEX_EXE:-"/c/Users/my/AppData/Local/OpenAI/Codex/bin/79f2a96ec42073e9/codex.exe"}
for n in "$@"; do
  ( cd "$O/$n" && mkdir -p out && "$BIN" exec -C "$O/$n" --skip-git-repo-check -s workspace-write --add-dir 'D:\.codex\generated_images' -o run.md - < 주문.md > run.log 2> run.err; echo "$n 종료 $?"; ls out ) &
done; wait
