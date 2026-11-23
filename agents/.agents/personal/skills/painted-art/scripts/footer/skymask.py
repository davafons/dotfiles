# skymask.py ref.png out_mask.png [threshold] : alpha that removes the sky (0) and keeps the land
# (255). Sky is every pixel at least `threshold` of the top sky's lightness that is connected to
# the top edge, so gaps between branches go too. The edge is pulled 1.5px into the land (no sky
# fringe), feathered, with a faint haze on the farthest ridge.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ref, out = sys.argv[1], sys.argv[2]
thr = float(sys.argv[3]) if len(sys.argv) > 3 else 0.93
img = np.asarray(Image.open(ref).convert("RGB"), dtype=np.float32)
h, w, _ = img.shape
gray = ndi.gaussian_filter(img.mean(-1), 1.5)
sky_tone = np.median(gray[: int(h * 0.1)])
cand = gray > sky_tone * thr
cand[int(h * 0.62):] = False
lab, _ = ndi.label(cand)
sky = np.isin(lab, np.unique(lab[0][lab[0] > 0]))
sky = ndi.binary_opening(sky, iterations=1)
land = ~sky
land = ndi.binary_opening(land, iterations=1) | ndi.binary_fill_holes(land) & land
# signed distance: positive inside the land
d = ndi.distance_transform_edt(land) - ndi.distance_transform_edt(~land) - 1.5
alpha = np.clip(d / 2.5, 0, 1) * (1 - 0.25 * np.exp(-np.clip(d, 0, None) / 28.0))
alpha = ndi.gaussian_filter(alpha, 0.8)
Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)).save(out)
print("sky tone", round(float(sky_tone)), "sky fraction", round(float(sky.mean()), 3))
