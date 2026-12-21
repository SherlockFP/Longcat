# R27 map lane: what stands in each chapter (data/hub.js CHAPTERS). L = left of the road, R = right; numbers are levels.
import __main__ as B
from paint import *

L, R = -1, 1
GY = 1 + (B.M['h'] - B.M['base'] + 2) / B.M['gap']  # just above the chapter's top edge
WARM = ['#a08a68', '#e2cfa8', '#d3ba90', '#ecdfc0', '#f3e8d0']
HILLS = [(10.6, 34, .5), (8.3, 44, 2.1), (6.1, 50, 4.0), (3.9, 42, .9), (1.7, 46, 2.7)]
yarn = lambda h: tint(load('hud_yarn'), h, .78, .98)
hm = lambda r, g, b, lift=0.: (lambda c: c * np.array([r, g, b], np.float32) + lift)


def lamps(s, lvs, w=30, name='town_lamp', r=58, k=.30):
    for side, lv in lvs:
        x = s.by(side, lv, name, w, 3, glow=1, solid=.3)
        s.glow.append((x, B.yl(lv) - 6, r, k))


def gate(s, name='town_lamp', w=31):  # two lamps where the road leaves for the next chapter: hub.js hangs that chapter's sign between them
    for q in (-1, 1):
        s.at(name, B.M['cx'] + q * 108, GY, w, glow=1, solid=.3)
        s.at(s.leaf(B.BUSH), B.M['cx'] + q * 108 - 12, GY - .03, 27)
        s.at(s.leaf(B.ROUND), B.M['cx'] + q * 108 + 12, GY - .05, 30)
        s.glow.append((B.M['cx'] + q * 108, B.yl(GY), 58, .36))


def sunny(s, img):
    for q in (-1, 1):  # the very first gate: no chapter below paints it
        s.at('town_lamp', B.M['cx'] + q * 108, 1 - 128 / B.M['gap'], 31, solid=.3)
    s.pond(img, blob(B.H, B.W, 326 * S, B.yl(4.25) * S, 62 * S, 34 * S, s.rng), ['#2f97a8', '#57c1c4', '#a8e8da', '#dcc98f'])
    s.house(R, 1.25, 'cafe', 150, front=[(load('decor_counter_chalkboard'), -.36, 30), (load('town_mailbox'), .1, 27)])
    s.house(L, 5.0, 'post', 150, back=2, front=[(load('map_prop_mailbox'), -.3, 26)])
    s.house(R, 8.0, 'yarn', 140, '#8fb9d8', back=1)
    s.house(L, 1.75, 'toy', 132, dx=0, back=0)
    s.by(L, 8.05, 'town_fountain', 88, 12)
    s.by(L, 4.05, 'town_bench', 58, 8)
    s.by(L, 7.35, 'decor_patio_planters', 60, 8)
    s.by(R, 6.2, 'decor_patio_tables', 76, 6)
    s.at('keeper_post', 98, 4.72, 38)
    s.hedge(L, 8.3, 9.2)
    s.hedge(R, 4.7, 5.9)
    lamps(s, [(L, 3.35), (R, 7.3), (L, 9.25)])
    s.fill(25)


def yarnlane(s, img):
    s.house(L, 1.3, 'yarn', 150, back=2, front=[(load('map_prop_basket'), .28, 38), (yarn(90), -.3, 24)])
    s.house(R, 5.0, 'yarn', 148, '#e58b5a', back=2, mirror=1, front=[(yarn(-60), .1, 30), (yarn(40), .3, 22)])
    s.house(L, 8.0, 'florist', 140, '#e8c56a')
    s.house(R, 1.8, 'toy', 130, back=0)
    for lv, side, h, w in [(4.0, L, 0, 54), (3.82, L, 60, 36), (4.05, L, 200, 30), (8.05, R, -70, 56), (7.86, R, 130, 38), (3.55, R, 250, 40), (7.5, R, 20, 30), (9.45, R, 60, 34)]:
        s.by(side, lv, yarn(h), w, 6, dx=s.rng.uniform(0, 34))
    s.by(R, 4.05, 'map_prop_basket', 62, 8)
    s.at('keeper_yarn', 306, 4.7, 42)
    s.by(L, 7.45, 'town_cart', 66, 10)
    s.by(L, 4.5, 'town_bench', 56, 6, dx=16)
    s.hedge(L, 5.2, 6.4, k=1)
    lamps(s, [(R, 3.1), (L, 7.0), (R, 9.2)])
    s.fill(25)


