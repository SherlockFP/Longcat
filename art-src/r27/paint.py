# R27 map lane: painting helpers for build_map.py. Everything is composed from the game's own painted sprites
# (public/assets/r7, public/assets/town); only ground, water and stone are painted here, in numpy.
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
A = os.path.join(ROOT, 'public', 'assets')
S = 2  # px per design unit


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def noise(h, w, sig, rng, sx=None):
    n = ndi.gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), (sig, sx or sig), mode='wrap')
    return n / (n.std() + 1e-6)


def fast_noise(h, w, sig, rng, sx=None):
    k = max(1, int(min(sig, sx or sig) / 4))
    n = noise(h // k + 2, w // k + 2, sig / k, rng, (sx or sig) / k)
    return ndi.zoom(n, k, order=1)[:h, :w] if k > 1 else n[:h, :w]


# ---- sprites (float RGBA, straight alpha, trimmed) ----
_c = {}


def trim(a):
    ys, xs = np.where(a[..., 3] > .06)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def load(name):
    if name not in _c:
        d = 'town' if name.startswith('town_') else 'r7'
        a = np.asarray(Image.open(os.path.join(A, d, name + '.webp')).convert('RGBA'), np.float32) / 255
        _c[name] = trim(a) if (a[..., 3] < .5).any() else a
    return _c[name]


def crop(a, l=0, t=0, r=1, b=1, feather=0):
    h, w = a.shape[:2]
    o = a[int(t * h):int(b * h), int(l * w):int(r * w)].copy()
    if feather:  # a soft wavy lower edge, so a cut plant grows out of the ground
        hh, ww = o.shape[:2]
        x = np.arange(ww) / ww
        cut = hh * (1 - feather * (.35 + .65 * np.abs(np.sin(x * 19) * .5 + np.sin(x * 43 + 1) * .5)))
        o[..., 3] *= 1 - sm(cut - 5, cut + 3, np.arange(hh)[:, None])
    return trim(o)


def size(a, w):
    im = Image.fromarray((np.clip(np.dstack([a[..., :3] * a[..., 3:], a[..., 3]]), 0, 1) * 255).astype(np.uint8), 'RGBA')
    h = max(1, round(a.shape[0] * w / a.shape[1]))
    big = w > a.shape[1]
    r = np.asarray(im.resize((max(1, round(w)), h), Image.BICUBIC if big else Image.LANCZOS), np.float32) / 255
    al = r[..., 3:]
    return np.dstack([np.where(al > 0, r[..., :3] / np.maximum(al, 1e-3), 0).clip(0, 1), al])


def hsv(c):
    mx, mn = c.max(-1), c.min(-1)
    d = mx - mn + 1e-6
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, d / (mx + 1e-6), mx


def unhsv(h, s, v):
    f = lambda n: v - v * s * np.clip(np.minimum((n + h / 60) % 6, 4 - (n + h / 60) % 6), 0, 1)
    return np.dstack([f(5), f(3), f(1)])


def leaves(a, hue, sat=1., val=1., jit=0.):  # recolour the green parts only
    h, s, v = hsv(a[..., :3])
    m = sm(48, 62, h) * (1 - sm(150, 180, h)) * sm(.12, .25, s)
    hh = hue + (h - 85) * .35 + jit * (v - .5)
    c = unhsv(hh % 360, np.clip(s * sat, 0, 1), np.clip(v * val, 0, 1))
    return np.dstack([lerp(a[..., :3], c, m[..., None]), a[..., 3]])


def tint(a, dh=0, sat=1., val=1.):  # shift every hue (house paint, yarn, cushions)
    h, s, v = hsv(a[..., :3])
    return np.dstack([unhsv((h + dh) % 360, np.clip(s * sat, 0, 1), np.clip(v * val, 0, 1)), a[..., 3]])


def walls(a, col, k=.92):  # repaint the coloured wall of a facade, keep the wood, windows and plants
    h, s, v = hsv(a[..., :3])
    H, W = a.shape[:2]
    yy = np.arange(H)[:, None] / H
    b = np.median(a[int(H * .28):int(H * .32), int(W * .47):int(W * .53), :3].reshape(-1, 3), axis=0)  # the wall between the upper windows
    d = np.abs(a[..., :3] / (a[..., :3].sum(-1, keepdims=True) + .02) - b / b.sum()).sum(-1)
    m = (1 - sm(.06, .15, d)) * sm(.22, .26, yy)
    lum = v / (b.max() + 1e-3)
    return np.dstack([lerp(a[..., :3], np.clip(col * lum[..., None], 0, 1), (m * k)[..., None]), a[..., 3]])


def snow(a, depth=.05, k=1.):  # snow settles on every edge that faces up, and dusts what the light hits
    al = a[..., 3]
    H, W = al.shape
    n = max(3, int(depth * max(H, W)))
    up = np.zeros_like(al)
    up[n:] = al[:-n]
    lip = np.clip(al - up, 0, 1)
    lip = sm(.25, .7, ndi.gaussian_filter(lip, n * .22)) * al
    v = a[..., :3].max(-1)
    dust = sm(.55, .95, v) * .22 * al
    shade = 1 - .16 * sm(0, 1, ndi.gaussian_filter(1 - lip, n * .3))
    c = np.dstack([shade * .97, shade * .985, np.minimum(1, shade * 1.03)])
    m = np.clip(np.maximum(lip, dust) * k, 0, 1)[..., None]
    return np.dstack([lerp(a[..., :3], c, m), al])


def flip(a):
    return a[:, ::-1]


def stack(parts):  # [(sprite, cx, foot, w)] in unit coords -> one sprite
    W = 600
    c = np.zeros((900, W, 4), np.float32)
    for a, cx, ft, w in parts:
        over(c, size(a, w), cx - w / 2, ft)
    return trim(c)


def over(dst, a, x, foot, op=1.):  # straight-alpha over; dst RGBA or RGB
    h, w = a.shape[:2]
    x, y = int(round(x)), int(round(foot - h))
    H, W = dst.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    s = a[y0 - y:y1 - y, x0 - x:x1 - x]
    al = s[..., 3:] * op
    d = dst[y0:y1, x0:x1]
    if dst.shape[2] == 4:
        oa = al + d[..., 3:] * (1 - al)
        d[..., :3] = (s[..., :3] * al + d[..., :3] * d[..., 3:] * (1 - al)) / np.maximum(oa, 1e-4)
        d[..., 3:] = oa
    else:
        d[...] = s[..., :3] * al + d * (1 - al)


def cast(H, W, items):  # soft cast shadow (light from the upper right) + a tight contact shadow, for [(sprite, x, foot)]
    far, near = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    for a, x, ft in items:
        h, w = a.shape[:2]
        al = Image.fromarray((a[..., 3] * 255).astype(np.uint8))
        sh = max(4, int(h * .30))
        skew = .55 * h / w if h > w else .45
        ww = int(w + sh * skew * 1.6)
        q = al.resize((w, sh), Image.BILINEAR).transform((ww, sh), Image.AFFINE, (1, -(ww - w) / sh, 0, 0, 1, 0), Image.BILINEAR)
        stamp(far, np.asarray(q, np.float32) / 255 * (np.linspace(.35, 1, sh)[:, None]), x - (ww - w), ft - sh + 3)
        ch = max(6, int(min(w * .16, 34)))
        foot = a[-max(2, h // 9):, :, 3].max(0)
        yy = np.linspace(-1, 1, ch)[:, None]
        stamp(near, foot[None] * np.sqrt(np.clip(1 - yy * yy, 0, 1)), x - 4, ft - ch * .66)
    return ndi.gaussian_filter(far, 4.5) * .46, ndi.gaussian_filter(near, 3) * .5


def stamp(dst, m, x, y):
    x, y = int(x), int(y)
    h, w = m.shape
    H, W = dst.shape
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 < x1 and y0 < y1:
        dst[y0:y1, x0:x1] = np.maximum(dst[y0:y1, x0:x1], m[y0 - y:y1 - y, x0 - x:x1 - x])


# ---- the road ----
def catmull(pts, n=60):  # same curve as hub.js roadPath
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        c1, c2 = p1 + (p2 - p0) / 6, p2 - (p3 - p1) / 6
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append((1 - t) ** 3 * p1 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t * t * c2 + t ** 3 * p2)
    return np.vstack(out + [pts[-1:]])


def road_field(H, W, line):  # per pixel: arc length s and signed distance d to the centre line
    seg = np.diff(line, axis=0)
    ln = np.concatenate([[0], np.cumsum(np.hypot(seg[:, 0], seg[:, 1]))])
    yy, xx = np.mgrid[0:H, 0:W]
    dist, idx = cKDTree(line).query(np.stack([xx.ravel(), yy.ravel()], 1), workers=2)
    idx = np.minimum(idx, len(seg) - 1)
    t = seg[idx] / np.maximum(1e-3, np.hypot(seg[idx, 0], seg[idx, 1]))[:, None]
    dx, dy = xx.ravel() - line[idx, 0], yy.ravel() - line[idx, 1]
    s = ln[idx] + dx * t[:, 0] + dy * t[:, 1]
    d = dx * -t[:, 1] + dy * t[:, 0]
    return s.reshape(H, W).astype(np.float32), d.reshape(H, W).astype(np.float32)


def hsh(a, b=0):
    x = np.sin(a * 127.1 + b * 311.7) * 43758.5453
    return x - np.floor(x)


def stones(s, d, rh, sw, rng, wob=3., gap=1.3, dome=5.5):
    """rows of rounded stones across the road: height 0..1 (a dome) and a random id per stone"""
    H, W = s.shape
    s = s + fast_noise(H, W, 26, rng) * wob
    d = d + fast_noise(H, W, 26, rng) * wob
    j = np.floor(s / rh)
    v = (s / rh - j) * rh
    w = sw * (.85 + .3 * hsh(j, 3))
    u0 = d / w + hsh(j, 7) + (j % 2) * .5
    i = np.floor(u0)
    fu = u0 - i
    jt = lambda i: (hsh(i, j) - .5) * .4  # the joint between two stones is jittered: both neighbours agree on it
    i = np.where(fu < jt(i), i - 1, np.where(fu > 1 + jt(i + 1), i + 1, i))
    l, r = jt(i), jt(i + 1)
    ux = (u0 - i - l) * w
    ww = (1 + r - l) * w
    c = min(9, rh * .42)
    qx, qy = np.abs(ux - ww / 2) - ww / 2 + c, np.abs(v - rh / 2) - rh / 2 + c
    sd = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - c) - gap  # rounded box, > 0 inside
    return sm(-1, 1.6, sd) * (.55 + .45 * (1 - np.exp(-np.maximum(sd, 0) / dome))), hsh(i * 1.7 + 5, j * 2.3)


def relief(h, k):  # light from the upper right
    gy, gx = np.gradient(ndi.gaussian_filter(h, .9))
    return np.clip((-gx * .5 + gy * .85) * k, -.42, .3)


def pave(img, s, d, ad, hw, pal, rng, kind='cobble'):
    """the road (or a plaza): side face, kerb stones, cobbles. s along, d across, ad distance from the middle, hw half width;
    pal: joint, three stone colours, kerb"""
    H, W = s.shape
    ad = ad + fast_noise(H, W, 14, rng) * .9
    joint, a, b, c, kerb = [rgb(x) for x in pal]
    m = 1 - sm(hw - 1.2, hw + 1.2, ad)
    sh = np.zeros_like(m)
    sh[14:, :-8] = m[:-14, 8:]
    img *= 1 - (ndi.gaussian_filter(sh, 9) * .5 * (1 - m))[..., None]
    side = np.maximum.reduce([np.pad(m, ((k, 0), (0, 0)))[:H] for k in (2, 4, 6, 8, 10)])
    img[...] = lerp(img, (kerb * rgb('#a08a80'))[None, None], (side * .97)[..., None])
    if kind == 'steps':
        h, r = stones(s, d, 44, 76, rng, 2, 1.2, 4)
    elif kind == 'planks':
        h, r = stones(s, d, 22, 900, rng, 1.2, 1, 3)
    else:
        h, r = stones(s, d, 29, 35, rng)
    n = fast_noise(H, W, 3, rng) * .4 + fast_noise(H, W, 30, rng) * .7
    col = np.where((r < .42)[..., None], a, np.where((r < .78)[..., None], b, c))
    col = col * (1 + (r[..., None] * 7 % 1 - .5) * .08 + n[..., None] * .026)
    if kind == 'planks':
        g = ndi.gaussian_filter1d(rng.standard_normal((H, W)).astype(np.float32), 9, axis=1)
        col = col * (1 + g[..., None] * .3)
    top = lerp(joint[None, None], col, np.clip(h * 1.25, 0, 1)[..., None])
    top = top * (1 + relief(h, 1.5) + (h - .8) * .12)[..., None]
    top = top * (1.05 - .17 * sm(.35, 1, ad / hw))[..., None]
    if kind == 'steps':
        top = top * (.84 + .26 * ((s / 44) % 1))[..., None]
    kw = 15  # kerb: long blocks along both edges
    hk, rk = stones(s, ad - hw + kw / 2 + 300, 40, 900, rng, 0, 1, 4)
    hk = hk * sm(0, 4, ad - (hw - kw)) * sm(0, 4, hw - ad)
    kc = kerb * (.92 + .13 * rk)[..., None] * (1 + n * .025)[..., None]
    k = lerp(lerp(joint, kerb, .25)[None, None], kc, np.clip(hk * 1.3, 0, 1)[..., None]) * (1 + relief(hk, 1.3))[..., None]
    top = lerp(top, k, sm(hw - kw - 1, hw - kw + 1, ad)[..., None])
    img[...] = lerp(img, np.clip(top, 0, 1), m[..., None])
    return m


# ---- ground ----
_tex = None


def brush(H, W):  # the painted brush grain of the old lawn, tiled mirror-wise
    global _tex
    if _tex is None:
        a = np.asarray(Image.open(os.path.join(A, 'r7', 'map_bg.webp')).convert('L').crop((150, 60, 490, 900)), np.float32) / 255
        a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((520, 1290), Image.BICUBIC), np.float32) / 255
        a = a - ndi.gaussian_filter(a, 40)
        a = a / a.std()
        a = np.hstack([a, a[:, ::-1]])
        _tex = np.vstack([a, a[::-1], a])
    return _tex[:H, :W]


def lawn(H, W, pal, rng, hills, amp=1.):
    """rolling ground: palette shadow, mid, light, bloom; hills = [(y, amplitude, phase)] crest lines (px)"""
    lo, mid, hi, bl = [rgb(x) for x in pal]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    big = fast_noise(H, W, 90, rng, 130) * .5 + fast_noise(H, W, 34, rng, 60) * .28 + brush(H, W) * .16
    t = big * .5
    for y, am, ph in hills:
        c = y + am * np.sin(xx / W * 5.2 + ph) + am * .35 * np.sin(xx / W * 11 + ph * 2)
        q = yy - c  # > 0: on this hill (nearer), < 0: the valley behind it
        t += np.where(q > 0, np.exp(-q / 90) * .95, -np.exp(q / 70) * 1.25) * amp
    t = np.clip(t * .5 + .5, 0, 1)[..., None]
    g = np.where(t < .5, lerp(lo, mid, sm(0, .5, t)), lerp(mid, hi, sm(.5, 1, t)))
    patch = sm(.9, 2.2, fast_noise(H, W, 26, rng, 44))[..., None]
    return lerp(g, bl[None, None], patch * .30) * (1 + brush(H, W)[..., None] * .014)


def shingles(H, W, pal, rng):  # Moon Roof: the ground is a big tiled roof
    lo, mid, hi, _ = [rgb(x) for x in pal]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rh, w = 44, 52
    j = np.floor(yy / rh)
    best = np.zeros((H, W), np.float32)
    ids = np.zeros((H, W), np.float32)
    for k in (0, 1):  # a tile hangs over the row below it
        jj = j - k
        ux = xx / w + (jj % 2) * .5
        i = np.floor(ux)
        fx = (ux - i - .5) * w
        fy = yy - jj * rh
        r = 1 - sm(-2, 2, np.maximum(np.abs(fx) - w / 2 + 1.5, np.hypot(fx, np.maximum(fy - 26, 0) * 1.15) - w / 2 + 1))
        top = (1 - best) * r
        ids = np.where(top > .5, hsh(i, jj), ids)
        best = np.maximum(best, r * (1.0 - .0 * k))
        if k == 0:
            f0, r0 = fy, r
    fy = np.where(r0 > .5, f0, yy - (j - 1) * rh)
    edge = ndi.gaussian_filter(np.where(r0 > .5, 0, 1).astype(np.float32), 3)
    t = np.clip(.25 + fy / (rh * 1.7) * .55 + (ids - .5) * .28 + fast_noise(H, W, 90, rng) * .1, 0, 1)[..., None]
    g = np.where(t < .5, lerp(lo, mid, t * 2), lerp(mid, hi, t * 2 - 1))
    return g * (1 - .32 * edge * (r0 < .5))[..., None]


def water(img, mask, pal, rng, foam=True):
    """mask 0..1 (soft): shore wash, depth, ripples, glints"""
    H, W = mask.shape
    deep, mid, light, sand = [rgb(x) for x in pal]
    ins = ndi.distance_transform_edt(mask > .5)
    out = ndi.distance_transform_edt(mask <= .5)
    wet = (1 - sm(0, 17, out + fast_noise(H, W, 9, rng) * 2.2))[..., None]
    img[...] = lerp(img, sand * (1 + fast_noise(H, W, 4, rng)[..., None] * .02), wet * .92)
    dep = sm(0, 62, ins + fast_noise(H, W, 18, rng) * 5)[..., None]
    c = np.where(dep < .5, lerp(light, mid, dep * 2), lerp(mid, deep, dep * 2 - 1))
    yy = np.arange(H)[:, None]
    rip = np.sin((yy * .42 + fast_noise(H, W, 20, rng, 42) * 5.5) + 0) * sm(.1, 1.5, fast_noise(H, W, 7, rng, 26))
    c = c * (1 + .05 * rip[..., None]) + (sm(.72, 1.0, rip) * .20)[..., None]
    img[...] = lerp(img, np.clip(c, 0, 1), sm(.3, .7, mask)[..., None])
    if foam:
        f = np.exp(-((ins - 5 - 2.2 * fast_noise(H, W, 12, rng)) / 2.4) ** 2) * (mask > .5)
        img[...] = lerp(img, rgb('#ffffff'), (f * .62)[..., None])
        inner = np.exp(-np.clip(ins, 0, None) / 6) * (mask > .5)  # the bank's shadow on the water
        sh = np.zeros_like(inner)
        sh[6:] = inner[:-6]
        img *= (1 - .18 * sh * (mask > .5))[..., None]


def blob(H, W, cx, cy, rx, ry, rng, wob=.13):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    an = np.arctan2((yy - cy) / ry, (xx - cx) / rx)
    ph = rng.uniform(0, 6.28, 3)
    r = np.hypot((xx - cx) / rx, (yy - cy) / ry) / (1 + wob * (np.sin(an * 2 + ph[0]) * .6 + np.sin(an * 3 + ph[1]) * .5 + np.sin(an * 5 + ph[2]) * .22))
    return 1 - sm(1 - 3 / min(rx, ry), 1 + 3 / min(rx, ry), r)


def pebble(w, col, rng):
    w = int(w)
    h = max(5, int(w * rng.uniform(.62, .8)))
    P = 4
    yy, xx = np.mgrid[0:h + 2 * P, 0:w + 2 * P].astype(np.float32)
    x, y = (xx - P - w / 2) / (w / 2), (yy - P - h / 2) / (h / 2)
    an = np.arctan2(y, x)
    r = np.hypot(x, y) * (1 + .07 * np.sin(an * 3 + rng.uniform(0, 6)))
    lit = np.clip(.72 + .42 * (x * .5 - y * .8) * np.sqrt(np.clip(r, 0, 1)), .4, 1.25)
    c = np.clip(rgb(col) * lit[..., None] * rng.uniform(.92, 1.06), 0, 1)
    return np.dstack([c, 1 - sm(.86, 1.02, r)])


def tuft(w, cols, rng):  # a few painted blades
    Q = 4
    W_, H_ = int(w * Q), int(w * .95 * Q)
    im = Image.new('RGBA', (W_, H_), (*[int(v * 255) for v in rgb(cols[0])], 0))
    d = ImageDraw.Draw(im)
    n = rng.integers(6, 10)
    for i in range(n):
        f = (i + .5) / n
        x0 = W_ * (.32 + .36 * f)
        x1 = W_ * (.06 + .88 * f) + rng.uniform(-2, 2) * Q
        y1 = H_ * (rng.uniform(.04, .32) + abs(f - .5) * .55)
        c = tuple(int(v * 255) for v in rgb(cols[rng.integers(0, len(cols))]))
        b = W_ * .055
        mx = (x0 + (x1 - x0) * .35, H_ * .5)
        d.polygon([(x0 - b, H_), (mx[0] - b, mx[1]), (x1, y1), (mx[0] + b, mx[1]), (x0 + b, H_)], fill=c + (255,))
    return np.asarray(im.resize((W_ // Q, H_ // Q), Image.LANCZOS), np.float32) / 255
