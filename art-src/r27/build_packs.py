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

# ---- hosts: a painted cat with a new coat and an accessory cut from another painted cat (384px, like the other vis7) ----
def cat(name):  # untrimmed, so the cut coordinates below are the art's own
    return np.asarray(Image.open(os.path.join(A, 'r7', name + '.webp')).convert('RGBA').resize((384, 384), Image.LANCZOS), np.float32) / 255


def area(pts=None, e=None, blur=1.2):
    if e:
        cx, cy, rx, ry = e
        return mask(lambda d, k: d.ellipse([(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k], fill=255), 384, 384, blur=blur)
    return mask(lambda d, k: d.polygon([(x * k, y * k) for x, y in pts], fill=255), 384, 384, blur=blur)


def hue_in(a, h0, h1, smin=.0, smax=1.01, vmin=0., vmax=1.01):  # soft selection
    h, s, v = hsv(a[..., :3])
    hm = sm(h0 - 4, h0 + 4, h) * (1 - sm(h1 - 4, h1 + 4, h)) if h0 <= h1 else 1 - sm(h1 - 4, h1 + 4, h) * (1 - sm(h0 - 4, h0 + 4, h))
    return hm * sm(smin - .05, smin + .05, s) * (1 - sm(smax - .05, smax + .05, s)) * sm(vmin - .05, vmin + .05, v) * (1 - sm(vmax - .05, vmax + .05, v))


def ramp(a, m, stops):  # luminance -> [(lum, colour)], so the fur's painted shading stays
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32)
    x = [p for p, _ in stops]
    col = np.stack([rgb(c) for _, c in stops])
    out = np.dstack([np.interp(lum, x, col[:, i]) for i in range(3)])
    a = a.copy()
    a[..., :3] = lerp(a[..., :3], out, np.clip(m, 0, 1)[..., None])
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


def h_tofu():  # snow: the toy keeper, silver-blue coat, a red winter set
    a = cat('keeper_toy')
    green = hue_in(a, 62, 175, .08)
    coat = hue_in(a, 8, 44, .34) * (1 - green) * (1 - area(e=(232, 232, 40, 38)))  # (the mouse keeps its own colour)
    a = ramp(a, coat, [(0, '#2c3446'), (.35, '#5d6c85'), (.6, '#96a6bd'), (.82, '#cdd8e6'), (1, '#f4f8ff')])
    return ramp(a, green, [(0, '#3c0d12'), (.3, '#8f2630'), (.55, '#d5474a'), (.8, '#f58a7c'), (1, '#ffd9d0')])


def h_marlin():  # seaside: the cream cat, a sandy brown coat, a sun hat and a sea-blue collar
    a = cat('res7_mochi_idle')
    red = hue_in(a, 345, 16, .55) * area([(120, 190), (384, 190), (384, 300), (120, 300)])
    coat = (1 - red) * (1 - hue_in(a, 30, 52, .6, vmin=.55)) * hue_in(a, 0, 50, .08, .62, .45)
    coat *= 1 - area(e=(262, 104, 50, 20)) * .8  # eyes and nose stay
    coat *= 1 - area(e=(302, 123, 24, 22))
    a = ramp(a, coat, [(.2, '#4a2c1c'), (.55, '#a8714a'), (.75, '#d9a875'), (.9, '#f3d9b0'), (1, '#fff3dc')])
    a = ramp(a, red, [(0, '#062a3a'), (.3, '#1b6f8f'), (.55, '#2fa3bd'), (1, '#c8f4f8')])
    s = cat('res7_pepper_idle')
    straw = np.maximum(hue_in(s, 24, 56, .3, vmin=.45), hue_in(s, 58, 150, .12, vmin=.2))
    brim = area([(66, 118), (72, 62), (120, 16), (210, 6), (300, 28), (338, 50), (330, 92), (292, 86), (240, 66), (170, 80), (130, 122), (112, 168), (78, 166)])
    m = ndi.gaussian_filter(np.clip(ndi.binary_closing(straw * brim > .4, iterations=3).astype(np.float32), 0, 1), .8)
    hat = cut(s, m, (60, 0, 344, 176))
    g = hue_in(hat, 58, 150, .1)
    hat = ramp(hat, g, [(0, '#082c40'), (.4, '#1f7fa0'), (.7, '#56c0d0'), (1, '#d8fbff')])
    wear(a, hat, 236, 52, 206, -10)
    return a