def cushionhill(s, img):
    cu = lambda h, sa=1.5, v=1.04: tint(load('cushion'), h, sa, v)
    s.house(R, 1.15, 'florist', 146, '#c9b7ea', back=2)
    s.house(L, 4.2, 'library', 146, '#a9c4ea', back=2)
    s.house(R, 7.2, 'bakery', 142, '#f1c3d2')
    s.house(L, 8.7, 'yarn', 128, back=0, dx=8)
    s.by(L, 3.45, 'decor_cushion_pile', 84, 8, snowk=.6)
    s.by(R, 5.9, 'nook_1', 104, 8)
    s.by(R, 3.95, 'decor_roof_beanbags', 76, 6)
    s.by(R, 9.0, 'decor_cushion_pile', 70, 12)
    s.by(L, 1.2, 'decor_window_cattree', 66, 8)
    for lv, side, h, w in [(3.1, L, 230, 46), (2.9, R, 300, 40), (6.5, L, 180, 50), (6.32, L, 330, 34), (3.5, R, 200, 38), (6.95, R, 40, 34), (9.4, L, 260, 36), (1.9, L, 320, 40), (5.45, R, 280, 40)]:
        s.by(side, lv, cu(h), w, 6, dx=s.rng.uniform(0, 26))
    s.at('vis7_frost', 92, 3.92, 40, snowk=0)
    lamps(s, [(L, 2.1), (R, 4.7), (L, 7.3)], name='map_prop_lamp', w=30)
    s.hedge(R, 8.1, 8.6)
    s.fill(24)


def teagarden(s, img):
    s.pond(img, blob(B.H, B.W, 104 * S, B.yl(2.75) * S, 84 * S, 44 * S, s.rng), ['#0f5a68', '#1d8286', '#4fb7a6', '#5f7a52'])
    s.house(L, 0.95, 'tea', 150, back=2, front=[(load('up_tea'), .06, 66)])
    s.house(R, 4.05, 'tea', 152, '#b98a5a', back=2, mirror=1, front=[(load('decor_counter_tables'), .12, 66)])
    s.house(L, 7.75, 'florist', 138, '#8fc0a4')
    s.by(R, 6.55, 'decor_patio_pergola', 104, 8)
    s.by(R, 6.5, 'up_tea', 62, 28)
    s.by(L, 3.95, 'decor_patio_tables', 82, 8)
    s.by(R, 8.75, 'decor_roof_canopy', 100, 10)
    s.by(R, 8.66, 'decor_counter_tables', 58, 30)
    s.by(R, 1.1, 'decor_patio_lights', 82, 4, glow=1)
    s.at('keeper_tea', 316, 3.72, 40)
    s.at('appr_tea', 60, 3.72, 32)
    s.hedge(L, 5.1, 6.5, k=0)
    s.hedge(R, 2.0, 2.9, k=1)
    s.hedge(L, 8.9, 9.5, k=1)
    lamps(s, [(L, 3.3), (R, 3.35), (L, 6.95), (R, 7.6), (L, 9.3), (R, 5.75), (L, 4.75)])
    s.fill(27)


