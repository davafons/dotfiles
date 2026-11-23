# phonecrop.py master.png out.png : art-directed 3:4 phone crop of the right side (temple and pines),
# padded with transparent rows on top so the temple lands just under the example chips, with the
# sky's top edge faded into that padding.
import sys
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]
im = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32)
H, W = im.shape[:2]               # 1000 x 1536
T = -216                          # crop top (negative: transparent padding)
h = H - T                         # 1216
w = int(round(h * 0.75))          # 912
x0 = W - w
crop = np.zeros((h, w, 4), np.float32)
crop[-T:] = im[:, x0:]
ramp = 150                        # rows over which the sky fades in
fade = np.clip((np.arange(h) - (-T)) / ramp, 0, 1)
fade = fade * fade * (3 - 2 * fade)
crop[..., 3] *= fade[:, None]
out = Image.fromarray(crop.astype(np.uint8), "RGBA").resize((1200, 1600), Image.LANCZOS)
out.save(dst)
print("crop x", x0, "w", w, "h", h)
