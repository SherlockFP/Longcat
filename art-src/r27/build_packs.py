# R27 packs lane: the eight pack rooms (public/assets/r27/bg_<theme>.webp) and host portraits (vis7_<host>.webp).
# Rooms: a repainted wall (window view, garland, a wall piece), the game's plank grain in a new floor, painted corner
# props and a light mood. Hosts: recoloured coats of painted cats + an accessory cut from another painted sprite.
# Run from the repo root: python3 art-src/r27/build_packs.py [rooms|hosts]
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from paint import (A, rgb, sm, lerp, noise, fast_noise, load, size, over, cast, lawn, tint, hsv, unhsv, flip)

OUT = os.path.join(A, 'r27')
W, H, WALL = 1024, 1536, 236


def save(a, name, q):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=6)


def mask(draw, w=W, h=H, k=3, blur=0.):  # antialiased shape mask; draw(ImageDraw, scale)
    im = Image.new('L', (w * k, h * k), 0)
    draw(ImageDraw.Draw(im), k)
    m = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
    return ndi.gaussian_filter(m, blur) if blur else m


def fill(img, m, col, op=1.):
    img[...] = lerp(img, rgb(col) if isinstance(col, str) else col, (np.clip(m, 0, 1) * op)[..., None])


def rrect(x0, y0, x1, y1, r):
    return mask(lambda d, k: d.rounded_rectangle([x0 * k, y0 * k, x1 * k, y1 * k], r * k, fill=255))