def h_sage():  # library: the grey tabby in glasses, a chocolate coat and a navy waistcoat
    a = cat('keeper_library')
    green = hue_in(a, 55, 170, .12)
    coat = np.maximum(hue_in(a, 0, 360, 0, .30, .2, .93), hue_in(a, 10, 45, .05, .50, .15, .8)) * (1 - green)
    coat = ndi.gaussian_filter(coat, 1.0)
    coat *= 1 - area([(108, 232), (140, 190), (200, 206), (262, 190), (268, 248), (212, 272), (140, 262)])
    a = ramp(a, coat, [(.1, '#1c0f0a'), (.4, '#4e2f20'), (.62, '#7d523a'), (.8, '#c19a78'), (.95, '#f6e6d0')])
    return ramp(a, green, [(0, '#0a1230'), (.3, '#233a72'), (.55, '#3f63a8'), (1, '#c6d6ff')])


def h_poppy():  # lantern: the cream sitter as a blue-grey, a gold blossom and a red paper lantern
    a = cat('vis7_sakura')
    flower = area(e=(232, 108, 50, 56)) * np.maximum(hue_in(a, 315, 12, .18), hue_in(a, 40, 160, .2))
    coat = hue_in(a, 5, 52, .05, .92, .3) * (1 - flower) * (1 - area(e=(128, 137, 17, 13))) * (1 - area(e=(182, 148, 18, 13)) * .9)
    a = ramp(a, coat, [(.3, '#232838'), (.6, '#4f5a74'), (.78, '#7d89a6'), (.9, '#aab6cf'), (1, '#e4ecfb')])
    a = ramp(a, flower, [(.2, '#7a3a08'), (.6, '#e8931c'), (.8, '#ffc43d'), (1, '#fff2b8')])
    s = cat('vis7_maple')
    lant = np.maximum(area(e=(73, 292, 42, 40)), area([(58, 236), (90, 236), (92, 258), (56, 258)]))
    lant = np.maximum(lant, area([(48, 322), (98, 322), (92, 338), (54, 338)]))
    l = cut(s, lant, (26, 230, 122, 344))
    paper = hue_in(l, 20, 75, 0, .62, .6)
    l = ramp(l, paper, [(.4, '#8e1020'), (.65, '#d8323a'), (.82, '#ff6a4c'), (.95, '#ffd08a'), (1, '#fff0c0')])
    wear(a, l, 78, 300, 96)
    return a


def h_peaches():  # blossom: the fluffy white cat, peach fur, a mint scarf and a flower behind the ear
    a = cat('res7_noodle_idle')
    blue = hue_in(a, 190, 250, .14) * (1 - area(e=(228, 100, 26, 24))) * (1 - area(e=(293, 108, 20, 22)))
    coat = (1 - blue) * hue_in(a, 0, 360, 0, .34, .55)
    coat *= (1 - area(e=(228, 100, 27, 27))) * (1 - area(e=(293, 108, 21, 24))) * (1 - area(e=(268, 138, 34, 24)) * .7)
    a = ramp(a, coat, [(.45, '#a85a3c'), (.68, '#e59a70'), (.82, '#ffc29a'), (.93, '#ffe2c6'), (1, '#fff6ea')])
    a = ramp(a, blue, [(0, '#0d3a30'), (.35, '#2f8a70'), (.6, '#69c7a4'), (.85, '#c4f2de'), (1, '#f0fff8')])
    s = cat('vis7_sakura')
    fl = area(e=(226, 92, 40, 38)) * hue_in(s, 318, 14, .2) + area(e=(226, 92, 15, 15))
    fl = ndi.gaussian_filter(ndi.binary_closing(fl > .4, iterations=3).astype(np.float32), .8)
    wear(a, cut(s, fl, (180, 48, 276, 138)), 150, 62, 82, 14)
    return a


