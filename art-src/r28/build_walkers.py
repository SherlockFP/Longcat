# the eight board cats out for a walk: the painted walker (town_walk_orange) recoloured, wearing each colour's own board head
import os, sys, colorsys
import numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets')
HUE = {'orange': None, 'blue': (.575, .75, 1.0), 'pink': (.95, .62, 1.08), 'green': (.28, .72, .92), 'purple': (.755, .62, .92), 'mint': (.46, .55, 1.0), 'yellow': (.135, .85, 1.12), 'red': (.99, .88, .88)}
base = Image.open(f'{A}/town/town_walk_orange.webp').convert('RGBA')
W, H = base.size
a = np.asarray(base, np.float32) / 255
mx, mn = a[..., :3].max(-1), a[..., :3].min(-1)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-4), 0)
fur = np.clip((sat - .28) / .2, 0, 1)[..., None]  # cream paws, tail tip and the outline keep their colour
for name, t in HUE.items():
    im = a.copy()
    if t:
        h, s, v = t
        lum = np.clip(mx * v, 0, 1)
        S = np.clip(sat * s * 1.05, 0, 1)
        i = int(h * 6) % 6; f = h * 6 - int(h * 6)
        p, q, r = lum * (1 - S), lum * (1 - S * f), lum * (1 - S * (1 - f))
        rgb = [(lum, r, p), (q, lum, p), (p, lum, r), (p, q, lum), (r, p, lum), (lum, p, q)][i]
        im[..., :3] = im[..., :3] * (1 - fur) + np.stack(rgb, -1) * fur
    out = Image.new('RGBA', (W, H + 10))
    out.paste(Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA'), (0, 10))
    # erase the walker's own head above the chest, then seat the board head there
    hd = Image.open(f'{A}/r7/cat_head_{name}_happy.webp').convert('RGBA')
    k = 124 / hd.width
    hd = hd.resize((124, round(hd.height * k)), Image.LANCZOS)
    o = np.asarray(out).copy(); yy, xx = np.mgrid[0:H + 10, 0:W]
    o[((xx > 84) & (yy < 96)) | ((xx > 172) & (yy < 116))] = 0
    out = Image.fromarray(o); out.alpha_composite(hd, (W - 124, 0))
    out.save(f'{A}/r28/walk_{name}.webp', quality=84, method=6)
print(sum(os.path.getsize(f'{A}/r28/{f}') for f in os.listdir(f'{A}/r28')) // 1024, 'KB')
