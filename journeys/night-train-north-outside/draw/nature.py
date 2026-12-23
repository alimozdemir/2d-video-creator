"""Trees, bushes, forest edges and mountains under snow."""
import math
from pen import S, mix, rng

SNOW, SNOW2, SNOW3 = '#c3d0ec', '#93a6d2', '#6377ab'
DARK, NEEDLE, NEEDLE2 = '#0f1a2c', '#1b2c40', '#2a4152'


def spruce(name, group, H, slim, seed, ppm):
    r = rng(name, seed)
    W = H * slim * 2 + 0.6
    s = S(W, H + 0.3, ppm, group, name)
    cx = W / 2
    s.poly([(cx - 0.16, 0), (cx + 0.16, 0), (cx + 0.05, H * 0.5), (cx - 0.05, H * 0.5)], '#241d26')
    tiers = int(9 + H * 0.55)
    # from the ground up: every layer of boughs lies over the one below
    for i in range(tiers):
        k = i / (tiers - 1)
        y = H * (0.07 + 0.88 * k ** 0.92)
        w = H * slim * ((1 - k) ** 0.82) * (0.86 + 0.28 * r.random()) + 0.10
        step = H / tiers
        n = max(3, int(5 + w * 3.2))
        dark, snow = [], []
        for j in range(n):
            u = -1 + 2 * (j + 0.5 + 0.5 * (r.random() - 0.5)) / n
            reach = w * abs(u) ** 0.7 * (0.82 + 0.3 * r.random())
            side = 1 if u > 0 else -1
            x = cx + side * reach
            droop = step * (0.75 + 0.95 * abs(u)) * (0.8 + 0.5 * r.random())
            tip = (x, y - droop)
            half = w / n * 1.25 + 0.07
            root = cx + side * reach * 0.35
            col = mix(DARK, NEEDLE2, 0.25 + 0.5 * r.random() + 0.15 * u)
            # the bough: broad at the trunk, ragged at the end
            rag = [(root - half * 0.6, y + step * 0.5), (x - half, tip[1] + step * 0.55), (x - half * 0.7, tip[1] - step * 0.02), (x - half * 0.25, tip[1] + step * 0.16), (x + side * half * 0.1, tip[1] - step * 0.22), (x + half * 0.35, tip[1] + step * 0.12), (x + half * 0.8, tip[1] + step * 0.02), (x + half, tip[1] + step * 0.55), (root + half * 0.6, y + step * 0.5)]
            dark.append((abs(u), rag, col))
            if r.random() < 0.93:
                t = 0.42 + 0.28 * r.random()
                top = tip[1] + step * (0.62 + 0.15 * r.random())
                lay = [(root - half * 0.35, y + step * 0.52), ((root + x) / 2, (y + top) / 2 + step * 0.42), (x - side * half * 0.1, top + step * 0.10), (x + side * half * 0.75, top - step * 0.42), (x + side * half * 0.2, top - step * t), (x - side * half * 0.5, top - step * 0.16), ((root + x) / 2 - side * 0.02, (y + top) / 2 - step * 0.02)]
                snow.append((abs(u), lay, mix(SNOW3, SNOW, max(0, min(1, 0.52 + 0.36 * r.random() - 0.30 * u)))))
        for _, p, c in sorted(dark, key=lambda q: -q[0]):
            s.poly(p, c)
        for _, p, c in sorted(snow, key=lambda q: -q[0]):
            s.soft(p, c)
    s.poly([(cx - 0.09, H * 0.93), (cx, H + 0.2), (cx + 0.09, H * 0.93)], NEEDLE2)
    s.poly([(cx - 0.02, H * 0.95), (cx, H + 0.22), (cx + 0.07, H * 0.94)], SNOW2)
    s.save()


