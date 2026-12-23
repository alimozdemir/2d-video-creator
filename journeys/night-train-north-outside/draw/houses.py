"""Buildings, all seen from the front: walls with boards, snow on the roofs, light behind curtains."""
import math
from pen import S, mix, rng

SNOW, SNOW2, SNOW3 = '#c6d3ee', '#9aacd6', '#6a7eb1'
RED, YELLOW, WHITE, GREY, GREEN, BRICK = '#6e2f33', '#8d7550', '#8b93ae', '#565d7b', '#46605c', '#5d3a3c'
TRIM, SLATE = '#aeb9d8', '#2a3048'
WARM = ['#ffd98a', '#ffc766', '#ffb850', '#ffe0a0']
DIM = '#28304c'
# stars and candles stand in the windows before Christmas only
ADVENT = True


def window(s, x, y, w, h, lit, r, trim=TRIM, bars=2, cosy=True):
    s.rect(x - 0.09, y - 0.09, w + 0.18, h + 0.18, trim)
    if lit:
        c = WARM[int(r.random() * 4)]
        s.rect(x, y, w, h, s.fade([(0, mix(c, '#ff9a3c', 0.30)), (0.6, c), (1, mix(c, '#fff0c8', 0.3))], 0, 0, 0, 1))
        if cosy:
            # curtains, and in most windows of December a star or a candle arch
            for side in (0, 1):
                a = x if side == 0 else x + w
                q = 1 if side == 0 else -1
                s.soft([(a, y + h), (a + q * w * 0.30, y + h), (a + q * w * 0.20, y + h * 0.5), (a + q * w * 0.07, y + h * 0.12), (a, y + h * 0.1)], '#e8a25a', alpha=0.75)
            k = r.random()
            cx = x + w / 2
            if not ADVENT:
                pass
            elif k < 0.4 and w > 0.6:
                for j in range(7):
                    t = (j - 3) / 3
                    up = y + h * (0.10 + 0.30 * (1 - abs(t) * 0.8))
                    s.line([(cx + t * w * 0.28, y + h * 0.06), (cx + t * w * 0.28, up)], '#8a4a2c', 0.03)
                    s.oval(cx + t * w * 0.28, up + 0.03, 0.035, 0.055, '#fffbe8')
            elif k < 0.65:
                pts = [(cx + math.cos(1.571 + i * math.pi / 5) * (0.24 if i % 2 == 0 else 0.10) * w, y + h * 0.60 + math.sin(1.571 + i * math.pi / 5) * (0.24 if i % 2 == 0 else 0.10) * w) for i in range(10)]
                s.poly(pts, '#ff8a4a')
                s.oval(cx, y + h * 0.6, 0.05 * w, 0.05 * w, '#fff1c4')
            elif k < 0.8:
                s.soft([(cx - w * 0.2, y), (cx - w * 0.22, y + h * 0.3), (cx, y + h * 0.42), (cx + w * 0.2, y + h * 0.26), (cx + w * 0.22, y)], '#6b4a30', alpha=0.7)
    else:
        s.rect(x, y, w, h, s.fade([(0, '#232b47'), (1, '#3b486f')], 0, 0, 1, 1))
    for i in range(1, bars):
        s.rect(x + w * i / bars - 0.03, y, 0.06, h, trim)
    s.rect(x, y + h * 0.62 - 0.025, w, 0.05, trim)
    s.soft([(x - 0.10, y - 0.08), (x + w * 0.3, y + 0.02), (x + w * 0.7, y + 0.0), (x + w + 0.10, y - 0.08), (x + w + 0.1, y - 0.12), (x - 0.1, y - 0.12)], SNOW)


def boards(s, x, y, w, h, c, r, step=0.22):
    s.rect(x, y, w, h, s.fade([(0, mix(c, '#101628', 0.30)), (0.35, c), (1, mix(c, '#101628', 0.18))], 0, 0, 0, 1))
    n = int(w / step)
    for i in range(n + 1):
        s.rect(x + i * w / max(1, n) - 0.012, y, 0.024, h, mix(c, '#0c1122', 0.45), alpha=0.6)