def ell(cx, cy, rx, ry, blur=0.):
    return mask(lambda d, k: d.ellipse([(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k], fill=255), blur=blur)


def poly(pts):
    return mask(lambda d, k: d.polygon([(x * k, y * k) for x, y in pts], fill=255))


YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def glow(img, cx, cy, r, col, k):  # additive-ish warm pool
    g = np.exp(-(((XX - cx) ** 2 + (YY - cy) ** 2) / r ** 2)) * k
    img[...] = 1 - (1 - img) * (1 - rgb(col) * g[..., None])


# ---- floor ----
def grain():  # the painted plank grain of the garden room, mirrored down to full height, as luminance ~1
    a = np.asarray(Image.open(os.path.join(A, 'r7', 'bg_garden.webp')).convert('RGB'), np.float32)[262:990] / 255
    t = np.vstack([a, a[::-1], a])[:H - WALL]
    lum = t @ np.array([.3, .59, .11], np.float32)
    low = ndi.gaussian_filter(lum, 60)
    return lum / low


def floor(img, col, rng, kind='plank', col2=None, k=1.):
    h = H - WALL
    y, x = np.mgrid[0:h, 0:W].astype(np.float32)
    g = grain()
    base = np.ones((h, W, 3), np.float32) * rgb(col)
    if kind == 'plank':
        base *= (1 + (g - 1) * 1.15 * k)[..., None]
    elif kind == 'herring':  # zig-zag parquet
        s = 74
        col_i = np.floor(x / (s * 1.6))
        fx = x - col_i * s * 1.6
        d = y + np.where(col_i % 2 == 0, fx, s * 1.6 - fx) * .75
        row = np.floor(d / s)
        tone = (np.sin(row * 12.9898 + col_i * 78.233) * 43758.5453) % 1
        gap = np.maximum(1 - sm(1, 3.5, np.abs(d / s - np.round(d / s)) * s), 1 - sm(1, 3, np.minimum(fx, s * 1.6 - fx)))
        base *= ((.88 + .24 * tone) * (1 - .3 * gap) * (1 + (g - 1) * .5))[..., None]
        base += (np.exp(-((d / s - row - .12) / .07) ** 2) * .05)[..., None]
    elif kind == 'check':  # big soft quilt squares
        s = 150
        a = (np.floor((x + 40) / s) + np.floor(y / s)) % 2
        base = lerp(base, rgb(col2), (a * .9)[..., None])
        edge = np.maximum(1 - sm(1, 4, np.abs((x + 40) / s - np.round((x + 40) / s)) * s), 1 - sm(1, 4, np.abs(y / s - np.round(y / s)) * s))
        base *= (1 - .16 * edge + fast_noise(h, W, 3, rng) * .025)[..., None]
    img[WALL:] = np.clip(base, 0, 1)


# ---- wall ----
def wall(img, col, col2, pat, rng):
    c = np.ones((WALL, W, 3), np.float32) * rgb(col)
    y, x = np.mgrid[0:WALL, 0:W].astype(np.float32)
    if pat == 'stripe':
        m = sm(-.25, .25, np.sin(x / 58 * np.pi))
    elif pat == 'dots':
        u, v = (x + (np.floor(y / 56) % 2) * 28) % 56 - 28, y % 56 - 28
        m = 1 - sm(6, 8.5, np.hypot(u, v))
    elif pat == 'board':  # tongue and groove
        m = 1 - sm(1.5, 4, np.abs(x / 52 - np.round(x / 52)) * 52)
    elif pat == 'brick':
        row = np.floor(y / 36)
        u = x + (row % 2) * 42
        m = np.maximum(1 - sm(1.5, 3.5, np.abs(u / 84 - np.round(u / 84)) * 84), 1 - sm(1.5, 3.5, np.abs(y / 36 - np.round(y / 36)) * 36))
    else:
        m = np.zeros((WALL, W), np.float32)
    c = lerp(c, rgb(col2), m[..., None])
    c *= (1 + fast_noise(WALL, W, 5, rng)[..., None] * .018) * (1 - .16 * sm(WALL - 90, WALL, y)[..., None]) * (1 - .12 * (1 - sm(0, 90, y)))[..., None]
    img[:WALL] = np.clip(c, 0, 1)


def skirting(img, col):
    fill(img, rrect(-20, WALL - 20, W + 20, WALL + 6, 3), col)
    fill(img, rrect(-20, WALL - 20, W + 20, WALL - 13, 2), np.clip(rgb(col) * 1.22, 0, 1))
    sh = sm(WALL + 4, WALL + 8, YY) * (1 - sm(WALL + 6, WALL + 60, YY))
    fill(img, sh, '#2a1208', .30)


def window(img, x0, y0, x1, y1, scene, rng, wood='#b9763c', arch=28):
    fill(img, ndi.gaussian_filter(rrect(x0 - 16, y0 - 8, x1 + 16, y1 + 24, arch + 10), 12), '#23100a', .42)
    fill(img, rrect(x0 - 18, y0 - 18, x1 + 18, y1 + 18, arch + 14), wood)
    fill(img, rrect(x0 - 11, y0 - 11, x1 + 11, y1 + 11, arch + 7), np.clip(rgb(wood) * 1.2, 0, 1))
    inner = rrect(x0, y0, x1, y1, arch)
    view = scene(img.copy(), x0, y0, x1, y1, rng)
    img[...] = lerp(img, view, inner[..., None])
    fill(img, inner * (1 - sm(y0, y0 + 30, YY)), '#1d0d06', .22)
    cx = (x0 + x1) / 2
    for m in (rrect(cx - 6, y0, cx + 6, y1, 2), rrect(x0, y0 + (y1 - y0) * .46 - 5, x1, y0 + (y1 - y0) * .46 + 5, 2)):
        fill(img, m, np.clip(rgb(wood) * 1.12, 0, 1))
    fill(img, inner * poly([(x0 + 20, y0), (x0 + 74, y0), (x0 + 8, y1), (x0 - 46, y1)]), '#ffffff', .13)
    fill(img, rrect(x0 - 30, y1 + 10, x1 + 30, y1 + 32, 8), np.clip(rgb(wood) * .96, 0, 1))
    fill(img, rrect(x0 - 30, y1 + 10, x1 + 30, y1 + 17, 4), np.clip(rgb(wood) * 1.3, 0, 1))


def grad(img, x0, y0, x1, y1, top, bot):
    t = sm(y0, y1, YY)[..., None]
    img[...] = lerp(rgb(top), rgb(bot), t)


def put(img, name, cx, foot, w, shadow=True, fl=False, mod=None, op=1.):
    a = load(name)
    if mod:
        a = mod(a)
    if fl:
        a = flip(a)
    a = size(a, w)
    x = cx - a.shape[1] / 2
    if shadow:
        far, near = cast(H, W, [(a, x, foot)])
        fill(img, far + near, '#2a1005', op)
    over(img, a, x, foot, op)


def scatter(img, rng, cols, n, rx, ry, floor_only=True, edge=True, op=.95):  # petals, leaves, snow crumbs, confetti
    for _ in range(n):
        while True:
            x, y = rng.uniform(0, W), rng.uniform(WALL + 30, H - 10)
            if not edge or x < 250 or x > W - 250 or y > H - 260 or rng.random() < .06:
                break
        a = rng.uniform(0, np.pi)
        r = rng.uniform(.65, 1.35)
        pts = [(rx * r * np.cos(t), ry * r * np.sin(t) * (1 if np.cos(t) < .5 else .6)) for t in np.linspace(0, 6.283, 14)]
        ca, sa = np.cos(a), np.sin(a)
        pts = [(x + px * ca - py * sa, y + px * sa + py * ca) for px, py in pts]
        R = 40
        x0, y0 = int(x) - R, int(y) - R
        m = mask(lambda d, k: d.polygon([((px - x0) * k, (py - y0) * k) for px, py in pts], fill=255), 2 * R, 2 * R)
        col = rgb(cols[rng.integers(len(cols))])
        for dx, dy, c, o in ((-3, 4, rgb('#2a1005'), .25), (0, 0, col, op)):
            xa, ya = x0 + dx, y0 + dy
            sx0, sy0 = max(0, -xa), max(0, -ya)
            sx1, sy1 = min(2 * R, W - xa), min(2 * R, H - ya)
            if sx1 > sx0 and sy1 > sy0:
                d = img[ya + sy0:ya + sy1, xa + sx0:xa + sx1]
                d[...] = lerp(d, c, (m[sy0:sy1, sx0:sx1] * o)[..., None])


def rug(img, name, cx, cy, w, mod=None):
    a = load(name)
    put(img, name, cx, cy + a.shape[0] * w / a.shape[1] / 2, w, shadow=False, mod=mod)


def vignette(img, col, k):
    d = np.hypot((XX - W / 2) / (W * .62), (YY - H * .52) / (H * .62))
    fill(img, sm(.55, 1.25, d), col, k)


def hills(img, x0, y0, x1, y1, cols, rng):
    for i, c in enumerate(cols):
        base = y0 + (y1 - y0) * (.52 + .17 * i)
        m = sm(-1, 1.5, YY - (base + 14 * np.sin(XX / (47 + 19 * i) + i * 2.1) + 7 * np.sin(XX / 23 + i)))
        fill(img, m, c)


def dots(img, rng, x0, y0, x1, y1, n, r0, r1, col, op=1.):
    for _ in range(n):
        x, y, r = rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(r0, r1)
        fill(img, ell(x, y, r, r), col, op)


# ---- the eight rooms ----
WIN = (408, 34, 768, 196)


def snowday(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, y1, '#8fb6e0', '#e8f1fb')
        hills(v, x0, y0, x1, y1, ['#c9dcf2', '#e4eefb', '#fbfdff'], rng)
        for cx, s in ((470, 1.), (522, .7), (705, .85)):
            for j in range(3):
                t = 70 + j * 24 * s
                fill(v, poly([(cx, t), (cx + (20 + j * 8) * s, t + 34 * s), (cx - (20 + j * 8) * s, t + 34 * s)]), '#3f7468')
                fill(v, poly([(cx, t), (cx + (9 + j * 3) * s, t + 15 * s), (cx - (9 + j * 3) * s, t + 15 * s)]), '#f4f9ff')
        for cx, cy, r in ((628, 170, 25), (628, 134, 18), (628, 107, 13)):  # a snow cat
            fill(v, ell(cx, cy, r, r * .92), '#ffffff')
        for s in (-1, 1):
            fill(v, poly([(628 + s * 4, 96), (628 + s * 13, 84), (628 + s * 14, 103)]), '#ffffff')
            fill(v, ell(628 + s * 5, 105, 2, 2.4), '#33415e')
        fill(v, rrect(615, 117, 642, 124, 3), '#e0574f')
        dots(v, rng, x0, y0, x1, y1, 110, 1.5, 3.6, '#ffffff', .95)
        return v
    wall(img, '#5f7fae', '#6b8cba', 'stripe', rng)
    floor(img, '#aebdd3', rng, k=1.5)
    window(img, *WIN, view, rng, wood='#e9eef6')
    fill(img, mask(lambda d, k: [d.ellipse([(x - 26) * k, (222 - 11) * k, (x + 26) * k, (222 + 9) * k], fill=255) for x in range(400, 800, 36)]), '#ffffff')
    skirting(img, '#e9eef6')
    put(img, 'reno_cocoa_garland', 226, 120, 250, shadow=False)
    put(img, 'reno_cocoa_garland', 910, 120, 200, shadow=False)
    glow(img, 588, 420, 380, '#cfe4ff', .30)
    scatter(img, rng, ['#ffffff', '#eef5ff'], 150, 9, 7)
    rug(img, 'reno_cocoa_rug', 512, 1425, 560)
    put(img, 'nook_1', 232, 1500, 300)
    put(img, 'town_tree', 868, 1500, 230, mod=lambda a: __import__('paint').snow(tint(a, 60, .5, .95), .04))
    vignette(img, '#2c4470', .42)


def seaside(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, 120, '#4fb6ea', '#d9f3fb')
        for cx, cy, r in ((470, 66, 20), (494, 60, 26), (520, 70, 17), (690, 52, 14), (710, 56, 18)):
            fill(v, ell(cx, cy, r, r * .62), '#ffffff', .92)
        t = sm(118, 122, YY)
        sea = lerp(rgb('#1f7fb4'), rgb('#5fd0cf'), sm(120, y1, YY)[..., None])
        v[...] = lerp(v, sea, t[..., None])
        for _ in range(40):
            x, y = rng.uniform(x0, x1), rng.uniform(126, 172)
            fill(v, rrect(x, y, x + rng.uniform(10, 30), y + 3, 1.5), '#e9fbff', .7)
        fill(v, poly([(612, 72), (612, 138), (668, 138)]), '#fff6e5')
        fill(v, poly([(606, 86), (606, 138), (570, 138)]), '#ef6a4c')
        fill(v, poly([(562, 141), (676, 141), (658, 156), (580, 156)]), '#8a4a2a')
        fill(v, poly([(x0, 196), (x0, 168), (520, 176), (640, 196)]), '#f2d79c')
        fill(v, ell(720, 58, 17, 17), '#ffe27a')
        return v
    wall(img, '#f4ead4', '#d98a6c', 'stripe', rng)
    floor(img, '#4f9fa3', rng, k=1.6)
    window(img, *WIN, view, rng, wood='#f7f2e6', arch=70)
    skirting(img, '#2f6f8a')
    for x, c in ((250, '#e2574a'), (905, '#e2574a')):  # life rings
        ring = ell(x, 112, 66, 66) - ell(x, 112, 34, 34)
        fill(img, ndi.gaussian_filter(ring, 7), '#40180c', .3)
        fill(img, ring, '#fbf5e8')
        for a in range(4):
            a0 = a * np.pi / 2 + .45
            fill(img, ring * poly([(x, 112)] + [(x + 90 * np.cos(a0 + d), 112 + 90 * np.sin(a0 + d)) for d in (0, .35, .7)]), c)
        fill(img, (ell(x, 112, 66, 66) - ell(x, 112, 60, 60)), '#7a3a22', .18)
    glow(img, 700, 330, 420, '#fff0c0', .24)
    sand = sm(-5, 5, YY - (1350 + 26 * np.sin(XX / 140) + 9 * np.sin(XX / 41)))
    fill(img, ndi.shift(sand, (-18, 0), order=1, mode='nearest'), '#f6fdfc', .75)
    fill(img, sand, np.clip(rgb('#ecd096') * (1 + fast_noise(H, W, 2.2, rng)[..., None] * .045), 0, 1))
    for x, y, r, c in ((318, 1462, 26, '#f29b80'), (730, 1490, 20, '#fbf1dc'), (690, 1420, 15, '#f29b80'), (440, 1500, 14, '#fbf1dc')):
        fan = [(x, y + r * .7)] + [(x + r * np.cos(a), y - r * .8 * np.sin(a)) for a in np.linspace(-.1, np.pi + .1, 12)]
        fill(img, ndi.gaussian_filter(poly(fan), 4), '#7a4a1a', .35)
        fill(img, poly(fan), c)
        for a in np.linspace(.5, np.pi - .5, 4):
            fill(img, poly([(x, y + r * .6), (x + r * .86 * np.cos(a) - 1.5, y - r * .7 * np.sin(a)), (x + r * .86 * np.cos(a) + 1.5, y - r * .7 * np.sin(a))]), '#9c5436', .4)
    put(img, 'decor_patio_lounger', 228, 1470, 290)
    put(img, 'town_fountain', 862, 1495, 250)
    vignette(img, '#12485a', .36)


def library(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, y1, '#f7b765', '#ffe0a8')
        hills(v, x0, y0, x1, y1, ['#b98a5a', '#8d6a48', '#6c5a3c'], rng)
        for cx, r, c in ((448, 36, '#c4672f'), (500, 28, '#d9912f'), (700, 40, '#a8502c'), (752, 30, '#cf7a2c')):
            fill(v, ell(cx, 130, r, r * 1.1), c)
        return v
    wall(img, '#2f5142', '#38604e', 'stripe', rng)
    floor(img, '#7a4a31', rng, 'herring')
    window(img, 446, 34, 706, 196, view, rng, wood='#6e3f24', arch=90)
    skirting(img, '#5b3220')
    for cx, w in ((246, 210), (892, 210)):
        put(img, 'decor_window_bookshelf', cx, 268, w)
    glow(img, 576, 400, 330, '#ffc070', .30)
    glow(img, 230, 1350, 300, '#ffb050', .34)
    rug(img, 'decor_window_rug', 512, 1420, 540, mod=lambda a: tint(a, 140, .85, .72))
    put(img, 'up_library', 184, 1470, 220)
    put(img, 'decor_cushion_shelf', 858, 1490, 270, fl=True)
    vignette(img, '#170a04', .52)


def lantern(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, y1, '#1d1b4e', '#8a3f78')
        dots(v, rng, x0, y0, x1, 110, 34, .9, 2.2, '#fff2c4')
        x = x0
        while x < x1:
            bw, bh = rng.uniform(34, 62), rng.uniform(34, 78)
            fill(v, poly([(x, y1), (x, y1 - bh), (x + bw / 2, y1 - bh - 20), (x + bw, y1 - bh), (x + bw, y1)]), '#231541')
            for _ in range(3):
                wx, wy = x + rng.uniform(6, bw - 14), y1 - rng.uniform(10, bh - 6)
                fill(v, rrect(wx, wy, wx + 8, wy + 10, 2), '#ffc45c')
            x += bw
        for cx, cy, r in ((466, 70, 15), (520, 112, 10), (640, 62, 12), (708, 96, 16), (600, 100, 7)):
            glow(v, cx, cy, r * 2.4, '#ff9a40', .6)
            fill(v, ell(cx, cy, r, r * 1.15), '#ffb347')
            fill(v, ell(cx - r * .3, cy - r * .2, r * .35, r * .6), '#ffe9a8')
            fill(v, rrect(cx - r * .5, cy - r * 1.35, cx + r * .5, cy - r * .95, 2), '#a8362c')
        return v
    wall(img, '#7a2436', '#8e2f40', 'dots', rng)
    floor(img, '#4b2a55', rng, k=1.5)
    window(img, *WIN, view, rng, wood='#d29a42', arch=80)
    skirting(img, '#c98d35')
    for cx in (236, 904):
        put(img, 'reno_lantern_garland', cx, 112, 260, shadow=False)
    rug(img, 'reno_lantern_rug', 512, 1420, 600)
    for x, y, r, k in ((170, 560, 190, .30), (870, 860, 200, .28), (150, 1180, 200, .30), (860, 1420, 250, .36), (200, 1440, 250, .36)):
        glow(img, x, y, r, '#ff9a3c', k)
    put(img, 'town_lamp', 150, 1470, 150)
    put(img, 'nook_0', 800, 1505, 330)
    scatter(img, rng, ['#ffcf5c', '#ff8a4c', '#f4576b'], 70, 7, 5)
    vignette(img, '#160a2a', .50)


def blossom(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, y1, '#8fd0f4', '#e9f8ff')
        hills(v, x0, y0, x1, y1, ['#b8dc8c', '#97c96a', '#7bb552'], rng)
        for bx in (452, 724):
            fill(v, poly([(bx - 9, y1), (bx - 4, 96), (bx + 5, 96), (bx + 11, y1)]), '#7d4a36')
        for bx in (452, 724):
            for _ in range(46):
                cx, cy = bx + rng.normal(0, 38), 74 + rng.normal(0, 22)
                r = rng.uniform(10, 21)
                fill(v, ell(cx, cy, r, r * .9), ['#ffb7d0', '#ff9dc0', '#ffd3e2', '#f985ad'][rng.integers(4)])
        dots(v, rng, x0, y0, x1, y1, 40, 2, 4, '#ffd6e6')
        return v
    wall(img, '#f7c7d3', '#fbd8e0', 'board', rng)
    floor(img, '#d49c92', rng, k=1.3)
    window(img, *WIN, view, rng, wood='#fff3ea', arch=46)
    skirting(img, '#8fbf8a')
    for cx in (228, 912):
        put(img, 'reno_blossom_garland', cx, 116, 262, shadow=False)
    glow(img, 588, 380, 400, '#fff0f4', .34)
    scatter(img, rng, ['#ff9dc0', '#ffc4da', '#fff0f5', '#f7769f'], 210, 11, 7)
    rug(img, 'reno_blossom_rug', 512, 1420, 590)
    put(img, 'nook_2', 232, 1500, 310)
    put(img, 'decor_patio_planters', 834, 1500, 290)
    vignette(img, '#8a3456', .34)


def kite(img, rng):  # outdoors: the sky for a wall, a fence, a painted lawn for a floor
    grad(img, 0, 0, W, WALL, '#43a9e8', '#cdeefc')
    for cx, cy, r in ((250, 130, 34), (290, 116, 46), (336, 134, 30), (700, 70, 24), (730, 62, 34), (766, 76, 22), (950, 140, 36)):
        fill(img, ell(cx, cy, r, r * .66, 2), '#ffffff', .94)
    hills(img, 0, 40, W, WALL, ['#a6d672', '#85c455', '#6db146'], rng)
    for x, y, r, c, c2 in ((236, 62, 46, '#ef5b4c', '#ffd23f'), (500, 74, 56, '#ffd23f', '#2f8fd6'), (660, 38, 34, '#8e62d9', '#ff9ac0'), (850, 80, 48, '#2bb3a3', '#fff3d6')):
        t, b, l, rr = (x, y - r), (x + r * .12, y + r * 1.2), (x - r * .76, y - r * .1), (x + r * .76, y - r * .1)
        mid = (x + r * .03, y - r * .1)
        for i in range(70):
            u = i / 70
            fill(img, ell(b[0] + u * r * 1.5 + np.sin(u * 9) * 9, b[1] + u * r * 1.1, 1.6, 1.6), '#5a3b28', .7)
        for u in (.3, .62, .94):
            px, py = b[0] + u * r * 1.5 + np.sin(u * 9) * 9, b[1] + u * r * 1.1
            fill(img, poly([(px - 9, py - 6), (px, py), (px - 9, py + 6)]), c)
            fill(img, poly([(px + 9, py - 6), (px, py), (px + 9, py + 6)]), c)
        for pts, col in (([t, rr, mid], c), ([mid, rr, b], c2), ([mid, b, l], c), ([t, mid, l], c2)):
            fill(img, poly(pts), col)
        fill(img, poly([mid, rr, b]), '#3a1c10', .14)
    img[WALL:] = lawn(H - WALL, W, ('#4f8f3a', '#74b04a', '#9ccb5c', '#e8dd7a'), rng, [(420, 60, 1.), (960, 70, 2.5)], .5)
    for x in range(10, W, 52):
        p = poly([(x, 200), (x + 16, 182), (x + 32, 200), (x + 32, WALL + 20), (x, WALL + 20)])
        fill(img, ndi.shift(p, (8, -8), order=1), '#20300c', .28)
        fill(img, p, '#f6ecd8')
    fill(img, rrect(-10, 212, W + 10, 228, 4), '#e8d9bc')
    for _ in range(130):
        x = rng.uniform(0, W) if rng.random() < .25 else (rng.uniform(0, 260) + (0 if rng.random() < .5 else W - 260))
        y = rng.uniform(WALL + 60, H - 20)
        c = ['#fffaf0', '#ffd23f', '#ff9ac0'][rng.integers(3)]
        for a in range(5):
            fill(img, ell(x + 7 * np.cos(a * 1.2566), y + 6 * np.sin(a * 1.2566), 5, 4.5), c)
        fill(img, ell(x, y, 4, 3.5), '#f29b2c')
    glow(img, 860, 300, 460, '#fff2b0', .24)
    blanket = poly([(286, 1380), (742, 1372), (800, 1536), (222, 1536)])
    fill(img, ndi.gaussian_filter(blanket, 10), '#1c3008', .35)
    u = (XX - 512) / np.maximum(1 + (YY - 1380) / 500, .5)
    chk = (np.floor(u / 46) % 2) + (np.floor((YY - 1372) / 46) % 2)
    fill(img, blanket, lerp(rgb('#fff1d6'), rgb('#df5348'), (chk / 2)[..., None]))
    put(img, 'town_bench', 196, 1420, 280)
    put(img, 'map_prop_bush', 120, 1530, 250)
    put(img, 'ord_basket', 838, 1500, 230)
    vignette(img, '#1c4a12', .30)


def harvest(img, rng):
    def view(v, x0, y0, x1, y1, rng):
        grad(v, x0, y0, x1, y1, '#f08a4a', '#ffd98a')
        fill(v, ell(668, 92, 30, 30), '#fff0b8')
        hills(v, x0, y0, x1, y1, ['#c96a2e', '#a9812e', '#7d6a24'], rng)
        for cx, cy, r in ((452, 170, 22), (492, 180, 15), (546, 160, 11), (690, 172, 25), (734, 166, 14), (600, 186, 18)):
            for dx in (-.55, .55, 0):
                fill(v, ell(cx + dx * r, cy, r * .66, r * .8), '#e9741f' if dx else '#f7902e')
            fill(v, rrect(cx - 3, cy - r * 1.1, cx + 3, cy - r * .7, 2), '#4f6b22')
        return v
    wall(img, '#a4562e', '#8c4222', 'brick', rng)
    floor(img, '#c9822f', rng, 'check', '#a8552a')
    window(img, *WIN, view, rng, wood='#8a5326', arch=14)
    skirting(img, '#6f4020')
    for cx in (232, 908):
        put(img, 'reno_lantern_garland', cx, 112, 258, shadow=False, mod=lambda a: tint(a, -6, 1., .9))
    glow(img, 660, 380, 380, '#ffc060', .28)
    scatter(img, rng, ['#d9481f', '#f08a1f', '#f4bc34', '#8f3a18', '#97902c'], 150, 18, 10)

    def pumpkin(cx, cy, r, c='#ef7f22'):
        fill(img, ell(cx, cy + r * .72, r * 1.3, r * .34, 8), '#2a1005', .45)
        lit = lambda x, y, rx, ry: np.clip(1.12 - .55 * np.hypot((XX - x - rx * .35) / rx, (YY - y + ry * .4) / ry), .55, 1.2)[..., None]
        for dx, rx in ((-.66, .56), (.66, .56), (-.34, .62), (.34, .62), (0, .6)):
            m = ell(cx + dx * r, cy, r * rx, r * .84)
            fill(img, ell(cx + dx * r, cy, r * rx + 2.5, r * .84 + 2.5), '#8a3308', .55)
            fill(img, m, np.clip(rgb(c) * lit(cx + dx * r, cy, r * rx, r * .84), 0, 1))
        fill(img, poly([(cx - r * .12, cy - r * .7), (cx - r * .03, cy - r * 1.14), (cx + r * .2, cy - r * 1.06), (cx + r * .12, cy - r * .7)]), '#5f7a28')
    pumpkin(196, 1400, 94)
    pumpkin(306, 1468, 56, '#f4a52c')
    put(img, 'shop_sack', 92, 1525, 180)
    put(img, 'town_cart', 862, 1495, 270, mod=lambda a: tint(a, 8, 1.1, .95))
    pumpkin(730, 1482, 52)
    vignette(img, '#3e1404', .44)


def music(img, rng):
    def view(v, x0, y0, x1, y1, rng):  # the stage behind the window: velvet curtains and a spotlight
        grad(v, x0, y0, x1, y1, '#2a1440', '#4a235f')
        fill(v, poly([(588, y0), (610, y0), (670, y1), (520, y1)]), '#ffe7a0', .32)
        fill(v, ell(595, 182, 76, 14, 3), '#ffe7a0', .8)
        for cx, c in ((565, '#ffd23f'), (628, '#ff8fb3')):
            fill(v, ell(cx, 118, 12, 9), c)
            fill(v, rrect(cx + 7, 70, cx + 12, 118, 2), c)
            fill(v, poly([(cx + 10, 70), (cx + 30, 86), (cx + 24, 94), (cx + 10, 82)]), c)
        for side, a, b in ((1, x0, 500), (-1, 676, x1)):
            m = poly([(x0, y0), (500, y0), (452, 120), (440, y1), (x0, y1)] if side > 0 else [(676, y0), (x1, y0), (x1, y1), (736, y1), (724, 120)])
            fill(v, m, np.clip(rgb('#b02a44') * (.82 + .3 * np.sin(XX / 9.5))[..., None], 0, 1))
        fill(v, mask(lambda d, k: [d.pieslice([(x - 34) * k, (y0 - 30) * k, (x + 34) * k, (y0 + 34) * k], 0, 180, fill=255) for x in range(440, 760, 62)]), '#c4324e')
        return v
    wall(img, '#2b2a63', '#35357a', 'stripe', rng)
    floor(img, '#3c4a86', rng, 'herring')
    window(img, *WIN, view, rng, wood='#d8a64c', arch=20)
    skirting(img, '#d8a64c')
    put(img, 'decor_window_lights', 232, 96, 290, shadow=False)
    put(img, 'decor_window_lights', 920, 96, 230, shadow=False)
    for x, y, c in ((250, 170, '#ffd23f'), (318, 120, '#ff8fb3'), (858, 160, '#7fe0d0'), (922, 122, '#ffd23f')):
        fill(img, ell(x, y, 13, 10), c)
        fill(img, rrect(x + 8, y - 50, x + 13, y, 2), c)
        fill(img, poly([(x + 11, y - 50), (x + 30, y - 36), (x + 25, y - 28), (x + 11, y - 40)]), c)
    spot = poly([(700, 236), (790, 236), (760, 1400), (90, 1290)])
    fill(img, ndi.gaussian_filter(spot, 26), '#ffd98a', .12)
    glow(img, 400, 1340, 330, '#ffd070', .30)
    glow(img, 512, 640, 420, '#8d7cff', .16)
    rug(img, 'decor_cushion_rug', 512, 1425, 540, mod=lambda a: tint(a, 320, .8, .9))
    scatter(img, rng, ['#ffd23f', '#ff8fb3', '#7fe0d0', '#fff1c8'], 90, 8, 4)
    put(img, 'up_music', 220, 1495, 310)
    put(img, 'decor_cushion_pile', 838, 1500, 280, mod=lambda a: tint(a, 250, .9, .95))
    vignette(img, '#0a0724', .50)


ROOMS = {'snow': snowday, 'seaside': seaside, 'library': library, 'lantern': lantern, 'blossom': blossom, 'kite': kite, 'harvest': harvest, 'music': music}

# ---- hosts: a painted cat in a new coat with other markings, eyes and prop, mostly mirrored (384px, like the other vis7).
# Every fur pixel is repainted (all minus what is kept), so no hue selection can leave patches of the old coat behind.
def cat(name):  # untrimmed, so the coordinates below are the art's own
    return np.asarray(Image.open(os.path.join(A, 'r7', name + '.webp')).convert('RGBA').resize((384, 384), Image.LANCZOS), np.float32) / 255


def P(*pts, blur=.8):  # polygon
    return mask(lambda d, k: d.polygon([(x * k, y * k) for x, y in pts], fill=255), 384, 384, blur=blur)


def E(cx, cy, rx, ry, blur=.8):  # ellipse
    return mask(lambda d, k: d.ellipse([(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k], fill=255), 384, 384, blur=blur)


def U(*m):
    return np.maximum.reduce(m)


def stripe(x0, y0, x1, y1, w, blur=2.2):
    return mask(lambda d, k: d.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=255, width=int(w * k)), 384, 384, blur=blur)


def ramp(a, m, stops):  # luminance -> [(lum, colour)], so the fur's painted shading stays
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    x = [p for p, _ in stops]
    col = np.stack([rgb(c) for _, c in stops])
    out = np.dstack([np.interp(lum, x, col[:, i]) for i in range(3)])
    a = a.copy()
    a[..., :3] = lerp(a[..., :3], out, np.clip(m, 0, 1)[..., None])
    return a


def shade(a, m, col, k=1.):  # a marking: multiply the colour in, the fur's texture stays
    a[..., :3] = lerp(a[..., :3], a[..., :3] * rgb(col), (np.clip(m, 0, 1) * k)[..., None])
    return a


def eyes(a, col, *spots):  # a coloured iris round the dark pupil, the catch light stays
    yy, xx = np.mgrid[0:384, 0:384].astype(np.float32)
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    for cx, cy, rx, ry in spots:
        q = np.hypot((xx - cx) / rx, (yy - cy) / ry)
        m = sm(.36, .6, q) * (1 - sm(.86, 1.04, q)) * (1 - sm(.6, .8, lum))
        low = sm(-.5, .7, (yy - cy) / ry)
        c = rgb(col) * (.45 + .75 * low)[..., None]
        a[..., :3] = lerp(a[..., :3], c.clip(0, 1), (m * (.55 + .45 * low))[..., None])
    return a


def cut(src, m, box):  # the accessory, cropped to box = (x0, y0, x1, y1)
    x0, y0, x1, y1 = box
    a = src[y0:y1, x0:x1].copy()
    a[..., 3] *= m[y0:y1, x0:x1]
    return a


def wear(a, acc, cx, cy, w, ang=0, shade=True):
    im = Image.fromarray((np.clip(acc, 0, 1) * 255).astype(np.uint8), 'RGBA')
    im = im.crop(im.getbbox())
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).rotate(ang, Image.BICUBIC, expand=True)
    b = np.asarray(im, np.float32) / 255
    x, foot = cx - b.shape[1] / 2, cy + b.shape[0] / 2
    if shade:
        sh = np.zeros((384, 384), np.float32)
        from paint import stamp
        stamp(sh, b[..., 3], int(x) - 3, int(foot - b.shape[0]) + 7)
        sh = ndi.gaussian_filter(sh, 4) * .38 * a[..., 3]
        a[..., :3] = lerp(a[..., :3], rgb('#3a1a0a'), sh[..., None])
    over(a, b, x, foot)


