#!/usr/bin/env python3
"""Cuts the painted sheets in gen/ into the art the journey uses (art/): green keyed out, sprites sliced, packed into 2048 px pages.
  uv run --with numpy,pillow,scipy python prep.py [interior] [world] [people]
Writes art/interior-*.webp, art/world-<n>.webp, art/people-<n>.webp and art/kit.json (where each sprite is, its foot and its scale)."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); GEN = f'{HERE}/gen'; ART = f'{HERE}/art'; os.makedirs(ART, exist_ok=True)
PAGE = 2048
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def load(f): return np.asarray(Image.open(f).convert('RGB')).astype(np.float32)

def key(rgb, solid=False, lo=.15, hi=.62, tone=.95):
    """Alpha from how far green stands above red and blue; `solid` keeps greens inside a figure (a green coat)."""
    h, w, _ = rgb.shape; rows = max(4, h // 40)
    k = np.median(rgb[:rows, ::3].reshape(-1, 3), axis=0); strength = k[1] - max(k[0], k[2])
    assert strength > 60, f'backdrop {k} is not green'
    ex = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
    # things in the snow are never green themselves, so what green there is says how much backdrop shows between the twigs
    a = 1 - smooth(lo * strength, hi * strength, ex) if solid else np.clip((1 - np.clip((ex / strength - .03) / .80, 0, 1) - .08) / .90, 0, 1)
    out = rgb.copy()
    soft = (a < 1) & (a > .02)
    out[soft] = np.clip((rgb[soft] - (1 - a[soft])[:, None] * k) / a[soft][:, None], 0, 255)
    # what is left of green may lean to yellow (lamp light) but not to blue-green: nothing in the snow is teal
    lim = np.minimum(out[..., 1], np.maximum(out[..., 0] * .84, (out[..., 0] + out[..., 2]) / 2 * tone))
    # but never more red and blue than green allows: that would be a pink rim
    lim = np.maximum(lim, np.minimum(out[..., 0], out[..., 2]) * (.99 if solid else .93))
    if solid:
        core = nd.binary_erosion(a > .6, iterations=4)
        a = np.where(core, 1, a); out[..., 1] = np.where(core, rgb[..., 1], lim); out[core, 0] = rgb[core, 0]; out[core, 2] = rgb[core, 2]
    else: out[..., 1] = lim
    # specks of backdrop texture
    lab, n = nd.label(a > .25); size = nd.sum_labels(np.ones_like(a), lab, np.arange(n + 1)); a[(size[lab] < 40) & (lab > 0)] = 0
    a[a < .04] = 0
    if not solid:
        # a veil of leftover haze would show the edge of the cut-out: only what is near something solid stays
        q = max(3, round(w / 1527 * 6)); near = nd.gaussian_filter(nd.binary_dilation(a > .4, iterations=q).astype(np.float32), q / 2); a = a * np.clip(near * 1.6 - .3, 0, 1)
    return np.dstack([out, a * 255])

def slices(im, want, foot=70, least=1500, k=1.0):
    """One picture per subject: the connected shapes above the snow at the foot, each with its share of that snow. Shapes that stand
    over each other (a grass tuft in two parts) belong together; where branches of neighbours overlap, each keeps its own."""
    foot, least = round(foot * k), least * k * k
    a = im[..., 3]; h, w = a.shape; ys = np.where((a > 128).sum(axis=1) > 40)[0]; bottom = ys.max()
    best = None
    for cut in (foot, foot + round(25 * k), foot - round(25 * k), round(30 * k), foot + round(60 * k), round(16 * k)):
        body = (a > 110); body[bottom - cut:] = False
        lab, n = nd.label(body); objs = nd.find_objects(lab); size = nd.sum_labels(body, lab, np.arange(1, n + 1))
        groups = [dict(ids=[i + 1], x0=o[1].start, x1=o[1].stop, n=size[i]) for i, o in enumerate(objs) if size[i] > 60]
        groups.sort(key=lambda g: -g['n']); merged = []
        for g in groups:
            for m in merged:
                over = min(g['x1'], m['x1']) - max(g['x0'], m['x0'])
                if over > .5 * (g['x1'] - g['x0']): m['ids'] += g['ids']; m['x0'] = min(m['x0'], g['x0']); m['x1'] = max(m['x1'], g['x1']); m['n'] += g['n']; break
            else: merged.append(g)
        merged = sorted([m for m in merged if m['n'] > least], key=lambda m: m['x0'])
        if best is None or abs(len(merged) - want) < abs(len(best[0]) - want): best = (merged, lab, cut)
        if len(merged) == want: break
    merged, lab, cut = best
    if len(merged) != want: print(f'   {len(merged)} pieces, wanted {want}')
    owner = np.zeros(lab.max() + 1, int)
    for k, m in enumerate(merged): owner[m['ids']] = k + 1
    # soft edge pixels go to the nearest shape
    own = owner[lab]; idx = nd.distance_transform_edt(own == 0, return_distances=False, return_indices=True); near = own[tuple(idx)]
    base = []
    for m in merged:
        cols = np.where(np.isin(lab[bottom - cut - round(40 * k):bottom - cut], m['ids']).any(axis=0))[0]; base.append((cols.min(), cols.max()) if len(cols) else (m['x0'], m['x1']))
    out = []
    for k, m in enumerate(merged):
        p = im.copy(); mine = near == k + 1
        l = (base[k - 1][1] + base[k][0]) // 2 if k else max(0, base[k][0] - 160); r = (base[k][1] + base[k + 1][0]) // 2 if k + 1 < len(merged) else min(w, base[k][1] + 160)
        x = np.arange(w); n = max(8, min(40, (base[k][0] - l))); q = max(8, min(40, (r - base[k][1])))
        snow = smooth(l, l + n, x) * (1 - smooth(r - q, r, x)); mine = mine.astype(np.float32)
        t = smooth(bottom - cut - 14, bottom - cut + 14, np.arange(h))[:, None]
        p[..., 3] *= mine * (1 - t) + snow[None] * t
        q = p[..., 3] > 16; xs = np.where(q.any(axis=0))[0]; yy = np.where(q.any(axis=1))[0]
        out.append(p[yy.min():yy.max() + 1, xs.min():xs.max() + 1])
    return out

class Pages:
    def __init__(self, name, page=PAGE, gutter=20): self.name, self.size, self.g, self.items = name, page, gutter, []
    def add(self, id, im, scale=1.0, **meta):
        h, w = im.shape[:2]
        if scale != 1:
            pm = im.copy(); pm[..., :3] *= pm[..., 3:] / 255
            sz = (max(1, round(w * scale)), max(1, round(h * scale)))
            pm = np.dstack([np.asarray(Image.fromarray(pm[..., c]).resize(sz, Image.LANCZOS)) for c in range(4)])
            al = np.clip(pm[..., 3:], 0, 255); im = np.dstack([np.where(al > 1, pm[..., :3] * 255 / np.maximum(al, 1), 0), al])
        self.items.append((id, np.clip(im, 0, 255).astype(np.uint8), meta))
    def pack(self):
        order = sorted(self.items, key=lambda i: -i[1].shape[0]); shelves, pages, where = [], 0, {}
        for id, im, meta in order:
            h, w = im.shape[0] + self.g, im.shape[1] + self.g
            assert w <= self.size and h <= self.size, f'{id} is {w}x{h}'
            for s in shelves:
                if s['x'] + w <= self.size and h <= s['h']: break
            else:
                last = [s for s in shelves if s['page'] == pages - 1]
                y = max([s['y'] + s['h'] for s in last], default=0)
                # an older page may still have room below its last shelf
                room = None
                for p in range(pages):
                    yy = max(s['y'] + s['h'] for s in shelves if s['page'] == p)
                    if yy + h <= self.size: room = (p, yy); break
                if room is None: pages += 1; room = (pages - 1, 0)
                s = dict(page=room[0], y=room[1], h=h, x=0); shelves.append(s)
            where[id] = (s['page'], s['x'] + self.g // 2, s['y'] + self.g // 2); s['x'] += w
        out = [np.zeros((self.size, self.size, 4), np.uint8) for _ in range(pages)]; kit = {}
        for id, im, meta in self.items:
            p, x, y = where[id]; h, w = im.shape[:2]; out[p][y:y + h, x:x + w] = im
            kit[id] = dict(page=p, x=x, y=y, w=w, h=h, **meta)
        for p, o in enumerate(out): Image.fromarray(o).save(f'{ART}/{self.name}-{p}.webp', quality=93, alpha_quality=100, method=4, exact=False)
        print(self.name, len(self.items), 'sprites on', pages, 'pages'); return pages, kit

def file(id): return next((f for f in (f'{GEN}/{id}@2K.png', f'{GEN}/{id}.png') if os.path.exists(f)), None)
def there(id): return file(id) is not None

# ---------------------------------------------------------------- the carriage
CHAIRS = [  # what is in front of someone who sits: the near side of the chair back, the near arm, the side panel
  [(0, 905), (28, 903), (52, 925), (72, 985), (92, 1062), (250, 1058), (270, 1068), (279, 1100), (270, 1262), (40, 1258), (0, 1100)],
  [(925, 1262), (652, 1258), (650, 1110), (648, 1080), (662, 1062), (690, 1058), (846, 1062), (868, 960), (884, 926), (918, 915), (942, 925), (946, 960)],
  [(1020, 1258), (956, 950), (964, 922), (990, 916), (1018, 920), (1038, 960), (1062, 1062), (1225, 1060), (1246, 1072), (1251, 1100), (1244, 1262)],
  [(1626, 1262), (1620, 1090), (1632, 1068), (1655, 1062), (1815, 1066), (1836, 965), (1862, 936), (1898, 930), (1918, 945), (1916, 985), (1866, 1262)]]
FRONT = [[(0, 1362), (2666, 1364), (2666, 1500), (0, 1500)],
  [(413, 1300), (425, 1288), (470, 1280), (540, 1280), (590, 1286), (608, 1298), (612, 1312), (630, 1307), (650, 1316), (657, 1340), (650, 1375), (420, 1375)],
  [(730, 1230), (750, 1220), (813, 1216), (876, 1220), (897, 1232), (896, 1400), (730, 1400)],
  [(1040, 1400), (1192, 1343), (1210, 1342), (1424, 1388), (1424, 1420), (1040, 1420)]]
# the tables stand between us and the knees of whoever sits at them
T = lambda pts: [(x / .7202, y / .72) for x, y in pts]
TABLES = [T([(238, 744), (298, 711), (488, 711), (490, 722), (434, 758), (240, 758)]), T([(352, 756), (381, 756), (381, 930), (352, 930)]), T([(931, 744), (946, 711), (1123, 711), (1135, 744), (1133, 760), (933, 760)]), T([(1017, 758), (1047, 758), (1047, 922), (1088, 942), (1086, 958), (976, 958), (976, 942), (1017, 922)])]
LEAF = (1990, 172, 2418, 1296)
LAMPS = [[(495, 810), (568, 810), (590, 909), (556, 914), (547, 950), (556, 1004), (494, 1004), (505, 950), (494, 914), (462, 909)],
         [(1404, 810), (1464, 810), (1496, 909), (1462, 914), (1452, 950), (1464, 1006), (1402, 1006), (1412, 950), (1402, 914), (1370, 909)]]
WALL = [(2490, 225), (2625, 225), (2630, 395), (2570, 395), (2575, 372), (2530, 392), (2500, 372), (2455, 365), (2490, 285)]

def poly(size, shapes, soft=1.2):
    im = Image.new('L', (size[0] * 2, size[1] * 2)); d = ImageDraw.Draw(im)
    for s in shapes: d.polygon([(x * 2, y * 2) for x, y in s], fill=255)
    return np.asarray(im.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(soft))).astype(np.float32) / 255

FLAME = (788, 1286, 848, 1376)  # the candle in the lantern: its painted flame is taken out and drawn anew, five times
def flames(lit):
    import cv2
    x0, y0, x1, y1 = FLAME; k = 6; box = lit[y0 - 20:y1 + 20, x0 - 20:x1 + 20]
    m = Image.new('L', (box.shape[1], box.shape[0])); ImageDraw.Draw(m).polygon([(x - x0 + 20, y - y0 + 20) for x, y in [(815, 1360), (807, 1346), (808, 1328), (813, 1300), (819, 1300), (826, 1328), (827, 1346), (820, 1360)]], fill=255)
    m = np.asarray(m.filter(ImageFilter.MaxFilter(5))); clean = cv2.inpaint(np.clip(box, 0, 255).astype(np.uint8), m, 6, cv2.INPAINT_TELEA).astype(np.float32)
    soft = nd.gaussian_filter(m.astype(np.float32) / 255, 1.2)[..., None]; lit = lit.copy(); lit[y0 - 20:y1 + 20, x0 - 20:x1 + 20] = box * (1 - soft) + clean * soft
    # height, lean of the tip, width, belly: each its own drawing, none a stretched other
    shapes = [(47, 0, 6.6, .30), (49, 1.4, 6.4, .33), (45, -1.6, 6.9, .28), (55, .8, 5.9, .26), (39, 3.4, 7.2, .36), (43, -3.0, 7.0, .33)]
    w, h = x1 - x0, y1 - y0; sheet = np.zeros((h, w * len(shapes), 4), np.float32); yy, xx = np.mgrid[0:h * k, 0:w * k] / k
    foot = (817 - x0, 1359 - y0)
    for i, (tall, lean, wide, belly) in enumerate(shapes):
        up = (foot[1] - yy) / tall; mid = foot[0] + lean * np.clip(up, 0, 1.2) ** 2 + .5 * lean * np.sin(np.clip(up, 0, 1) * 3.1) * .4
        r = np.where((up > 0) & (up < 1), wide * np.where(up < belly, np.sqrt(np.clip(1 - ((belly - up) / belly) ** 2, 0, 1)), np.clip(1 - ((up - belly) / (1 - belly)) ** 1.35, 0, 1) ** 1.15), 0)
        d = np.abs(xx - mid); body = np.clip((r - d) / 1.6 + .5, 0, 1) * (r > .15); core = np.clip((r * .62 - d) / 1.8 + .5, 0, 1) * np.clip((up - .10) / .16, 0, 1) * np.clip((.86 - up) / .2, 0, 1) * (r > .15)
        blue = np.clip((.22 - up) / .2, 0, 1) * body
        col = np.stack([255 * np.ones_like(up), 196 + 50 * core - 10 * blue, 96 + 130 * core + 30 * blue], -1); al = body * (.80 + .20 * core) * (1 - .35 * blue)
        wick = np.clip((1.3 - np.abs(xx - foot[0])) / .8, 0, 1) * ((up > -.06) & (up < .16)); col = col * (1 - wick[..., None]) + np.array([70, 40, 24]) * wick[..., None]; al = np.maximum(al, wick * .9)
        pm = np.dstack([col * al[..., None], al * 255]).reshape(h, k, w, k, 4).mean(axis=(1, 3)); pm = nd.gaussian_filter(pm, (.7, .7, 0)); a = pm[..., 3:]
        sheet[:, i * w:(i + 1) * w] = np.dstack([np.where(a > 1, pm[..., :3] * 255 / np.maximum(a, 1), 0), a])
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8)).save(f'{ART}/flames.webp', lossless=True)
    return lit

def interior():
    lit, dark, green = load(f'{GEN}/interior-lit.png'), load(f'{GEN}/interior-dark.png'), load(f'{GEN}/mask-src.png')
    h, w, _ = lit.shape; size = (w, h)
    ex = green[..., 1] - np.maximum(green[..., 0], green[..., 2]); glass = smooth(.25, .75, ex / np.percentile(ex, 97))
    # the painted green window is a hair smaller than the glass; the painted night view must not peep out round it
    glass = nd.grey_dilation(glass, size=(3, 3)); glass = nd.gaussian_filter(glass, .7)
    # the unlit painting lost its lamps: they are put back from the lit one, unlit
    lamp = np.clip(nd.gaussian_filter(poly(size, LAMPS + [WALL], 1.5), 1), 0, 1)[..., None]
    grey = lit @ np.array([.3, .59, .11], np.float32)
    unlit = np.stack([grey * .30, grey * .33, grey * .43], -1)
    dark = dark * (1 - lamp) + unlit * lamp
    lit = flames(lit)
    chair = np.zeros((h, w), np.float32)
    for c in CHAIRS + TABLES: chair = np.maximum(chair, poly(size, [c]))
    front = poly(size, FRONT); leaf = poly(size, [[(LEAF[0], LEAF[1]), (LEAF[2], LEAF[1]), (LEAF[2], LEAF[3]), (LEAF[0], LEAF[3])]], .6)
    # under the glass the colors run on, so no painted snow shows at the soft edge of the hole
    def fill(im):
        hole = nd.binary_dilation(glass > .02, iterations=3); idx = nd.distance_transform_edt(hole, return_distances=False, return_indices=True)
        return im[tuple(idx)]
    # painted reflections of the window on the front table stay; the picture is used at 1080p and in close-ups
    Image.fromarray(np.clip(fill(lit), 0, 255).astype(np.uint8)).save(f'{ART}/interior-lit.webp', quality=95)
    Image.fromarray(np.clip(fill(dark), 0, 255).astype(np.uint8)).save(f'{ART}/interior-dark.webp', quality=95)
    Image.fromarray((np.dstack([glass, chair, front]) * 255).astype(np.uint8)).save(f'{ART}/interior-mask.webp', lossless=True)
    print('interior', w, h)

# ---------------------------------------------------------------- the world: sheet -> names, painted pixels per metre, size kept
SHEETS = {
  'spruce-a': (9, 50, 1, 'spruce'), 'pine-birch': (9, 50, 1, {9: ['pine'] * 4 + ['birch'] * 5, 6: ['pine'] * 3 + ['birch'] * 3}), 'spruce-b': (11, 56, 1, 'taiga'), 'pine': (8, 52, 1, 'pine'), 'birch': (8, 66, 1, 'birch'), 'shrub': (14, 170, .6, 'shrub'),
  'cottage': (6, 45, .8, 'cottage'), 'village': (5, 38, .8, 'village'), 'suburb': (5, 30, .8, 'suburb'), 'industry': (4, 20, .7, 'industry'), 'landmark-a': (4, 20, .8, 'landmark'),
  'coast': (7, 60, .7, 'coast'), 'roadside': (10, 110, .8, 'roadside'), 'animals': (10, 180, .5, 'animal'), 'platform': (9, 130, 1, 'platform')}
# painted pixels per metre, and which rows of the painted land are used, from its highest point down: the snowfield in front is our own ground
PANOS = {'forest-a': (34, 1), 'forest-b': (34, .93), 'forest-c': (60, .92), 'hill-a': (1.6, .55), 'hill-b': (1.4, .70), 'hill-c': (1.4, .74), 'town': (24, 1), 'stockholm': (16, 1), 'landmark-b': (2.2, 1), 'mine': (1.5, 1)}
# the buildings: how much of the painted height is building, the rest is a painted platform and rails
STATIONS = {'station-2a': .755, 'station-2b': .725}
PAD = 14
# many to a picture: rows of (name, group, metres high from the ground to the top); None is left out
GRIDS = {
  'stations-a': [[('st-stockholm', 'station', 15.5), ('st-arlanda', 'station', 8.6), ('st-soderhamn', 'station', 5.6)], [('st-hudiksvall', 'station', 11.5), ('st-sundsvall', 'station', 11.8), ('st-harnosand', 'station', 11.6)]],
  'stations-b': [[('st-kramfors', 'station', 10), ('st-ornskoldsvik', 'station', 7), ('st-umea', 'station', 14)], [('st-vindeln', 'station', 8.2), ('st-bastutrask', 'station', 9.6), ('st-jorn', 'station', 9.4)]],
  'stations-c': [[('st-alvsbyn', 'station', 5), ('st-boden', 'station', 11.4), ('st-murjek', 'station', 4)], [('st-nattavaara', 'station', 5), ('st-gallivare', 'station', 13), ('st-kiruna', 'station', 5.6)]],
  'marks': [[('cathedral', 'mark', 100), ('church', 'mark', 42), ('mill', 'mark', 52), ('goat', 'mark', 13)], [('lighthouse', 'mark', 26), ('islet', 'mark', 16), ('boathouse', 'mark', 7), ('boat', 'mark', 10)]],
  'blocks': [[('suburb-0', 'suburb', 13), ('suburb-1', 'suburb', 15), ('suburb-2', 'suburb', 34)], [('village-0', 'village', 10.5), ('village-1', 'village', 9.5), ('suburb-3', 'suburb', 9)]]}
# cut by hand: name, group, box, metres across the whole box
BOXES = {'panoramas': [('stockholm', 'pano', (0, 0, 1333, 293), 690), ('mine', 'pano', (0, 455, 1333, 647), 6200)],
  'rail': [('train-0', 'train', (8, 76, 1328, 214), 62), ('train-2', 'train', (4, 308, 1330, 421), 59), ('car', 'road', (22, 560, 216, 652), 4.7), ('barrier', 'road', (250, 575, 400, 660), 4.4), ('moose', 'animal', (408, 485, 612, 664), 3.3), ('reindeer-0', 'animal', (612, 490, 800, 664), 2.5), ('reindeer-1', 'animal', (802, 535, 1026, 676), 2.95), ('fox', 'animal', (1034, 540, 1192, 664), 1.15), ('signal', 'road', (1206, 490, 1324, 668), 1.9)]}

def grid(P, id, rows):
    im = key(load(file(id))); a = im[..., 3] > 90; k = im.shape[1] / 1333
    lab, n = nd.label(nd.uniform_filter1d((a.sum(axis=1) > 3).astype(float), 5) > .5); bands = sorted([o[0] for o in nd.find_objects(lab)], key=lambda s: -(s.stop - s.start))[: len(rows)]
    for band, names in zip(sorted(bands, key=lambda s: s.start), rows):
        y0, y1 = max(0, band.start - 6), min(im.shape[0], band.stop + 4); strip = im[y0:y1]
        lab, n = nd.label((strip[..., 3] > 90).sum(axis=0) > 0); runs = [o[0] for o in nd.find_objects(lab)]
        # the widest gaps part the buildings; twigs and posts beside one stay with it
        gaps = sorted(range(len(runs) - 1), key=lambda i: -(runs[i + 1].start - runs[i].stop))[: len(names) - 1]; cuts = [0] + [(runs[i].stop + runs[i + 1].start) // 2 for i in sorted(gaps)] + [im.shape[1]]
        assert len(cuts) == len(names) + 1, f'{id}: {len(cuts) - 1} pieces for {len(names)} names'
        for (name, group, tall), x0, x1 in zip(names, cuts, cuts[1:]):
            p = strip[:, x0:x1]; ys = np.where((p[..., 3] > 128).sum(axis=1) > 2)[0]; xs = np.where((p[..., 3] > 60).any(axis=0))[0]; p = p[max(0, ys.min() - 3):ys.max() + 1, max(0, xs.min() - 3):xs.max() + 4].copy()
            # the strip of snow may run out of the picture: its ends fade
            w = p.shape[1]; x = np.arange(w); q = 16 * k; b = np.where((p[int(p.shape[0] - 60 * k):int(p.shape[0] - 36 * k), :, 3] > 128).any(axis=0))[0]; b0, b1 = (b.min(), b.max()) if len(b) else (q, w - q)
            ends = smooth(0, max(q, b0 * .95), x) * (1 - smooth(min(w - q, b1 + (w - b1) * .05), w, x)); low = smooth(p.shape[0] - 34 * k, p.shape[0] - 18 * k, np.arange(p.shape[0]))[:, None]
            p[..., 3] *= 1 - low + low * ends[None]
            P.add(name, np.pad(p, ((PAD, 0), (PAD, PAD), (0, 0))), 1, ppm=(p.shape[0] - 8 * k) / tall, group=group, **({'base': .83} if name == 'st-arlanda' else {}), foot=round(8 * k))
    print(id)

def bridge(P):
    """The High Coast bridge, 1.8 km long, as a far silhouette with its lamps: too thin a thing to paint."""
    W, H, k = 2000, 215, 3; ppm = W / 1867; im = Image.new('L', (W * k, H * k)); d = ImageDraw.Draw(im); light = Image.new('RGB', (W * k, H * k)); g = ImageDraw.Draw(light)
    X = lambda m: (m + 933) * ppm * k; Y = lambda m: (H - 12 - m * ppm) * k
    deck = lambda m: 40 + 6 * (1 - (m / 933) ** 2); towers = (-605, 605)
    for t in towers:
        d.polygon([(X(t - 7), Y(-6)), (X(t + 7), Y(-6)), (X(t + 4.5), Y(180)), (X(t - 4.5), Y(180))], fill=235)
    def cable(m):
        if abs(m) <= 605: return deck(0) + 8 + (178 - deck(0) - 8) * (m / 605) ** 2
        u = (abs(m) - 605) / 328; return 178 + (deck(933) - 178) * u - 12 * u * (1 - u)
    ms = np.linspace(-933, 933, 900)
    d.line([(X(m), Y(cable(m))) for m in ms], fill=190, width=round(1.7 * k))
    for m in range(-900, 901, 20):
        if min(abs(m - t) for t in towers) > 8 and cable(m) > deck(m) + 3: d.line([(X(m), Y(cable(m))), (X(m), Y(deck(m)))], fill=52, width=k // 2 or 1)
    d.line([(X(m), Y(deck(m))) for m in ms], fill=235, width=round(3.2 * k))
    for m in range(-1010, 1011, 200):
        if abs(m) > 640: d.rectangle([X(m) - 2 * k, Y(deck(m)), X(m) + 2 * k, Y(-8)], fill=220)
    rnd = np.random.default_rng(3)
    for m in range(-930, 931, 31): r = 1.5 * k; g.ellipse([X(m) - r, Y(deck(m) + 6) - r, X(m) + r, Y(deck(m) + 6) + r], fill=(255, 196, 120))
    for t in towers: r = 2 * k; g.ellipse([X(t) - r, Y(184) - r, X(t) + r, Y(184) + r], fill=(255, 60, 40))
    small = lambda i, s=0: np.asarray(i.filter(ImageFilter.GaussianBlur(s * k)).resize((W, H), Image.LANCZOS)).astype(np.float32)
    a = small(im, .3) / 255; L = np.clip(small(light, .2) * 1.3 + small(light, 2.6) * 1.6, 0, 255); la = L.max(axis=2) / 255
    grain = 1 + .14 * nd.gaussian_filter(rnd.standard_normal((H, W)), (1, 5)) * 3; col = np.array([74, 84, 122]) * grain[..., None]
    al = np.maximum(a, la); pm = col * a[..., None] * (1 - la[..., None]) + L; out = np.dstack([np.where(al[..., None] > .01, pm / np.maximum(al[..., None], .01), 0), al * 255])
    P.add('bridge', np.pad(np.clip(out, 0, 255), ((PAD, 0), (PAD, PAD), (0, 0))), 1, ppm=ppm, group='mark', foot=0)

def world():
    P = Pages('world')
    def pad(im): return np.pad(im, ((PAD, 0), (PAD, PAD), (0, 0)))
    for id, (n, ppm, scale, group) in SHEETS.items():
        if not there(id): continue
        im = key(load(file(id)), tone=.86 if 'birch' in id else .95); k = im.shape[1] / 3055; scale = min(1, scale / k); print(id, im.shape)
        parts = slices(im, n, k=k); count = {}
        for i, s in enumerate(parts):
            g = group if isinstance(group, str) else group[len(parts)][i]; count[g] = count.get(g, -1) + 1
            P.add(f'{g}-{count[g]}', pad(s), scale, ppm=ppm * k * scale, group=g, foot=round(8 * k * scale))
    for id, (ppm, rows) in PANOS.items():
        if not there(id): continue
        im = key(load(file(id))); k = im.shape[1] / 3055; ys = np.where((im[..., 3] > 30).sum(axis=1) > 20)[0]; top, bottom = ys.min(), ys.max() + 1; im = im[top:top + int((bottom - top) * rows)]
        s = min(2000 / im.shape[1], 1); P.add(id, np.pad(im, ((PAD, 0), (0, 0), (0, 0))), s, ppm=ppm * k * s, group='pano', foot=0); print(id, im.shape)
    for i in range(1, 11):
        if not there(f'station-{i}'): continue
        im = key(load(file(f'station-{i}'))); k = im.shape[1] / 3055; mid = im.shape[1] // 2; q = round(250 * k)
        # cut between the two buildings, where the least stands above the ground
        a = (im[: int(im.shape[0] * .78), :, 3] > 128).sum(axis=0); c = mid - q + int(np.argmin(nd.uniform_filter1d(a[mid - q: mid + q].astype(float), 31)))
        for side, p in (('a', im[:, :c]), ('b', im[:, c:])):
            cols = np.where((p[: int(p.shape[0] * .74), :, 3] > 128).sum(axis=0) > 25 * k)[0]; l, r = max(0, cols.min() - 14), min(p.shape[1], cols.max() + 14)
            q2 = p[:, l:r]; ys = np.where((q2[..., 3] > 128).sum(axis=1) > 12 * k)[0]; q2 = q2[ys.min():ys.max() + 1]
            q2 = q2[: int(len(q2) * STATIONS.get(f'station-{i}{side}', .78))]
            P.add(f'station-{i}{side}', pad(q2), 1, ppm=48 * k, group='station', foot=0)
        print(f'station-{i}', c)
    for id, rows in GRIDS.items():
        if there(id): grid(P, id, rows)
    for id, boxes in BOXES.items():
        if not there(id): continue
        im = key(load(file(id))); k = im.shape[1] / 1333
        for name, group, box, wide in boxes:
            x0, y0, x1, y1 = [round(v * k) for v in box]; p = im[y0:y1, x0:x1]; pano = group == 'pano'
            P.add(name, np.pad(p, ((PAD, 0), (0, 0) if pano else (PAD, PAD), (0, 0))), 1, ppm=p.shape[1] / wide, group=group, foot=0 if group in ('pano', 'train') else round(6 * k))
        print(id)
    bridge(P)
    white = np.full((24, 24, 4), 255, np.float32); P.add('white', white, 1, ppm=1, group='plain', foot=0)
    return P.pack()

if __name__ == '__main__':
    what = sys.argv[1:] or ['interior', 'world', 'people']
    kit = json.load(open(f'{ART}/kit.json')) if os.path.exists(f'{ART}/kit.json') else {}
    if 'interior' in what: interior()
    if 'world' in what: kit['worldPages'], kit['world'] = world()
    if 'people' in what and os.path.exists(f'{HERE}/people.py'):
        import people; kit['peoplePages'], kit['people'] = people.build(Pages, key, load, file, GEN)
    json.dump(kit, open(f'{ART}/kit.json', 'w'), indent=1)