def snowed(s, pts_low, pts_high, r, thick=0.32):
    """Snow on a roof seen from the front: from the eaves up to the ridge, with a soft thick edge."""
    (x0, y0), (x1, y1) = pts_low
    n = 9
    edge = [(x0 - 0.12 + (x1 - x0 + 0.24) * i / n, y0 - 0.06 - (0.10 + 0.10 * r.random()) * (0 < i < n)) for i in range(n + 1)]
    (a0, b0), (a1, b1) = pts_high
    left = [(x0 - 0.14 + (a0 - 0.05 - x0 + 0.14) * i / 5, y0 + 0.12 + (b0 + thick - y0 - 0.12) * i / 5) for i in range(6)]
    right = [(x1 + 0.14 + (a1 + 0.05 - x1 - 0.14) * i / 5, y1 + 0.12 + (b1 + thick - y1 - 0.12) * i / 5) for i in range(6)]
    top = [(a0 + (a1 - a0) * i / 8, b0 + thick + (0.05 + 0.07 * r.random()) * (0 < i < 8)) for i in range(1, 8)]
    s.soft(edge + right + top[::-1] + left[::-1], s.fade([(0, SNOW3), (0.12, SNOW2), (0.4, SNOW), (1, '#b4c3e6')], 0, 0, 0.2, 1))
    s.soft([(x0 - 0.10, y0 + 0.04)] + [(x, y + 0.03) for x, y in edge] + [(x1 + 0.10, y1 + 0.04)] + [(x, y + 0.14) for x, y in reversed(edge)], SNOW3, alpha=0.55)
    for _ in range(int((x1 - x0) * 1.1)):
        x = x0 + (x1 - x0) * r.random()
        long = 0.12 + 0.34 * r.random()
        s.poly([(x - 0.03, y0 - 0.1), (x + 0.03, y0 - 0.1), (x, y0 - 0.1 - long)], '#a9b8df', alpha=0.8)


def chimney(s, x, y, h=1.1, w=0.6):
    s.rect(x, y, w, h, '#4b333a')
    s.soft([(x - 0.08, y + h - 0.02), (x + w * 0.5, y + h - 0.06), (x + w + 0.08, y + h - 0.02), (x + w, y + h + 0.22), (x + 0.06, y + h + 0.24)], SNOW)


