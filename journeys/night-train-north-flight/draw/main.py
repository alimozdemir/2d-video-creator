"""What the flight needs beside the drawings of ../../night-train-north-outside: the sides one never saw before. Roofs, ends and backs of
houses and carriages, each a flat drawing; `solid` in kit.json says how they stand together in space. Needs nothing but Python 3."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../night-train-north-outside/draw'))
import pen
from pen import S, mix, rng, kit
pen.OUT = os.path.join(HERE, '../svg')
import houses
from houses import SNOW, SNOW2, SNOW3, RED, YELLOW, WHITE, GREEN, BRICK, TRIM, SLATE, WARM, boards, window
from train import BODY, LOW, GOLD, ROOF, IRON, IRON2, LONG

solids = {}


def quad(name, c, u, v):
    """A drawing in space: its middle, and the ways from left to right and from foot to top. x along the line, y up, z away from it."""
    return [name] + [round(q, 3) for q in (*c, *u, *v)]


# ---- pieces of buildings
def snowfield(name, w, h, seed, eave=True, group='part', ppm=26):
    """Snow on a roof, seen square on: hollows and soft edges."""
    r = rng(name, seed)
    s = S(w, h, ppm, group, name)
    s.soft([(0.10 + 0.05 * r.random(), 0.05)] + [(w * i / 10, 0.02 + 0.10 * r.random()) for i in range(1, 10)] + [(w - 0.10, 0.05), (w - 0.03, h * 0.5), (w - 0.10, h - 0.02), (0.10, h - 0.02), (0.03, h * 0.5)], s.fade([(0, SNOW3), (0.07, SNOW2), (0.3, SNOW), (0.8, '#b9c7e8'), (1, '#dbe5f8')], 0, 0, 0, 1))
    for _ in range(int(w * h / 4)):
        x, y, a = w * (0.08 + 0.84 * r.random()), h * (0.12 + 0.72 * r.random()), 0.3 + 0.9 * r.random()
        s.soft([(x - a, y), (x - a * 0.3, y + 0.12), (x + a, y + 0.02), (x + a * 0.2, y - 0.10)], SNOW2 if r.random() < 0.6 else '#e2eafb', alpha=0.35)
    s.save()


def front(name, w, wall, c, seed, floors=1, cols=None, door=True, lit=0.7, stone=False, big=False, ppm=34, porch=False):
    r = rng(name, seed)
    s = S(w, wall, ppm, 'part', name)
    s.rect(0, 0, w, 0.40, '#39405e')
    if stone:
        s.rect(0, 0.3, w, wall - 0.3, s.fade([(0, mix(c, '#0f1528', 0.35)), (0.4, c), (1, mix(c, '#0f1528', 0.2))], 0, 0, 0, 1))
        for k in range(int(wall / 0.9)):
            s.rect(0, 0.5 + k * 0.9, w, 0.04, mix(c, '#0f1528', 0.35), alpha=0.6)
    else:
        boards(s, 0, 0.35, w, wall - 0.35, c, r)
    for a in (0, w - 0.16):
        s.rect(a, 0.35, 0.16, wall - 0.35, TRIM)
    n = cols or max(1, int(w / 2.6))
    high = (wall - 0.35) / floors
    for f in range(floors):
        for i in range(n):
            cx, y = w * (i + 0.5) / n, 0.35 + f * high + high * 0.28
            if door and f == 0 and i == n // 2:
                q = 0.75 if big else 0.5
                s.rect(cx - q - 0.12, 0.33, 2 * q + 0.24, high * 0.80, TRIM)
                s.rect(cx - q, 0.33, 2 * q, high * 0.76, '#ffcf7c' if big else '#34504f')
                if big:
                    s.rect(cx - 0.04, 0.33, 0.08, high * 0.76, '#6a4a34'); s.rect(cx - q, 0.33, 2 * q, 0.8, '#5c4238')
                else:
                    s.rect(cx - 0.3, 0.35 + high * 0.42, 0.6, high * 0.22, WARM[1])
                s.oval(cx + q + 0.35, 0.35 + high * 0.72, 0.10, 0.13, '#fff0c0'); s.oval(cx + q + 0.35, 0.35 + high * 0.68, 0.9, 1.0, s.glow([(0, '#ffc060', 0.5), (1, '#ff9030', 0)]))
                continue
            ww, hh = (1.1, min(1.75, high * 0.52)) if big else (1.0, min(1.3, high * 0.5))
            window(s, cx - ww / 2, y, ww, hh, r.random() < (0.95 if big and f == 0 else lit), r)
    s.rect(0, wall - 0.35, w, 0.35, mix(c, '#0a0e1c', 0.55), alpha=0.55)
    s.soft([(0, 0), (0.3, 0.30), (w * 0.3, 0.42), (w * 0.55, 0.24), (w * 0.8, 0.42), (w - 0.2, 0.28), (w, 0)], SNOW2)
    s.save()


def end(name, d, wall, roof, c, seed, floors=1, lit=0.6, stone=False, ppm=30):
    """The narrow side, with the gable."""
    r = rng(name, seed)
    s = S(d, wall + roof, ppm, 'part', name)
    c = mix(c, '#101628', 0.18)
    if stone:
        s.rect(0, 0.3, d, wall - 0.3, c)
    else:
        boards(s, 0, 0.35, d, wall - 0.35, c, r)
    s.poly([(0, wall), (d / 2, wall + roof), (d, wall)], mix(c, '#101628', 0.12))
    if not stone:
        for i in range(int(d / 0.22)):
            a = i * 0.22
            s.rect(a - 0.012, wall, 0.024, max(0.01, roof * (1 - abs(a - d / 2) / (d / 2))), mix(c, '#0c1122', 0.45), alpha=0.6)
    s.rect(0, 0, d, 0.40, '#39405e')
    for a in (0, d - 0.16):
        s.rect(a, 0.35, 0.16, wall - 0.35, TRIM)
    n = max(1, int(d / 3))
    high = (wall - 0.35) / floors
    for f in range(floors):
        for i in range(n):
            window(s, d * (i + 0.5) / n - 0.45, 0.35 + f * high + high * 0.28, 0.9, min(1.3, high * 0.5), r.random() < lit, r)
    if roof > 1.8:
        window(s, d / 2 - 0.38, wall + roof * 0.20, 0.76, min(0.95, roof * 0.32), r.random() < lit, r)
    s.line([(0.05, wall), (d / 2, wall + roof - 0.05), (d - 0.05, wall)], TRIM, 0.14)
    s.soft([(0, 0), (0.3, 0.30), (d * 0.4, 0.40), (d * 0.7, 0.24), (d - 0.2, 0.34), (d, 0)], SNOW2)
    s.save()


def gabled(tag, x, z, w, d, wall, roof, f, e, r_, over=0.4):
    """A house in space: front to the line, two gables, two slopes of snow."""
    lip = 0.10
    return [quad(f, (x, wall / 2, z), (w, 0, 0), (0, wall, 0)), quad(f, (x, wall / 2, z + d), (-w, 0, 0), (0, wall, 0)),
            quad(e, (x - w / 2, (wall + roof) / 2, z + d / 2), (0, 0, -d), (0, wall + roof, 0)), quad(e, (x + w / 2, (wall + roof) / 2, z + d / 2), (0, 0, d), (0, wall + roof, 0)),
            quad(r_, (x, wall + roof / 2 + lip, z + d / 4 - over / 2), (w + 2 * over, 0, 0), (0, roof + 0.25, d / 2 + over)), quad(r_, (x, wall + roof / 2 + lip, z + 3 * d / 4 + over / 2), (-w - 2 * over, 0, 0), (0, roof + 0.25, -d / 2 - over))]


def ridged(tag, x, z, w, d, wall, roof, f, e, r_, over=0.4):
    """The same turned: its gable looks at the line. f is the long side, e the gable."""
    lip = 0.10
    return [quad(e, (x, (wall + roof) / 2, z), (w, 0, 0), (0, wall + roof, 0)), quad(e, (x, (wall + roof) / 2, z + d), (-w, 0, 0), (0, wall + roof, 0)),
            quad(f, (x - w / 2, wall / 2, z + d / 2), (0, 0, -d), (0, wall, 0)), quad(f, (x + w / 2, wall / 2, z + d / 2), (0, 0, d), (0, wall, 0)),
            quad(r_, (x - w / 4 - over / 2, wall + roof / 2 + lip, z + d / 2), (0, 0, -d - 2 * over), (w / 2 + over, roof + 0.25, 0)), quad(r_, (x + w / 4 + over / 2, wall + roof / 2 + lip, z + d / 2), (0, 0, d + 2 * over), (-w / 2 - over, roof + 0.25, 0))]


def box(x, z, w, d, y0, y1, f, e, top=None):
    h, y = y1 - y0, (y0 + y1) / 2
    out = [quad(f, (x, y, z), (w, 0, 0), (0, h, 0)), quad(f, (x, y, z + d), (-w, 0, 0), (0, h, 0)), quad(e, (x - w / 2, y, z + d / 2), (0, 0, -d), (0, h, 0)), quad(e, (x + w / 2, y, z + d / 2), (0, 0, d), (0, h, 0))]
    if top:
        out.append(quad(top, (x, y1, z + d / 2), (w, 0, 0), (0, 0, d)))
    return out


def spire(x, z, w, y0, y1, name):
    """Four faces that meet in a point."""
    h, m = y1 - y0, (y0 + y1) / 2
    return [quad(name, (x, m, z + w / 4), (w, 0, 0), (0, h, w / 2)), quad(name, (x, m, z + 3 * w / 4), (-w, 0, 0), (0, h, -w / 2)), quad(name, (x - w / 4, m, z + w / 2), (0, 0, -w), (w / 2, h, 0)), quad(name, (x + w / 4, m, z + w / 2), (0, 0, w), (-w / 2, h, 0))]


def chimneys(xs, z, y):
    return [q for x in xs for q in box(x, z - 0.3, 0.6, 0.6, y - 0.9, y + 0.8, 'chimney', 'chimney', 'chimney-top')]


def village():
    s = S(0.6, 1.7, 40, 'part', 'chimney'); s.rect(0, 0, 0.6, 1.7, s.fade([(0, '#38262e'), (1, '#5a3d44')], 0, 0, 1, 0)); s.soft([(0, 1.5), (0.3, 1.46), (0.6, 1.5), (0.6, 1.7), (0, 1.7)], SNOW); s.save()
    s = S(0.6, 0.6, 40, 'part', 'chimney-top'); s.rect(0, 0, 0.6, 0.6, SNOW); s.save()
    for i, (n, w, d, wall, roof, c, fl, turned, cols) in enumerate([('cottage-0', 9, 7, 3.2, 2.8, RED, 1, False, 3), ('cottage-1', 6.8, 9, 3.4, 3.4, RED, 1, True, 2), ('cottage-2', 11.5, 8, 5.6, 3.0, RED, 2, False, 5), ('cottage-3', 8.4, 7.4, 5.4, 3.0, YELLOW, 2, False, 3),
                                                                 ('cottage-4', 7.6, 9.5, 5.2, 3.8, WHITE, 2, True, 3), ('cottage-5', 10, 7, 3.3, 3.0, GREEN, 1, False, 3), ('cottage-6', 5.6, 5, 2.8, 2.4, RED, 1, False, 3), ('boathouse', 6, 8, 2.6, 2.6, RED, 1, True, 2),
                                                                 ('barn-0', 15, 8, 4.6, 3.6, RED, 1, False, 1), ('barn-1', 9, 6, 3.4, 2.8, '#574650', 1, False, 1)]):
        barn = n.startswith('barn')
        along, across = (d, w) if turned else (w, d)
        if barn:
            r = rng(n, 'front'); s = S(along, wall, 30, 'part', n + '-front'); boards(s, 0, 0.1, along, wall - 0.1, c, r, 0.3)
            s.rect(along * 0.4, 0.1, 3.2, wall * 0.84, mix(c, '#0c1122', 0.4)); s.line([(along * 0.4, 0.1), (along * 0.4 + 3.2, wall * 0.84)], TRIM, 0.12); s.line([(along * 0.4, wall * 0.84), (along * 0.4 + 3.2, 0.1)], TRIM, 0.12)
            s.rect(0, wall - 0.35, along, 0.35, '#0a0e1c', alpha=0.45); s.soft([(0, 0), (0.4, 0.3), (along * 0.3, 0.5), (along * 0.55, 0.2), (along * 0.9, 0.5), (along, 0)], SNOW2); s.save()
            end(n + '-end', across, wall, roof, c, i, 1, lit=0.0)
        else:
            front(n + '-front', along, wall, c, i, fl, max(2, int(along / 2.6)) if turned else cols, lit=0.75, door=True)
            end(n + '-end', across, wall, roof, c, i, fl, lit=0.75)
        slope = math.hypot(across / 2 + 0.4, roof + 0.25)
        snowfield(n + '-roof', along + 0.8, slope, i)
        solids[n] = (ridged if turned else gabled)(n, 0, 0, w, d, wall, roof, n + '-front', n + '-end', n + '-roof') + ([] if barn else chimneys([along * 0.22] if not turned else [0], across * 0.5 if not turned else along * 0.3, wall + roof))
    for i, (w, d, f, c) in enumerate([(26, 12, 4, '#6e5f58'), (20, 14, 6, '#5b6380'), (34, 11, 3, '#7a6a55'), (16, 15, 8, '#566078'), (24, 12, 5, '#6b4a4c'), (30, 12, 4, '#8a8078')]):
        h = f * 2.9 + 1.0
        for side, long in (('front', w), ('end', d)):
            r = rng('block', i, side); s = S(long, h, 24, 'part', f'block-{i}-{side}'); k = c if side == 'front' else mix(c, '#101628', 0.2)
            s.rect(0, 0, long, h, s.fade([(0, mix(k, '#0f1528', 0.4)), (0.3, k), (1, mix(k, '#0f1528', 0.15))], 0, 0, 0, 1))
            n = int(long / 2.7) if side == 'front' else max(2, int(long / 4))
            for q in range(f):
                for m in range(n):
                    cx, y = long * (m + 0.5) / n, 0.9 + q * 2.9 + 0.75; on = r.random() < 0.42
                    window(s, cx - 0.62, y, 1.24, 1.25, on, r, mix(c, TRIM, 0.35), cosy=on)
                    if side == 'front' and m % 3 == 1 and q:
                        s.rect(cx - 1.2, y - 0.75, 2.4, 0.85, mix(c, '#aab6d6', 0.25)); s.soft([(cx - 1.25, y + 0.08), (cx, y + 0.02), (cx + 1.25, y + 0.08), (cx + 1.1, y + 0.24), (cx - 1.1, y + 0.24)], SNOW)
            s.soft([(0, h - 0.18), (long * 0.3, h - 0.24), (long * 0.7, h - 0.16), (long, h - 0.2), (long, h), (0, h)], SNOW); s.save()
        snowfield(f'block-{i}-top', w, d, i, ppm=16)
        solids[f'block-{i}'] = box(0, 0, w, d, 0, h, f'block-{i}-front', f'block-{i}-end', f'block-{i}-top')


def stations():
    s = S(4.6, 3.8, 50, 'part', 'clock-gable')
    s.poly([(0.1, 0), (0.1, 1.4), (2.3, 3.6), (4.5, 1.4), (4.5, 0)], '#7a6450')
    s.oval(2.3, 1.6, 0.95, 0.95, SLATE); s.oval(2.3, 1.6, 0.82, 0.82, '#fff3cf')
    for i in range(12):
        a = i * math.pi / 6
        s.line([(2.3 + math.sin(a) * 0.62, 1.6 + math.cos(a) * 0.62), (2.3 + math.sin(a) * 0.73, 1.6 + math.cos(a) * 0.73)], '#2c3048', 0.05)
    # the engine writes the hands: they show the time
    for q in (-1, 1):
        s.soft([(2.3, 3.78), (2.3 + q * 1.2, 2.66), (2.3 + q * 2.28, 1.45), (2.3 + q * 2.2, 1.28), (2.3 + q * 1.1, 2.3), (2.3, 3.42)], SNOW if q < 0 else SNOW2)
    s.save()
    for n, w, c, floors, roof, stone in [('station-stockholm', 44, '#8d7b62', 3, 3.6, True), ('station-a', 27, YELLOW, 2, 3.2, False), ('station-b', 25, BRICK, 2, 3.2, True), ('station-c', 19, RED, 2, 2.6, False), ('station-d', 21, '#7f8aa8', 2, 3.2, False), ('station-e', 14, RED, 1, 2.6, False), ('station-f', 16, YELLOW, 1, 2.6, False), ('station-g', 21, GREEN, 2, 3.2, False), ('station-kiruna', 25, '#5d3038', 1, 1.8, False)]:
        plain = n == 'station-kiruna'
        wall = 4.6 if plain else floors * 3.6 + 0.6
        wing = 0 if plain else w * 0.27
        low = wall if n == 'station-stockholm' else 4.4
        mid, d = w - 2 * wing, 10 if n != 'station-stockholm' else 14
        front(f'{n}-front', mid, wall, c, 1, floors, stone=stone, big=True, lit=0.5, cols=max(3, int(mid / 2.5)))
        end(f'{n}-end', d, wall, roof, c, 2, floors, lit=0.5, stone=stone)
        snowfield(f'{n}-roof', mid + 0.8, math.hypot(d / 2 + 0.4, roof + 0.25), 3)
        q = gabled(n, 0, 0, mid, d, wall, roof, f'{n}-front', f'{n}-end', f'{n}-roof') + chimneys([-mid * 0.3, mid * 0.3], d * 0.5, wall + roof)
        if wing:
            wf = max(1, round((low - 0.6) / 3.6))
            front(f'{n}-wing', wing, low, c, 4, wf, stone=stone, big=True, door=False, lit=0.6, cols=max(2, int(wing / 2.5)))
            end(f'{n}-wingend', d - 2, low, roof * 0.7, c, 5, wf, lit=0.5, stone=stone)
            snowfield(f'{n}-wingroof', wing + 0.8, math.hypot((d - 2) / 2 + 0.4, roof * 0.7 + 0.25), 6)
            for m in (-1, 1):
                q += gabled(n, m * (mid + wing) / 2, 1, wing, d - 2, low, roof * 0.7, f'{n}-wing', f'{n}-wingend', f'{n}-wingroof')
        if not plain:
            q += [quad('clock-gable', (0, wall + 1.55, -0.25), (4.6, 0, 0), (0, 3.8, 0))]
        solids[n] = q
    # the church: nave and tower
    c = '#9aa3bf'
    s = S(17, 8, 22, 'part', 'nave-front'); s.rect(0, 0, 17, 8, s.fade([(0, mix(c, '#101628', 0.35)), (1, c)], 0, 0, 0, 1))
    for i in range(4):
        x = 2.2 + i * 3.9
        s.poly([(x, 2.2), (x, 5.6), (x + 0.4, 6.4), (x + 0.8, 6.7), (x + 1.2, 6.4), (x + 1.6, 5.6), (x + 1.6, 2.2)], '#ffcf80'); s.rect(x + 0.75, 2.2, 0.1, 4.4, '#5b6284'); s.rect(x, 3.9, 1.6, 0.1, '#5b6284')
    s.soft([(0, 0), (1.5, 0.6), (8, 0.8), (13, 0.4), (17, 0.7), (17, 0)], SNOW2); s.save()
    s = S(9, 14, 22, 'part', 'nave-end'); s.rect(0, 0, 9, 8, mix(c, '#101628', 0.25)); s.poly([(0, 8), (4.5, 14), (9, 8)], mix(c, '#101628', 0.3)); s.poly([(3.7, 3), (3.7, 7), (4.5, 8), (5.3, 7), (5.3, 3)], '#ffcf80'); s.save()
    snowfield('nave-roof', 17.8, math.hypot(4.9, 6.25), 1)
    s = S(7.4, 17.2, 22, 'part', 'tower'); s.rect(0, 0, 7.4, 17.2, s.fade([(0, mix(c, '#101628', 0.3)), (0.5, mix(c, '#c8d2ee', 0.3)), (1, mix(c, '#101628', 0.35))], 0, 0, 1, 0)); s.rect(0, 16.7, 7.4, 0.5, TRIM); s.poly([(2.7, 12.4), (2.7, 14.8), (3.7, 15.8), (4.7, 14.8), (4.7, 12.4)], '#252c46'); s.save()
    s = S(8.2, 15, 22, 'part', 'spire'); s.poly([(0, 0), (4.1, 15), (8.2, 0)], '#3b4a66'); s.poly([(0, 0), (4.1, 15), (3.4, 0)], SNOW2); s.save()
    solids['church'] = gabled('church', 4, 0, 17, 9, 8, 6, 'nave-front', 'nave-end', 'nave-roof') + box(-8.2, 0.8, 7.4, 7.4, 0, 17.2, 'tower', 'tower') + spire(-8.2, 0.4, 8.2, 17.2, 32.2, 'spire')


# ---- the train from all sides
def carriage():
    r = rng('roof')
    s = S(26, 3.3, 40, 'part', 'roof-coach')
    s.rect(0.05, 0, 25.9, 3.3, '#2b3250')
    s.soft([(0.25, 0.12)] + [(0.6 + i, 0.06 + 0.14 * r.random()) for i in range(25)] + [(25.75, 0.12), (25.8, 1.6), (25.75, 3.18)] + [(25.4 - i, 3.24 - 0.14 * r.random()) for i in range(25)] + [(0.25, 3.18), (0.2, 1.6)], s.fade([(0, SNOW3), (0.10, SNOW2), (0.32, SNOW), (0.5, '#dfe7f9'), (0.7, SNOW), (0.9, SNOW2), (1, SNOW3)], 0, 0, 0, 1))
    for i in range(12):
        x, y, a = 1 + 24 * r.random(), 0.5 + 2.3 * r.random(), 0.5 + 1.2 * r.random()
        s.soft([(x - a, y), (x - a * 0.2, y + 0.10), (x + a, y), (x, y - 0.08)], SNOW2, alpha=0.4)
    for x in (4.5, 13, 21.5):  # the vents stay warm: the snow has melted round them
        s.oval(x, 1.65, 1.05, 0.62, SNOW2, alpha=0.7); s.rect(x - 0.7, 1.28, 1.4, 0.74, '#1d2338', r=0.10); s.rect(x - 0.6, 1.40, 1.2, 0.5, '#465073', r=0.06)
        for k in range(5):
            s.rect(x - 0.5 + k * 0.22, 1.42, 0.07, 0.46, '#1a1f33')
    s.save()

    def back(name, last):
        s = S(2.9, 4.55, 90, 'part', name)
        s.poly([(0.06, 0.62), (0.06, 3.70), (0.20, 4.05), (0.62, 4.34), (1.45, 4.46), (2.28, 4.34), (2.70, 4.05), (2.84, 3.70), (2.84, 0.62)], s.fade([(0, LOW), (0.45, mix(BODY, '#101628', 0.12)), (0.8, BODY), (1, '#5c222b')], 0, 0, 0, 1))
        s.rect(0.06, 3.56, 2.78, 0.07, GOLD, alpha=0.9); s.rect(0.06, 1.62, 2.78, 0.055, GOLD, alpha=0.9)
        s.rect(0.90, 0.72, 1.10, 2.90, '#12162a', r=0.06)
        if last:
            s.rect(0.98, 0.95, 0.94, 2.55, '#5a2028', r=0.05); s.rect(1.10, 2.02, 0.70, 1.10, s.fade([(0, '#d98f45'), (1, '#ffd894')], 0, 0, 0, 1), r=0.08); s.rect(1.43, 2.02, 0.04, 1.10, '#5a2028')
            s.rect(1.10, 1.25, 0.70, 0.05, GOLD)
            for x in (0.30, 2.22):
                s.rect(x, 2.15, 0.38, 0.85, '#232b45', r=0.08); s.poly([(x + 0.24, 3.0), (x + 0.33, 3.0), (x + 0.14, 2.15), (x + 0.05, 2.15)], '#8ea3d2', alpha=0.4)
            for x in (0.42, 2.48):
                s.oval(x, 1.18, 0.20, 0.20, '#2a1118'); s.oval(x, 1.18, 0.15, 0.15, '#ff4a34'); s.oval(x - 0.03, 1.22, 0.06, 0.05, '#ffc0a8')
                s.oval(x, 3.32, 0.10, 0.10, '#8a2a24')
            # the train throws up snow behind itself, and most of it stays here
            s.soft([(0.06, 0.62), (0.10, 1.10), (0.5, 0.96), (0.9, 1.22), (1.4, 0.92), (1.9, 1.16), (2.4, 0.94), (2.80, 1.14), (2.84, 0.62)], SNOW2, alpha=0.9)
            s.soft([(0.10, 1.62), (0.7, 1.74), (1.4, 1.68), (2.2, 1.76), (2.80, 1.66), (2.80, 1.60), (0.10, 1.58)], SNOW)
        else:
            for i in range(6):
                s.rect(0.94 + i * 0.18, 0.8, 0.07, 2.75, '#2b3250')
        s.rect(0.2, 0.40, 2.5, 0.26, IRON)
        for x in (0.52, 2.38):
            s.oval(x, 0.66, 0.20, 0.17, IRON2); s.rect(x - 0.05, 0.60, 0.10, 0.12, IRON)
        s.rect(1.33, 0.36, 0.24, 0.40, IRON2)
        s.soft([(0.25, 4.02), (0.62, 4.27), (1.45, 4.38), (2.28, 4.27), (2.65, 4.02), (2.72, 4.14), (2.30, 4.44), (1.45, 4.55), (0.60, 4.44), (0.18, 4.14)], SNOW)
        s.save()
    back('tail', True); back('end', False)
    s = S(1, 1, 20, 'part', 'under'); s.rect(0, 0, 1, 1, '#0c101d'); s.save()

    # the engine from the front, in the three planes of its nose
    s = S(2.9, 1.7, 90, 'part', 'nose-low')  # from 0.52 to 2.22 m
    s.rect(0.04, 0.42, 2.82, 1.28, s.fade([(0, LOW), (0.5, BODY), (1, '#86323a')], 0, 0, 0, 1), r=0.05)
    s.rect(0.04, 0.96, 2.82, 0.30, '#d8c6a4'); s.rect(0.04, 0.88, 2.82, 0.04, GOLD)
    s.poly([(1.45, 0.52), (1.02, 1.24), (1.45, 1.66), (1.88, 1.24)], '#74282e'); s.line([(1.45, 0.56), (1.06, 1.24), (1.45, 1.62), (1.84, 1.24), (1.45, 0.56)], GOLD, 0.035)
    s.add(f'<text x="{1.45 * 90}" y="{(s.h - 1.10) * 90:.0f}" font-family="Georgia,serif" font-size="30" text-anchor="middle" fill="{GOLD}">94</text>')
    for x in (0.42, 2.48):
        s.rect(x - 0.24, 1.32, 0.48, 0.28, '#1e1420', r=0.10); s.oval(x - 0.07, 1.46, 0.105, 0.105, '#fff7dd'); s.oval(x + 0.13, 1.46, 0.07, 0.07, '#ffe9b0')
    s.rect(0.10, 0.20, 2.7, 0.26, IRON)
    for x in (0.52, 2.38):
        s.oval(x, 0.32, 0.21, 0.17, IRON2)
    s.rect(1.33, 0.12, 0.24, 0.34, IRON2)
    s.poly([(0.0, 0.0), (0.12, 0.26), (2.78, 0.26), (2.90, 0.0)], '#20263d')
    s.soft([(0.06, 0.24), (0.3, 0.50), (0.8, 0.40), (1.4, 0.54), (2.0, 0.40), (2.6, 0.50), (2.84, 0.24), (1.4, 0.20)], SNOW2)
    s.save()
    s = S(2.9, 1.46, 90, 'part', 'nose-glass')
    s.poly([(0.04, 0), (0.20, 1.46), (2.70, 1.46), (2.86, 0)], s.fade([(0, BODY), (1, '#8a363e')], 0, 0, 0, 1))
    for a, b, c, d in ((0.24, 1.38, 0.34, 1.38), (1.52, 2.66, 1.52, 2.56)):
        s.poly([(a, 0.14), (b, 0.14), (d, 1.26), (c, 1.26)], s.fade([(0, '#1c2338'), (0.7, '#33405f'), (1, '#4c5c84')], 0, 0, 0, 1))
        s.poly([(a + 0.62, 0.16), (a + 0.82, 0.16), (a + 0.50, 1.24), (a + 0.34, 1.24)], '#a9bbe4', alpha=0.22)
        s.line([(a + 0.5, 0.16), (a + 0.82, 0.72)], '#0c101c', 0.03)
        s.soft([(a, 0.12), (a + 0.4, 0.22), (b - 0.3, 0.18), (b, 0.12)], SNOW2)
    s.oval(0.72, 0.42, 0.10, 0.06, '#8fd0a0', alpha=0.7)
    s.save()
    s = S(2.9, 0.5, 90, 'part', 'nose-top'); s.poly([(0.20, 0), (0.30, 0.5), (2.60, 0.5), (2.70, 0)], '#5c222b'); s.soft([(0.34, 0.12), (1.2, 0.06), (2.0, 0.14), (2.58, 0.10), (2.56, 0.5), (0.36, 0.5)], SNOW); s.oval(1.45, 0.20, 0.17, 0.10, '#fff7dd'); s.save()
    s = S(13.5, 2.7, 40, 'part', 'roof-engine')
    s.rect(0, 0, 13.5, 2.7, s.fade([(0, '#4e1e28'), (0.12, '#2c3350'), (0.88, '#2c3350'), (1, '#4e1e28')], 0, 0, 0, 1)); r = rng('roof-engine')
    s.soft([(0.2, 0.2)] + [(0.6 + i * 1.2, 0.14 + 0.12 * r.random()) for i in range(11)] + [(13.3, 0.2), (13.35, 1.3), (13.3, 2.5)] + [(12.9 - i * 1.2, 2.58 - 0.12 * r.random()) for i in range(11)] + [(0.2, 2.5), (0.15, 1.3)], s.fade([(0, SNOW2), (0.4, SNOW), (0.6, SNOW), (1, SNOW2)], 0, 0, 0, 1))
    for x, w, h in ((1.7, 1.6, 1.5), (5.1, 3.2, 1.7), (9.9, 1.4, 1.5)):
        s.rect(x, 1.35 - h / 2, w, h, '#39415f', r=0.08); s.rect(x + 0.12, 1.35 - h / 2 + 0.12, w - 0.24, h - 0.24, SNOW2, r=0.06, alpha=0.9)
    for x in (4.1, 8.9):
        for y in (0.6, 1.35, 2.1):
            s.oval(x, y, 0.12, 0.12, '#8fa0c8'); s.oval(x, y, 0.06, 0.06, '#39415f')
        s.line([(x, 0.6), (x, 2.1)], '#8fa0c8', 0.04)
    s.save()
    s = S(2.2, 0.35, 60, 'part', 'bow'); s.soft([(0.0, 0.05), (0.22, 0.26), (1.98, 0.26), (2.2, 0.05)], close=False, stroke='#a9b8df', width=0.06); s.line([(0.5, 0.18), (1.7, 0.18)], '#6d7ba4', 0.04); s.save()


def line():
    """What stands along the rails, seen along them."""
    for n, w, tracks in (('gantry', 4.4, 1), ('gantry-2', 9.4, 2)):
        s = S(w, 8.3, 40, 'part', n)
        x = w - 0.4
        s.line([(x, 0), (x, 8.0)], '#5d6a94', 0.20); s.line([(x - 0.06, 0), (x - 0.06, 8.0)], '#a3b1d8', 0.05)
        for i in range(14):
            s.line([(x - 0.08, 0.6 + i * 0.52), (x + 0.08, 0.86 + i * 0.52)], '#2d3554', 0.04)
        for k in range(tracks):
            c = 1.1 if k == 0 else 5.9  # where the wire hangs
            s.line([(x, 7.55), (c, 7.05)], '#7f8db8', 0.07); s.line([(x, 5.75), (c + 0.3, 7.0)], '#7f8db8', 0.06); s.line([(x, 6.15), (c - 0.6, 5.62)], '#7f8db8', 0.05); s.line([(c, 5.60), (c, 5.86)], '#a3b1d8', 0.04)
            for q in range(3):
                s.oval(x - 0.35 - q * 0.10, 7.45 - q * 0.02, 0.06, 0.11, '#6b3f3a')
        s.soft([(x - 0.2, 7.98), (x, 8.18), (x + 0.2, 7.98)], SNOW); s.save()
    s = S(0.5, 8.2, 40, 'part', 'pole'); s.line([(0.25, 0), (0.25, 8.0)], '#5d6a94', 0.20); s.line([(0.19, 0), (0.19, 8.0)], '#a3b1d8', 0.05); s.save()
    s = S(40, 4.8, 34, 'part', 'deck')
    s.rect(0, 0, 40, 4.8, '#2f3856')
    for i in range(62):
        s.rect(0.1 + i * 0.65, 0.9, 0.26, 3.0, '#4a4452')
    s.soft([(0, 0.05)] + [(i * 2, 0.7 + 0.12 * math.sin(i * 2.1)) for i in range(21)] + [(40, 0.05)], SNOW2); s.soft([(0, 4.75)] + [(i * 2, 4.1 - 0.12 * math.sin(i * 1.7)) for i in range(21)] + [(40, 4.75)], SNOW2)
    s.rect(0, 2.05, 40, 0.7, SNOW2, alpha=0.75)
    for y in (1.68, 3.12):
        s.rect(0, y - 0.05, 40, 0.10, '#8f9ec6')
    s.save()
    s = S(1.9, 1.6, 60, 'part', 'car-front')
    s.soft([(0.12, 0.35), (0.12, 0.85), (0.35, 1.02), (0.5, 1.42), (1.4, 1.42), (1.55, 1.02), (1.78, 0.85), (1.78, 0.35)], '#3f5478'); s.poly([(0.42, 1.0), (0.55, 1.34), (1.35, 1.34), (1.48, 1.0)], '#2a3450'); s.soft([(0.45, 1.40), (0.95, 1.58), (1.45, 1.40), (0.95, 1.46)], SNOW)
    for x in (0.36, 1.54):
        s.oval(x, 0.72, 0.13, 0.09, '#fffbe6')
    s.rect(0.2, 0.1, 0.24, 0.32, '#10131f'); s.rect(1.46, 0.1, 0.24, 0.32, '#10131f'); s.save()


os.makedirs(pen.OUT, exist_ok=True)
village(); stations(); carriage(); line()
kit['~solids'] = solids
import bodies  # windows, lettering and the measures of the solid bodies
pen.write_kit()