def fishmarket(s, img):
    # the sea comes in on the right, a cove on the left
    yy, xx = np.mgrid[0:B.H, 0:B.W].astype(np.float32)
    ly = (B.yl(1) - yy / S) / B.M['gap'] + 1
    shore = lambda a, b, dep, f: sm(a, a + 1.0, ly) * (1 - sm(b - 1.0, b, ly)) * dep + 6 * np.sin(yy / 47 + f) + 3 * np.sin(yy / 19)
    m = sm(-3, 3, xx / S - (398 - shore(1.0, 4.4, 150, 0))) + sm(-3, 3, shore(4.6, 6.6, 96, 2) - 8 - xx / S)
    s.pond(img, np.clip(m, 0, 1), ['#1d8fb4', '#45bcd0', '#a5ecdf', '#d9bd84'])
    s.house(L, 4.05, 'fish', 156, back=1, front=[(CR, .34, 40)])
    s.house(R, 6.5, 'fish', 150, '#e0a85c', back=2, mirror=1, front=[(CR, -.3, 38), (CR, -.02, 34)])
    s.house(L, 8.75, 'post', 128, '#7fb6c9', back=1)
    s.house(L, 1.0, 'tea', 134, '#5aa5b8', back=0)
    s.by(R, 5.55, fishcart(), 96, 8)
    s.by(R, 1.05, 'decor_patio_lounger', 78, 6)
    s.by(R, 9.0, 'decor_roof_grill', 72, 14)
    s.by(L, 3.4, CR, 44, 6)
    s.by(L, 3.2, CR, 36, 30)
    s.by(R, 4.7, CR, 40, 6)
    s.by(L, 6.75, 'decor_patio_tables', 72, 6)
    s.at('keeper_fish', 300, 6.17, 42)
    s.at('res7_captain_idle', 78, 3.6, 38)
    lamps(s, [(R, 1.9), (L, 5.4), (R, 8.3), (L, 7.9)])
    s.fill(24, pool=[TROP, TROP, ROUND_])


def bakerycorner(s, img):
    s.house(L, 1.2, 'bakery', 152, back=2, front=[(load('decor_counter_chalkboard'), .34, 32)])
    s.house(R, 4.85, 'bakery', 152, '#f0a9a0', back=2, mirror=1)
    s.house(L, 7.9, 'tea', 140, '#d98f6a')
    s.house(R, 1.9, 'yarn', 126, '#f3c9d8', back=0)
    s.by(L, 4.0, 'up_bakery', 98, 8)
    s.by(R, 4.35, 'decor_counter_pastry', 80, 8)
    s.by(L, 7.3, 'decor_patio_tables', 82, 8)
    s.by(R, 7.95, 'up_bakery', 84, 12)
    s.by(R, 8.95, 'decor_patio_planters', 66, 10)
    s.at('keeper_bakery', 316, 4.18, 42)
    s.at('appr_bakery', 58, 3.75, 34)
    s.by(L, 5.3, 'decor_counter_chalkboard', 36, 6)
    s.hedge(L, 5.7, 6.5, k=0)
    s.hedge(R, 6.9, 7.6, k=1)
    lamps(s, [(R, 3.2), (L, 6.85), (R, 9.45), (L, 9.2)])
    s.fill(24)


def librarysteps(s, img):
    s.house(R, 1.25, 'library', 150, back=2, front=[(load('up_library'), -.33, 36)])
    s.house(L, 4.9, 'library', 154, '#b5573f', back=2, front=[(load('up_library'), .33, 38)])
    s.house(R, 7.85, 'post', 140, '#8e6b8f')
    s.house(L, 1.9, 'tea', 130, '#7d8f5a', back=0)
    s.by(R, 4.1, 'decor_window_bookshelf', 72, 10)
    s.by(R, 4.0, 'up_library', 50, 86)
    s.by(L, 4.25, 'town_bench', 74, 8)
    s.by(L, 8.05, 'decor_window_seat', 84, 10)
    s.by(R, 6.25, 'decor_window_bookshelf', 60, 8)
    s.by(L, 9.1, 'album_book', 44, 14)
    s.by(R, 3.5, 'town_bench', 62, 8, dx=20)
    s.at('keeper_library', 78, 4.08, 42)
    s.at('appr_library', 340, 3.42, 32)
    s.hedge(L, 7.2, 7.8, k=2)
    s.hedge(R, 5.2, 6.1, k=0)
    lamps(s, [(L, 3.5), (R, 5.05), (L, 6.95), (R, 9.35)])
    s.fill(26)