RED = [(0, '#3c0d12'), (.3, '#8f2630'), (.55, '#d5474a'), (.8, '#f58a7c'), (1, '#ffd9d0')]


def h_tofu():  # snow: tofu-white with a slate ear patch and tail, blue eyes, a red winter set, the toy mouse
    a = cat('keeper_toy')
    hat = P((110, 40), (118, 16), (150, 8), (180, 18), (190, 40), (225, 44), (245, 52), (270, 72), (290, 86), (303, 102), (305, 118), (285, 112), (260, 97), (225, 93),
            (192, 101), (164, 118), (140, 140), (124, 165), (118, 178), (104, 170), (100, 148), (104, 122), (112, 92), (122, 72), (112, 55))
    scarf = P((119, 197), (160, 194), (222, 197), (262, 192), (298, 190), (303, 212), (300, 228), (278, 228), (262, 214), (245, 206), (222, 202), (213, 212), (216, 228),
              (222, 235), (200, 240), (170, 240), (166, 260), (158, 290), (152, 308), (150, 334), (118, 330), (100, 312), (110, 292), (122, 265), (128, 242), (124, 215))
    mouse = U(E(232, 213, 17, 17), E(278, 229, 17, 17), E(249, 240, 27, 24), P((230, 250), (262, 250), (266, 285), (254, 295), (246, 312), (232, 308), (214, 302), (222, 285), (232, 275)),
              stripe(255, 298, 250, 320, 7, .8), stripe(250, 320, 235, 332, 7, .8), stripe(235, 332, 238, 340, 7, .8))
    h, sa, v = hsv(a[..., :3])
    mouse = mouse * (1 - sm(.56, .66, sa) * sm(20, 26, h) * (1 - sm(44, 50, h)))  # the orange paws beside the toy are fur
    mouse = U(mouse, E(248, 240, 25, 22), E(250, 265, 13, 24))
    olive = sm(40, 50, h) * (1 - sm(150, 170, h)) * sm(.1, .2, sa) * U(E(232, 213, 20, 20), E(278, 229, 20, 20), scarf)  # scarf showing round the toy's ears
    fur = (1 - U(hat, scarf, mouse, E(192, 143, 11, 12), E(265, 132, 10, 11), E(235, 144, 8, 6)))
    a = ramp(a, fur, [(.1, '#4a3c48'), (.35, '#8d8590'), (.55, '#d9d3d6'), (.7, '#f4f0ec'), (1, '#ffffff')])
    slate = U(P((236, 80), (240, 40), (262, 38), (286, 44), (292, 84), (270, 78), blur=2), P((50, 240), (112, 240), (116, 300), (112, 330), (125, 360), (60, 355), blur=3),
              E(280, 120, 26, 22, 4) * (1 - E(265, 132, 14, 15, 2))) * fur
    a = shade(a, slate, '#76809a')
    a = eyes(a, '#4aa8ee', (192, 143, 11, 12), (265, 132, 10, 11))
    cloth = U(U(hat, scarf) * (1 - mouse), olive)
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    a = ramp(a, cloth * (1 - sm(.66, .78, lum)), RED)
    return flip(a)