def house(name, w, wall, roof, c, floors=1, lit=0.7, gable=False, group='cottage', door=True, porch=False, seed=0, ppm=34, trim=TRIM, cols=None, veranda=False, base=0.35):
    r = rng(name, seed)
    W, H = w + 1.4, wall + roof + 1.8
    s = S(W, H, ppm, group, name)
    x = 0.7
    if roof > 0.4 and not gable:
        chimney(s, x + w * (0.24 + 0.1 * r.random()), wall + roof * 0.7)
        if w > 11:
            chimney(s, x + w * 0.70, wall + roof * 0.7)
    s.rect(x, 0, w, base + 0.05, '#39405e')
    boards(s, x, base, w, wall - base, c, r)
    for a in (x, x + w - 0.16):
        s.rect(a, base, 0.16, wall - base, trim)
    if gable:
        s.poly([(x, wall), (x + w / 2, wall + roof), (x + w, wall)], mix(c, '#101628', 0.10))
        for i in range(int(w / 0.22)):
            a = x + i * 0.22
            up = roof * (1 - abs(a - x - w / 2) / (w / 2))
            s.rect(a - 0.012, wall, 0.024, max(0.01, up), mix(c, '#0c1122', 0.45), alpha=0.6)
        window(s, x + w / 2 - 0.4, wall + roof * 0.22, 0.8, 0.95, r.random() < lit, r, trim)
        for q in (-1, 1):
            a = (x + w / 2, wall + roof)
            b = (x + w / 2 + q * (w / 2 + 0.5), wall - 0.42)
            s.line([a, b], trim, 0.15)
            s.soft([(a[0], a[1] + 0.32), ((a[0] + b[0]) / 2 + q * 0.12, (a[1] + b[1]) / 2 + 0.36), (b[0] + q * 0.16, b[1] + 0.12), (b[0] + q * 0.02, b[1] + 0.02), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05), (a[0], a[1] + 0.05)], SNOW if q < 0 else SNOW2)
    else:
        s.poly([(x - 0.35, wall), (x + w + 0.35, wall), (x + w - 0.1, wall + roof), (x + 0.1, wall + roof)], SLATE)
        snowed(s, ((x - 0.35, wall), (x + w + 0.35, wall)), ((x + 0.15, wall + roof), (x + w - 0.15, wall + roof)), r)
    n = cols or max(2, int(w / 2.6))
    high = (wall - base) / floors
    for f in range(floors):
        for i in range(n):
            cx = x + w * (i + 0.5) / n
            y = base + f * high + high * 0.30
            if door and f == 0 and i == n // 2:
                s.rect(cx - 0.62, base - 0.02, 1.24, high * 0.80, trim)
                s.rect(cx - 0.5, base - 0.02, 1.0, high * 0.76, '#34504f' if c != GREEN else '#5b3b3b')
                s.rect(cx - 0.3, base + high * 0.42, 0.6, high * 0.22, WARM[1])
                if porch:
                    s.poly([(cx - 1.3, high * 0.92 + base), (cx, high * 0.92 + base + 0.85), (cx + 1.3, high * 0.92 + base)], mix(c, '#101628', 0.2))
                    s.soft([(cx - 1.45, high * 0.90 + base), (cx, high * 0.92 + base + 0.80), (cx + 1.45, high * 0.90 + base), (cx + 1.35, high * 0.92 + base + 0.22), (cx, high * 0.92 + base + 1.15), (cx - 1.35, high * 0.92 + base + 0.22)], SNOW)
                    for q in (-1.15, 1.05):
                        s.rect(cx + q, base, 0.12, high * 0.9, trim)
                s.oval(cx + 0.85, base + high * 0.72, 0.10, 0.13, '#fff0c0')
                s.oval(cx + 0.85, base + high * 0.68, 0.9, 1.0, s.glow([(0, '#ffc060', 0.5), (1, '#ff9030', 0)]))
                continue
            window(s, cx - 0.5, y, 1.0, min(1.3, high * 0.5), r.random() < lit, r, trim)
    # snow blown up along the wall
    s.soft([(0, 0), (0.4, 0.28), (W * 0.25, 0.42), (W * 0.5, 0.22), (W * 0.8, 0.45), (W - 0.3, 0.24), (W, 0)], SNOW2)
    s.save()


def barn(name, w, wall, roof, c, seed=0):
    r = rng(name, seed)
    s = S(w + 1.4, wall + roof + 0.9, 30, 'barn', name)
    x = 0.7
    boards(s, x, 0.1, w, wall, c, r, 0.3)
    s.rect(x + w * 0.4, 0.1, 3.2, wall * 0.84, mix(c, '#0c1122', 0.4))
    s.line([(x + w * 0.4, 0.1), (x + w * 0.4 + 3.2, wall * 0.84)], TRIM, 0.12)
    s.line([(x + w * 0.4, wall * 0.84), (x + w * 0.4 + 3.2, 0.1)], TRIM, 0.12)
    s.rect(x + w * 0.4 + 0, wall * 0.84, 3.2, 0.12, TRIM)
    window(s, x + w * 0.14, wall * 0.5, 0.8, 0.7, r.random() < 0.6, r, cosy=False)
    s.poly([(x - 0.35, wall), (x + w + 0.35, wall), (x + w - 0.1, wall + roof), (x + 0.1, wall + roof)], SLATE)
    snowed(s, ((x - 0.35, wall), (x + w + 0.35, wall)), ((x + 0.15, wall + roof), (x + w - 0.15, wall + roof)), r)
    s.soft([(0, 0), (0.4, 0.3), (w * 0.3, 0.5), (w * 0.55, 0.2), (w * 0.9, 0.5), (w + 1.4, 0)], SNOW2)
    s.save()