def flowerrow(s, img):
    s.pond(img, blob(B.H, B.W, 96 * S, B.yl(8.2) * S, 74 * S, 36 * S, s.rng), ['#3b9fc0', '#6cc8d4', '#bdf0e4', '#e2d29a'])
    s.house(L, 0.95, 'florist', 150, back=2, front=[(load('up_florist'), .16, 62)])
    s.house(R, 3.95, 'florist', 152, '#b9a0e0', back=2, mirror=1, front=[(load('town_cart'), .2, 70)])
    s.house(L, 6.6, 'yarn', 142, '#f0b04f', back=1)
    s.house(R, 9.0, 'toy', 116, '#8fcf9f', back=0, dx=8)
    for k, (side, a, b) in enumerate([(L, 2.65, 3.4), (R, 1.35, 2.7), (R, 5.9, 7.0), (L, 9.05, 9.6)]):  # flower rows along the kerb
        for j, lv in enumerate(np.arange(b, a, -.2)):
            s.by(side, lv, tint(BED_, [0, 40, -45, 250][(j + k) % 4]), 44, 1, dx=(j % 2) * 7, solid=.9)
    s.by(R, 5.55, 'town_cart', 88, 8)
    s.by(L, 3.45, 'decor_patio_pergola', 96, 10)
    s.by(R, 7.3, 'decor_roof_lemon', 58, 8)
    s.by(L, 5.0, 'up_florist', 70, 8)
    s.at('keeper_florist', 300, 3.62, 42)
    s.at('appr_florist', 80, 4.55, 32)
    s.at('vis7_sakura', 40, 7.5, 38)
    lamps(s, [(R, 3.25), (L, 5.75), (R, 8.2)])
    s.fill(26, odd=[ROSE_, ROSE_])


def toysquare(s, img):
    s.house(R, 1.2, 'toy', 150, back=2, front=[(load('hud_yarn'), .3, 26)])
    s.house(L, 4.95, 'toy', 152, '#7ec4c0', back=2, mirror=1)
    s.house(R, 8.0, 'music', 138, '#f09a7a')
    s.house(L, 1.7, 'yarn', 130, '#ffd27a', back=0)
    s.by(L, 8.1, 'crane', 98, 8)
    s.by(R, 4.2, 'up_toy', 94, 10)
    s.by(L, 4.3, 'up_toy', 82, 8)
    s.by(R, 6.55, 'decor_window_cattree', 74, 8)
    s.by(R, 5.3, 'decor_cushion_hammock', 84, 8)
    s.by(L, 7.35, 'decor_roof_tower', 66, 8)
    s.by(R, 3.55, 'shop_gift', 44, 8, dx=26)
    s.by(L, 9.2, 'shop_gift', 42, 16)
    s.at('keeper_toy', 84, 4.1, 42)
    s.at('appr_toy', 344, 3.95, 34)
    for lv, side, h, w in [(3.35, R, 0, 34), (6.0, R, 200, 32), (9.35, R, 90, 32), (4.55, L, 250, 24)]:
        s.by(side, lv, yarn(h), w, 6, dx=s.rng.uniform(0, 26))
    lamps(s, [(L, 3.35), (R, 7.3), (L, 7.0)])
    s.fill(21)


