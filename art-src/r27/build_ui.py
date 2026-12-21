# R27 map lane: level nodes, the big boss castle and the chapter sign -> public/assets/r27/. Same sprites, richer builds.
from paint import *
from PIL import ImageDraw, ImageFilter

OUT = os.path.join(A, 'r27')


def up(a, w):  # enlarge a small sprite and bring its edges back
    im = Image.fromarray((size(a, w).clip(0, 1) * 255).astype(np.uint8), 'RGBA')
    c = im.convert('RGB').filter(ImageFilter.UnsharpMask(2.2, 90, 2))
    al = np.asarray(im, np.float32)[..., 3] / 255
    rgbc = np.asarray(c, np.float32) / 255
    n = np.pad(rgbc, ((3, 3), (3, 3), (0, 0)), 'edge')
    al = sm(.42, .92, ndi.gaussian_filter(np.pad(al, 3), 1.9))  # the small sprite's stair-stepped edge, smoothed
    return np.dstack([n, al])


def save(a, name, q=86):
    f = os.path.join(OUT, name + '.webp')
    Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(f, 'WEBP', quality=q, method=6)
    print(name, a.shape[1], a.shape[0], os.path.getsize(f) // 1024, 'KB')


def disc(N, cx, cy, r, sq=1.):
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    return 1 - sm(r - 1.2, r + 1.2, np.hypot(xx - cx, (yy - cy) / sq))


def node(name, cushion, rim, rim_hi, w, lock=None):
    N = 220
    c = np.zeros((N, N, 4), np.float32)
    cx, cy, r = N / 2 + 3, N / 2 - 9, 95
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    # a turned wooden base with a visible side, then its rim, then the cushion pressed into it
    side = np.maximum.reduce([disc(N, cx, cy + k, r) for k in (0, 4, 8, 12, 14)])
    top = disc(N, cx, cy, r)
    ang = np.arctan2(yy - cy, xx - cx)
    lit = .5 + .5 * np.cos(ang + 1.0)
    col = lerp(rgb(rim) * .62, rgb(rim) * .78, lit[..., None])
    c[..., :3], c[..., 3] = col, side
    rc = lerp(rgb(rim), rgb(rim_hi), (lit * .9)[..., None]) * (1 + .03 * np.sin(np.hypot(xx - cx, yy - cy) * 1.1))[..., None]
    c[..., :3] = lerp(c[..., :3], rc, top[..., None])
    well = disc(N, cx, cy, 82)
    c[..., :3] = lerp(c[..., :3], rgb(rim) * .45, well[..., None])
    over(c, size(cushion, w), cx - w / 2, cy + w * cushion.shape[0] / cushion.shape[1] / 2 + 1)
    gl = np.exp(-(((xx - cx - 22) / 52) ** 2 + ((yy - cy + 48) / 22) ** 2)) * well  # soft light on the felt
    c[..., :3] = lerp(c[..., :3], 1, (gl * .22)[..., None])
    save(shadow(c, -4, 9, 4, .5), name)


def shadow(c, dx, dy, blur, k):  # baked in: a CSS drop-shadow on every node costs a paint surface each
    a = ndi.gaussian_filter(np.roll(c[..., 3], (dy, dx), (0, 1)), blur) * k
    o = c[..., 3] + a * (1 - c[..., 3])
    col = (c[..., :3] * c[..., 3:] + rgb('#28190f') * (a * (1 - c[..., 3]))[..., None]) / np.maximum(o, 1e-4)[..., None]
    return np.dstack([col, o])


cur, done, lock = load('map_node_cur'), load('map_node_done'), load('map_node_lock')
h, s, v = hsv(cur[..., :3])
green = np.dstack([unhsv(np.full_like(h, 158) + (v - .8) * -20, np.clip(s * .62, 0, 1), np.clip(v * .72, 0, 1)), cur[..., 3]])
node('node_done', green, '#b4713a', '#e6a765', 168)
node('node_cur', cur, '#c2541c', '#ffb35a', 168)
hl, sl, vl = hsv(lock[..., :3])
plain = crop(lock, b=1.0)
body = plain.copy()  # the locked cushion without its padlock: the plain felt disc, cooled down
hd, sd, vd = hsv(done[..., :3])
cool = np.dstack([unhsv(np.full_like(hd, 262), np.clip(sd * .42, 0, 1), np.clip(vd * .76, 0, 1)), done[..., 3]])
node('node_lock', cool, '#7d778c', '#b9b4c6', 168)

# the castle: the old keep in front, two smaller towers behind it
k = load('map_castle').copy()
hh, ww = k.shape[:2]
k[:int(hh * .155), :, 3] = 0  # no flag: the boss sits on the roof
k[:int(hh * .24), int(ww * .56):, 3] = 0
c = np.zeros((420, 460, 4), np.float32)
back = up(crop(k, b=.86, feather=.05), 212)
dim = back.copy()
dim[..., :3] *= np.array([.90, .88, .95])
over(c, tint(dim, -14, 1), 2, 340)
over(c, flip(tint(dim, 10, 1)), 240, 340)
over(c, up(k, 330), 65, 416)
save(trim(c), 'castle')

# the chapter sign: a wide oak board with cat ears, flowers at the corners
p = load('plaque_wood')
sg = load('map_sign')
print('plaque', p.shape, 'sign', sg.shape)
W_, H_ = 600, 250
g = np.zeros((H_, W_, 4), np.float32)
hh, ww = sg.shape[:2]


def ear(pts):  # the whole pointed ear, cut along its own outline (its foot hides behind the board)
    k = 4
    m = Image.new('L', (ww * k, hh * k), 0)
    ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in pts], fill=255)
    e = sg.copy()
    e[..., 3] *= np.asarray(m.resize((ww, hh), Image.LANCZOS), np.float32) / 255
    return trim(e)