def block(name, w, floors, c, seed, lit=0.42, ppm=24):
    r = rng(name, seed)
    h = floors * 2.9 + 1.0
    s = S(w + 0.8, h + 1.4, ppm, 'block', name)
    s.rect(0.4, 0, w, h, s.fade([(0, mix(c, '#0f1528', 0.4)), (0.3, c), (1, mix(c, '#0f1528', 0.15))], 0, 0, 0, 1))
    n = int(w / 2.7)
    for f in range(floors):
        for i in range(n):
            cx, y = 0.4 + w * (i + 0.5) / n, 0.9 + f * 2.9 + 0.75
            on = r.random() < lit
            window(s, cx - 0.62, y, 1.24, 1.25, on, r, mix(c, TRIM, 0.35), cosy=on)
            if i % 3 == 1 and f:
                s.rect(cx - 1.2, y - 0.75, 2.4, 0.85, mix(c, '#aab6d6', 0.25))
                s.soft([(cx - 1.25, y + 0.08), (cx, y + 0.02), (cx + 1.25, y + 0.08), (cx + 1.1, y + 0.24), (cx - 1.1, y + 0.24)], SNOW)
    s.soft([(0.2, h - 0.05), (w * 0.3, h - 0.12), (w * 0.7, h - 0.05), (w + 0.6, h - 0.08), (w + 0.5, h + 0.34), (w * 0.5, h + 0.42), (0.35, h + 0.32)], SNOW)
    s.save()