def musicpark(s, img):
    s.pond(img, blob(B.H, B.W, 92 * S, B.yl(2.7) * S, 78 * S, 40 * S, s.rng), ['#8dbbe0', '#b4d6ef', '#dff1fb', '#dfe6f0'])  # a frozen pond
    s.house(L, 0.95, 'music', 150, back=2)
    s.house(R, 4.1, 'music', 152, '#5f8fb8', back=2, mirror=1)
    s.house(L, 7.75, 'library', 138, '#c98f9f')
    s.by(R, 6.4, 'decor_roof_canopy', 116, 8, glow=1)
    s.by(R, 6.33, 'up_music', 86, 22, snowk=.5)
    s.by(L, 3.95, 'up_music', 96, 8, snowk=.5)
    s.by(R, 8.8, 'town_fountain', 88, 12)
    s.by(R, 1.1, 'town_bench', 66, 6)
    s.at('keeper_music', 316, 3.8, 42, snowk=0)
    s.at('appr_music', 52, 3.72, 34, snowk=0)
    s.at('vis7_frost', 118, 2.5, 36, snowk=0)
    s.hedge(L, 5.2, 6.4, k=0)
    s.hedge(R, 2.1, 3.0, k=2)
    lamps(s, [(L, 3.35), (R, 5.75), (L, 7.0), (R, 7.75), (L, 9.3)])
    s.fill(25)


def lanternbridge(s, img):
    yy, xx = np.mgrid[0:B.H, 0:B.W].astype(np.float32)
    mid = (B.yl(4.95) + 13 * np.sin(xx / S / 62 + .8)) * S
    m = 1 - sm(-3, 3, np.abs(yy - mid) - (50 + 5 * np.sin(xx / S / 31)) * S)
    s.pond(img, m, ['#1c6f86', '#3aa0a6', '#f0c890', '#c9a06a'])

    def bridge(img, ss, d):  # stone parapets with round caps, and the deck's shadow on the water
        ry = sm(0, 3, 64 * S - np.abs(yy - mid))
        for q in (-1, 1):
            e = d * -q - (B.HW + 4) * S
            wall = (1 - sm(4.6 * S, 5.2 * S, np.abs(e))) * ry
            sh = np.pad(wall, ((30, 0), (0, 0)))[:-30]
            sh = np.pad(sh, ((0, 0), (0, 14)))[:, 14:]
            img *= (1 - ndi.gaussian_filter(sh, 7) * .55)[..., None]
            up = lambda k: np.pad(wall, ((0, k), (0, 0)))[k:]
            side = np.maximum.reduce([up(k) for k in range(0, 21, 3)])
            h, r = stones(ss, d * 0 + 5, 30, 900, s.rng, 0, 1, 4)
            col = rgb('#f0d6ac') * (.92 + .12 * r)[..., None] * (.72 + .3 * h)[..., None] * (1 + relief(h, 1.3))[..., None]
            rim = np.clip(side - ndi.gaussian_filter(side, 2.2), 0, 1) * 1.1
            img[...] = lerp(img, rgb('#a27a58') * (.85 + .15 * h)[..., None], side[..., None])
            img[...] = lerp(img, col * (1 - rim * .5)[..., None], up(20)[..., None])
            for y in np.arange(-60, 61, 20):
                j = int(np.clip(mid[0, 0] + y * S, 0, B.H - 1))
                cap = pebble(30, '#f6e2be', s.rng)
                over(img, cap, (s.cxs[j] + q * (B.HW + 4)) * S - 15, j - 14)
    s.after_road = bridge
    s.house(R, 1.2, 'post', 148, '#4f93a0', back=2)
    s.house(L, 6.0, 'tea', 126, '#d9785a', back=0, dx=14)
    s.house(R, 6.4, 'fish', 150, '#d98a5c', back=2, front=[(CR, -.32, 36)])
    s.house(L, 1.75, 'music', 128, '#d8a24a', back=0)
    s.by(L, 8.6, 'florist' and 'decor_patio_pergola', 92, 6)
    s.by(R, 8.9, 'town_cart', 80, 12)
    s.by(L, 3.4, 'town_bench', 66, 8)
    for x, lv, w in [(70, 5.72, 104), (322, 4.12, 104)]:
        s.at('decor_patio_lights', x, lv, w, glow=1)
    for q, lv in [(-1, 4.32), (1, 4.32), (-1, 5.62), (1, 5.62)]:  # lanterns on the bridge ends
        s.by(q, lv, 'town_lamp', 34, 5, glow=1, solid=.3)
        s.glow.append((s.items[-1][1] / S + 17, B.yl(lv) - 8, 66, .32))
    s.at('vis7_maple', 306, 3.55, 40)
    s.at('res7_luna_idle', 108, 3.2, 36)
    s.by(R, 3.6, 'nook_0', 78, 8, dx=14)
    lamps(s, [(L, 2.5), (R, 7.6), (L, 7.6), (R, 9.4), (L, 9.4)])
    s.fill(22)