def h_marlin():  # seaside: a sea-grey tabby in a yellow sou'wester, navy collar and bell, with its catch
    a = cat('res7_mochi_idle')
    collar = P((131, 187), (142, 189), (165, 198), (200, 205), (235, 209), (265, 210), (270, 205), (282, 206), (282, 209), (305, 202), (322, 192), (327, 207), (310, 217), (285, 223),
               (235, 228), (195, 222), (165, 213), (140, 202))
    bell = U(E(282, 242, 24, 23), E(273, 214, 9, 10))
    keep = U(collar, bell, E(232, 112, 22, 18), E(302, 101, 15, 18), E(281, 114, 10, 8), P((258, 130), (275, 138), (296, 126), (293, 145), (282, 157), (270, 150)))
    fur = 1 - keep
    a = ramp(a, fur, [(.15, '#1d242c'), (.45, '#46525e'), (.65, '#71808c'), (.8, '#97a5ae'), (.95, '#d3dde0')])
    white = U(E(284, 134, 36, 22, 6), E(262, 165, 58, 27, 8), E(262, 290, 46, 68, 10), E(222, 345, 28, 22, 4), E(285, 345, 30, 22, 4), E(165, 345, 30, 20, 4), E(35, 200, 34, 30, 8)) * fur
    a = ramp(a, white, [(.15, '#56606a'), (.45, '#a9b4ba'), (.65, '#e4e8e8'), (.82, '#fbfaf6'), (1, '#ffffff')])
    lines = [(228, 56, 233, 76, 5), (246, 50, 248, 78, 6), (263, 56, 261, 74, 5), (126, 132, 158, 140, 5), (129, 154, 158, 155, 5)]
    lines += [(12, 228, 60, 224, 8), (18, 262, 68, 250, 9), (34, 298, 80, 276, 9), (112, 232, 140, 268, 9), (92, 262, 122, 298, 9)]
    dark = U(*[stripe(*q, blur=2.6) for q in lines]) * fur * (1 - white)
    a = shade(a, dark, '#56626f', .85)
    a = ramp(a, collar * (1 - bell), [(0, '#05102a'), (.3, '#173a78'), (.55, '#2c62b8'), (1, '#bfd8ff')])
    a = eyes(a, '#35c6b0', (232, 112, 21, 17), (302, 101, 14, 17))
    f = cat('keeper_fish')
    fish = U(P((216, 209), (232, 208), (243, 212), (250, 198), (262, 188), (272, 193), (290, 187), (305, 191), (316, 198), (317, 205), (306, 214), (297, 222), (292, 243), (278, 252), (287, 256),
               (276, 259), (266, 248), (252, 255), (238, 254), (247, 265), (247, 276), (236, 281), (225, 277), (221, 267), (229, 257), (243, 236), (240, 222), (222, 216), blur=.6))
    # its own paws were in front of the fish: paint those two bites closed with the fish's colours
    bite = U(E(218, 232, 27, 27), E(318, 232, 24, 26)) * fish
    soft = ndi.gaussian_filter(f[..., :3] * (fish * (1 - bite))[..., None], (7, 7, 0)) / np.maximum(ndi.gaussian_filter(fish * (1 - bite), 7), 1e-3)[..., None]
    f[..., :3] = lerp(f[..., :3], soft, bite[..., None])
    wear(a, cut(f, fish, (205, 180, 325, 285)), 122, 326, 122, -4)
    hat = P((66, 154), (76, 130), (95, 102), (105, 86), (130, 72), (152, 58), (165, 30), (190, 18), (215, 17), (240, 26), (259, 45), (286, 57), (311, 74), (324, 96), (321, 112), (309, 122),
            (298, 100), (280, 80), (255, 67), (228, 65), (200, 75), (172, 89), (145, 111), (118, 136), (101, 162), (96, 177), (80, 170), blur=.6)
    wear(a, cut(cat('keeper_fish'), hat, (60, 10, 330, 185)), 208, 72, 214, -2)
    return flip(a)