def birch(name, H, seed, ppm, group='birch'):
    r = rng(name, seed)
    W = H * 0.98
    s = S(W, H, ppm, group, name)
    twigs = []

    def branch(x, y, a, long, wide, depth):
        pts, n = [(x, y)], [9, 6, 5, 4, 3][depth]
        for i in range(n):
            # the stem finds its way up, boughs rise, the thin ends hang
            a += (r.random() - 0.5) * [0.16, 0.30, 0.45, 0.5, 0.4][depth] + (1.57 - a) * [0.10, 0.10, 0.0, 0, 0][depth]
            if depth > 1:
                a += (0.20 if math.cos(a) < 0 else -0.20) * (depth - 1) * 0.5
            x += math.cos(a) * long / n
            y += math.sin(a) * long / n
            pts.append((x, y))
            if depth == 0 and i < 2 or depth == 4:
                continue
            for _ in range([1, 1 + (r.random() < 0.6), 1 + (r.random() < 0.6), 1][depth] if depth else (2 if r.random() < 0.8 else 1)):
                side = 1 if r.random() < 0.5 else -1
                left = 1 - (i + 1) / (n + 1)
                size = (0.30 + 0.62 * left) * long * 0.52 if depth == 0 else long * (0.36 + 0.26 * r.random())
                branch(x, y, a + side * (0.45 + 0.45 * r.random()), size, wide * 0.42 * (0.5 + left), depth + 1)
        twigs.append((depth, pts, wide))

    branch(W / 2, 0, 1.57 + (r.random() - 0.5) * 0.12, H * 0.70, 0.15 + H * 0.008, 0)
    for d, p, w in sorted(twigs, key=lambda q: -q[0]):
        if d == 0:
            for i in range(len(p) - 1):
                k = 1 - 0.82 * i / (len(p) - 1)
                s.line([p[i], p[i + 1]], mix('#8f9bbd', '#c0cbe6', 0.3 + 0.4 * k), w * k)
                s.line([(p[i][0] + w * k * 0.28, p[i][1]), (p[i + 1][0] + w * k * 0.28, p[i + 1][1])], '#66719a', w * k * 0.38)
            continue
        s.soft(p, close=False, stroke=['', '#5a6388', '#6d79a4', '#8b99c6', '#a3b1da'][d], width=max(w, [0, 0.05, 0.032, 0.022, 0.018][d]), alpha=[1, 1, 0.95, 0.7, 0.55][d])
        if d == 1:
            s.soft([(x, y + w * 0.35) for x, y in p], close=False, stroke=SNOW, width=w * 0.45, alpha=0.8)
    stem = [q for q in twigs if q[0] == 0][0]
    p, w = stem[1], stem[2]
    for k in range(int(H * 2.6)):
        t = r.random() ** 1.3 * (len(p) - 1.01)
        i = int(t)
        q = 1 - 0.82 * t / (len(p) - 1)
        x, y = p[i][0] + (p[i + 1][0] - p[i][0]) * (t - i), p[i][1] + (p[i + 1][1] - p[i][1]) * (t - i)
        s.line([(x - w * 0.42 * q, y), (x - w * 0.42 * q + w * q * (0.3 + 0.5 * r.random()), y + 0.01)], '#2a2e44', 0.035)
    s.save()


def pine(name, H, seed, ppm):
    r = rng(name, seed)
    W = H * 0.62
    s = S(W, H, ppm, 'pine', name)
    lean = (r.random() - 0.5) * H * 0.10
    at = lambda k: W / 2 + lean * math.sin(k * 2.2)
    trunk = [(at(k / 8), H * 0.90 * k / 8) for k in range(9)]
    for i in range(8):
        w = 0.36 * (1 - i / 10)
        s.line([trunk[i], trunk[i + 1]], mix('#33283a', '#6a4640', i / 8), w)
        s.line([(trunk[i][0] - w * 0.28, trunk[i][1]), (trunk[i + 1][0] - w * 0.28, trunk[i + 1][1])], mix('#565577', '#9c7470', i / 8), w * 0.28, alpha=0.8)
    pads = []
    tiers = 13
    for i in range(tiers):
        q = i / (tiers - 1)
        k = 0.40 + 0.55 * q
        # widest a third of the way up the crown, rounded at the top
        wide = H * 0.155 * (0.55 + 0.75 * q / 0.3 if q < 0.3 else 1.30 * (1 - ((q - 0.3) / 0.78) ** 1.7)) * (0.8 + 0.4 * r.random())
        for side in (-1, 1):
            if q < 0.35 and r.random() < 0.28:
                continue
            reach = wide * (0.75 + 0.45 * r.random())
            x, y = at(k) + side * reach, H * (k + 0.02 * r.random())
            s.soft([(at(k - 0.05), H * (k - 0.05)), ((at(k) + x) / 2, H * (k - 0.030)), (x, y)], close=False, stroke='#4a3640', width=0.07)
            a = 0.42 + 0.22 * r.random() + 0.10 * wide
            pads.append((x, y, a))
            pads.append((at(k) + side * reach * (0.35 + 0.3 * r.random()), y - 0.15 + 0.4 * r.random(), a * (0.75 + 0.35 * r.random())))
    pads += [(at(0.95), H * 0.955, 0.45), (at(0.93) + 0.2, H * 0.925, 0.55)]
    for x, y, a in sorted(pads, key=lambda c: c[1]):
        x = min(max(x, a * 1.15), W - a * 1.15)
        # a cushion of needles: tufts that point up and out
        n = 26
        ring = []
        for j in range(n):
            t = 6.283 * j / n
            long = a * (1.16 if j % 2 else 0.80) * (0.88 + 0.3 * r.random())
            ring.append((x + long * math.cos(t), y + long * (0.72 if math.sin(t) > 0 else 0.42) * math.sin(t)))
        s.poly(ring, mix(DARK, NEEDLE2, 0.3 + 0.55 * r.random()))
        lumps = 2 + int(a * 1.5)
        for j in range(lumps):
            px = x + a * (-0.62 + 1.24 * (j + 0.5) / lumps) + 0.1 * (r.random() - 0.5)
            up = y + a * 0.56 * math.sqrt(max(0.05, 1 - ((px - x) / a) ** 2))
            b = a / lumps * (0.85 + 0.4 * r.random())
            s.soft([(px - b, up - b * 0.35), (px - b * 0.5, up + b * 0.18), (px + b * 0.3, up + b * 0.24), (px + b, up - b * 0.28), (px + b * 0.3, up - b * 0.22), (px - b * 0.4, up - b * 0.34)], mix(SNOW3, SNOW, 0.45 + 0.5 * r.random() - (0.2 if px > x else 0)))
    s.save()