left = [(22, 46), (22, 31), (25, 20), (40, -2), (54, -2), (81, 32), (78, 46)]
e = up(ear(left), 136)
over(g, e, 34, 86 + 18)
e = up(ear([(133, 46), (134, 34), (160, 6), (169, -2), (181, -2), (189, 12), (194, 31), (193, 46)]), 136)
over(g, e, W_ - 34 - e.shape[1], 86 + 18)
b = p
hb = int(150)
cap = int(b.shape[1] * .12)
im = Image.fromarray((b.clip(0, 1) * 255).astype(np.uint8), 'RGBA')
sc = hb / b.shape[0]
L = im.crop((0, 0, cap, im.height)).resize((int(cap * sc), hb), Image.LANCZOS)
R = im.crop((im.width - cap, 0, im.width, im.height)).resize((int(cap * sc), hb), Image.LANCZOS)
M = im.crop((cap, 0, im.width - cap, im.height)).resize((W_ - 24 - 2 * L.width, hb), Image.LANCZOS)
bd = Image.new('RGBA', (W_ - 24, hb))
bd.paste(L, (0, 0)); bd.paste(M, (L.width, 0)); bd.paste(R, (L.width + M.width, 0))
over(g, np.asarray(bd, np.float32) / 255, 12, 86 + hb)
bush = load('map_prop_bush')
for x, y, w in [(2, 246, 76), (52, 250, 52), (W_ - 78, 246, 76), (W_ - 104, 250, 52)]:
    over(g, size(bush, w), x, y)
save(g, 'sign')

# the cloud bank over the last chapter: rows of lit puffs, the lower rows in front
rng = np.random.default_rng(7)
Hc, Wc = 330, 780
yy, xx = np.mgrid[0:Hc, 0:Wc].astype(np.float32)
cl = np.zeros((Hc, Wc, 4), np.float32)
for row, (y, r0, n) in enumerate([(20, 90, 9), (95, 80, 10), (165, 66, 12), (215, 52, 14)]):
    for i in rng.permutation(n):
        cx = (i + .5) / n * Wc + rng.uniform(-18, 18)
        cy = y + rng.uniform(-16, 16) + 18 * np.sin(cx / Wc * 9 + row)
        r = r0 * rng.uniform(.8, 1.2)
        q = np.hypot(xx - cx, (yy - cy) * 1.12) / r
        al = 1 - sm(.80, 1.0, q + .035 * np.sin(np.arctan2(yy - cy, xx - cx) * 7 + i))
        lit = np.clip(.5 + .55 * ((xx - cx) / r * .4 - (yy - cy) / r * .85), 0, 1)[..., None]
        c = lerp(rgb('#c9d9f0'), rgb('#ffffff'), sm(0, .62, lit))
        c = lerp(c, rgb('#ffe9d2'), .18 * (1 - lit))
        o = al[..., None]
        cl[..., :3] = c * o + cl[..., :3] * (1 - o)
        cl[..., 3:] = o + cl[..., 3:] * (1 - o)
cl[:70, :, 3] = np.maximum(cl[:70, :, 3], 1)
cl[:70, :, :3] = np.where(cl[:70, :, :3].sum(-1, keepdims=True) < .1, rgb('#f4f8fd'), cl[:70, :, :3])
save(cl, 'clouds', 80)

# the three paws of a cleared level, earned and not yet
im = np.asarray(Image.open(os.path.join(A, 'ui_hint.webp')).convert('RGBA'), np.float32) / 255
q = np.zeros((72, 72, 4), np.float32)
t = size(trim(im), 60)
over(q, t, 6, 6 + t.shape[0] - 2)
save(shadow(q, 0, 3, 1.6, .75), 'paw_on')
g = q.copy()
g[..., :3] = (g[..., :3] @ np.array([.3, .59, .11], np.float32))[..., None] * np.array([.58, .58, .62])
save(g, 'paw_off')