def h_sage():  # library: an old silver tabby in gold glasses, green eyes, a burgundy waistcoat, a teal book
    a = cat('keeper_library')
    ring = lambda cx, cy, r: E(cx, cy, r + 2.5, r + 2.5) * (1 - E(cx, cy, r - 4, r - 4))
    gold = U(ring(198, 123, 29), ring(283, 110, 28), stripe(228, 112, 252, 108, 6, .8), stripe(148, 133, 170, 125, 6, .8), stripe(308, 106, 315, 104, 7, .8))
    book = P((196, 228), (199, 206), (206, 198), (210, 190), (228, 192), (258, 208), (275, 192), (292, 182), (306, 184), (315, 194), (306, 232), (296, 260), (284, 265), (268, 276), (245, 277), (222, 270), (216, 240), blur=.6)
    paws = U(E(197, 256, 29, 26), E(304, 250, 22, 25))
    book = book * (1 - paws)
    sleeve = P((122, 240), (128, 215), (145, 204), (165, 208), (180, 225), (200, 232), (188, 262), (185, 284), (165, 284), (140, 272), (125, 258))
    sleeve = U(sleeve, P((304, 214), (320, 222), (336, 245), (333, 262), (320, 268), (326, 245), (315, 228)))
    vest = P((125, 205), (140, 193), (165, 198), (195, 214), (215, 240), (230, 270), (290, 270), (322, 272), (322, 294), (298, 302), (270, 316), (258, 306), (240, 319), (222, 316),
             (190, 304), (155, 296), (112, 284), (118, 262), (122, 240))
    sleeve = sleeve * (1 - paws)
    vest = vest * (1 - U(paws, sleeve, book))
    fur = 1 - U(gold, book, sleeve, vest, E(198, 124, 13, 14), E(275, 113, 12, 13), E(243, 126, 10, 7))
    a = ramp(a, fur, [(.15, '#3b3d46'), (.35, '#777b86'), (.55, '#b9bdc4'), (.72, '#e6e7e8'), (1, '#ffffff')])
    a = ramp(a, sleeve, [(.3, '#7a6a66'), (.55, '#c4b6ac'), (.75, '#ece3d6'), (.9, '#fbf7ee'), (1, '#ffffff')])
    a = ramp(a, vest, [(0, '#240812'), (.3, '#62182e'), (.55, '#9c2f4a'), (.8, '#d66a78'), (1, '#ffd0d0')])
    a = ramp(a, book, [(0, '#04161a'), (.25, '#0f4a52'), (.45, '#1d7a80'), (.6, '#3fa39c'), (.8, '#f2e8cc'), (1, '#fffaea')])
    a = eyes(a, '#6fbf3f', (198, 124, 13, 14), (275, 113, 12, 13))
    return flip(a)


