"""Cuts the painted passengers: four views each, where the coat ends, where a hand hangs, and the pair of legs that fits their trousers.
Used by prep.py. Everything measured is a fraction of the cut-out, from its top left corner."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shots import P as PAIRS
HERE = os.path.dirname(os.path.abspath(__file__))
# metres from the sole to the top of the hat, and which painted leg is closest: 0 black, 1 jeans, 2 grey, 3 brown, 5 ski, 6 green, 7 beige, 8 light grey with pale shoes (made from 3)
WHO = dict(oldman=(1.80, 2), beanie=(1.77, 1), office=(1.70, 0), student=(1.80, 8), nurse=(1.86, 0), grandma=(1.66, 0), miner=(1.90, 3), skier=(1.90, 5), sami=(1.70, 0), flyer=(1.84, 2), commuter=(1.76, 2), traveller=(1.70, 0),
           teacher=(1.68, 3), carpenter=(1.88, 0), musician=(1.76, 0), fisher=(1.80, 1), doctor=(1.76, 0), soldier=(1.86, 6), father=(1.88, 1), reindeer=(1.68, 0), hunter=(1.86, 3), artist=(1.72, 0), forester=(1.74, 0), priest=(1.84, 0),
           nomad=(1.80, 1), baker=(1.70, 0), guide=(1.74, 5), engineer=(1.84, 0))
# where the measuring goes wrong it is said by hand: {name: {view: {hem: .., ...}}}
FIX = json.load(open(f'{HERE}/people-fix.json')) if os.path.exists(f'{HERE}/people-fix.json') else {}
VIEWS = ('side', 'q', 'front', 'back')

def figures(im, want, k, trim=0):
    """The figures of a sheet from left to right."""
    a = im[..., 3] > 150; tall = np.where(a.sum(axis=1) > 20)[0].max()
    if trim: a[tall - trim:] = False
    lab, n = nd.label(a, np.ones((3, 3))); objs = nd.find_objects(lab); out = []
    size = nd.sum_labels(a, lab, np.arange(1, n + 1))
    big = sorted([i for i in range(n) if size[i] > 9000 * k * k], key=lambda i: objs[i][1].start)
    if len(big) != want: print('   ', len(big), 'figures, wanted', want)
    for i in big:
        y, x = objs[i]; pad = 8; y0, y1, x0, x1 = max(0, y.start - pad), min(im.shape[0], y.stop + pad), max(0, x.start - pad), min(im.shape[1], x.stop + pad)
        if trim: y1 = min(im.shape[0], tall + 4)
        p = im[y0:y1, x0:x1].copy(); near = nd.binary_dilation(lab[y0:y1, x0:x1] == i + 1, iterations=3)
        if trim: near[-(trim + 12):] = True
        p[..., 3] *= near; out.append(p)
    return out

def measure(p, view):
    a = p[..., 3] > 128; h, w = a.shape; ys = np.where(a.any(axis=1))[0]; top, bottom = ys.min(), ys.max(); H = bottom - top
    row = lambda f: int(top + f * H)
    wide = nd.uniform_filter1d(a.sum(axis=1).astype(float), max(3, H // 90)); step = max(3, H // 45)
    lo, hi = row(.52), row(.80); drop = wide[lo - step:hi - step] - wide[lo + step:hi + step]
    hem = lo + int(np.argmax(drop[: hi - lo]))
    legs = a[row(.88):row(.985)]; cols = np.where(legs.any(axis=0))[0]; mid = (cols.min() + cols.max()) / 2
    body = a[row(.15):row(.5)]; xs = np.where(body.sum(axis=0) > body.shape[0] * .35)[0]
    # between the boots, for the views from the front and the back
    part = mid
    if view in ('front', 'back'):
        c0, c1 = int(mid - .045 * H), int(mid + .045 * H); part = c0 + int(np.argmin(nd.uniform_filter1d(a[row(.90):row(.97), c0:c1].sum(axis=0).astype(float), 3)))
    at = np.where(a[hem + step:hem + 3 * step].any(axis=0))[0]; stand = (at.min() + at.max()) / 2 if len(at) else mid
    return dict(top=top / h, sole=bottom / h, hem=hem / h, mid=mid / w, part=part / w, trunk=float((xs.min() + xs.max()) / 2 / w), stand=float(stand / w))

def tone(p, y0, y1, x0=0, x1=1):
    h, w, _ = p.shape; q = p[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]; m = q[..., 3] > 200; return np.median(q[m][:, :3], axis=0) if m.sum() > 30 else np.array([60, 60, 60.])

def match(to, frm):
    """The tint that turns one cloth into the other: its brightness, and most of its color."""
    lum = lambda c: float(np.dot(c, [.3, .59, .11])); k = lum(to) / max(lum(frm), 12)
    return [round(float(np.clip(k * ((a / max(lum(to), 8)) / (b / max(lum(frm), 8))) ** .95, .3, 2.2)) * .92, 3) for a, b in zip(to, frm)]

# Stand-ins: until someone's own sheet is painted (shots.py paint people-..), another passenger's painting with other clothes and hair.
# who: (painting, height, {part: color})
STANDIN = dict(
  commuter=('office', 1.68, dict(coat=(58, 62, 74), scarf=(196, 170, 120), hair=(74, 50, 36))),
  traveller=('student', 1.76, dict(coat=(112, 44, 40), hair=(120, 84, 50), trousers=(58, 66, 92), pack=(120, 96, 66))),
  flyer=('oldman', 1.84, dict(coat=(52, 60, 82), scarf=(150, 54, 46), cap=(40, 46, 62), bag=(56, 44, 38), hair=(92, 74, 58))),
  teacher=('beanie', 1.70, dict(coat=(118, 62, 44), hat=(206, 196, 178), scarf=(74, 104, 112), hair=(56, 40, 32), pack=(66, 78, 60))),
  nurse=('student', 1.84, dict(coat=(96, 104, 104), hair=(44, 34, 30), trousers=(52, 50, 54), pack=(48, 74, 110))),
  carpenter=('oldman', 1.88, dict(coat=(78, 86, 58), scarf=(120, 96, 60), cap=(82, 66, 46), hair=(150, 92, 56))),
  musician=('office', 1.75, dict(coat=(60, 78, 70), scarf=(208, 160, 84), hair=(128, 60, 36))),
  fisher=('oldman', 1.77, dict(coat=(168, 126, 48), scarf=(46, 58, 84), cap=(38, 48, 72), bag=(96, 92, 80))),
  doctor=('office', 1.72, dict(coat=(192, 184, 168), scarf=(70, 84, 104), hair=(38, 30, 28))),
  father=('student', 1.86, dict(coat=(74, 84, 66), hair=(146, 110, 66), trousers=(60, 62, 78), pack=(40, 48, 66))),
  hunter=('beanie', 1.74, dict(coat=(92, 82, 56), hat=(116, 52, 42), scarf=(160, 148, 120), hair=(140, 96, 56), pack=(92, 66, 44))),
  grandma=('office', 1.63, dict(coat=(104, 52, 80), scarf=(136, 162, 186), hair=(196, 192, 188))),
  artist=('beanie', 1.70, dict(coat=(44, 72, 132), hat=(208, 196, 170), scarf=(200, 120, 60), hair=(150, 66, 36), pack=(44, 42, 48))),
  priest=('student', 1.80, dict(coat=(44, 44, 50), hair=(116, 108, 100), trousers=(46, 46, 52), pack=(98, 66, 42))),
  baker=('office', 1.70, dict(coat=(92, 130, 164), scarf=(176, 56, 50), hair=(170, 126, 74))),
  miner=('oldman', 1.89, dict(coat=(38, 50, 78), scarf=(90, 88, 86), cap=(34, 32, 34), bag=(88, 90, 94), hair=(130, 128, 124))),
  sami=('student', 1.74, dict(coat=(36, 60, 104), hair=(40, 32, 28), trousers=(70, 60, 52), pack=(134, 52, 44))),
  soldier=('office', 1.78, dict(coat=(82, 88, 62), scarf=(64, 70, 50), hair=(92, 64, 42))),
  skier=('student', 1.88, dict(coat=(190, 92, 36), hair=(172, 136, 82), trousers=(48, 50, 58), pack=(150, 40, 40))),
  nomad=('beanie', 1.76, dict(coat=(92, 54, 84), hat=(104, 108, 112), scarf=(176, 170, 160), hair=(40, 32, 30), pack=(62, 88, 66))),
  reindeer=('office', 1.67, dict(coat=(150, 112, 74), scarf=(226, 218, 200), hair=(150, 146, 142))),
  guide=('student', 1.78, dict(coat=(40, 118, 122), hair=(84, 56, 36), trousers=(44, 46, 54), pack=(186, 150, 52))),
  forester=('beanie', 1.75, dict(coat=(136, 46, 40), hat=(110, 112, 116), scarf=(66, 68, 74), hair=(168, 140, 98), pack=(180, 98, 44))),
  engineer=('oldman', 1.83, dict(coat=(72, 76, 82), scarf=(52, 56, 66), cap=(42, 42, 46), bag=(44, 42, 42))))

# the shoulder bag of the old man's side view, which has the color of his coat in its shadows
BAG = [(30, 196), (62, 216), (68, 250), (83, 285), (78, 304), (40, 302), (2, 281), (10, 235)]
def recolor(p, body, to, view=''):
    """The same brushwork in other colors: each part keeps its own light and dark."""
    rgb, a = p[..., :3], p[..., 3]; h, w = a.shape; mx, mn = rgb.max(2), rgb.min(2); V = mx / 255; S = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0); d = np.maximum(mx - mn, 1e-3)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; H = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    ys = np.where((a > 128).any(axis=1))[0]; Y = ((np.arange(h) - ys.min()) / (ys.max() - ys.min()))[:, None] * np.ones((1, w)); skin = (H < 27) & (S > .22) & (V > .50) & ((Y < .155) | ((Y > .42) & (Y < .56)))
    if body == 'office': skin = (H < 21) & (S > .22) & (V > .55) & ((Y < .155) | ((Y > .46) & (Y < .57)))
    # eyes, brows and lips belong to the face, not to the hair
    face = nd.binary_fill_holes(nd.binary_closing(skin & (Y < .16), iterations=5)); skin = skin | face
    if body == 'oldman':
        bag = nd.binary_closing((S > .38) & (H > 8) & (H < 34) & (Y > .15) & (Y < .475) & (V > .24), iterations=2) & (Y > .15) & (Y < .48);
        if view == 'side': im = Image.new('L', (w, h)); ImageDraw.Draw(im).polygon(BAG, fill=255); bag = (np.asarray(im) > 0) | (bag & (S > .45) & (V > .3) & (Y < .40));
        cap = (Y < .085) & ~skin & (V < .5) & (S < .3); scarf = nd.binary_opening((Y > .125) & (Y < .215) & (S < .24) & (V > .29), iterations=1) & ~bag; lab, n = nd.label(scarf); scarf = lab == 1 + int(np.argmax(nd.sum_labels(scarf, lab, np.arange(1, n + 1)))) if n else scarf
        parts = dict(bag=bag, cap=cap, scarf=scarf, hair=(Y < .16) & (S < .24) & (V > .34) & ~cap & (Y < .125), coat=(Y > .125) & (Y < .68) & ~bag & ~scarf & ~skin & (V < .55))
    if body == 'beanie':
        hat = (H > 36) & (H < 56) & (S > .5) & (Y < .115); coat = (H > 70) & (H < 175) & (S > .16) & (Y > .11) & (Y < .64); scarf = (H > 22) & (H < 62) & (S < .42) & (V > .5) & (Y > .125) & (Y < .37) & ~skin
        parts = dict(hat=hat, coat=coat, scarf=scarf, hair=(Y > .07) & (Y < .24) & (H < 45) & (S > .25) & (V < .62) & ~skin & ~hat & ~scarf, pack=((H > 230) | (S < .13)) & (V > .12) & (Y > .15) & (Y < .50) & ~coat & ~scarf)
    if body == 'office':
        scarf = ((H > 335) | (H < 12)) & (S > .5) & (Y > .11) & (Y < .5) & (V < .85); hair = (Y < .145) & ~skin & ~scarf & (H > 20); hand = (Y > .46) & (Y < .57) & (H < 21) & (V > .55)
        parts = dict(scarf=scarf, hair=hair & ~((H < 28) & (S > .3) & (V > .6)), coat=(Y > .125) & (Y < .775) & (H > 12) & (H < 46) & (S > .20) & (V > .2) & ~scarf & ~hand & ~(hair & (Y < .14)))
    if body == 'student':
        coat = (H > 205) & (H < 255) & (S > .28) & (Y > .10) & (Y < .57)
        parts = dict(coat=coat, hair=(Y < .15) & ~skin & (V < .48) & ~coat, trousers=(Y > .52) & (Y < .905) & ~coat & (S < .3) & ~skin, pack=(Y > .17) & (Y < .50) & (S < .28) & (V < .4) & ~coat)
    out = rgb.copy(); lum = rgb @ np.array([.3, .59, .11], np.float32); inside = a > 100
    for part, color in to.items():
        m = parts[part] & inside; m = nd.binary_opening(m, iterations=1) if part not in ('hair', 'scarf') else m; m = nd.binary_closing(m, iterations=2) & inside & ~skin
        if m.sum() < 30: continue
        color = np.array(color) * .9; color = color * .88 + color.mean() * .12; mid = np.median(lum[m]); soft = nd.gaussian_filter(m.astype(np.float32), .8)[..., None]
        # deep folds stay deep, highlights do not burn out
        k = np.clip(lum / mid, 0, 2.6)[..., None]; k = np.where(k > 1, 1 + (k - 1) * min(1, 1.1 * 90 / max(color)), k); new = np.clip(np.array(color, np.float32) * k, 0, 250); out = out * (1 - soft) + new * soft
    return np.dstack([out, a])

# the eye in the side view, in pixels of the 1K sheet's cut-out: where a lid goes when someone sleeps or blinks
EYES = dict(oldman=(129, 47, 5.5, 3.6), beanie=(120, 55.5, 5.5, 3.6), office=(127, 52, 5, 3.4), student=(142, 53, 5, 3.4))
def shut(p, eye, k):
    x, y, rx, ry = [v * k for v in eye]; h, w = p.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot((xx - x) / rx, (yy - y) / ry)
    cheek = p[int(y + 2.0 * ry):int(y + 3.4 * ry), int(x - rx):int(x + rx * .6)]; skin = np.median(cheek.reshape(-1, 4)[:, :3], axis=0) * np.array([.96, .91, .90])
    m = np.clip((1.12 - d) / .35, 0, 1)[..., None]; q = p.copy(); shade = 1 - .16 * np.clip(-(yy - y) / ry, 0, 1)[..., None]
    q[..., :3] = q[..., :3] * (1 - m) + skin * shade * m
    # the line of the lashes, a shallow bow
    line = np.clip(1 - np.abs(yy - (y + ry * (.42 - .35 * ((xx - x) / rx) ** 2))) / (.62 * k), 0, 1) * np.clip((1 - np.abs(xx - x) / (rx * .92)) * 3, 0, 1); q[..., :3] = q[..., :3] * (1 - .72 * line[..., None]) + np.array([58, 36, 30]) * .72 * line[..., None]
    return q

# The near arm of the side view, in pixels of the 1K sheet's cut-out: its outline from the shoulder down the front, round the hand and up the back.
# `coat` is a clean piece of the same cloth (x0, y0, x1, y1), for what the arm has hidden.
ARMS = dict(
  oldman=dict(pivot=(76, 132), elbow=218, coat=(48, 334, 140, 368), line=[(76, 106), (97, 116), (102, 150), (104, 185), (107, 215), (119, 250), (131, 284), (128, 291), (133, 299), (134, 318), (123, 332), (109, 329), (103, 315), (106, 299), (96, 299), (87, 279), (72, 250), (58, 215), (50, 180), (46, 150), (55, 120)]),
  beanie=dict(pivot=(66, 132), elbow=216, coat=(52, 262, 80, 326), line=[(66, 112), (82, 122), (89, 155), (90, 185), (93, 215), (104, 245), (115, 278), (117, 294), (113, 299), (117, 312), (117, 328), (108, 335), (97, 331), (89, 315), (88, 304), (81, 301), (74, 280), (62, 250), (50, 215), (44, 180), (42, 150), (50, 120)]),
  office=dict(pivot=(82, 136), elbow=226, coat=(48, 352, 140, 420), line=[(80, 112), (98, 122), (103, 150), (105, 180), (109, 215), (123, 250), (139, 299), (130, 308), (136, 316), (140, 335), (134, 349), (121, 349), (111, 333), (110, 316), (103, 317), (99, 300), (85, 270), (70, 235), (62, 200), (56, 160), (62, 125)]),
  student=dict(pivot=(95, 138), elbow=226, coat=(62, 284, 104, 312), under=(314, 46), line=[(92, 114), (114, 126), (122, 150), (125, 180), (131, 210), (139, 250), (147, 293), (150, 310), (153, 320), (154, 340), (148, 356), (135, 359), (124, 351), (123, 335), (127, 319), (117, 313), (107, 300), (97, 270), (85, 235), (81, 212), (72, 190), (66, 160), (72, 130)]))

def arm_of(p, body):
    """The arm as a piece of its own, and the body with cloth where the arm was."""
    A = ARMS[body]; h, w = p.shape[:2]; big = Image.new('L', (w * 4, h * 4)); ImageDraw.Draw(big).polygon([(x * 4, y * 4) for x, y in A['line']], fill=255)
    m = np.asarray(big.resize((w, h), Image.LANCZOS), np.float32) / 255; yy = np.arange(h)[:, None]; top = A['pivot'][1]
    fade = np.clip((yy - top + 4) / 34, 0, 1); fade = fade * fade * (3 - 2 * fade)
    xs, ys = zip(*A['line']); x0, x1, y0, y1 = min(xs) - 3, min(w, max(xs) + 4), top - 6, min(h, max(ys) + 4)
    arm = p.copy(); arm[..., 3] = p[..., 3] * m * fade; arm = arm[y0:y1, x0:x1]
    # what was behind it: the light of the cloth around, the weave of a clean piece
    wide = nd.binary_dilation(m > .02, iterations=4) & (yy > top - 2); rgb = p[..., :3]; cx0, cy0, cx1, cy1 = A['coat']; patch = rgb[cy0:cy1, cx0:cx1]; mid = np.median(patch.reshape(-1, 3), axis=0)
    hue = np.abs(rgb / (rgb.sum(axis=2, keepdims=True) + 1) - mid / (mid.sum() + 1)).max(axis=2); cloth = (np.abs(rgb - mid).max(axis=2) < 44) & (hue < .035) & (p[..., 3] > 200) & ~wide; cloth = nd.binary_opening(cloth, iterations=2); weight = nd.gaussian_filter(cloth.astype(np.float32), 9) + .02
    low = np.dstack([(nd.gaussian_filter(rgb[..., c] * cloth, 9) + .02 * mid[c]) / weight for c in range(3)])
    rough = patch.mean(axis=2) - nd.gaussian_filter(patch.mean(axis=2), 3); grain = np.random.default_rng(7).normal(size=(h, w)); grain = nd.gaussian_filter(grain, (.9, .6)); fold = nd.gaussian_filter(np.random.default_rng(8).normal(size=(h, w)), (22, 5))
    weave = (grain / grain.std() * min(6., np.median(np.abs(rough)) * 1.5) * np.clip(mid.mean() / 90, .35, 1) + fold / fold.std() * mid.mean() * .045)[..., None]
    start = np.clip((yy - top - 8) / 30, 0, 1); cover = nd.gaussian_filter(wide.astype(np.float32), 1.3) * start; cover = cover[..., None]
    if 'under' in A: y = A['under'][0]; low[y:] = np.roll(rgb, A['under'][1], axis=1)[y:] / .94; weave[y:] = 0
    rest = p.copy(); rest[..., :3] = np.clip(rgb * (1 - cover) + (low * .94 + weave) * cover, 0, 255)
    return arm, rest, dict(x=x0, y=y0, px=A['pivot'][0], py=A['pivot'][1], elbow=A['elbow'])

def build(Pages, key, load, file, GEN):
    P = Pages('people'); out = {}
    im = key(load(file('legs')), solid=True); k = im.shape[1] / 3055
    legs = figures(im, 8, k, round(75 * k)); LEG = []
    for i, p in enumerate(legs):
        # the snow under the sole goes
        a = p[..., 3] > 128; ys = np.where(a.any(axis=1))[0]; white = (p[..., :3].min(axis=2) > 165) & a; h = p.shape[0]
        cut = np.zeros_like(a); cut[int(h * .945):] = True; p[..., 3] = np.where(cut & nd.binary_dilation(white, iterations=2), 0, p[..., 3])
        a = p[..., 3] > 128; lab, n = nd.label(a); size = nd.sum_labels(a, lab, np.arange(1, n + 1)); keep = nd.binary_dilation(lab == 1 + int(np.argmax(size)), iterations=2); p[..., 3] *= keep
        ys = np.where((p[..., 3] > 128).sum(axis=1) > 8)[0]; sole = ys.max() - round(5 * k); p = p[: sole]; h, w = p.shape[:2]
        # crumbs of snow at the sole: nothing beyond heel and toe, nothing pale or blue, and an even edge
        welt = np.where((p[int(.925 * h):int(.94 * h), :, 3] > 128).any(axis=0))[0]; low = int(.945 * h); q = p[low:]; q[:, :max(0, welt.min() - 1), 3] = 0; q[:, welt.max() + 2:, 3] = 0
        snow = (q[..., 2] > q[..., 0] + 6) & (q[..., :3].mean(axis=2) > 48) | (q[..., :3].min(axis=2) > 120); ok = (q[..., 3] > 128) & ~snow; full = nd.binary_closing(np.pad(ok, 12), iterations=8)[12:-12, 12:-12] & (np.arange(w) >= welt.min()) & (np.arange(w) <= welt.max())
        near = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); q[..., :3] = q[..., :3][tuple(near)]; q[..., 3] = np.where(np.arange(len(q))[:, None] < 4, q[..., 3], nd.gaussian_filter(full.astype(np.float32), .8) * 255)
        a = p[..., 3] > 128
        def centre(f, r=.012): c = np.where(a[int((f - r) * h):int((f + r) * h)].any(axis=0))[0]; return float((c.min() + c.max()) / 2 / w)
        LEG.append(dict(id=f'leg-{i}', hip=[centre(.13), .13], knee=[centre(.49), .49], ankle=[centre(.86) if False else centre(.80), .895], trousers=tone(p, .3, .6), boot=tone(p, .92, .97)))
        if i == 3: legs8 = p
        if i != 4: P.add(f'leg-{i}', p, min(1, .62 / 1), ppm=1, group='leg', foot=0)
    # nobody painted jeans with white sneakers: the brown pair without its color, and lighter
    p = legs8.copy(); grey = p[..., :3] @ np.array([.3, .59, .11], np.float32); rise = np.clip((np.arange(p.shape[0]) / p.shape[0] - .845) / .02, 0, 1)[:, None]
    p[..., :3] = np.clip(grey * (1.55 + .35 * rise), 0, 236)[..., None] * np.array([1.0, .995, .985]); P.add('leg-8', p, 1, ppm=1, group='leg', foot=0)
    LEG.append({**LEG[3], 'id': 'leg-8', 'trousers': tone(p, .3, .6), 'boot': tone(p, .92, .97)})
    sheets = [(s, PAIRS[s], s) for s in PAIRS if file(s)]
    if not file('people-01'): sheets = [('test', ('oldman', 'beanie'), None)] + sheets
    kept = {}
    for sid, names, f in sheets:
        im = key(load(file(f) if f else f'{HERE}/drafts/people-test.png'), solid=True); k = im.shape[1] / 3055; figs = figures(im, 8, k)
        if sid == 'test': figs = figs[:7] + [figs[6]]
        for n, name in enumerate(names):
            tall, leg = WHO[name]; e = dict(height=tall, views={})
            for v, view in enumerate(VIEWS):
                if n * 4 + v >= len(figs): continue
                p = figs[n * 4 + v]; m = {**measure(p, view), **FIX.get(name, {}).get(view, {})}
                kept[name, view] = p
                if view == 'side' and name in ARMS:
                    arm, p, e['arm'] = arm_of(p, name); P.add(f'{name}-arm', arm, 1, ppm=1, group='person', foot=0)
                if view == 'side' and name in EYES: P.add(f'{name}-shut', shut(p, EYES[name], k * 2), 1, ppm=1, group='person', foot=0)
                P.add(f'{name}-{view}', p, 1, ppm=(m['sole'] - m['top']) * p.shape[0] / tall, group='person', foot=0)
                e['views'][view] = m
                if view == 'side':
                    own, boot = tone(p, m['hem'] + .06, .85), tone(p, .955, .985); L = LEG[leg]
                    e['leg'] = leg; e['trousers'], e['boot'] = match(own, L['trousers']) , match(boot, L['boot'])
            out[name] = e
    for name, (body, tall, colors) in STANDIN.items():
        if name in out or body not in out: continue
        e = json.loads(json.dumps(out[body])); e['height'] = tall; out[name] = e
        for view in VIEWS:
            p = recolor(kept[body, view], body, colors, view); m = e['views'][view]
            whole = p
            if view == 'side': arm, p, e['arm'] = arm_of(p, body); P.add(f'{name}-arm', arm, 1, ppm=1, group='person', foot=0)
            P.add(f'{name}-{view}', p, 1, ppm=(m['sole'] - m['top']) * p.shape[0] / tall, group='person', foot=0)
            if view == 'side':
                P.add(f'{name}-shut', shut(p, EYES[body], 1), 1, ppm=1, group='person', foot=0)
                if 'trousers' in colors: L = LEG[e['leg']]; e['trousers'] = match(tone(whole, m['hem'] + .06, .85), L['trousers'])
    pages, kit = P.pack()
    return pages, dict(sprites=kit, who=out, legs=[{k: v for k, v in l.items() if k not in ('trousers', 'boot')} for l in LEG])