def moonroof(s, img):
    s.house(L, 1.3, 'library', 146, '#7a78c0', back=0)
    s.house(R, 4.95, 'music', 148, '#5d6fb5', back=0)
    s.house(L, 7.9, 'tea', 138, '#8a6cb0', back=0)
    s.house(R, 1.75, 'bakery', 126, '#8f9ad0', back=0)
    s.by(L, 4.0, 'decor_roof_telescope', 78, 10)
    s.by(R, 4.2, 'decor_roof_canopy', 110, 8, glow=1)
    s.by(R, 4.12, 'decor_roof_beanbags', 74, 24)
    s.by(L, 4.85, 'decor_patio_lights', 90, 8, glow=1)
    s.by(R, 8.0, 'decor_roof_telescope', 74, 12)
    s.by(L, 7.35, 'decor_patio_lounger', 78, 8)
    s.by(R, 9.0, 'decor_roof_tower', 64, 14)
    s.by(L, 5.5, 'nook_0', 92, 8)
    s.by(R, 7.25, 'decor_patio_lights', 86, 6, glow=1)
    s.at('vis7_comet', 72, 3.72, 42)
    s.at('vis7_drizzle', 330, 6.95, 36)
    for side, lv in [(L, 9.2), (R, 3.35), (L, 6.35), (R, 6.4), (L, 3.2), (R, 9.55)]:
        s.by(side, lv, s.leaf([load('decor_counter_plant'), load('decor_roof_lemon'), load('decor_patio_planters')][s.rng.integers(3)]), 50, 6, dx=s.rng.uniform(0, 20))
    lamps(s, [(L, 2.9), (R, 5.95), (L, 6.9), (R, 7.75), (L, 9.5), (R, 3.6)], r=64, k=.42)
    s.fill(10, big=(50, 66), pool=[load('decor_roof_lemon'), load('decor_counter_plant'), load('map_prop_fern')])


def fishcart():  # the bakery cart selling fish: its baskets become the fishmonger's
    a = tint(load('town_cart'), 0)
    f = crop(load('street_fish'), l=.62, t=.60, r=.93, b=.74)
    h, w = a.shape[:2]
    c = a.copy()
    q = size(f, w * .80)
    over(c, q, w * .12, h * .60)
    return c


CR, BED_, BUSH_, TREE_, ROUND_, ROSE_ = B.CRATE, B.BED, B.BUSH, B.TREE, B.ROUND, B.ROSES
TROP = crop(load('decor_counter_plant'), b=.70, feather=.08)
G = ['#4f8a34', '#7db648', '#a8d25f']


def sc(build, **k):
    def b(s, img):
        gate(s)
        build(s, img)
    return dict(build=b, **k)