def h_skipper():  # kite: the aviator, a ginger coat and a sky-blue scarf
    a = cat('res7_captain_idle')
    red = hue_in(a, 345, 16, .5, vmin=.35) * area([(150, 150), (384, 150), (384, 340), (150, 340)])
    grey = hue_in(a, 0, 360, 0, .46, .12, .86) * (1 - red) * (1 - hue_in(a, 20, 55, .3, 1.01, .62))
    grey *= (1 - area(e=(246, 108, 56, 24)) * .9) * (1 - area([(118, 0), (300, 0), (308, 60), (190, 80), (150, 170), (108, 160)]))
    a = ramp(a, grey, [(.1, '#3a1604'), (.35, '#8d3f0e'), (.55, '#d06f1f'), (.72, '#f5a14a'), (.9, '#ffe0b4')])
    return ramp(a, red, [(0, '#0a1c44'), (.3, '#2058a8'), (.55, '#3f8fe0'), (.85, '#bfe2ff')])


def h_nutmeg():  # harvest: the tuxedo tea cat, a dark ginger coat, a forest waistcoat, a pumpkin-orange bow and a beret
    a = cat('keeper_tea')
    vest = hue_in(a, 345, 22, .55, vmin=.3) * area([(100, 195), (300, 195), (300, 340), (100, 340)])
    bow = hue_in(a, 50, 160, .15) * area([(140, 180), (260, 180), (260, 240), (140, 240)])
    dark = hue_in(a, 0, 360, 0, .75, 0, .5) * (1 - vest)
    dark *= (1 - area(e=(151, 133, 17, 17))) * (1 - area(e=(222, 135, 17, 17)))
    a = ramp(a, dark, [(0, '#3a1604'), (.12, '#7c3710'), (.25, '#aa5a1e'), (.4, '#c97a30'), (.55, '#e3a15a')])
    a = ramp(a, vest, [(0, '#0c2414'), (.3, '#2c5c38'), (.55, '#4f8a55'), (.9, '#d4f0c8')])
    a = ramp(a, bow, [(0, '#4a1c02'), (.3, '#a8480c'), (.55, '#ee7c1c'), (.9, '#ffd9a0')])
    s = cat('vis7_hazel')
    beret = area([(130, 40), (180, 12), (228, 8), (240, 30), (276, 54), (288, 96), (270, 120), (232, 100), (180, 70), (134, 62)])
    beret *= np.maximum(hue_in(s, 22, 48, .72, vmin=.5), area(e=(222, 70, 28, 26)))
    b = ndi.gaussian_filter(ndi.binary_closing(beret > .4, iterations=2).astype(np.float32), .8)
    wear(a, cut(s, b, (120, 0, 300, 130)), 150, 62, 134, 16)
    return a


def h_viola():  # music: the siamese violinist as a blue point, a plum bow tie
    a = cat('keeper_music')
    violin = area([(228, 196), (270, 176), (290, 130), (330, 150), (322, 190), (300, 196), (296, 250), (266, 320), (196, 334), (186, 304), (206, 270), (150, 250), (160, 232), (214, 250)])
    violin *= np.maximum(hue_in(a, 8, 48, .66, vmin=.22), area([(262, 190), (330, 135), (326, 190), (298, 196), (290, 250), (262, 316), (196, 330), (190, 306), (214, 268), (156, 248), (164, 236), (218, 250)]) * hue_in(a, 8, 48, .3, vmin=.15))
    bow = hue_in(a, 345, 16, .55, vmin=.35) * area([(150, 180), (260, 180), (260, 250), (150, 250)])
    body = (1 - violin) * (1 - bow) * (1 - area(e=(179, 127, 13, 14))) * (1 - area(e=(257, 114, 11, 13)))
    fur = body * hue_in(a, 0, 360, 0, 1.01)
    a = ramp(a, fur, [(.04, '#10142a'), (.2, '#323d66'), (.36, '#5b6b96'), (.56, '#97a3c4'), (.74, '#d3d9ea'), (.9, '#f7f8ff')])
    return ramp(a, bow, [(0, '#240a36'), (.3, '#5d2384'), (.55, '#9a4cc4'), (.9, '#ecd0ff')])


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