def station(name, kind, seed, w, c, roof=3.2, floors=2):
    r = rng(name, seed)
    wall = floors * 3.6 + 0.6
    W = w + 2.4
    s = S(W, wall + roof + 5.2, 34, 'station', name)
    x = 1.2
    wing = w * 0.27
    low = wall if kind == 'grand' else 4.4
    for a, b, h in ((x, wing, low), (x + w - wing, wing, low), (x + wing, w - 2 * wing, wall)):
        main = b > wing + 0.01 or a > x and a < x + w - wing - 0.01
        if c == BRICK or kind == 'grand':
            s.rect(a, 0.3, b, h - 0.3, s.fade([(0, mix(c, '#0f1528', 0.35)), (0.4, c), (1, mix(c, '#0f1528', 0.12))], 0, 0, 0, 1))
            for k in range(int(h / 0.9)):
                s.rect(a, 0.5 + k * 0.9, b, 0.04, mix(c, '#0f1528', 0.35), alpha=0.6)
        else:
            boards(s, a, 0.3, b, h - 0.3, c, r)
        s.rect(a, h - 0.25, b, 0.25, TRIM)
        rh = roof if main else roof * 0.62
        s.poly([(a - 0.35, h), (a + b + 0.35, h), (a + b - 0.7, h + rh), (a + 0.7, h + rh)], SLATE)
        snowed(s, ((a - 0.35, h), (a + b + 0.35, h)), ((a + 0.75, h + rh), (a + b - 0.75, h + rh)), r)
        n = max(2, int(b / 2.5))
        for f in range(max(1, round((h - 0.6) / 3.6))):
            for i in range(n):
                cx, y = a + b * (i + 0.5) / n, 0.3 + f * 3.6 + 1.0
                if f == 0 and main and i in (n // 2, n // 2 - 1 if n % 2 == 0 else n // 2):
                    s.rect(cx - 0.85, 0.3, 1.7, 2.9, TRIM)
                    s.rect(cx - 0.72, 0.3, 1.44, 2.75, '#ffcf7c')
                    s.rect(cx - 0.04, 0.3, 0.08, 2.75, '#6a4a34')
                    s.rect(cx - 0.72, 0.3, 1.44, 0.8, '#5c4238')
                    continue
                window(s, cx - 0.55, y, 1.1, 1.75, r.random() < (0.95 if f == 0 else 0.45), r, cosy=f > 0)
    # the clock in its gable
    cx = x + w / 2
    s.poly([(cx - 2.2, wall - 0.1), (cx - 2.2, wall + 1.3), (cx, wall + 3.6), (cx + 2.2, wall + 1.3), (cx + 2.2, wall - 0.1)], c)
    for q in (-1, 1):
        s.soft([(cx, wall + 3.95), (cx + q * 1.3, wall + 2.65), (cx + q * 2.55, wall + 1.25), (cx + q * 2.45, wall + 1.05), (cx + q * 1.2, wall + 2.2), (cx, wall + 3.5)], SNOW if q < 0 else SNOW2)
    s.oval(cx, wall + 1.6, 0.95, 0.95, SLATE)
    s.oval(cx, wall + 1.6, 0.82, 0.82, '#fff3cf')
    for i in range(12):
        a = i * math.pi / 6
        s.line([(cx + math.sin(a) * 0.62, wall + 1.6 + math.cos(a) * 0.62), (cx + math.sin(a) * 0.73, wall + 1.6 + math.cos(a) * 0.73)], '#2c3048', 0.05)
    if kind == 'tower':
        s.rect(cx - 0.9, wall + 3.3, 1.8, 1.2, c)
        s.poly([(cx - 1.2, wall + 4.4), (cx, wall + 6.4), (cx + 1.2, wall + 4.4)], SNOW2)
    s.soft([(0, 0), (0.6, 0.35), (W * 0.3, 0.45), (W * 0.5, 0.25), (W * 0.75, 0.5), (W - 0.4, 0.3), (W, 0)], SNOW2)
    s.save()


def church(name='church'):
    r = rng(name)
    s = S(27, 34, 22, 'mark', name)
    c = '#9aa3bf'
    s.rect(9, 0, 17, 8, s.fade([(0, mix(c, '#101628', 0.35)), (1, c)], 0, 0, 0, 1))
    s.poly([(8.6, 8), (26.4, 8), (25.4, 14), (8.6, 14)], SLATE)
    snowed(s, ((8.6, 8), (26.4, 8)), ((8.8, 14), (25.3, 14)), r)
    for i in range(4):
        x = 11.2 + i * 3.9
        s.poly([(x, 2.2), (x, 5.6), (x + 0.4, 6.4), (x + 0.8, 6.7), (x + 1.2, 6.4), (x + 1.6, 5.6), (x + 1.6, 2.2)], '#ffcf80')
        s.rect(x + 0.75, 2.2, 0.1, 4.4, '#5b6284')
        s.rect(x, 3.9, 1.6, 0.1, '#5b6284')
    s.rect(2, 0, 7.4, 17, s.fade([(0, mix(c, '#101628', 0.3)), (0.5, mix(c, '#c8d2ee', 0.3)), (1, mix(c, '#101628', 0.35))], 0, 0, 1, 0))
    s.rect(1.7, 16.8, 8, 0.5, TRIM)
    s.poly([(4.7, 12.4), (4.7, 14.8), (5.7, 15.8), (6.7, 14.8), (6.7, 12.4)], '#252c46')
    s.poly([(4.6, 0), (4.6, 3), (5.7, 4.2), (6.8, 3), (6.8, 0)], '#4a3a40')
    s.poly([(1.9, 17.2), (4.6, 21), (5.7, 31), (6.8, 21), (9.5, 17.2)], '#3b4a66')
    s.poly([(1.9, 17.2), (4.6, 21), (5.7, 31), (5.5, 21), (4.6, 17.2)], SNOW2)
    s.line([(5.7, 31), (5.7, 33.4)], '#d8b26a', 0.16)
    s.line([(5.1, 32.6), (6.3, 32.6)], '#d8b26a', 0.16)
    s.soft([(0, 0), (1.5, 0.7), (8, 0.9), (15, 0.5), (22, 1.0), (27, 0)], SNOW2)
    s.save()


def cathedral(name='cathedral'):
    s = S(74, 78, 9, 'mark', name)
    c = '#6e4850'
    s.rect(20, 0, 50, 22, s.fade([(0, mix(c, '#101628', 0.5)), (1, c)], 0, 0, 0, 1))
    s.poly([(18, 22), (71, 22), (67, 34), (20, 34)], SNOW2)
    for i in range(9):
        x = 23 + i * 5.1
        s.poly([(x, 5), (x, 15), (x + 1.2, 18), (x + 2.4, 15), (x + 2.4, 5)], '#ffc873')
    s.poly([(44, 34), (47, 46), (50, 34)], '#31405c')
    for x in (4, 15):
        s.rect(x, 0, 9.5, 42, s.fade([(0, c), (0.35, mix(c, '#c8d2ee', 0.18)), (1, mix(c, '#101628', 0.5))], 0, 0, 1, 0))
        for y in (18, 30):
            s.poly([(x + 3.6, y), (x + 3.6, y + 6), (x + 4.7, y + 8), (x + 5.8, y + 6), (x + 5.8, y)], '#1f2540')
        s.poly([(x - 0.6, 42), (x + 2.2, 50), (x + 4.75, 75), (x + 7.3, 50), (x + 10.1, 42)], '#34486a')
        s.poly([(x - 0.6, 42), (x + 2.2, 50), (x + 4.75, 75), (x + 4.4, 48), (x + 3, 42)], '#8094c2')
    s.save()


def stockholm(name='stockholm'):
    """The City Hall, Riddarholmen's iron spire and the houses along the water."""
    r = rng(name)
    s = S(330, 112, 6, 'pano', name)
    for i in range(34):
        x, w, h = i * 9.8 - 2, 11, 16 + 10 * r.random()
        c = mix(['#6b5a4e', '#7a6150', '#5d4a4c', '#6f6a70', '#7b6a52'][i % 5], '#2b3558', 0.35)
        s.rect(x, 0, w, h, c)
        s.poly([(x - 0.4, h), (x + w + 0.4, h), (x + w - 2, h + 5), (x + 2, h + 5)], mix(SNOW3, SNOW2, r.random()))
        for f in range(int(h / 3.6)):
            for k in range(4):
                if r.random() < 0.5:
                    s.rect(x + 1.2 + k * 2.5, 1.8 + f * 3.6, 1.1, 1.7, WARM[int(r.random() * 4)], alpha=0.55 + 0.45 * r.random())
    b = '#6d4240'
    s.rect(52, 0, 64, 25, s.fade([(0, mix(b, '#101628', 0.4)), (1, b)], 0, 0, 0, 1))
    s.poly([(51, 25), (117, 25), (114, 30), (54, 30)], '#6f93a0')
    for i in range(20):
        s.rect(54 + i * 3.1, 14, 1.3, 6, '#ffcf80', 0.6)
        s.rect(54 + i * 3.1, 2, 1.7, 7, '#e9a95a', 0.8)
    s.poly([(114, 0), (129, 0), (127, 76), (116, 76)], s.fade([(0, mix(b, '#c8d2ee', 0.15)), (0.5, b), (1, mix(b, '#101628', 0.5))], 0, 0, 1, 0))
    for y in (30, 44, 58):
        s.rect(120.5, y, 2, 4, '#ffcf80')
    s.rect(117, 76, 9.6, 9, '#5f9084')
    s.poly([(116, 85), (121.7, 96), (127.5, 85)], '#6fa090')
    s.rect(119, 95, 5.4, 4, '#c9a25a')
    s.line([(121.7, 98), (121.7, 109)], '#e6c070', 0.6)
    for q in (-2, 0, 2):
        s.oval(121.7 + q, 105 + (1.6 if q == 0 else 0), 0.8, 0.8, '#ffe09a')
    s.rect(212, 0, 26, 22, '#6b4348')
    s.poly([(211, 22), (239, 22), (234, 33), (216, 33)], SNOW2)
    s.rect(206, 0, 11, 40, s.fade([(0, '#7d525a'), (1, '#3f2b3e')], 0, 0, 1, 0))
    s.poly([(205, 40), (209.5, 52), (211.5, 88), (213.5, 52), (218, 40)], '#2a3554')
    s.save()


def mine(name='mine'):
    """Kirunavaara: the terraced hill with its lights."""
    r = rng(name)
    s = S(2600, 330, 0.72, 'pano', name, units=0.72)
    ridge = [(0, 0), (240, 60), (520, 120), (700, 190), (820, 200), (900, 262), (1180, 268), (1260, 300), (1520, 306), (1640, 268), (1900, 236), (2060, 170), (2300, 90), (2600, 0)]
    s.poly(ridge, s.fade([(0, '#33446f'), (0.5, '#5f72a4'), (1, '#94a6d2')], 0, 0, 0, 1))
    for k in range(8):
        y = 40 + k * 30
        a = [x for x in range(0, 2601, 40) if y < next(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) for p, q in zip(ridge, ridge[1:]) if p[0] <= x <= q[0]) - 26]
        if len(a) > 2:
            s.line([(x, y + 5 * math.sin(x / 130 + k)) for x in a], '#34426c', 7, 0.8)
            s.line([(x, y + 8 + 5 * math.sin(x / 130 + k)) for x in a], '#d3def6', 4, 0.7)
            for x in a[1:-1]:
                if r.random() < 0.5:
                    s.oval(x + 20 * r.random(), y + 12, 3.4, 3.4, '#ffd58a')
    s.rect(1000, 266, 60, 58, '#3b4568'); s.rect(1075, 266, 110, 30, '#46517a')
    for i in range(9):
        s.oval(1010 + i * 20, 280 + 12 * (i % 3), 3.4, 3.4, '#ffe3a6')
    s.save()