def h_poppy():  # lantern: a black velvet cat with a cream bib, green eyes, a red poppy and a red paper lantern
    a = cat('vis7_sakura')
    flower = U(E(223, 78, 17, 17), E(207, 89, 17, 16), E(240, 90, 16, 18), E(214, 108, 16, 15), E(237, 107, 15, 15), E(225, 93, 20, 20),
               P((245, 85), (262, 86), (276, 82), (280, 92), (268, 100), (281, 104), (270, 108), (270, 114), (250, 112)),
               stripe(236, 120, 238, 150, 5, .8), stripe(242, 120, 251, 135, 5, .8), E(236, 166, 11, 12), E(254, 147, 10, 12))
    iris = U(E(109, 115, 14, 15), E(174, 132, 21, 15))
    fur = 1 - U(flower, iris, E(128, 137, 9, 7))
    a = ramp(a, fur, [(.3, '#0d0b12'), (.55, '#231f2c'), (.72, '#37313f'), (.84, '#524959'), (.95, '#8b7f8e'), (1, '#c9bcc4')])
    white = U(E(132, 150, 24, 15, 5), E(140, 222, 38, 40, 10), E(105, 352, 20, 12, 3), E(160, 355, 26, 14, 3), E(212, 352, 24, 13, 3), E(305, 222, 30, 22, 7)) * fur
    a = ramp(a, white, [(.3, '#4a3e48'), (.6, '#a39299'), (.75, '#dccdc8'), (.86, '#f7ede3'), (1, '#ffffff')])
    a = ramp(a, flower * sm(.0, .1, a[..., 0] - a[..., 1] + .02), [(.2, '#3f0308'), (.55, '#a80f16'), (.72, '#e32a22'), (.85, '#ff6440'), (1, '#ffd0a8')])
    a = eyes(a, '#b5d93a', (109, 115, 13, 14), (174, 132, 19, 14))
    s = cat('vis7_maple')
    lant = U(E(71, 288, 45, 44), P((50, 236), (94, 236), (96, 252), (49, 252)), P((51, 322), (91, 322), (88, 337), (55, 337)))
    l = cut(s, lant, (22, 196, 122, 342))
    h, sa, v = hsv(l[..., :3])
    paper = (1 - sm(.55, .68, sa)) * sm(.6, .75, v)
    l = ramp(l, paper, [(.4, '#8e1020'), (.65, '#d8323a'), (.82, '#ff6a4c'), (.95, '#ffd08a'), (1, '#fff0c0')])
    wear(a, l, 72, 292, 100)
    return flip(a)


