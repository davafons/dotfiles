#!/bin/bash
# export.sh src.png outname : 2400w AVIF + WebP under ~250 KB, plus a 1200w WebP for phones
set -euo pipefail
src=$1; name=$2
mkdir -p out
magick "$src" -filter Lanczos -resize 2400x "tmp-$name.png"
for q in 80 72 64 56 48 40 32; do
  cwebp -quiet -q $q -alpha_q 80 -m 6 -sharp_yuv "tmp-$name.png" -o "out/$name.webp"
  if [ "$(wc -c < "out/$name.webp")" -lt 250000 ]; then break; fi
done
for aq in 60 52 45 38 30 24; do
  avifenc -q "$aq" --qalpha 80 -s 4 -j 8 "tmp-$name.png" "out/$name.avif" >/dev/null
  if [ "$(wc -c < "out/$name.avif")" -lt 230000 ]; then break; fi
done
magick "tmp-$name.png" -resize 1200x "tmp-$name-s.png"
cwebp -quiet -q 70 -alpha_q 80 -m 6 "tmp-$name-s.png" -o "out/$name-1200.webp"
rm "tmp-$name.png" "tmp-$name-s.png"
printf "%-16s webp %6d (q%s)  avif %6d (q%s)  webp1200 %6d\n" $name $(wc -c < "out/$name.webp") $q $(wc -c < "out/$name.avif") $aq $(wc -c < "out/$name-1200.webp")
