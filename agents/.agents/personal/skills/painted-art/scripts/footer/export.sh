#!/bin/bash
# export.sh src.png outname outdir : 2400w AVIF + WebP under budget
set -euo pipefail
src=$1; name=$2; out=$3
t="tmp-$name.png"
mkdir -p "$out"
magick "$src" -filter Lanczos -resize 2400x "$t"
for q in 80 72 64 56 48 40 32; do
  cwebp -quiet -q $q -alpha_q 85 -m 6 -sharp_yuv "$t" -o "$out/$name.webp"
  if [ "$(wc -c < "$out/$name.webp")" -lt 250000 ]; then break; fi
done
for aq in 60 52 45 38 30 24; do
  avifenc -q $aq --qalpha 80 -s 4 -j 8 "$t" "$out/$name.avif" >/dev/null
  if [ "$(wc -c < "$out/$name.avif")" -lt 200000 ]; then break; fi
done
rm "$t"
printf "%-20s webp %6d (q%s)  avif %6d (q%s)\n" $name $(wc -c < "$out/$name.webp") $q $(wc -c < "$out/$name.avif") $aq
