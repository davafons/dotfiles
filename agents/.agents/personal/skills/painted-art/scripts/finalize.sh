#!/bin/bash
# finalize.sh keyed.png name height : crop to a common height, export 2400 AVIF/WebP and a 1200w phone crop
set -euo pipefail
k=$1; n=$2; h=$3
mkdir -p out
magick "$k" -crop "1536x${h}+0+0" +repage "out/$n-final.png"
bash "$(dirname "$0")/export.sh" "out/$n-final.png" "$n"
# Phone crop: the left 58% (terraces, hills and the deepest lobes), full height, 1200 wide.
magick "out/$n-final.png" -crop "891x${h}+0+0" +repage -filter Lanczos -resize 1200x "tmp-$n-p.png"
for q in 70 62 54 46; do cwebp -quiet -q $q -alpha_q 85 -m 6 -sharp_yuv "tmp-$n-p.png" -o "out/$n-phone.webp"; if [ "$(wc -c < "out/$n-phone.webp")" -lt 200000 ]; then break; fi; done
avifenc -q 55 --qalpha 85 -s 4 -j 8 "tmp-$n-p.png" "out/$n-phone.avif" >/dev/null
rm "tmp-$n-p.png"
printf "%s phone webp %d avif %d\n" $n $(wc -c < "out/$n-phone.webp") $(wc -c < "out/$n-phone.avif")
