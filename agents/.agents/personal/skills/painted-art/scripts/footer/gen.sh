#!/bin/bash
# usage: gen.sh outname scenename refimage
set -euo pipefail
prompts=$(cd "$(dirname "$0")/../../prompts/footer" && pwd)
mkdir -p raw logs
name=$1; scene=$2; ref=$3
out="$PWD/raw/$name.png"
st=$(cat "$prompts/scene-$scene.txt")
p=$(cat "$prompts/footer-common.txt")
p=${p//SCENE_TEXT/"$st"}
p=${p//OUTPUT_PATH/"$out"}
test -s "$ref"
codex exec --skip-git-repo-check -s workspace-write -i "$ref" -C "$PWD" "$p" > "logs/$name.log" 2>&1 < /dev/null
test -s "$out"
printf '%s\n' "$out"