SCENES = {
    1: sc(sunny, fol='spring', pal=['#5f9a3f', '#8abf52', '#b3d968', '#dbe88a'], hills=HILLS, stone=WARM, tufts=G, bits=[(BUSH_, 10, 26, 44)]),
    2: sc(yarnlane, fol='autumn', pal=['#b88a30', '#deb24c', '#f2d272', '#f6b56c'], hills=HILLS, stone=['#9a7352', '#e8c39a', '#d8a980', '#f0d6b2', '#f6e2c4'], tufts=['#9a7a2a', '#d9b04a', '#c08a34']),
    3: sc(cushionhill, fol='snow', snowy=1, pal=['#b3b5df', '#d5d8f1', '#f1f2fc', '#f6dcee'], hills=[(l, a * 1.25, p) for l, a, p in HILLS], stone=['#8d84a8', '#d8cfe2', '#c4b9d6', '#e9e1ee', '#f7f1fa']),
    4: sc(teagarden, fol='tea', pal=['#1f5a50', '#317a66', '#4b9a78', '#7fb482'], hills=HILLS, stone=['#6a7468', '#b9bfa6', '#a1aa94', '#cfd2ba', '#dfe0cc'], tufts=['#1f5a48', '#4b9a70', '#78b983'],
          grade=hm(.86, .86, .98), night=.42, lit=(1, .72, .36)),
    5: sc(fishmarket, fol='palm', pal=['#d9b271', '#ecd094', '#f7e3b4', '#fbeecb'], hills=HILLS, stone=['#94704a', '#c99c68', '#b98a58', '#d8b07c', '#e6c391'], kind='planks', tufts=['#8aa34a', '#b9c968', '#6f9340']),
    6: sc(bakerycorner, fol='candy', pal=['#e8a08e', '#f5c0a8', '#fbdac4', '#ffe9c9'], hills=HILLS, stone=['#a9745a', '#f6dcb8', '#edc79c', '#fbead0', '#fff3e0'], tufts=['#8fb35a', '#b5cf78', '#d98f8a']),
    7: sc(librarysteps, fol='russet', kind='steps', pal=['#a8683a', '#cf9148', '#e9b765', '#e08a4e'], hills=HILLS, stone=['#927a66', '#dccab0', '#cbb497', '#ebdcc4', '#f5e9d6'], tufts=['#8f7a2c', '#c9a53f', '#a8622a']),
    8: sc(flowerrow, fol='bloom', pal=['#58a34e', '#85c863', '#b6e07c', '#ffd3e2'], hills=HILLS, stone=['#a78a80', '#ecd6cc', '#e0bfb4', '#f6e8de', '#fdf3ea'], tufts=G, bits=[(ROSE_, 14, 34, 60), (BUSH_, 14, 26, 46)]),
    9: sc(toysquare, fol='toy', pal=['#5fb3b0', '#8ed0c6', '#b9e6d5', '#ffe39a'], hills=HILLS, stone=['#a57a4e', '#ffdc8e', '#f7b98a', '#fff0c0', '#fff5dc'], tufts=['#4fa39a', '#8fd6c4', '#c2ecd4']),
    10: sc(musicpark, fol='frost', snowy=1, pal=['#93b4dc', '#bcd3ee', '#e6f0fb', '#fff1d8'], hills=HILLS, stone=['#76839e', '#c3cddd', '#aab7cd', '#dbe2ec', '#eff4fa'], grade=hm(.97, .98, 1.02), night=.3, lit=(1, .74, .42)),
    11: sc(lanternbridge, fol='gold', pal=['#a8683a', '#d29a52', '#efc274', '#f7a873'], hills=HILLS, stone=['#8a5f4a', '#e0b48c', '#cf9a74', '#edcba4', '#f6dfbd'], tufts=['#8f7a34', '#c9a448', '#a86a34'],
          grade=hm(.96, .84, .80), night=.42, lit=(1, .66, .3)),
    12: sc(moonroof, fol='night', pal=['#262a5e', '#3b4282', '#5862a8', '#7d86c6'], hills=HILLS, ground=shingles, stone=['#3f4272', '#8f95c6', '#787fb4', '#a9aeda', '#c6caec'],
           grade=hm(.80, .80, .98), night=.6, lit=(1, .7, .32)),
}
