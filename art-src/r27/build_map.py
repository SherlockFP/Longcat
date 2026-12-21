# R27 map lane: the 12 chapter plates of the level map -> public/assets/r27/map_NN.webp (780 px wide, alpha at the top edge:
# the ground fades into the next chapter while houses and trees stay solid). Needs numpy, scipy, pillow, node.
#   python art-src/r27/build_map.py [chapters, e.g. 1 4 12]
import json
import subprocess
import sys
import paint as P
from paint import *

OUT = os.path.join(A, 'r27')
M = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {MAP} from './data/hub.js';console.log(JSON.stringify(MAP))"], cwd=P.ROOT))
EXT, HW = M['ext'], 35
W, H = M['w'] * S, (M['h'] + EXT) * S
yl = lambda lv: EXT + M['h'] - M['base'] - (lv - 1) * M['gap']  # design y of a level (fractions allowed)

def bare(a):  # the tree without its birdhouse
    a = a.copy()
    h, w = a.shape[:2]
    a[int(h * .475):int(h * .68), int(w * .56):, 3] = 0
    a[int(h * .425):int(h * .5), int(w * .63):int(w * .82), 3] = 0
    return a


def fruit(a, hue, sat=1., val=1.):  # lemons -> apples, blossoms or plain leaves
    h, s, v = hsv(a[..., :3])
    m = sm(36, 42, h) * (1 - sm(56, 64, h)) * sm(.55, .7, s) * sm(.6, .75, v)
    c = unhsv(np.full_like(h, hue), np.clip(s * sat, 0, 1), np.clip(v * val, 0, 1))
    return np.dstack([lerp(a[..., :3], c, m[..., None]), a[..., 3]])


HOUSETREE = crop(load('town_tree'), b=.775, feather=.10)
TREE = crop(bare(load('town_tree')), b=.775, feather=.10)
LEMON = crop(load('decor_roof_lemon'), b=.66, feather=.14)
ROUND = fruit(LEMON, 88, .72, .78)
APPLE = fruit(LEMON, 6, 1, .95)
BUSH = load('map_prop_bush')
LEAFY = crop(load('decor_counter_plant'), b=.62, feather=.12)
FERN = crop(load('map_prop_fern'), b=.58, feather=.14)
BED = crop(load('decor_patio_planters'), b=.62, feather=.22)
ROSES = crop(load('up_florist'), t=0, b=.55, l=.05, feather=.16)
CANOPY = crop(load('town_tree'), b=.42, feather=.16)
def crate():  # the fish box beside the fishmonger's door, cut off the wall
    a = crop(load('street_fish'), l=.095, t=.795, r=.305)
    h, sa, v = hsv(a[..., :3])
    hh, ww = h.shape
    wall = sm(62, 72, h) * (1 - sm(165, 180, h)) * sm(.18, .24, sa)
    step = np.arange(ww)[None] / ww > .965
    a[..., 3] *= (1 - ndi.gaussian_filter(np.maximum(wall, step * 1.), .7)).clip(0, 1)
    return trim(a)


CRATE = crate()
TALL = stack([(TREE, 300, 880, 330), (CANOPY, 215, 700, 230), (CANOPY, 392, 690, 230), (CANOPY, 300, 610, 300)])  # a big old tree
CAFE = stack([(load('floor_ground'), 300, 880, 560), (load('floor_lit'), 300, 880 - 270, 540), (load('roof_gable'), 300, 880 - 520, 580)])

# hue, saturation, value of the leaves per chapter mood
FOL = dict(spring=[(95, 1, 1), (82, 1.05, 1.06), (112, .9, .95)], autumn=[(28, 1.25, 1.12), (44, 1.2, 1.14), (12, 1.2, 1.05), (74, 1, 1)],
           snow=[(150, .45, .98), (165, .4, 1.02), (120, .45, .95)], tea=[(140, .85, .82), (118, .9, .86), (160, .8, .84)],
           palm=[(88, 1, 1.05), (105, 1, 1), (72, 1, 1.08)], candy=[(100, .75, 1.08), (348, .55, 1.32), (120, .7, 1.05), (352, .48, 1.36)],
           russet=[(18, 1.15, 1), (34, 1.15, 1.04), (64, .95, .92), (5, 1.05, .95)], bloom=[(346, .50, 1.36), (96, 1, 1.03), (326, .40, 1.34), (84, 1, 1.06)],
           toy=[(168, .75, 1.06), (92, .9, 1.08), (20, .55, 1.3)], frost=[(205, .4, 1.05), (185, .35, 1.02), (225, .35, 1.06)],
           gold=[(58, 1.05, 1.05), (92, .9, .92), (36, 1.15, 1.08)], night=[(178, .7, .78), (200, .6, .8), (158, .7, .74)])