def bush(name, H, seed, ppm):
    r = rng(name, seed)
    W = H * 1.5
    s = S(W, H, ppm, 'shrub', name)
    for i in range(13):
        a = 1.57 + (i - 6) * 0.13 + (r.random() - 0.5) * 0.15
        long = H * (0.6 + 0.35 * r.random())
        x0 = W / 2 + (i - 6) * 0.03
        tip = (x0 + math.cos(a) * long, math.sin(a) * long * 0.98)
        mid = (x0 + math.cos(a) * long * 0.5 + 0.04, math.sin(a) * long * 0.55)
        s.soft([(x0, 0), mid, tip], close=False, stroke=mix('#3c3a52', '#767fa8', r.random()), width=0.018)
        for _ in range(6):
            k = 0.4 + 0.55 * r.random()
            bx, by = x0 + (tip[0] - x0) * k, tip[1] * k
            b = a + (0.6 if r.random() < 0.5 else -0.6)
            s.line([(bx, by), (bx + math.cos(b) * long * 0.24, by + math.sin(b) * long * 0.24)], '#8b98c4', 0.009, alpha=0.8)
    s.soft([(W * 0.30, 0), (W * 0.42, H * 0.13), (W * 0.55, H * 0.16), (W * 0.70, H * 0.05), (W * 0.72, 0)], SNOW2)
    s.save()


def stone(name, seed, ppm):
    r = rng(name, seed)
    s = S(2.6, 1.3, ppm, 'shrub', name)
    a = [(0.15, 0), (0.3, 0.5), (0.8, 0.95), (1.5, 1.0 + 0.1 * r.random()), (2.1, 0.7), (2.45, 0.2), (2.5, 0)]
    s.soft(a, '#2b3350')
    s.soft([(0.25, 0.5), (0.75, 1.02), (1.5, 1.2), (2.15, 0.85), (2.4, 0.42), (1.9, 0.60), (1.2, 0.72), (0.7, 0.55)], SNOW)
    s.soft([(0.7, 0.55), (1.2, 0.72), (1.9, 0.60), (2.4, 0.42), (2.0, 0.52), (1.2, 0.62)], SNOW3)
    s.save()