def h_peaches():  # blossom: a peach longhair with a white bib, hazel-green eyes, a blossom crown and a mint scarf
    a = cat('res7_noodle_idle')
    scarf = P((124, 196), (135, 186), (165, 182), (195, 189), (220, 191), (245, 193), (262, 187), (290, 186), (315, 181), (338, 170), (348, 186), (348, 212), (335, 226), (312, 232), (297, 232),
              (293, 262), (289, 283), (291, 314), (280, 317), (240, 308), (212, 303), (202, 297), (212, 280), (214, 262), (222, 238), (226, 232), (200, 234), (170, 228), (145, 222), (128, 212), blur=.7)
    iris = U(E(231, 108, 21, 17), E(299, 98, 13, 16))
    fur = 1 - U(scarf, iris, E(279, 111, 10, 8), P((257, 126), (270, 134), (293, 124), (293, 142), (284, 150), (272, 146)))
    a = ramp(a, fur, [(.4, '#8c3f22'), (.62, '#d97c48'), (.76, '#f5a66c'), (.88, '#ffc996'), (1, '#ffeacc')])
    white = U(E(280, 132, 36, 22, 7), E(255, 165, 68, 24, 9), E(245, 285, 62, 60, 14), E(188, 355, 26, 18, 4), E(240, 355, 28, 18, 4), E(298, 350, 28, 20, 4), E(35, 215, 36, 34, 9)) * fur
    a = ramp(a, white, [(.4, '#9a6a58'), (.62, '#d9b6a4'), (.76, '#f5e2d4'), (.88, '#fff6ee'), (1, '#ffffff')])
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    a = ramp(a, scarf, [(0, '#0d3a30'), (.3, '#2f8a70'), (.45, '#55b595'), (.62, '#93d9bf'), (1, '#e8fff5')])
    a = eyes(a, '#9bbf3a', (231, 108, 20, 16), (299, 98, 12, 15))
    s = cat('res7_clover_idle')
    h, sa, v = hsv(s[..., :3])
    blooms = U(E(111, 93, 19, 23), E(155, 77, 26, 25), E(194, 50, 31, 25), E(243, 43, 20, 18), E(272, 46, 17, 17), E(295, 62, 14, 18))
    leafy = U(E(90, 95, 14, 9), E(94, 118, 19, 12), E(103, 132, 13, 8), E(137, 110, 13, 21), E(123, 65, 11, 14), E(188, 82, 17, 12), E(234, 62, 14, 9), E(220, 28, 12, 11), E(313, 76, 11, 8), E(157, 47, 11, 9),
              stripe(100, 100, 200, 50, 20, .8), stripe(200, 45, 300, 70, 14, .8))
    green = sm(52, 64, h) * (1 - sm(150, 175, h))
    crown = U(blooms, leafy * green)
    c = cut(s, crown, (70, 16, 326, 142))
    h, sa, v = hsv(c[..., :3])
    red = (1 - sm(20, 30, h) * (1 - sm(340, 350, h))) * sm(.55, .66, sa)
    c = ramp(c, red, [(.15, '#7a1d44'), (.4, '#e05a88'), (.6, '#ff93b4'), (.8, '#ffc6d6'), (1, '#fff0f4')])
    wear(a, c, 218, 54, 190, -4)
    return flip(a)


def h_skipper():  # kite: a round-faced ginger captain: navy-and-white cap, sky-blue star scarf, spyglass (nothing of the pilot)
    a = cat('vis7_comet')
    scarf = P((113, 154), (135, 158), (160, 162), (200, 163), (232, 160), (265, 152), (303, 151), (309, 166), (304, 184), (290, 180), (268, 192), (240, 206), (200, 211), (170, 205), (138, 202),
              (126, 208), (119, 235), (114, 260), (116, 290), (100, 290), (78, 280), (62, 272), (60, 248), (74, 224), (94, 195), (104, 180), (111, 166))
    glass = P((167, 263), (176, 254), (193, 244), (201, 229), (221, 210), (239, 199), (261, 191), (269, 175), (286, 166), (303, 172), (313, 188), (315, 207), (307, 218), (292, 224), (272, 222),
              (250, 233), (243, 245), (224, 259), (205, 268), (197, 278), (183, 285), (173, 278), blur=.6)
    iris = U(E(177, 96, 18, 15), E(251, 93, 17, 15))
    fur = 1 - U(scarf, glass, iris, E(217, 109, 10, 7))
    a = ramp(a, fur, [(.04, '#4a1c04'), (.13, '#a8501a'), (.22, '#dc7a2a'), (.32, '#f39b45'), (.5, '#ffc47a'), (.8, '#ffe8c4'), (1, '#fff8ea')])
    white = U(E(216, 126, 42, 24, 5), P((209, 58), (222, 60), (228, 104), (206, 104), blur=4), E(208, 258, 52, 66, 12), E(167, 354, 33, 20, 2), E(263, 354, 31, 20, 2)) * fur
    a = ramp(a, white, [(.04, '#7a5a48'), (.13, '#cfae98'), (.22, '#f3ded0'), (.32, '#fdf2e6'), (.6, '#ffffff'), (1, '#ffffff')])
    dark = U(stripe(190, 40, 196, 66, 7), stripe(216, 36, 216, 62, 7), stripe(242, 40, 236, 66, 7), stripe(120, 108, 148, 110, 8), stripe(284, 108, 312, 104, 8),
             stripe(60, 318, 110, 308, 14), stripe(68, 345, 115, 322, 14), stripe(96, 250, 130, 262, 12), stripe(290, 290, 330, 278, 13), stripe(292, 325, 334, 318, 13)) * fur * (1 - white)
    a = shade(a, dark, '#c2622a', .85)
    h, sa, v = hsv(a[..., :3])
    cloth = scarf * sm(180, 215, h)  # the gold stars stay
    a = ramp(a, cloth, [(0, '#06264a'), (.15, '#12649a'), (.3, '#2294cc'), (.45, '#57bdea'), (.8, '#d4f4ff')])
    s = cat('keeper_post')
    cap = U(P((96, 52), (106, 39), (130, 24), (160, 14), (190, 13), (216, 22), (220, 40), (223, 50), (227, 59), (249, 68), (248, 77), (232, 73), (207, 69), (180, 74), (156, 87), (130, 97), (116, 93), (108, 80), (100, 64), blur=.6), E(117, 83, 10, 10))
    c = cut(s, cap, (90, 8, 254, 102))
    at = lambda m: m[8:102, 90:254]
    crown = at(P((92, 52), (106, 36), (130, 20), (160, 10), (192, 9), (220, 20), (224, 40), (180, 42), (140, 54), (112, 68), (100, 66)))
    strap = at(P((110, 72), (140, 56), (180, 44), (220, 42), (224, 55), (184, 58), (150, 70), (118, 88)))
    c = ramp(c, 1 - np.maximum(crown, strap), [(0, '#050c22'), (.25, '#132350'), (.45, '#22397a'), (.8, '#6f86c8')])
    c = ramp(c, crown, [(.1, '#9aa6c4'), (.3, '#e4e8f2'), (.5, '#ffffff'), (1, '#ffffff')])
    c = ramp(c, strap, [(0, '#5a3404'), (.3, '#c4881a'), (.5, '#f2bc3a'), (.8, '#ffe59a')])
    wear(a, c, 214, 41, 138, -3)
    return flip(a)