class Scene:
    def __init__(s, n, seed, fol, snowy=0):
        s.n, s.rng, s.fol, s.snowy = n, np.random.default_rng(seed), FOL[fol], snowy
        off = M['road'][n - 1]
        pv = M['road'][n - 2]
        pts = [(M['cx'] + pv[8], EXT + 2 * M['h'] - M['base'] - 8 * M['gap']), (M['cx'] + pv[9], EXT + 2 * M['h'] - M['base'] - 9 * M['gap']), (M['cx'], EXT + M['h'])]
        pts += [(M['cx'] + o, yl(i + 1)) for i, o in enumerate(off)] + [(M['cx'], EXT)]
        # over the top edge the road already follows the next chapter, so the two roads melt into one
        pts += [(M['cx'] + o, EXT - M['base'] - i * M['gap']) for i, o in enumerate(M['road'][n % 12][:3])]
        s.line = catmull(np.array(pts, np.float64) * S)
        cy, r = yl(10) + 8, 88
        s.cxs = np.interp(np.arange(H), s.line[::-1, 1], s.line[::-1, 0]) / S
        s.items, s.glow, s.paths, s.occ = [], [], [], np.zeros((H // S, W // S), bool)
        s.water = s.occ.copy()
        q = r * np.sqrt(np.clip(1 - ((np.arange(H) / S - cy) / (r * .8)) ** 2, 0, 1))  # the boss square is part of the road
        on = q > 0
        s.lo = np.where(on, np.minimum(s.cxs - HW, M['cx'] + off[9] - q), s.cxs - HW)
        s.hi = np.where(on, np.maximum(s.cxs + HW, M['cx'] + off[9] + q), s.cxs + HW)
        for y in range(H // S):
            s.occ[y, max(0, int(s.lo[y * S] - 7)):int(s.hi[y * S] + 7)] = 1

    def wet(s, x, y):
        return bool(s.water[int(np.clip(y, 0, H // S - 1)), int(np.clip(x, 0, W // S - 1))])

    def pond(s, img, m, pal):
        water(img, m, pal, s.rng)
        s.water |= ndi.binary_dilation(m[::S, ::S] > .4, iterations=4)
        s.occ |= ndi.binary_dilation(m[::S, ::S] > .4, iterations=7)

    # does a sprite (x middle, foot y, width, height) touch the road or the boss square?
    def onroad(s, x, y, w, h, k=.47):
        a, b = max(0, int((y - h) * S)), int(min(H - 1, y * S)) + 1
        return bool(((s.lo[a:b] < x + w * k) & (s.hi[a:b] > x - w * k)).any())

    def leaf(s, a, k=None):
        h, sa, v = s.fol[s.rng.integers(len(s.fol)) if k is None else k % len(s.fol)]
        a = leaves(a, h, sa, v)
        return snow(a, .09) if s.snowy else a

    # stand a sprite at (x middle, level) with its foot on the ground; glow = its lights shine after the grading
    def at(s, a, x, lv, w, glow=0, solid=.55, snowk=1, sh=1):
        if isinstance(a, str):
            a = load(a)
        a = size(a, w * S)
        if s.snowy and snowk:
            a = snow(a, .035)
        h = a.shape[0] / S
        y = max(yl(lv), h + 4)  # nothing is cut off by the plate's upper edge
        s.items.append((a, (x - w / 2) * S, y * S, glow, sh))
        s.occ[max(0, int(y - h * solid)):int(y + 4), max(0, int(x - w / 2 + 3)):max(0, int(x + w / 2 - 3))] = 1
        return x, y, h

    # hug the road on one side: the nearest x where the whole sprite clears the kerb
    def by(s, side, lv, a, w, gap=7, dx=0, **k):
        if isinstance(a, str):
            a = load(a)
        h = a.shape[0] * w / a.shape[1]
        y = yl(lv)
        q = slice(max(0, int((y - h * .9) * S)), int((y + 6) * S))
        x = s.lo[q].min() - gap - w / 2 - dx if side < 0 else s.hi[q].max() + gap + w / 2 + dx
        s.at(a, x, lv, w, **k)
        return x

    # a house with its corner: trees behind, shrubs at both corners, something small in front
    def house(s, side, lv, name, w=146, paint=None, gap=9, dx=0, back=1, front=None, glow=1, mirror=0):
        a = CAFE if name == 'cafe' else load('street_' + name)
        if paint:
            a = walls(a, rgb(paint))
        if mirror:
            a = flip(a)
        x = s.by(side, lv, a, w, gap, dx, glow=glow, solid=.8)
        r = s.rng
        k = int(r.integers(4))
        s.paths.append((x, lv, side, w))
        for q in ((-1, 1) if back > 1 else (side,)) if back else ():
            wt = w * r.uniform(.56, .68)
            xt = x + q * w * .55
            if q != side:  # never over the road
                xt = min(xt, s.cxs[int(yl(lv + .5) * S)] - HW - wt * .42) if side < 0 else max(xt, s.cxs[int(yl(lv + .5) * S)] + HW + wt * .42)
            s.at(s.leaf(TALL if r.random() < .55 else TREE, k), xt, lv + .24, wt)
        for q in (-1, 1):
            if 0 < x + q * w * .5 < 390:
                s.at(s.leaf([BUSH, ROUND, FERN][r.integers(3)], k), x + q * w * .47, lv - .05 - .03 * r.random(), w * r.uniform(.2, .27))
                s.at(s.leaf(BUSH), x + q * w * .36, lv - .09, w * r.uniform(.13, .17), solid=.9)
        if front:
            for f, fx, fw in front:
                s.at(f, x + fx * w, lv - .11, fw)
        return x

    def tree(s, side, lv, w=78, kind=None, gap=5, dx=0, k=None):
        return s.by(side, lv, s.leaf([TREE, ROUND][s.rng.integers(2)] if kind is None else kind, k), w, gap, dx, solid=.4)

    # a hedge that follows the kerb
    def hedge(s, side, a, b, w=31, k=0, step=.155):
        for lv in np.arange(b, a, -step):
            y = yl(lv)
            q = slice(int((y - w * .8) * S), int(y * S))
            x = s.lo[q].min() - w * .46 if side < 0 else s.hi[q].max() + w * .46
            s.at(s.leaf(CANOPY if s.rng.random() < .8 else BUSH, k), x + s.rng.uniform(-1.5, 1.5), lv, w * s.rng.uniform(.95, 1.12), solid=.9)

    # fill what is still empty with groves: one or two trees, shrubs in front of them, all of one family
    def fill(s, n=26, big=(62, 92), pool=None, odd=()):
        pool = pool or [TREE, TREE, TALL, ROUND, APPLE]
        lo, hi = EXT * .12, yl(.82)

        def free(a, x, y, w, m=.03):
            h = a.shape[0] * w / a.shape[1]
            b = s.occ[max(0, int(y - h * .62)):int(y + 3), max(0, int(x - w * .40)):max(1, int(x + w * .40))]
            return b.size and b.mean() <= m and not s.onroad(x, y, w, h)
        done = 0
        for _ in range(n * 60):
            if done >= n:
                break
            y = s.rng.uniform(lo + 60, hi)
            x = s.rng.uniform(-6, 396)
            k = int(s.rng.integers(len(s.fol)))
            i = s.rng.integers(len(pool) + len(odd))
            a = pool[i] if i < len(pool) else odd[i - len(pool)]
            w = s.rng.uniform(*big) * (.9 if a is ROUND or a is APPLE else 1)
            if done > n * .6:
                w *= .72
            if not free(a, x, y, w):
                continue
            lv = lambda y: 1 + (yl(1) - y) / M['gap']
            s.at(s.leaf(a, k) if i < len(pool) else a, x, lv(y), w, solid=.62)
            done += 1
            q = s.rng.choice([-1, 1])
            for a2, dx, dy, k2 in ((pool[s.rng.integers(len(pool))], .62 * q, -9, .74), (BUSH, .40 * q, 7, .44), (FERN, -.42 * q, 5, .40), (ROUND, .05, 11, .36), (BUSH, -.62 * q, 9, .30)):
                w2 = w * k2 * s.rng.uniform(.88, 1.1)
                x2, y2 = x + dx * w, y + dy
                if s.onroad(x2, y2, w2, w2) or s.rng.random() < .2 or y2 > hi or s.wet(x2, y2):
                    continue
                s.at(s.leaf(a2, k if a2 is not BUSH else None), x2, lv(y2), w2, solid=.5)

    # small things flat on the ground
    def litter(s, img, n, make, clear=5):
        for _ in range(n):
            x, y = s.rng.uniform(0, W), s.rng.uniform(0, H)
            if s.lo[int(y)] - clear < x / S < s.hi[int(y)] + clear or s.wet(x / S, y / S):
                continue
            a = make(s.rng)
            over(img, a, x, y)


def plate(n, seed, pal, hills, stone, build, fol, kind='cobble', snowy=0, ground=None, grade=None, night=0, lit=(1, 1, 1), tufts=None, bits=None, plaza=True, sun=.10):
    s = Scene(n, seed, fol, snowy)
    rng = s.rng
    img = (ground or lawn)(H, W, pal, rng) if ground else lawn(H, W, pal, rng, [(yl(l) * S, am, ph) for l, am, ph in hills])
    build(s, img)  # may paint water into img, adds the sprites
    # a worn verge along the road, and a trodden path from every door
    yy, xx = np.mgrid[0:H, 0:W]
    way = np.zeros((H, W), np.float32)
    for x, lv, side, w in s.paths:
        y = yl(lv) + 3
        way = np.maximum(way, 1 - sm(.72, 1.05, np.hypot((xx / S - x) / (w * .62), (yy / S - y - 2) / 15) + fast_noise(H, W, 10, rng) * .05))
        x1 = s.cxs[int(np.clip((y + 12) * S, 0, H - 1))]
        a, b = sorted((x, x1))
        yp = y + 4 + 9 * sm(0, 1, np.abs(xx / S - x) / (abs(x1 - x) + 1))
        way = np.maximum(way, (1 - sm(7, 10.5, np.abs(yy / S - yp) + fast_noise(H, W, 8, rng) * 1.2)) * (xx / S > a) * (xx / S < b))
    ed = np.clip(ndi.gaussian_filter(way, 1.2) - ndi.gaussian_filter(np.pad(way, ((0, 5), (3, 0)))[5:, :-3], 2), 0, 1)
    pc = rgb(stone[2]) * .55 + rgb(stone[4]) * .45
    img[...] = lerp(img, pc * (1 + fast_noise(H, W, 5, rng) * .02 + brush(H, W) * .02)[..., None], (way * .82)[..., None]) * (1 - ed * .35)[..., None]
    ss, d = road_field(H, W, s.line)
    ad = np.abs(d)
    verge = 1 - sm(HW * S, (HW + 13) * S, ad + fast_noise(H, W, 9, rng) * 5)
    img[...] = lerp(img, rgb(stone[4]) * rgb(pal[1]) ** .35, (verge * .42)[..., None])
    hw = np.full((H, W), HW * S, np.float32)
    pz = None
    if plaza:  # the boss square: level 10
        cx, cy = (M['cx'] + M['road'][n - 1][9]) * S, (yl(10) + 8) * S
        an = np.arctan2((yy - cy) / .8, xx - cx)
        r = np.hypot(xx - cx, (yy - cy) / .8).astype(np.float32)
        if kind != 'planks':
            pave(img, r, (an * 74 * S * .8).astype(np.float32), r, 88 * S, stone, rng)
        else:
            pave(img, yy.astype(np.float32), xx.astype(np.float32), r, 88 * S, stone, rng, 'planks')
        pz = r
    m = pave(img, ss, d, ad if pz is None else np.where(pz < 82 * S, 9999, ad), HW * S, stone, rng, kind)
    if hasattr(s, 'after_road'):
        s.after_road(img, ss, d)
    if tufts:
        s.litter(img, 150, lambda r: tuft(r.uniform(10, 19), tufts, r), 1)
        for _ in range(90):  # grass leaning over the kerb
            y = rng.uniform(0, H - 1)
            q = rng.choice([-1, 1])
            x = s.cxs[int(y)] * S + q * (HW * S + rng.uniform(4, 10))
            if (pz is None or pz[int(y), int(np.clip(x, 0, W - 1))] > 90 * S) and not s.wet(x / S, y / S):
                t = tuft(rng.uniform(13, 21), tufts, rng)
                over(img, t, x - t.shape[1] / 2, y)
    s.litter(img, 70, lambda r: pebble(r.uniform(7, 17), stone[1 + r.integers(3)], r), 2)
    if bits:
        for a, cnt, w0, w1 in bits:
            s.litter(img, cnt, lambda r, a=a: size(a, r.uniform(w0, w1)), 6)
    # one dome of light and shade over the whole ground
    img *= (1 + sun * np.clip(fast_noise(H, W, 120, rng, 190), -1.6, 1.6) * .5)[..., None]
    if n == 1:  # nothing below chapter 1: grass and road melt into the flat ground colour the page continues with
        e = sm(0, 1, (yy / S - (H / S - 190) + fast_noise(H, W, 22, rng) * 14) / 165)
        e = np.maximum(e, sm(H / S - 14, H / S - 2, yy / S))
        img[...] = lerp(img, rgb(pal[1]), e[..., None])
    items = sorted(s.items, key=lambda i: i[2])
    far, near = cast(H, W, [(a, x, y) for a, x, y, g, sh in items if sh])
    shc = rgb('#2a2340') if not night else rgb('#050a20')
    for q in (far, near):
        img[...] = lerp(img, img * (shc * .9 + .02), (q * 1.25)[..., None].clip(0, .8))
    # ground alpha: fades out over the extension; sprites stay solid
    al = np.ones((H, W), np.float32)
    al[:EXT * S] = sm(.05, .95, (np.arange(EXT * S) / (EXT * S))[:, None] + .06 * fast_noise(EXT * S, W, 30, rng))
    cv = np.dstack([img.clip(0, 1), al])
    glow = np.zeros((H, W, 3), np.float32)
    for a, x, y, g, sh in items:
        a = a.copy()
        h = a.shape[0]
        a[..., :3] *= (1 - .13 * sm(.72, 1, np.arange(h) / h) * (h > 60))[:, None, None]  # grounded: the foot is a touch darker
        over(cv, a, x, y)
        if night and h:
            over(glow, np.dstack([a[..., :3] * 0, a[..., 3]]), x, y)
            if g:
                hh, sa, v = hsv(a[..., :3])
                e = sm(.82, .97, v) * sm(.34, .55, sa) * (1 - sm(58, 66, hh)) * sm(24, 32, hh) * a[..., 3]
                stampc(glow, a[..., :3] * e[..., None] * g, x, y)
    c = cv[..., :3]
    if grade:
        c = grade(c)
    if night:
        bl = sum(ndi.gaussian_filter(glow, (q, q, 0)) * k for q, k in ((5, .5), (14, .7), (40, 1.0)))
        c = 1 - (1 - c.clip(0, 1)) * (1 - (bl * np.array(lit) * night).clip(0, .9))
        c = c * (1 - glow.max(-1, keepdims=True) * .7) + glow * .95 * np.array([1, .96, .86]) * .9
        for x, y, r, k in s.glow:  # pools of lamp light on the ground
            q = np.exp(-(((xx - x * S) / (r * S)) ** 2 + ((yy - y * S) / (r * S * .62)) ** 2) * 1.6)[..., None] * k
            c = c + c * q * np.array([2.1, 1.35, .5]) + q * np.array([.13, .07, .0])
    cv[..., :3] = c
    im = Image.fromarray((cv.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, f'map_{n:02d}.webp')
    for q in (74, 72, 70):
        im.save(f, 'WEBP', quality=q, alpha_quality=100, method=5)
        if os.path.getsize(f) <= 300 * 1024:
            break
    print(n, im.size, os.path.getsize(f) // 1024, 'KB', flush=True)


def stampc(dst, a, x, y):
    h, w = a.shape[:2]
    x, y = int(round(x)), int(round(y - h))
    x0, y0, x1, y1 = max(0, x), max(0, y), min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x0 < x1 and y0 < y1:
        dst[y0:y1, x0:x1] = np.maximum(dst[y0:y1, x0:x1], a[y0 - y:y1 - y, x0 - x:x1 - x])


from scenes import SCENES  # noqa: E402

if __name__ == '__main__':
    for n in [int(a) for a in sys.argv[1:]] or range(1, 13):
        plate(n, 100 + n, **SCENES[n])