def forest(name, seed, W=64, H=20, ppm=28, slim=0.17, birches=0.1, units=28):
    """A piece of forest edge, seen from far: many small trees behind each other."""
    r = rng(name, seed)
    s = S(W, H, ppm, 'forest', name, units=units)
    trees = []
    for row in range(3):
        for i in range(int(W / 1.7)):
            trees.append((row, r.random() * (W - 3) + 1.5, H * (0.92 - 0.16 * row) * (0.62 + 0.38 * r.random())))
    for row, x, h in sorted(trees, key=lambda t: (t[0], t[1] * 0)):
        base = mix('#22324c', '#101a2d', row / 2)
        w = h * slim * (0.8 + 0.5 * r.random())
        if r.random() < birches:
            for _ in range(7):
                a = 1.57 + (r.random() - 0.5) * 0.7
                s.line([(x, h * 0.1), (x + math.cos(a) * h * 0.4, h * 0.8 * math.sin(a))], '#5d6a94', 0.09, alpha=0.6)
            continue
        n = 7
        L, R = [], []
        for i in range(n):
            y = h * (1 - (i + 0.2) / n)
            b = w * ((i + 0.8) / n) ** 0.85
            L += [(x - b * 0.55, y), (x - b * (1 + 0.2 * r.random()), y - h / n * 0.75)]
            R += [(x + b * 0.55, y), (x + b * (1 + 0.2 * r.random()), y - h / n * 0.75)]
        s.poly([(x, h)] + R + [(x + w * 0.5, 0), (x - w * 0.5, 0)] + L[::-1], base)
        for i in range(n):
            y = h * (1 - (i + 0.55) / n)
            b = w * ((i + 0.8) / n) ** 0.85
            for side in (-1, 1):
                if r.random() < (0.85 if side < 0 else 0.6):
                    c = mix('#4a5e92', '#a4b5dc', (0.75 if side < 0 else 0.25) + 0.25 * (r.random() - 0.5) - 0.12 * (2 - row))
                    s.poly([(x + side * b * 0.08, y + h / n * 0.35), (x + side * b * 0.62, y - h / n * 0.02), (x + side * b * 0.95, y - h / n * 0.42), (x + side * b * 0.42, y - h / n * 0.16)], c)
    s.save()


# ---- mountains: a small landscape in relief, drawn as one long stroke behind the other
def field(seed):
    r = rng('field', seed)
    table = [[r.random() for _ in range(64)] for _ in range(64)]

    def value(x, y):
        i, j = math.floor(x), math.floor(y)
        f, g = x - i, y - j
        f, g = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)
        a = table[j % 64][i % 64] * (1 - f) + table[j % 64][(i + 1) % 64] * f
        b = table[(j + 1) % 64][i % 64] * (1 - f) + table[(j + 1) % 64][(i + 1) % 64] * f
        return a * (1 - g) + b * g
    return value


def ridged(v, x, y, octaves, sharp):
    h, a, w, total = 0, 0.5, 1, 0
    for _ in range(octaves):
        n = 1 - abs(2 * v(x, y) - 1)
        n = n ** sharp
        h += a * n * w
        total += a
        w = min(1, n * 1.5)
        x, y, a = x * 1.93 + 3.7 * 0.3 + y * 0.31, y * 1.93 + 9.1 - x * 0.31, a * 0.52
    return h / total