def boathouse():
    house('boathouse', 6, 2.6, 2.6, RED, gable=True, lit=1, group='mark', cols=2)


def lighthouse(name='lighthouse'):
    s = S(16, 19, 30, 'mark', name)
    s.soft([(0.3, 0), (2, 2.2), (6, 3.6), (11, 3.2), (14.6, 1.4), (15.8, 0)], '#2c3553')
    s.soft([(1.6, 1.6), (4, 3.4), (7, 4.0), (11.5, 3.6), (14, 2.0), (11, 2.6), (7, 2.8), (4, 2.2)], SNOW2)
    s.poly([(6, 3.4), (10, 3.4), (9.3, 13), (6.7, 13)], s.fade([(0, '#cfd8ee'), (0.4, '#b3bfdf'), (1, '#6b77a0')], 0, 0, 1, 0))
    s.poly([(6.25, 6.6), (9.76, 6.6), (9.54, 9.6), (6.46, 9.6)], s.fade([(0, '#a04048'), (1, '#5b2736')], 0, 0, 1, 0))
    s.rect(6.1, 13, 3.8, 0.3, SLATE); s.rect(6.9, 13.3, 2.2, 1.9, '#ffe7a8')
    for x in (6.9, 7.6, 8.35, 9.05):
        s.rect(x, 13.3, 0.08, 1.9, SLATE)
    s.poly([(6.5, 15.2), (8, 16.8), (9.5, 15.2)], '#7a323c'); s.soft([(6.6, 15.4), (8, 17.0), (9.4, 15.4), (8, 16.4)], SNOW)
    s.save()


