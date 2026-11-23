# chroma.py in.png out.png : key a flat chroma-green background (connected to the bottom edge)
# to soft alpha, unmix the green from edge pixels and despill.
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
H, W, _ = im.shape
R, G, B = im[..., 0], im[..., 1], im[..., 2]
d = G - np.maximum(R, B)                      # greenness

strong = d > 60
key = np.median(im[strong][-20000:], axis=0)  # the flat key colour, sampled low in the image
kd = key[1] - max(key[0], key[2])
lo, hi = 0.12 * kd, 0.7 * kd
print("key", key.round(), "kd", round(float(kd)))

# Region: greenish pixels connected to strong green on the bottom rows (so terraces stay put).
greenish = d > lo
reg = np.zeros_like(greenish)
reg[-3:] = strong[-3:]
for _ in range(4000):
    grown = reg.copy()
    grown[1:] |= reg[:-1]; grown[:-1] |= reg[1:]; grown[:, 1:] |= reg[:, :-1]; grown[:, :-1] |= reg[:, 1:]
    grown &= greenish
    if (grown == reg).all():
        break
    reg = grown
# Seed islands too: strong green anywhere in the lower 45% (enclosed gaps between lobes).
low = np.zeros_like(strong); low[int(H * 0.55):] = True
reg |= strong & low

alpha = 1 - np.clip((d - lo) / (hi - lo), 0, 1)
a = np.where(reg, alpha, 1.0)
# Edge band: pixels next to the region also get unmixed and despilled.
band = reg.copy()
for _ in range(3):
    band[1:] |= band[:-1].copy(); band[:-1] |= band[1:].copy(); band[:, 1:] |= band[:, :-1].copy(); band[:, :-1] |= band[:, 1:].copy()
band_a = np.where(band & ~reg, np.clip(1 - np.clip((d - lo) / (hi - lo), 0, 1), 0, 1), a)
a = np.minimum(a, band_a)

# Soften the cut a touch so brush edges fall off instead of stepping.
a_img = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
a = np.asarray(a_img).astype(np.float32) / 255
a[~band] = 1.0

safe = np.maximum(a, 0.05)[..., None]
un = (im - (1 - safe) * key) / safe
out = np.where(band[..., None], un, im)
out = np.clip(out, 0, 255)
# Despill in the band: green may not exceed the larger of red and blue.
o = out
spill = band
o[..., 1] = np.where(spill, np.minimum(o[..., 1], np.maximum(o[..., 0], o[..., 2]) + 4), o[..., 1])
rgba = np.dstack([o, a * 255]).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(dst)
print("transparent px", int((a < 0.02).sum()), "partial", int(((a > 0.02) & (a < 0.98)).sum()))