def mountain(name, group, seed, shape, W=6400, H=1000, sharp=1.6, rough=6, wooded=0.12, bare=0.30, rows=170, cols=300, ppm=0.62):
    """shape(u): height of the skyline 0..1 for u in 0..1."""
    v = field(seed)
    r = rng(name)
    s = S(W, H, ppm, group, name, units=0.62)
    deep = 2600
    grid = []
    for j in range(rows + 1):
        d = j / rows  # 0 the back .. 1 the foot
        line = []
        for i in range(cols + 1):
            u = i / cols
            x, y = u * W / 900, d * deep / 900
            rid = ridged(v, x + 11, y + 5, rough, sharp)
            env = shape(u + 0.03 * math.sin(d * 5 + seed))
            fall = (1 - d) ** 1.15
            h = env * fall * (0.29 + 0.92 * rid) + 0.05 * v(x * 1.3, y * 1.3 + 40) * (1 - 0.8 * d)
            edge = min(1, u / 0.10, (1 - u) / 0.10)
            line.append(max(0, h * (edge * edge * (3 - 2 * edge))) * H * 0.98)
        grid.append(line)
    # the highest top just fits
    top = max(max(g) for g in grid)
    grid = [[h * 0.93 * H / max(top, 0.80 * H) for h in g] for g in grid]
    dx, dy = W / cols, deep / rows
    ribs = []
    for j in range(rows):
        d = j / rows
        stops = []
        for i in range(cols + 1):
            h = grid[j][i]
            sx = (grid[j][min(cols, i + 1)] - grid[j][max(0, i - 1)]) / (2 * dx)
            sy = (grid[j][i] - grid[min(rows, j + 1)][i]) / dy
            # the moon stands high on the left
            n = 1 / math.sqrt(1 + sx * sx + sy * sy)
            light = max(0, min(1, (0.52 * sx * 1.35 + 0.42 * sy * 0.35 + 0.66) * n * 1.02))
            steep = math.sqrt(sx * sx + sy * sy)
            k = max(0, min(1, (light - 0.18) / 0.72))
            c = mix('#33446f', '#c9d6f2', k * k * (3 - 2 * k))
            rock = max(0, min(1, (steep - 0.95 + 0.4 * (v(i * 0.6, j * 0.9 + 7) - 0.5)) * 2.0)) * bare * 2
            c = mix(c, '#27314f', min(0.8, rock))
            # forest on the lower slopes, ragged at its upper edge
            line = wooded * (1 + 1.1 * (v(i * 0.10, 3) - 0.5) + 0.9 * (v(i * 0.5, j * 0.35) - 0.5)) * H
            if h < line and wooded:
                c = mix(c, mix('#1b2742', '#3c4d78', v(i * 0.9, j * 0.9 + 20)), min(1, (line - h) / (0.09 * H)) * 0.80)
            stops.append(c)
        # each stroke is one line of the relief down to the foot, coloured along its way
        g = s.fade([(i / cols, stops[i]) for i in thin(stops)], 0, 0, 1, 0)
        pts = [(i * W / cols, grid[j][i] * 1.0 - 0.0) for i in range(cols + 1)]
        # seen from a little above: rows nearer to us sink
        low = d * 0.05 * H
        pts = [(x, max(0, h - low + 0.05 * H * (1 if h > 1 else 0))) for x, h in pts]
        # its lower edge: only as far down as the next strokes leave open
        s.poly([(0, 0)] + pts + [(W, 0)], g)
        # single trees stand out against the snow
        if wooded and j % 2 == 0 and j > rows * 0.15:
            for _ in range(int(190 * min(1, wooded / 0.3))):
                x = W * (0.03 + 0.94 * r.random())
                i = int(x / W * cols)
                y = pts[i][1] + (pts[min(cols, i + 1)][1] - pts[i][1]) * (x / W * cols - i)
                line = wooded * (1 + 1.1 * (v(i * 0.10, 3) - 0.5) + 0.9 * (v(i * 0.5, j * 0.35) - 0.5)) * H
                if grid[j][i] < line * 1.06 and y > 8:
                    tall = 13 + 12 * r.random()
                    s.poly([(x - 4.2, y - 5), (x, y + tall), (x + 4.2, y - 5)], mix('#141f38', '#33446f', r.random() * 0.8))
        # gullies and ribs: strokes that run down the slope from here
        for _ in range(int(22 * max(0, bare - 0.12) / 0.18) if j < rows * 0.72 and j > 1 else 0):
            i = 2 + int((cols - 4) * r.random())
            if grid[j][i] < 0.16 * H or grid[j][i] < wooded * 1.5 * H:
                continue
            path, a, b = [], i + r.random(), j
            for _ in range(4 + int(5 * r.random())):
                m = int(a)
                if not (2 < m < cols - 2) or b >= rows - 2:
                    break
                f = a - m
                h = grid[b][m] * (1 - f) + grid[b][m + 1] * f
                path.append((a * W / cols, h - (b / rows) * 0.05 * H + 0.05 * H))
                side = (grid[b][m + 1] - grid[b][m - 1]) / (2 * dx)
                a -= max(-0.9, min(0.9, side * 1.1)) + 0.25 * (r.random() - 0.5)
                b += 1
            if len(path) > 3 and path[0][1] - path[-1][1] > 14:
                m = int(i)
                lit = (grid[j][m + 1] - grid[j][m - 1]) > 0
                ribs.append((j, path, '#dbe5fa' if lit and r.random() < 0.6 else '#26304f', 0.10 + 0.20 * r.random(), 2.5 + 5 * r.random()))
        # they belong to this part of the slope: what stands before it covers them
        for q in [q for q in ribs if q[0] + len(q[1]) <= j]:
            ribs.remove(q)
            top = q[1]
            left = [(x - q[4] * 0.5 * math.sin(math.pi * n / (len(top) - 1)), y) for n, (x, y) in enumerate(top)]
            right = [(x + q[4] * 0.5 * math.sin(math.pi * n / (len(top) - 1)), y) for n, (x, y) in enumerate(top)]
            s.poly(left + right[::-1], q[2], alpha=q[3])
    s.save()