def h_nutmeg():  # harvest: a cinnamon tabby with a cream muzzle, straw hat, forest waistcoat, pumpkin-orange bow
    a = cat('keeper_tea')
    cup = U(P((213, 213), (222, 209), (253, 207), (283, 211), (292, 217), (303, 216), (310, 224), (309, 233), (297, 244), (285, 250), (278, 262), (270, 270), (274, 273), (262, 277), (241, 276), (232, 271), (228, 262), (223, 248), (213, 232), (199, 226), (205, 221), (214, 224), blur=.6))
    bow = P((195, 186), (203, 182), (218, 186), (230, 190), (246, 183), (264, 178), (275, 179), (276, 195), (275, 208), (262, 209), (250, 205), (240, 206), (226, 210), (212, 220), (200, 219), (196, 205), (184, 197)) * (1 - cup)
    paws = U(E(204, 252, 22, 25), E(294, 263, 18, 17))
    sleeve = U(P((126, 238), (132, 212), (148, 199), (164, 203), (184, 222), (197, 228), (184, 250), (180, 280), (160, 279), (140, 272), (128, 258)),
               P((288, 196), (300, 205), (318, 232), (325, 258), (318, 268), (306, 275), (312, 245), (300, 226)))
    vest = P((132, 200), (150, 192), (175, 194), (195, 188), (275, 184), (288, 196), (300, 222), (306, 275), (308, 285), (290, 297), (265, 314), (250, 303), (235, 298), (222, 314), (206, 311), (180, 296), (150, 287), (120, 280), (124, 260))
    vest = vest * (1 - U(cup, bow, paws, sleeve))
    fur = 1 - U(cup, bow, sleeve, vest, E(187, 123, 12, 13), E(266, 110, 11, 12), E(235, 123, 9, 6))
    a = ramp(a, fur, [(.04, '#35130a'), (.14, '#7a3216'), (.25, '#a34a20'), (.4, '#c2662c'), (.55, '#dc8c48'), (.75, '#ffd3a0'), (1, '#fff1da')])
    white = U(E(237, 143, 40, 24, 6), E(234, 340, 26, 30, 7), E(198, 352, 33, 22, 3), E(274, 348, 32, 21, 3), E(82, 250, 30, 24, 4)) * fur
    a = ramp(a, white, [(.04, '#6a4a3c'), (.2, '#a98870'), (.45, '#d9bea0'), (.65, '#f2dfc2'), (.85, '#fdf1da'), (1, '#fff8ea')])
    dark = U(stripe(186, 52, 194, 78, 8), stripe(212, 46, 214, 80, 8), stripe(240, 48, 232, 72, 8), stripe(105, 120, 135, 126, 8), stripe(108, 148, 134, 148, 7),
             stripe(55, 290, 100, 280, 14), stripe(68, 325, 112, 308, 14), stripe(122, 320, 160, 322, 12), stripe(124, 345, 158, 344, 11), stripe(280, 318, 314, 310, 11)) * fur * (1 - white)
    a = shade(a, dark, '#a8532e', .85)
    a = ramp(a, vest, [(0, '#0c2414'), (.3, '#2c5c38'), (.55, '#4f8a55'), (.9, '#d4f0c8')])
    a = ramp(a, bow, [(0, '#4a1c02'), (.25, '#b4520c'), (.45, '#f08418'), (.62, '#ffa838'), (.9, '#ffe0a8')])
    a = eyes(a, '#e0a020', (187, 123, 12, 13), (266, 110, 11, 12))
    s = cat('res7_pepper_idle')
    hat = P((67, 166), (70, 149), (81, 134), (100, 116), (106, 94), (102, 76), (108, 56), (125, 35), (155, 17), (186, 11), (214, 18), (236, 34), (245, 36), (262, 32), (295, 37), (325, 48), (340, 70),
            (339, 89), (326, 106), (308, 110), (298, 96), (282, 80), (262, 66), (236, 62), (205, 70), (175, 85), (150, 101), (130, 118), (119, 135), (115, 160), (119, 189), (100, 193), (81, 183), blur=.6)
    c = cut(s, hat, (60, 8, 344, 196))
    h, sa, v = hsv(c[..., :3])
    band = sm(55, 66, h) * (1 - sm(150, 170, h))
    c = ramp(c, band, [(0, '#3a0c04'), (.25, '#8e2a12'), (.45, '#c4461e'), (.8, '#ffb070')])
    wear(a, c, 207, 74, 206, 2)
    return flip(a)


def h_viola():  # music: a white cat with lilac ears, tail and cap, violet eyes and blossom, a plum velvet jacket, gold bow tie
    a = cat('keeper_music')
    violin = P((217, 289), (228, 270), (245, 255), (255, 232), (270, 218), (282, 196), (286, 182), (273, 184), (271, 172), (283, 167), (290, 172), (295, 160), (296, 154), (311, 151), (321, 160), (320, 171),
               (329, 179), (323, 186), (318, 197), (307, 195), (297, 215), (290, 232), (298, 252), (300, 266), (291, 270), (292, 285), (294, 296), (287, 312), (270, 324), (250, 326), (233, 320), (220, 306), blur=.6)
    bowstick = U(stripe(174, 308, 266, 204, 9, .6))
    tie = P((176, 190), (186, 186), (212, 196), (235, 195), (255, 181), (266, 184), (266, 205), (258, 210), (235, 213), (216, 213), (196, 229), (184, 228), (178, 210), blur=.6)
    paws = U(E(184, 277, 32, 26), E(301, 236, 22, 23))
    feet = U(E(196, 352, 31, 20), E(281, 348, 29, 19))
    jacket = P((105, 262), (116, 236), (135, 212), (150, 199), (176, 196), (200, 213), (240, 212), (285, 192), (300, 200), (322, 230), (338, 248), (334, 264), (318, 272), (328, 290), (332, 320),
               (318, 366), (285, 368), (262, 366), (235, 368), (212, 366), (190, 366), (160, 366), (122, 362), (104, 320), (108, 292), (127, 283)) * a[..., 3]
    prop = U(violin, bowstick * (1 - paws), tie)
    jacket = jacket * (1 - U(prop, paws, feet))
    fur = 1 - U(prop, jacket, E(181, 126, 11, 12), E(258, 112, 10, 11))
    a = ramp(a, fur, [(.08, '#3b2a4a'), (.22, '#8a76a4'), (.34, '#c9bcd8'), (.46, '#eee8f0'), (.65, '#fbf8f6'), (1, '#ffffff')])
    lilac = U(E(215, 62, 80, 30, 9), P((40, 230), (115, 230), (112, 300), (125, 360), (50, 360), blur=3), E(120, 75, 36, 55, 3), E(262, 55, 30, 46, 3)) * fur
    a = shade(a, lilac, '#b9a2d4')
    for q in (stripe(194, 50, 200, 76, 7), stripe(218, 46, 219, 78, 7), stripe(243, 48, 236, 72, 7), stripe(55, 290, 100, 280, 14), stripe(68, 325, 112, 308, 14)):
        a = shade(a, q * fur, '#a98cc8', .9)
    a = ramp(a, jacket, [(.3, '#1e0828'), (.5, '#451a58'), (.68, '#6e2f86'), (.82, '#8f48a6'), (1, '#d8a4e4')])
    a = shade(a, ndi.gaussian_filter(np.roll(U(violin, paws), (6, -5), (0, 1)), 4) * jacket, '#4a2a60', .7)
    for q in (stripe(152, 200, 214, 250, 6, .7), stripe(214, 250, 256, 205, 6, .7)):  # satin lapels
        a = ramp(a, q * jacket, [(.1, '#8a5a10'), (.4, '#e8b23c'), (.8, '#ffe08a')])
    a = ramp(a, tie, [(0, '#3a2002'), (.25, '#a66c08'), (.45, '#efb520'), (.62, '#ffd65a'), (.9, '#fff3c0')])
    a = eyes(a, '#9a6cf0', (181, 126, 11, 12), (258, 112, 10, 11))
    s = cat('vis7_sakura')
    h, sa, v = hsv(s[..., :3])
    fl = U(E(223, 78, 17, 17), E(207, 89, 17, 16), E(240, 90, 16, 18), E(214, 108, 16, 15), E(237, 107, 15, 15), E(225, 93, 20, 20))
    c = cut(s, fl, (188, 58, 260, 126))
    c = ramp(c, c[..., 3] * sm(.0, .1, c[..., 0] - c[..., 1]), [(.3, '#3a1060'), (.6, '#8c4fd0'), (.75, '#b383ee'), (.88, '#dcc2ff'), (1, '#f8f0ff')])
    wear(a, c, 141, 71, 62, 12)
    return flip(a)


HOSTS = {'tofu': h_tofu, 'marlin': h_marlin, 'sage': h_sage, 'poppy': h_poppy, 'peaches': h_peaches, 'skipper': h_skipper, 'nutmeg': h_nutmeg, 'viola': h_viola}

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'rooms'
    if what == 'hosts':
        for name, make in HOSTS.items():
            a = make()
            Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'vis7_{name}.webp'), 'WEBP', quality=90, method=6)
        sys.exit()
    for i, (name, build) in enumerate(ROOMS.items()):
        if sys.argv[2:] and name not in sys.argv[2:]:
            continue
        rng = np.random.default_rng(100 + i)
        img = np.zeros((H, W, 3), np.float32)
        build(img, rng)
        img = np.clip(img + fast_noise(H, W, 1.2, rng)[..., None] * .006, 0, 1)
        for q in (82, 74, 66, 58):
            save(img, 'bg_' + name, q)
            kb = os.path.getsize(os.path.join(OUT, f'bg_{name}.webp')) // 1024
            if kb <= 92:
                break
        print(name, kb, 'KB')