def all_houses():
    house('cottage-0', 9, 3.2, 2.6, RED, porch=True, lit=0.9)
    house('cottage-1', 6.8, 3.4, 3.4, RED, gable=True, lit=0.8)
    house('cottage-2', 11.5, 5.6, 2.6, RED, floors=2, porch=True, lit=0.6)
    house('cottage-3', 8.4, 5.4, 3.0, YELLOW, floors=2, porch=True, lit=0.6)
    house('cottage-4', 7.6, 5.2, 3.8, WHITE, floors=2, gable=True, lit=0.6)
    house('cottage-5', 10, 3.3, 3.0, GREEN, porch=True, lit=0.8)
    house('cottage-6', 5.6, 2.8, 2.4, RED, lit=1, cols=2)
    barn('barn-0', 15, 4.6, 3.6, RED)
    barn('barn-1', 9, 3.4, 2.8, '#574650')
    for i, (w, f, c) in enumerate([(26, 4, '#6e5f58'), (20, 6, '#5b6380'), (34, 3, '#7a6a55'), (16, 8, '#566078'), (24, 5, '#6b4a4c'), (30, 4, '#8a8078')]):
        block(f'block-{i}', w, f, c, i)
    station('station-stockholm', 'grand', 0, 44, '#8d7b62', floors=3, roof=3.6)
    station('station-a', 'town', 1, 27, YELLOW)
    station('station-b', 'tower', 2, 25, BRICK)
    station('station-c', 'town', 3, 19, RED, floors=2, roof=2.6)
    station('station-d', 'town', 4, 21, '#7f8aa8', floors=2)
    station('station-e', 'town', 5, 14, RED, floors=1, roof=2.6)
    station('station-f', 'town', 6, 16, YELLOW, floors=1, roof=2.6)
    station('station-g', 'tower', 7, 21, GREEN)
    house('station-kiruna', 25, 4.6, 1.6, '#5d3038', group='station', cols=10, lit=1, porch=True, ppm=34)
    church(); cathedral(); stockholm(); mine(); boathouse(); lighthouse()