def thin(colours):
    """The stops that matter: those between two others on a straight line are left out."""
    rgb = [[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in colours]
    keep, a = [0], 0
    for b in range(2, len(rgb)):
        if any(abs(rgb[a][q] + (rgb[b][q] - rgb[a][q]) * (m - a) / (b - a) - rgb[m][q]) > 5 for m in range(a + 1, b) for q in range(3)):
            a = b - 1
            keep.append(a)
    return keep + [len(rgb) - 1]


def bell(u, at, wide):
    return math.exp(-((u - at) / wide) ** 2)


def all_nature():
    for i in range(7):
        spruce(f'spruce-{i}', 'spruce', 11 + 0.9 * i % 4 + (i % 3), 0.19 + 0.02 * (i % 4), i, 46)
    for i in range(6):
        spruce(f'taiga-{i}', 'taiga', 10 + (i % 3) * 1.3, 0.085 + 0.012 * (i % 3), i, 46)
    for i in range(5):
        birch(f'birch-{i}', 9 + i % 3, i, 46)
    for i in range(5):
        pine(f'pine-{i}', 12 + (i % 3) * 1.2, i, 46)
    for i in range(4):
        bush(f'bush-{i}', 1.5 + 0.25 * i, i, 110)
    for i in range(3):
        spruce(f'young-{i}', 'shrub', 2.4 + 0.5 * i, 0.24, i, 110)
    for i in range(2):
        stone(f'stone-{i}', i, 90)
    for i in range(5):
        forest(f'forest-{i}', i, slim=[0.17, 0.15, 0.12, 0.18, 0.11][i], birches=[0.05, 0.14, 0.05, 0.2, 0.1][i])
    # sharp peaks of the high north and west
    peaks = [
        lambda u: 0.30 + 0.72 * bell(u, 0.42, 0.13) + 0.42 * bell(u, 0.66, 0.10) + 0.25 * bell(u, 0.20, 0.09),
        lambda u: 0.34 + 0.50 * bell(u, 0.28, 0.10) + 0.70 * bell(u, 0.62, 0.15) + 0.30 * bell(u, 0.84, 0.06),
        lambda u: 0.25 + 0.55 * bell(u, 0.22, 0.12) + 0.58 * bell(u, 0.50, 0.08) + 0.62 * bell(u, 0.76, 0.11),
        # Lapporten: the wide trough between two shoulders
        lambda u: 0.30 + 0.66 * bell(u, 0.30, 0.11) + 0.68 * bell(u, 0.68, 0.11) - 0.10 * bell(u, 0.49, 0.09),
        lambda u: 0.38 + 0.62 * bell(u, 0.55, 0.22),
    ]
    for i, f in enumerate(peaks):
        mountain(f'peak-{i}', 'peak', 3 + i * 7, f)
    fells = [
        lambda u: 0.20 + 0.42 * bell(u, 0.40, 0.22) + 0.20 * bell(u, 0.75, 0.12),
        lambda u: 0.22 + 0.30 * bell(u, 0.25, 0.14) + 0.40 * bell(u, 0.66, 0.20),
        lambda u: 0.26 + 0.28 * bell(u, 0.50, 0.30) + 0.10 * math.sin(u * 14),
        lambda u: 0.18 + 0.46 * bell(u, 0.58, 0.16) + 0.22 * bell(u, 0.24, 0.12),
    ]
    for i, f in enumerate(fells):
        mountain(f'fell-{i}', 'fell', 41 + i * 5, f, sharp=1.05, rough=6, wooded=0.16, bare=0.10, H=800)
    woods = [
        lambda u: 0.16 + 0.24 * bell(u, 0.35, 0.18) + 0.18 * bell(u, 0.75, 0.15),
        lambda u: 0.20 + 0.20 * bell(u, 0.62, 0.22) + 0.10 * bell(u, 0.20, 0.10),
        lambda u: 0.22 + 0.12 * math.sin(u * 9 + 1) + 0.12 * bell(u, 0.5, 0.2),
    ]
    for i, f in enumerate(woods):
        mountain(f'wood-{i}', 'wood', 71 + i * 9, f, sharp=0.9, rough=4, wooded=0.42, bare=0, H=560, rows=90)
