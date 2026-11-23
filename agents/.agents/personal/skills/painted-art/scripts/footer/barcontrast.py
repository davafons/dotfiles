import sys, numpy as np
from PIL import Image
def lin(c): c = c / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lum(rgb): l = lin(rgb); return 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]
ink = np.array([float(x) for x in sys.argv[1].split(",")])  # sRGB 0-255
alpha = float(sys.argv[2])
for f in sys.argv[3:]:
    im = np.asarray(Image.open(f).convert("RGB"), dtype=np.float64)
    h, w, _ = im.shape
    strip = im[int(h * 0.925):int(h * 0.985), int(w * 0.05):int(w * 0.95)]
    over = alpha * ink + (1 - alpha) * strip       # the ink as composited on each pixel
    li, lb = lum(over), lum(strip)
    ratio = (li + 0.05) / (lb + 0.05)
    print(f.split("/")[-1], "p5 contrast %.2f" % np.percentile(ratio, 5), "min %.2f" % ratio.min(), "median %.2f" % np.median(ratio))
