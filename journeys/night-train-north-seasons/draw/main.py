"""What the ride through the year needs beside the drawings of ../../night-train-north-outside: everything once more without snow, and leaves.
Writes ../svg/*.svg and ../svg/kit.json; needs nothing but Python 3."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../night-train-north-outside/draw'))
import pen
from pen import mix, rng
pen.OUT = os.path.join(HERE, '../svg')
import houses, nature, train

# a colour nobody uses: whatever is painted with it is left out
GONE = '#010203'
TILE, TILE2 = '#6b3f3a', '#4a3038'


class Bare(pen.S):
    """The same pen, but snow leaves no mark, and every drawing is called ...-bare."""
    def __init__(self, w, h, ppm, group, name, units=None, **more):
        super().__init__(w, h, ppm, 'bare', name + '-bare', units, **more)

    def add(self, s):
        if GONE not in s:
            super().add(s)

    def fade(self, stops, *a, **k):
        return GONE if any(s[1] == GONE for s in stops) else super().fade(stops, *a, **k)


def tiled(s, low, high, r, thick=0.32):
    """A roof without snow: rows of tiles, some darker, moss towards the eaves."""
    (x0, y0), (x1, y1), (a0, b0), (a1, b1) = *low, *high
    # one house has one kind of tiles
    c = s.tile = getattr(s, 'tile', None) or [TILE, TILE2, '#3c4256', '#5a4640'][int(r.random() * 4)]
    s.poly([(x0, y0), (x1, y1), (a1, b1), (a0, b0)], s.fade([(0, mix(c, '#101628', 0.35)), (0.5, c), (1, mix(c, '#aab4cc', 0.20))], 0, 0, 0.15, 1))
    rows = max(4, int((b0 - y0) / 0.32))
    for i in range(rows):
        k = i / rows
        y = y0 + (b0 - y0) * k
        a, b = x0 + (a0 - x0) * k, x1 + (a1 - x1) * k
        s.line([(a, y), (b, y)], mix(c, '#0a0e1c', 0.55), 0.045, alpha=0.7)
        for _ in range(int((b - a) * 0.5)):
            x = a + (b - a - 0.5) * r.random()
            s.rect(x, y + 0.03, 0.3 + 0.25 * r.random(), (b0 - y0) / rows - 0.05, mix(c, '#c9b0a0' if r.random() < 0.5 else '#0a0e1c', 0.25), alpha=0.5)
    s.line([(x0, y0), (x1, y1)], '#aeb9d8', 0.10)
    s.line([(a0, b0), (a1, b1)], mix(c, '#0a0e1c', 0.4), 0.16)


def bare():
    for m in (houses, train):
        m.S = Bare
        m.SNOW = m.SNOW2 = GONE
    houses.snowed = tiled
    houses.ADVENT = False
    train.roof_snow = lambda *a, **k: None
    train.SNOW3 = '#3d4763'
    houses.SNOW3 = '#4b5470'
    for n, w, h, r_, c, k in [('cottage-0', 9, 3.2, 2.6, houses.RED, dict(porch=True, lit=0.9)), ('cottage-1', 6.8, 3.4, 3.4, houses.RED, dict(gable=True, lit=0.8)), ('cottage-2', 11.5, 5.6, 2.6, houses.RED, dict(floors=2, porch=True, lit=0.6)),
                              ('cottage-3', 8.4, 5.4, 3.0, houses.YELLOW, dict(floors=2, porch=True, lit=0.6)), ('cottage-4', 7.6, 5.2, 3.8, houses.WHITE, dict(floors=2, gable=True, lit=0.6)), ('cottage-5', 10, 3.3, 3.0, houses.GREEN, dict(porch=True, lit=0.8)), ('cottage-6', 5.6, 2.8, 2.4, houses.RED, dict(lit=1, cols=2))]:
        houses.house(n, w, h, r_, c, **k)
    houses.barn('barn-0', 15, 4.6, 3.6, houses.RED); houses.barn('barn-1', 9, 3.4, 2.8, '#574650')
    for i, (w, f, c) in enumerate([(26, 4, '#6e5f58'), (20, 6, '#5b6380'), (34, 3, '#7a6a55'), (16, 8, '#566078'), (24, 5, '#6b4a4c'), (30, 4, '#8a8078')]):
        houses.block(f'block-{i}', w, f, c, i)
    houses.station('station-stockholm', 'grand', 0, 44, '#8d7b62', floors=3, roof=3.6)
    for n, kind, seed, w, c, k in [('a', 'town', 1, 27, houses.YELLOW, {}), ('b', 'tower', 2, 25, houses.BRICK, {}), ('c', 'town', 3, 19, houses.RED, dict(floors=2, roof=2.6)), ('d', 'town', 4, 21, '#7f8aa8', dict(floors=2)), ('e', 'town', 5, 14, houses.RED, dict(floors=1, roof=2.6)), ('f', 'town', 6, 16, houses.YELLOW, dict(floors=1, roof=2.6)), ('g', 'tower', 7, 21, houses.GREEN, {})]:
        houses.station(f'station-{n}', kind, seed, w, c, **k)
    houses.house('station-kiruna', 25, 4.6, 1.6, '#5d3038', group='station', cols=10, lit=1, porch=True, ppm=34)
    houses.lighthouse(); houses.boathouse(); houses.church()
    # copper and slate where the snow lay
    houses.SNOW2 = '#44605f'; houses.cathedral()
    houses.SNOW2, houses.SNOW3 = '#5f4a48', '#4a4a5c'; houses.stockholm()
    for k in ('seats', 'sleep', 'bistro', 'luggage', 'engine'):
        n = k if k == 'engine' else 'coach-' + k
        pen.kit[n] = {}
        train.engine() if k == 'engine' else train.coach(k, 0)
        pen.kit[n + '-bare'].update(pen.kit.pop(n))
    train.along()
    # what looks the same with and without snow is not kept twice; a Christmas tree belongs to the winter
    for n in ('pantograph', 'cab', 'wires', 'xmas', 'cart', 'barrier'):
        pen.kit.pop(n + '-bare')


class Twigs:
    """Takes the place of the pen to learn where the twigs of a birch are."""
    def __init__(self, w, h, *a, **k):
        Twigs.last = self
        self.w, self.h, self.tips = w, h, []

    def soft(self, pts, *a, stroke=None, **k):
        if stroke in ('#6d79a4', '#8b99c6', '#a3b1da'):
            self.tips += [(p, stroke) for p in pts[1:]]

    def line(self, *a, **k):
        pass

    def save(self):
        pass


def leaves():
    """The crown of each birch, in grey: the season gives the colour. Lit from the upper left, thinner at its edge."""
    keep = nature.S
    for i in range(5):
        nature.S = Twigs
        H = 9 + i % 3
        nature.birch(f'birch-{i}', H, i, 46)
        t, r = Twigs.last, rng('leaves', i)
        s = pen.S(t.w, t.h, 46, 'leaves', f'leaves-{i}')
        tips = [p for p, c in t.tips if p[1] > H * 0.22]
        r.shuffle(tips)
        cx = sum(p[0] for p in tips) / len(tips)
        cy = sum(p[1] for p in tips) / len(tips)
        shown = tips[:1500]
        # deep in the crown first, dark; the lit leaves over it
        for layer, (count, big, base) in enumerate([(700, 0.34, 0.20), (1100, 0.24, 0.42), (1500, 0.16, 0.66)]):
            for x, y in shown[:count]:
                a = r.random() * 6.283
                d = r.random() * 0.34
                x1, y1 = x + d * math.cos(a), y + d * math.sin(a) * 0.8
                light = base + 0.16 * (y1 - cy) / H * 2 - 0.12 * (x1 - cx) / H * 2 + 0.20 * (r.random() - 0.5)
                c = mix('#1c1c1c', '#f4f4f4', max(0, min(1, light)))
                b = big * (0.7 + 0.6 * r.random())
                q = r.random() * 3.14
                # a tuft of leaves: a small ragged patch
                pts = [(x1 + b * (0.55 if j % 2 else 1.0) * math.cos(q + j * 0.7854) * 0.8, y1 + b * (0.55 if j % 2 else 1.0) * math.sin(q + j * 0.7854) * 0.7) for j in range(8)]
                s.poly([(max(0.02, min(t.w - 0.02, px)), max(0.02, min(t.h - 0.02, py))) for px, py in pts], c)
        s.save()
    nature.S = keep
    # far off: broad crowns between the firs
    for i in range(4):
        r = rng('grove', i)
        s = pen.S(64, 20, 28, 'grove', f'grove-{i}', units=28)
        for row in range(3):
            for _ in range(11):
                x, h = 3 + 58 * r.random(), (0.80 - 0.14 * row) * 20 * (0.6 + 0.35 * r.random())
                w = h * (0.17 + 0.06 * r.random())
                for k in range(120):
                    u, a = math.sqrt(r.random()), r.random() * 6.283
                    y1 = h * 0.62 + u * math.sin(a) * h * 0.36
                    x1 = x + u * math.cos(a) * w * (1.15 - 0.55 * max(0, (y1 / h - 0.6)) / 0.4)
                    light = 0.42 - 0.08 * (2 - row) + 0.42 * (y1 / h - 0.6) - 0.24 * (x1 - x) / w * 0.6 + 0.26 * (r.random() - 0.5)
                    b = 0.36 * (0.6 + 0.8 * r.random())
                    q = r.random() * 3
                    s.poly([(max(0, min(64, x1 + b * (0.6 if j % 2 else 1) * math.cos(q + j * 1.047))), max(0, y1 + b * (0.6 if j % 2 else 1) * math.sin(q + j * 1.047))) for j in range(6)], mix('#1c1c1c', '#f4f4f4', max(0, min(1, light))))
                s.line([(x, 0), (x, h * 0.35)], '#8f9bbd', 0.13, alpha=0.7)
        s.save()


def grass():
    """Tussocks in grey, for the season to colour, and the flowers of a northern June."""
    for i in range(4):
        r = rng('tuft', i)
        s = pen.S(1.5, 0.95, 90, 'tuft', f'tuft-{i}')
        blades = []
        for _ in range(46):
            x0 = 0.75 + 0.30 * (r.random() - 0.5)
            lean, long = (r.random() - 0.5) * 1.5 + (x0 - 0.75), 0.35 + 0.5 * r.random()
            blades.append((r.random(), x0, lean, long))
        for k, x0, lean, long in sorted(blades):
            tip = (x0 + lean * long * 0.8, long * (1 - 0.28 * abs(lean)))
            s.soft([(x0, 0), (x0 + lean * long * 0.25, tip[1] * 0.62), tip], close=False, stroke=mix('#6a6a6a', '#f0f0f0', 0.2 + 0.75 * k), width=0.018 + 0.012 * r.random())
        s.save()
    for i in range(5):
        r = rng('flower', i)
        s = pen.S(1.3, 1.1, 90, 'flower', f'flower-{i}')
        for _ in range(26):
            x0, lean, long = 0.65 + 0.4 * (r.random() - 0.5), (r.random() - 0.5) * 0.9, 0.25 + 0.35 * r.random()
            s.soft([(x0, 0), (x0 + lean * long * 0.4, long * 0.6), (x0 + lean * long, long)], close=False, stroke=mix('#3f5a26', '#8fa648', r.random()), width=0.022)
        for _ in range(9 + i % 3 * 3):
            x0, lean, long = 0.65 + 0.5 * (r.random() - 0.5), (r.random() - 0.5) * 0.5, 0.55 + 0.42 * r.random()
            x, y = x0 + lean * long, long
            s.soft([(x0, 0), ((x0 + x) / 2 + 0.02, y / 2), (x, y)], close=False, stroke='#5f7a34', width=0.014)
            if i < 2:  # cow parsley
                for j in range(9):
                    a = j / 8 * 3.14
                    s.oval(x + 0.10 * math.cos(a), y - 0.01 + 0.035 * math.sin(a), 0.026, 0.018, mix('#d8dccb', '#fffdf2', r.random()))
            elif i < 4:  # globeflowers and buttercups
                s.oval(x, y, 0.034, 0.032, mix('#e0a820', '#ffe060', r.random())); s.oval(x - 0.008, y + 0.010, 0.016, 0.012, '#fff2a0')
            else:  # wood cranesbill
                s.oval(x, y, 0.036, 0.030, mix('#8a5ab0', '#c090dc', r.random())); s.oval(x, y, 0.010, 0.010, '#f4e8ff')
        s.save()


os.makedirs(pen.OUT, exist_ok=True)
grass()
leaves()
bare()
pen.write_kit()
