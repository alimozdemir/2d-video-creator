"""The train, what stands along the line, and the people. The train runs to the right."""
import math
from pen import S, mix, rng, kit

SNOW, SNOW2, SNOW3 = '#cbd7f0', '#9db0da', '#6b80b4'
BODY, LOW, GOLD, ROOF, IRON, IRON2 = '#74282e', '#4a1c26', '#d9b26a', '#363d58', '#1a1f30', '#39415d'
TRIM = '#c9b89a'
LONG, FLOOR, DOOR = 26.0, 1.15, (0.95, 2.1)
TOP = 4.75
DOORS = (1.15, LONG - 1.15 - DOOR[0])


def windows(kind):
    if kind == 'seats':
        return [(3.1 + i * 2.05, 1.95, 1.42, 1.02, 0.16) for i in range(10)]
    if kind == 'sleep':
        return [(3.35 + i * 2.18, 2.0, 1.12, 0.95, 0.16) for i in range(9)]
    if kind == 'bistro':
        return [(3.1, 2.0, 1.0, 0.95, 0.16)] + [(5.2 + i * 2.95, 1.85, 2.35, 1.18, 0.20) for i in range(6)]
    return [(3.6, 2.2, 0.9, 0.7, 0.12), (21.4, 2.2, 0.9, 0.7, 0.12)]


def roof_snow(s, x0, x1, y, r, thick=0.22):
    n = int((x1 - x0) / 0.8)
    low = [(x0 + (x1 - x0) * i / n, y - 0.02 - 0.09 * r.random()) for i in range(n + 1)]
    high = [(x0 + (x1 - x0) * i / n, y + thick * (0.75 + 0.5 * r.random())) for i in range(n + 1)]
    high[0], high[-1] = (x0 + 0.12, y + thick * 0.5), (x1 - 0.12, y + thick * 0.5)
    s.soft(low + high[::-1], s.fade([(0, SNOW3), (0.45, SNOW2), (1, SNOW)], 0, 0, 0, 1))


def coach(kind, seed):
    r = rng(kind, seed)
    name = f'coach-{kind}'
    s = S(LONG, TOP + 0.2, 64, 'train', name)
    win = windows(kind)
    holes = win + [(x, FLOOR, DOOR[0], DOOR[1], 0.10) for x in DOORS]

    def shell():
        # roof, side, skirt
        s.poly([(0.10, 3.70), (0.18, 4.05), (0.5, 4.30), (LONG - 0.5, 4.30), (LONG - 0.18, 4.05), (LONG - 0.10, 3.70)], s.fade([(0, '#454d6c'), (1, '#262c44')], 0, 1, 0, 0))
        s.rect(0.10, 0.62, LONG - 0.2, 3.12, s.fade([(0, LOW), (0.16, mix(BODY, LOW, 0.3)), (0.45, BODY), (0.80, '#823038'), (1, '#5c222b')], 0, 0, 0, 1), r=0.10)
        s.rect(0.10, 3.60, LONG - 0.2, 0.07, GOLD, alpha=0.9)
        s.rect(0.10, 1.66, LONG - 0.2, 0.055, GOLD, alpha=0.9)
        s.rect(0.10, 1.52, LONG - 0.2, 0.025, GOLD, alpha=0.7)
        for x in range(1, 13):
            s.rect(x * 2, 0.7, 0.018, 2.9, '#3c141c', alpha=0.6)
        # moonlight along the shoulder, snow blown against the foot
        s.rect(0.2, 3.38, LONG - 0.4, 0.13, '#c98a8a', alpha=0.28)
        s.soft([(0.20, 0.62)] + [(0.45 + i * 0.965, 0.70 + 0.30 * r.random() ** 2) for i in range(27)] + [(LONG - 0.20, 0.62)] + [(LONG - 1 - i, 0.62) for i in range(25)], SNOW2, alpha=0.75)

    # what hangs under the floor
    for a, b in ((7.4, 3.0), (11.0, 1.8), (13.4, 4.2)):
        s.rect(a, 0.34, b, 0.5, IRON, r=0.05)
        s.rect(a + 0.08, 0.72, b - 0.16, 0.10, SNOW3, alpha=0.7)
    s.rect(0.6, 0.55, LONG - 1.2, 0.18, IRON)
    s.hole(holes, shell)
    for x, y, w, h, q in win:
        s.add(f'<rect x="{(x - 0.05) * 64:.1f}" y="{(s.h - y - h - 0.05) * 64:.1f}" width="{(w + 0.1) * 64:.1f}" height="{(h + 0.1) * 64:.1f}" rx="{(q + 0.04) * 64:.1f}" fill="none" stroke="#2a1420" stroke-width="5"/>')
        s.line([(x + 0.05, y - 0.075), (x + w - 0.05, y - 0.075)], SNOW2, 0.05, alpha=0.8)
        s.line([(x, y + h + 0.075), (x + w, y + h + 0.075)], '#b06a6a', 0.02, alpha=0.5)
        # the night in the glass
        s.poly([(x + w * 0.62, y + h), (x + w * 0.80, y + h), (x + w * 0.42, y), (x + w * 0.24, y)], '#cfe0ff', alpha=0.10)
        if kind != 'sleep' and w > 1.2:
            s.rect(x, y + h * 0.74, w, 0.03, '#3b2a30')
    for x in DOORS:
        s.add(f'<rect x="{(x - 0.04) * 64:.1f}" y="{(s.h - FLOOR - DOOR[1] - 0.04) * 64:.1f}" width="{(DOOR[0] + 0.08) * 64:.1f}" height="{(DOOR[1] + 0.08) * 64:.1f}" rx="8" fill="none" stroke="#2a1420" stroke-width="4"/>')
        s.rect(x - 0.10, FLOOR - 0.12, DOOR[0] + 0.2, 0.10, IRON2)
        s.rect(x + 0.05, 0.50, DOOR[0] - 0.1, 0.08, IRON2)
        s.oval(x + DOOR[0] / 2, FLOOR + DOOR[1] + 0.13, 0.08, 0.05, '#ffd58a')
    if kind == 'bistro':
        s.add(f'<text x="{12.9 * 64}" y="{(s.h - 3.20) * 64:.0f}" font-family="Georgia,serif" font-size="22" letter-spacing="16" text-anchor="middle" fill="{GOLD}">BISTRO</text>')
    s.add(f'<text x="{LONG / 2 * 64}" y="{(s.h - 1.10) * 64:.0f}" font-family="Georgia,serif" font-size="25" letter-spacing="14" text-anchor="middle" fill="{GOLD}" opacity="0.9">{"SOVVAGN" if kind == "sleep" else "NATTÅG"}</text>')
    for x in (4.5, 13, 21.5):
        s.rect(x - 0.7, 4.22, 1.4, 0.20, ROOF, r=0.05)
    roof_snow(s, 0.25, LONG - 0.25, 4.24, r)
    s.save()
    kit[name].update(windows=[[round(v, 3) for v in w[:4]] for w in win], doors=list(DOORS), long=LONG)


def leaf():
    s = S(DOOR[0] + 0.06, DOOR[1] + 0.06, 90, 'train', 'door')
    s.hole([(0.26, 1.02, 0.48, 0.82, 0.10)], lambda: (s.rect(0.0, 0, DOOR[0] + 0.06, DOOR[1] + 0.06, s.fade([(0, LOW), (0.4, '#7c2c34'), (1, '#8a343c')], 0, 0, 0, 1), r=0.10), s.rect(0.02, 0.51, DOOR[0], 0.05, GOLD)))
    s.add(f'<rect x="{0.24 * 90:.0f}" y="{(s.h - 1.86) * 90:.0f}" width="{0.52 * 90:.0f}" height="{0.86 * 90:.0f}" rx="9" fill="none" stroke="#2a1420" stroke-width="4"/>')
    s.rect(0.82, 0.85, 0.05, 0.5, GOLD)
    s.save()


def inside():
    """What one sees through the windows: warm wood and plush."""
    wood, plush = '#b87a44', '#8e2f36'
    for kind in ('seats', 'bistro', 'luggage'):
        r = rng('in', kind)
        s = S(LONG, 2.75, 50, 'lit', f'in-{kind}')
        s.rect(0, 0, LONG, 2.75, s.fade([(0, '#5b3322'), (0.45, wood), (0.8, '#e6ae68'), (1, '#ffe2a4')], 0, 0, 0, 1))
        for i in range(27):
            s.rect(i * 0.99, 0, 0.03, 2.4, '#7a4a2a', alpha=0.5)
        if kind == 'seats':
            for i in range(13):
                s.rect(1.2 + i * 2.0, 2.52, 1.5, 0.09, '#fff6d8')
            s.rect(0, 2.10, LONG, 0.05, '#6b4530')
            for i in range(21):
                if r.random() < 0.6:
                    s.rect(2 + i * 1.05, 2.15, 0.5 + 0.3 * r.random(), 0.25, ['#4c5a70', '#6a3b34', '#39543f', '#7b6a4a'][int(r.random() * 4)], r=0.06)
            for i in range(20):
                x = 3.0 + i * 1.025
                s.rect(x, 0.2, 0.52, 1.22, s.fade([(0, '#5a1c26'), (1, plush)], 0, 0, 0, 1), r=0.14)
                s.rect(x + 0.05, 1.14, 0.42, 0.26, '#d9cdb4', r=0.08)
        elif kind == 'bistro':
            s.rect(2.4, 0, 2.2, 1.15, '#5b3626'); s.rect(2.3, 1.15, 2.4, 0.08, '#e9c890')
            for i in range(9):
                s.rect(2.5 + i * 0.22, 1.55, 0.09, 0.32, ['#3f6a50', '#7a2f30', '#c79a4a'][i % 3], r=0.03)
            s.rect(2.4, 1.50, 2.2, 0.05, '#4b2c20')
            for i in range(6):
                x = 6.4 + i * 2.95
                for q in (-1, 1):
                    s.rect(x + q * 1.0 - 0.28, 0, 0.56, 1.30, plush, r=0.16)
                s.rect(x - 0.42, 0.72, 0.84, 0.07, '#f3e4c4')
                s.rect(x - 0.02, 0.8, 0.04, 0.2, '#8a6a3a')
                s.poly([(x - 0.15, 0.98), (x + 0.15, 0.98), (x + 0.08, 1.20), (x - 0.08, 1.20)], '#fff0bf')
                s.oval(x, 1.05, 0.7, 0.55, s.glow([(0, '#fff0b8', 0.6), (1, '#ffd070', 0)]))
                s.line([(x, 2.75), (x, 2.30)], '#5b3626', 0.03)
                s.poly([(x - 0.22, 2.16), (x + 0.22, 2.16), (x + 0.07, 2.34), (x - 0.07, 2.34)], '#fff3cc')
        s.save()
    # sleeping cars: one cell behind each window
    for i in range(6):
        r = rng('cell', i)
        s = S(2.18, 2.75, 60, 'lit', f'cell-{i}')
        s.rect(0, 0, 2.18, 2.75, s.fade([(0, '#59321f'), (0.5, '#a86c3c'), (1, '#f0c078')], 0, 0, 0, 1))
        s.rect(0, 0, 0.05, 2.75, '#3b2018'); s.rect(2.13, 0, 0.05, 2.75, '#3b2018')
        if i < 4:
            s.rect(0.1, 1.98, 1.98, 0.10, '#6b4028'); s.soft([(0.1, 2.08), (0.6, 2.24), (1.4, 2.2), (2.08, 2.26), (2.08, 2.06)], '#dfe3ee')
            s.rect(0.1, 0.86, 1.98, 0.10, '#6b4028')
            s.soft([(0.1, 0.96), (0.15, 1.12), (0.9, 1.18), (1.6, 1.12), (2.08, 1.16), (2.08, 0.96)], ['#8f3a40', '#40567c', '#5b6f56', '#8a6a48'][i])
            s.soft([(1.55, 1.12), (1.62, 1.30), (1.95, 1.32), (2.06, 1.14)], '#f1efe6')
            s.oval(1.9, 1.66, 0.06, 0.08, '#fff8dc'); s.oval(1.9, 1.62, 0.75, 0.6, s.glow([(0, '#ffe9a8', 0.75), (1, '#ffc060', 0)]))
        if i == 1:  # someone reads in bed
            s.soft([(1.05, 1.12), (1.15, 1.34), (1.45, 1.42), (1.62, 1.28), (1.6, 1.12)], '#3d5a6a')
            s.oval(1.62, 1.42, 0.11, 0.13, '#d8a07c'); s.soft([(1.56, 1.46), (1.62, 1.58), (1.74, 1.54), (1.74, 1.38), (1.68, 1.46)], '#4a2c20')
            s.poly([(1.18, 1.36), (1.32, 1.42), (1.34, 1.60), (1.20, 1.54)], '#f3ead2')
        if i == 2:
            s.soft([(0.3, 1.0), (0.32, 1.42), (0.44, 1.62), (0.62, 1.62), (0.74, 1.42), (0.78, 1.0)], '#6a7f56'); s.oval(0.53, 1.76, 0.115, 0.14, '#d8a07c'); s.soft([(0.41, 1.76), (0.44, 1.92), (0.6, 1.93), (0.67, 1.78), (0.62, 1.84), (0.48, 1.85)], '#7a4a24')
        if i == 4:
            s.rect(0.2, 0, 1.2, 1.9, '#7a4a2c'); s.rect(1.6, 1.2, 0.4, 0.6, '#cfd9e6')
        s.save()
    # the entrance behind an open door: the wall across from it, and its floor
    s = S(2.5, 2.75, 60, 'lit', 'entrance')
    s.rect(0, 0, 2.5, 2.75, s.fade([(0, '#6b4129'), (0.45, '#b0733f'), (1, '#f0bd76')], 0, 0, 0, 1))
    s.rect(0, 0, 2.5, 0.42, s.fade([(0, '#3c2a2c'), (1, '#54393a')], 0, 0, 0, 1)); s.rect(0, 0.42, 2.5, 0.07, '#4a2c22')
    for x in (0.30, 1.92):
        s.rect(x, 0.49, 0.05, 2.0, '#8a5733')
    s.rect(0.95, 1.36, 0.6, 0.62, '#7d4d2e', r=0.04); s.rect(1.0, 1.41, 0.5, 0.52, '#e8d8b4', r=0.03)
    s.rect(1.05, 1.60, 0.4, 0.03, '#8d7a62'); s.rect(1.05, 1.70, 0.3, 0.03, '#8d7a62'); s.rect(1.05, 1.50, 0.35, 0.03, '#8d7a62')
    s.rect(0.0, 1.02, 2.5, 0.05, '#d9ab5e')
    s.save()
    # a blind, let down for the night: the lamp behind it shows through the cloth
    s = S(1.2, 1.05, 60, 'lit', 'blind')
    s.rect(0, 0.03, 1.2, 1.02, s.fade([(0, '#c97f3c'), (0.6, '#dd9a50'), (1, '#b86e34')], 0, 0, 0, 1))
    for i in range(1, 6):
        s.rect(i * 0.2, 0.03, 0.012, 1.02, '#a05c2c', alpha=0.5)
    s.rect(0, 0, 1.2, 0.05, '#7a4424')
    s.save()


def undercarriage():
    s = S(4.0, 1.10, 70, 'train', 'bogie')
    s.poly([(0.25, 0.66), (0.5, 0.80), (3.5, 0.80), (3.75, 0.66), (3.6, 0.52), (2.6, 0.50), (2.4, 0.36), (1.6, 0.36), (1.4, 0.50), (0.4, 0.52)], '#262c42')
    s.rect(0.2, 0.70, 3.6, 0.05, '#4e5979')
    for x in (0.75, 3.25):
        s.rect(x - 0.2, 0.32, 0.4, 0.34, '#2f3650', r=0.05); s.oval(x, 0.47, 0.10, 0.10, '#6b769a')
        for q in (-0.36, 0.36):
            for k in range(4):
                s.line([(x + q - 0.07, 0.42 + k * 0.08), (x + q + 0.07, 0.45 + k * 0.08)], '#5b6688', 0.03)
    s.rect(1.7, 0.42, 0.6, 0.38, '#1a1f30', r=0.04)
    for k in range(4):
        s.line([(1.78, 0.5 + k * 0.08), (2.22, 0.53 + k * 0.08)], '#56607f', 0.035)
    s.save()
    s = S(0.96, 0.96, 80, 'train', 'wheel')
    s.oval(0.48, 0.48, 0.47, 0.47, '#4b556f'); s.oval(0.48, 0.48, 0.43, 0.43, '#141826'); s.oval(0.48, 0.48, 0.33, 0.33, '#262d44')
    for i in range(5):
        a = i * 6.283 / 5
        s.oval(0.48 + 0.22 * math.cos(a), 0.48 + 0.22 * math.sin(a), 0.07, 0.07, '#0c0f1a')
    s.oval(0.48, 0.48, 0.10, 0.10, '#55607f')
    s.save()
    s = S(0.96, 0.96, 80, 'train', 'wheel-fast')
    s.oval(0.48, 0.48, 0.47, 0.47, '#4b556f'); s.oval(0.48, 0.48, 0.43, 0.43, '#141826'); s.oval(0.48, 0.48, 0.33, 0.33, '#262d44'); s.oval(0.48, 0.48, 0.29, 0.29, '#1d2336'); s.oval(0.48, 0.48, 0.15, 0.15, '#262d44'); s.oval(0.48, 0.48, 0.10, 0.10, '#55607f')
    s.save()
    s = S(0.9, 3.4, 60, 'train', 'gangway')
    s.rect(0, 0, 0.9, 3.4, '#12162a')
    for i in range(6):
        s.rect(0.03 + i * 0.15, 0.1, 0.06, 3.2, '#2b3250')
    s.save()
    s = S(0.8, 0.5, 60, 'train', 'coupler'); s.rect(0, 0.18, 0.8, 0.14, IRON); s.rect(0.3, 0.08, 0.2, 0.34, IRON2); s.save()


def engine():
    L = 16.0
    s = S(L, 4.7, 64, 'train', 'engine')
    r = rng('engine')
    side = [(0.30, 1.02), (0.16, 1.5), (0.22, 2.15), (0.85, 3.45), (1.25, 3.72), (L - 1.25, 3.72), (L - 0.85, 3.45), (L - 0.22, 2.15), (L - 0.16, 1.5), (L - 0.30, 1.02)]
    holes = [(1.02, 2.35, 0.72, 0.80, 0.10), (L - 1.74, 2.35, 0.72, 0.80, 0.10), (2.15, 2.3, 0.55, 0.85, 0.08), (L - 2.70, 2.3, 0.55, 0.85, 0.08)]

    def shell():
        s.poly(side, s.fade([(0, LOW), (0.35, BODY), (0.8, '#86323a'), (1, '#5c222b')], 0, 0, 0, 1))
        s.poly([(0.16, 1.5), (0.19, 1.78), (L - 0.19, 1.78), (L - 0.16, 1.5)], '#d8c6a4')
        s.poly([(0.16, 1.40), (0.16, 1.44), (L - 0.16, 1.44), (L - 0.16, 1.40)], GOLD)
        for a, b in ((3.2, 9.6),):
            s.rect(a, 2.55, b, 0.72, '#3a1820', r=0.05)
            for k in range(8):
                s.rect(a + 0.06, 2.60 + k * 0.083, b - 0.12, 0.03, '#8a4a50', alpha=0.8)
            for k in range(1, 6):
                s.rect(a + k * b / 6 - 0.03, 2.55, 0.06, 0.72, '#6a2830')
        for x in (3.0, 12.85):
            s.rect(x, 1.05, 0.02, 2.4, '#3c141c')
        s.poly([(0.80, 3.33), (0.88, 3.47), (L - 0.88, 3.47), (L - 0.80, 3.33)], '#c98a8a', alpha=0.35)

    s.rect(0.7, 0.62, L - 1.4, 0.5, IRON)
    s.rect(6.6, 0.32, 2.8, 0.62, '#222840', r=0.05)
    s.hole(holes, shell)
    for x, y, w, h, q in holes:
        s.add(f'<rect x="{(x - 0.03) * 64:.1f}" y="{(s.h - y - h - 0.03) * 64:.1f}" width="{(w + 0.06) * 64:.1f}" height="{(h + 0.06) * 64:.1f}" rx="{(q + 0.02) * 64:.1f}" fill="none" stroke="#1e0f18" stroke-width="4"/>')
    # the windscreens, seen from the side
    for q in (0, 1):
        f = (lambda x: x) if not q else (lambda x: L - x)
        s.poly([(f(0.30), 2.32), (f(0.78), 3.32), (f(0.92), 3.30), (f(0.48), 2.30)], '#2b3654')
        s.poly([(f(0.34), 2.34), (f(0.80), 3.30), (f(0.84), 3.30), (f(0.40), 2.33)], '#8ea3d2', alpha=0.7)
        s.poly([(f(0.02), 0.28), (f(0.16), 0.98), (f(1.0), 0.98), (f(1.0), 0.34)], '#1d2338')
        s.soft([(f(0.10), 0.62), (f(0.2), 1.02), (f(0.6), 1.06), (f(0.98), 0.98), (f(0.6), 0.86), (f(0.3), 0.72)], SNOW2)
        s.rect(f(0.12) - 0.07, 1.86, 0.14, 0.26, '#fff4cf' if q else '#7a2a30', r=0.04)
        s.rect(f(-0.05) - 0.12, 1.12, 0.24, 0.10, IRON2); s.rect(f(0.02) - 0.04, 1.02, 0.08, 0.3, IRON2)
    s.add(f'<text x="{L / 2 * 64}" y="{(s.h - 2.02) * 64:.0f}" font-family="Georgia,serif" font-size="24" letter-spacing="10" text-anchor="middle" fill="{GOLD}">NATTÅG  94</text>')
    for x, w, h in ((3.0, 1.6, 0.26), (6.4, 3.2, 0.20), (11.2, 1.4, 0.28)):
        s.rect(x, 3.72, w, h, '#2c3350', r=0.04)
    for x in (5.4, 10.2):
        s.rect(x, 3.72, 0.10, 0.42, '#8fa0c8'); s.oval(x + 0.05, 4.14, 0.09, 0.05, '#8fa0c8')
    roof_snow(s, 1.0, 2.9, 3.70, r, 0.16); roof_snow(s, 4.7, 6.3, 3.70, r, 0.15); roof_snow(s, 6.4, 9.6, 3.90, r, 0.14); roof_snow(s, L - 3.2, L - 1.0, 3.70, r, 0.16)
    s.save()
    kit['engine'].update(long=L)
    s = S(3.4, 2.2, 60, 'train', 'pantograph')
    s.rect(0.6, 0.0, 2.0, 0.08, '#8fa0c8')
    s.line([(2.4, 0.08), (0.7, 0.95)], '#6d7ba4', 0.09); s.line([(0.7, 0.95), (1.9, 1.95)], '#8fa0c8', 0.06); s.line([(2.1, 0.1), (0.8, 0.86)], '#8fa0c8', 0.03)
    s.line([(1.45, 1.92), (2.35, 1.92)], '#a9b8df', 0.05); s.line([(1.38, 1.99), (2.42, 1.99)], '#cfdaf2', 0.05); s.oval(0.7, 0.95, 0.08, 0.08, '#a9b8df')
    s.save()
    s = S(3.0, 2.1, 50, 'lit', 'cab')
    s.rect(0, 0, 3, 2.1, s.fade([(0, '#2a2430'), (1, '#6a5240')], 0, 0, 0, 1)); s.rect(1.9, 0.2, 1.0, 0.5, '#3f5a4c'); s.rect(2.2, 0.5, 0.5, 0.2, '#8fd0a0')
    s.save()


def along():
    """Masts, wires and what stands on the platforms."""
    s = S(2.4, 8.2, 40, 'line', 'mast')
    s.line([(1.2, 0), (1.2, 8.0)], '#5d6a94', 0.20); s.line([(1.13, 0), (1.13, 8.0)], '#a3b1d8', 0.05)
    for i in range(14):
        s.line([(1.12, 0.6 + i * 0.52), (1.28, 0.86 + i * 0.52)], '#2d3554', 0.04)
    s.line([(1.2, 7.1), (0.55, 6.75)], '#7f8db8', 0.07); s.line([(1.2, 5.6), (0.45, 6.72)], '#7f8db8', 0.06); s.line([(1.2, 5.75), (0.35, 5.62)], '#7f8db8', 0.05)
    for x, y in ((0.86, 6.92), (0.86, 6.1)):
        for k in range(3):
            s.oval(x + k * 0.07, y + k * (0.04 if y > 6.5 else -0.09), 0.05, 0.09, '#6b3f3a')
    s.soft([(1.02, 7.98), (1.2, 8.16), (1.38, 7.98)], SNOW)
    s.save()
    s = S(60, 1.8, 30, 'line', 'wires')
    top = lambda x: 0.15 + 0.30 + 1.05 * ((x - 30) / 30) ** 2
    s.line([(x, top(x)) for x in range(0, 61, 2)], '#8292c0', 0.05)
    s.line([(0, 0.12), (60, 0.12)], '#96a6d0', 0.055)
    for x in range(4, 60, 7):
        s.line([(x, 0.12), (x, top(x))], '#66749e', 0.025)
    s.save()
    # platform
    s = S(1.6, 5.4, 60, 'platform', 'lamp')
    s.line([(0.8, 0), (0.8, 4.75)], '#2b3350', 0.13); s.line([(0.755, 0), (0.755, 4.75)], '#7787b5', 0.03); s.rect(0.62, 0, 0.36, 0.5, '#2b3350', r=0.05)
    s.poly([(0.52, 4.25), (1.08, 4.25), (1.20, 4.86), (0.40, 4.86)], s.fade([(0, '#ffcf78'), (0.6, '#fff0c0'), (1, '#ffe09a')], 0, 0, 0, 1))
    for x0, x1 in ((0.52, 0.40), (1.08, 1.20), (0.80, 0.80)):
        s.line([(x0, 4.25), (x1, 4.86)], '#2b3350', 0.035)
    s.poly([(0.34, 4.86), (1.26, 4.86), (0.8, 5.16)], '#2b3350'); s.soft([(0.30, 4.88), (0.5, 5.06), (0.8, 5.34), (1.1, 5.06), (1.30, 4.88), (0.8, 5.0)], SNOW)
    s.save()
    s = S(5.2, 3.1, 60, 'platform', 'sign')
    for x in (0.7, 4.5):
        s.rect(x - 0.06, 0, 0.12, 2.9, '#4a5680')
    s.rect(0.05, 1.75, 5.1, 1.05, '#e6ecf8', r=0.08); s.rect(0.12, 1.82, 4.96, 0.91, '#24407c', r=0.06)
    s.soft([(0.0, 2.78), (1.2, 2.72), (2.6, 2.79), (4, 2.73), (5.2, 2.78), (5.05, 2.96), (3.6, 3.02), (2.2, 2.96), (0.8, 3.03), (0.1, 2.94)], SNOW)
    s.save()
    s = S(2.2, 1.2, 60, 'platform', 'bench')
    for x in (0.3, 1.8):
        s.rect(x, 0, 0.09, 0.5, '#20273f')
    s.rect(0.1, 0.45, 2.0, 0.09, '#6a4834'); s.rect(0.1, 0.72, 2.0, 0.10, '#6a4834'); s.rect(0.1, 0.90, 2.0, 0.09, '#6a4834')
    s.soft([(0.1, 0.54), (0.6, 0.66), (1.4, 0.62), (2.1, 0.54)], SNOW); s.soft([(0.08, 0.98), (0.7, 1.08), (1.5, 1.05), (2.12, 0.98)], SNOW)
    s.save()
    s = S(5.4, 3.3, 50, 'platform', 'shelter')
    s.rect(0.3, 0, 4.8, 2.6, s.fade([(0, '#8a6a48'), (1, '#e8b878')], 0, 0, 0, 1)); s.rect(0.6, 0.45, 4.2, 0.12, '#5b3a2a')
    for x in (0.3, 1.9, 3.5, 5.0):
        s.rect(x, 0, 0.10, 2.65, '#2b3350')
    s.rect(2.1, 1.1, 1.2, 0.9, '#f2ead4'); s.oval(1.1, 2.45, 0.10, 0.05, '#fff6d8'); s.oval(4.2, 2.45, 0.10, 0.05, '#fff6d8')
    s.rect(0.1, 2.6, 5.2, 0.16, '#2b3350'); s.soft([(0.0, 2.74), (0.4, 3.02), (2.2, 3.12), (4.4, 3.05), (5.4, 2.74), (2.7, 2.70)], SNOW)
    s.save()
    s = S(1.3, 3.9, 60, 'platform', 'clock')
    s.rect(0.60, 0, 0.10, 2.9, '#2b3350'); s.oval(0.65, 3.25, 0.52, 0.52, '#2b3350'); s.oval(0.65, 3.25, 0.44, 0.44, '#fff4d2')
    for i in range(12):
        a = i * math.pi / 6
        s.line([(0.65 + math.sin(a) * 0.35, 3.25 + math.cos(a) * 0.35), (0.65 + math.sin(a) * 0.41, 3.25 + math.cos(a) * 0.41)], '#2c3048', 0.03)
    s.soft([(0.2, 3.62), (0.65, 3.84), (1.1, 3.62), (0.65, 3.76)], SNOW)
    s.save()
    r = rng('xmas')
    s = S(3.6, 5.6, 60, 'platform', 'xmas')
    for i in range(9):
        k = i / 8
        y, w = 0.5 + 4.3 * k, 1.65 * (1 - k) ** 0.9 + 0.12
        pts = [(1.8 - w, y - 0.30), (1.8 - w * 0.6, y - 0.12), (1.8 - w * 0.3, y - 0.36), (1.8, y - 0.16), (1.8 + w * 0.35, y - 0.38), (1.8 + w * 0.65, y - 0.12), (1.8 + w, y - 0.32), (1.8 + w * 0.4, y + 0.55), (1.8, y + 0.8), (1.8 - w * 0.4, y + 0.55)]
        s.poly(pts, mix('#122a2c', '#1f4038', r.random())); s.soft([(1.8 - w * 0.8, y - 0.12), (1.8 - w * 0.4, y + 0.3), (1.8 - w * 0.1, y + 0.45), (1.8 - w * 0.25, y + 0.12)], SNOW2, alpha=0.7)
        for j in range(int(3 + 6 * (1 - k))):
            x = 1.8 + w * (r.random() * 1.7 - 0.85)
            s.oval(x, y - 0.08 + 0.3 * r.random(), 0.12, 0.12, s.glow([(0, '#ffe9a0', 0.8), (1, '#ffc050', 0)])); s.oval(x, y - 0.08 + 0.0 + 0.15, 0.035, 0.035, '#fff3c0')
    s.poly([(1.8 + math.cos(1.571 + i * math.pi / 5) * (0.30 if i % 2 == 0 else 0.13), 5.2 + math.sin(1.571 + i * math.pi / 5) * (0.30 if i % 2 == 0 else 0.13)) for i in range(10)], '#ffe08a')
    s.save()
    s = S(2.2, 1.5, 60, 'platform', 'cart')
    s.rect(0.1, 0.35, 1.9, 0.10, '#4a5680'); s.rect(0.1, 0.35, 0.06, 1.0, '#4a5680')
    for x in (0.45, 1.65):
        s.oval(x, 0.18, 0.18, 0.18, '#1a1f30')
    s.rect(0.3, 0.45, 0.8, 0.5, '#6d4a34', r=0.05); s.rect(1.15, 0.45, 0.7, 0.62, '#40566a', r=0.05); s.rect(0.42, 0.95, 0.6, 0.34, '#7a3238', r=0.05)
    s.save()
    # beside the line
    s = S(1.0, 4.6, 50, 'line', 'signal'); s.rect(0.44, 0, 0.12, 3.5, '#4a5680'); s.rect(0.22, 3.1, 0.56, 1.3, '#12162a', r=0.12); s.oval(0.5, 4.05, 0.13, 0.13, '#5a2028'); s.oval(0.5, 3.5, 0.14, 0.14, '#a8ffcf'); s.soft([(0.2, 4.36), (0.5, 4.55), (0.8, 4.36)], SNOW); s.save()
    s = S(9, 1.6, 40, 'line', 'fence'); r = rng('fence')
    for i in range(5):
        s.rect(0.2 + i * 2.1, 0, 0.14, 1.25 + 0.1 * r.random(), '#4b4560'); s.soft([(0.14 + i * 2.1, 1.28), (0.27 + i * 2.1, 1.46), (0.40 + i * 2.1, 1.28)], SNOW)
    for y in (0.5, 0.95):
        s.line([(0, y), (4.4, y + 0.06), (9, y - 0.03)], '#575270', 0.09); s.line([(0, y + 0.06), (4.4, y + 0.12), (9, y + 0.03)], SNOW2, 0.05)
    s.save()
    s = S(5.2, 2.1, 50, 'line', 'car')
    s.soft([(0.2, 0.45), (0.25, 0.95), (1.2, 1.08), (1.75, 1.62), (3.3, 1.66), (4.0, 1.08), (4.85, 0.95), (5.0, 0.45)], '#3f5478'); s.poly([(1.45, 1.08), (1.9, 1.52), (2.55, 1.54), (2.55, 1.08)], '#e8b060'); s.poly([(2.65, 1.08), (2.65, 1.54), (3.2, 1.54), (3.75, 1.08)], '#c98e4c')
    s.soft([(1.6, 1.60), (2.5, 1.84), (3.4, 1.64), (2.5, 1.70)], SNOW)
    for x in (1.1, 4.0):
        s.oval(x, 0.36, 0.36, 0.36, '#10131f'); s.oval(x, 0.36, 0.19, 0.19, '#5b6688')
    s.rect(4.86, 0.66, 0.14, 0.16, '#fff6d0'); s.rect(0.2, 0.7, 0.10, 0.16, '#e0403a')
    s.save()
    s = S(8.5, 4.3, 45, 'line', 'barrier')
    s.rect(1.0, 0, 0.16, 3.6, '#8f9cc4'); s.line([(0.5, 3.9), (1.66, 3.1)], '#e8ecf6', 0.16); s.line([(0.5, 3.1), (1.66, 3.9)], '#e8ecf6', 0.16); s.rect(0.75, 2.2, 0.66, 0.36, '#12162a', r=0.08)
    for i in range(9):
        s.rect(1.1 + i * 0.8, 1.0, 0.8, 0.14, '#d8b84a' if i % 2 else '#8a2f34')
    s.save()
    # bridge: one span of steel under the rails with its pier
    s = S(40, 20, 34, 'bridge', 'span', units=34)
    y = 19.4
    s.rect(0, y - 0.35, 40, 0.5, '#4a567f'); s.rect(0, y + 0.10, 40, 0.14, SNOW2); s.rect(0, y - 5, 40, 0.4, '#3a4468')
    for i in range(8):
        a = i * 5
        s.line([(a, y - 4.8), (a + 2.5, y - 0.3)], '#465280', 0.30); s.line([(a + 2.5, y - 0.3), (a + 5, y - 4.8)], '#3a4468', 0.30); s.line([(a, y - 4.8), (a, y - 0.3)], '#525f8c', 0.20)
        s.line([(a, y - 4.57), (a + 5, y - 4.57)], SNOW2, 0.10)
    s.poly([(17.6, 0), (18.3, y - 5), (21.7, y - 5), (22.4, 0)], s.fade([(0, '#7e8bb2'), (0.4, '#5f6c98'), (1, '#343e62')], 0, 0, 1, 0))
    for k in range(10):
        s.rect(17.7, k * 1.45, 4.6, 0.06, '#39436a', alpha=0.6)
    s.rect(17.2, y - 5.3, 5.6, 0.55, '#6f7ca6'); s.soft([(17.1, y - 4.8), (20, y - 4.6), (22.9, y - 4.8), (20, y - 4.72)], SNOW)
    s.soft([(16.4, 0), (17.4, 0.9), (20, 0.5), (22.6, 1.0), (23.6, 0)], SNOW2)
    for i in range(21):
        s.rect(i * 2 - 0.03, y + 0.2, 0.06, 0.40, '#6b78a4')
    s.save()


SKIN = ['#d9a585', '#c98f6c', '#e0b397', '#8a5a40', '#d3a07c']
PEOPLE = [
    # coat, trousers, hat, hair, bag, height, skirt
    ('#9c3b3a', '#262c44', 'beanie:#e0b060', '#5a3824', 'pack:#4a5a48', 1.72),
    ('#3d5a7c', '#2b2f42', 'none', '#2c2430', 'case:#7a3238', 1.82),
    ('#5c6a4a', '#3a3040', 'fur:#6a4a38', '#7a5a3a', 'none', 1.76),
    ('#b08a52', '#33384e', 'beanie:#7a2f36', '#8a5a30', 'case:#3f566a', 1.66),
    ('#4a4a5e', '#22273a', 'cap:#2c3148', '#9a9aa6', 'hand:#5a3a2a', 1.80),
    ('#7a4a6a', '#2e3044', 'beanie:#d8dcea', '#4a2c20', 'pack:#8a5a3a', 1.64),
    ('#c0c4d2', '#3a4260', 'beanie:#3f6a8a', '#a8743a', 'none', 1.30),
    ('#2f5a56', '#2a2c3c', 'none', '#b88a4a', 'pack:#33405c', 1.85),
    ('#8a5a38', '#30303e', 'fur:#8a7a68', '#c0c0c8', 'hand:#3a2c3c', 1.60),
    ('#3a3f5a', '#2a2e40', 'beanie:#c05038', '#3a2a24', 'case:#c0a060', 1.78),
    ('#a86a3c', '#2f3a50', 'beanie:#46586a', '#5a3a2a', 'pack:#7a2f36', 1.74),
    ('#5a6e92', '#343040', 'cap:#54463c', '#7c6a58', 'none', 1.83),
]


def person(i, coat, trousers, hat, hair, bag, tall):
    k = tall / 1.76
    skin = SKIN[i % 5]
    ppm = 120
    kind, tone = (hat.split(':') + [''])[:2]
    carry, leather = (bag.split(':') + [''])[:2]
    d, l = mix(coat, '#101628', 0.42), mix(coat, '#dfe8ff', 0.20)
    W, H = 1.3, 1.95 * k
    hip = 0.88 * k

    def make(view):
        s = S(W, H, ppm, 'people', f'p{i}-{view}')
        x = W / 2
        P = lambda pts: [(x + a * k, b * k) for a, b in pts]
        side = view == 'side'
        if side:
            if carry == 'pack':
                s.soft(P([(-0.13, 1.44), (-0.33, 1.36), (-0.36, 1.05), (-0.30, 0.92), (-0.12, 0.93)]), s.fade([(0, mix(leather, '#101628', 0.4)), (1, leather)], 0, 0, 0, 1))
                s.soft(P([(-0.16, 1.45), (-0.33, 1.39), (-0.34, 1.33), (-0.18, 1.38)]), SNOW2, alpha=0.6)
            s.soft(P([(-0.03, 1.50), (-0.13, 1.44), (-0.17, 1.22), (-0.16, 0.98), (-0.20, 0.72), (0.0, 0.69), (0.19, 0.73), (0.16, 0.98), (0.17, 1.20), (0.12, 1.42), (0.05, 1.50)]), s.fade([(0, l), (0.45, coat), (1, d)], 0, 0, 1, 0))
            s.line(P([(0.12, 1.42), (0.165, 1.2), (0.15, 0.98), (0.18, 0.76)]), d, 0.018)
            s.soft(P([(-0.09, 1.50), (-0.10, 1.42), (0.03, 1.40), (0.13, 1.44), (0.10, 1.53)]), tone or mix(coat, '#e8d0a0', 0.5))
            s.soft(P([(-0.05, 1.50), (0.05, 1.50), (0.12, 1.55), (0.125, 1.62), (0.15, 1.635), (0.125, 1.67), (0.12, 1.74), (0.02, 1.79), (-0.08, 1.74), (-0.09, 1.62)]), skin)
            s.soft(P([(-0.09, 1.55), (-0.13, 1.64), (-0.11, 1.75), (0.0, 1.81), (0.11, 1.77), (0.08, 1.72), (0.0, 1.71), (-0.02, 1.64), (-0.04, 1.56)]), hair)
            s.oval(x + 0.085 * k, 1.665 * k, 0.010, 0.012, '#2a2028')
            if kind == 'beanie':
                s.soft(P([(-0.13, 1.68), (-0.12, 1.80), (-0.01, 1.88), (0.10, 1.82), (0.135, 1.71), (0.0, 1.70)]), tone); s.line(P([(-0.12, 1.695), (0.0, 1.715), (0.13, 1.725)]), mix(tone, '#ffffff', 0.25), 0.05); s.oval(x - 0.02 * k, 1.90 * k, 0.045, 0.045, mix(tone, '#ffffff', 0.3))
            elif kind == 'fur':
                s.soft(P([(-0.15, 1.60), (-0.15, 1.80), (0.0, 1.87), (0.13, 1.82), (0.15, 1.72), (0.02, 1.71), (-0.02, 1.60), (-0.08, 1.55)]), tone); s.line(P([(-0.12, 1.71), (0.13, 1.745)]), mix(tone, '#ffffff', 0.22), 0.06)
            elif kind == 'cap':
                s.soft(P([(-0.12, 1.70), (-0.10, 1.80), (0.02, 1.83), (0.12, 1.77), (0.20, 1.715), (0.12, 1.71)]), tone)
        else:
            back = view == 'back'
            for q in (-1, 1):  # sleeves hang at the sides
                s.soft(P([(q * 0.17, 1.44), (q * 0.27, 1.30), (q * 0.29, 1.05), (q * 0.28, 0.86), (q * 0.20, 0.86), (q * 0.19, 1.08)]), mix(coat, '#101628', 0.18 if q < 0 else 0.34))
                s.oval(x + q * 0.24 * k, 0.83 * k, 0.045, 0.055, '#2b2f42')
            s.soft(P([(-0.05, 1.51), (-0.20, 1.45), (-0.22, 1.20), (-0.20, 0.98), (-0.24, 0.72), (0.0, 0.69), (0.24, 0.72), (0.20, 0.98), (0.22, 1.20), (0.20, 1.45), (0.05, 1.51)]), s.fade([(0, l), (0.4, coat), (1, d)], 0, 0, 1, 0))
            if not back:
                s.line(P([(0.0, 1.42), (0.0, 0.72)]), d, 0.016)
            else:
                s.line(P([(0.0, 0.95), (0.0, 0.71)]), d, 0.014)
            s.soft(P([(-0.11, 1.53), (-0.13, 1.43), (0.0, 1.39), (0.13, 1.43), (0.11, 1.53)]), tone or mix(coat, '#e8d0a0', 0.5))
            if not back:
                s.soft(P([(-0.06, 1.50), (0.06, 1.50), (0.10, 1.60), (0.10, 1.71), (0.0, 1.79), (-0.10, 1.71), (-0.10, 1.60)]), skin)
                for q in (-1, 1):
                    s.oval(x + q * 0.04 * k, 1.665 * k, 0.010, 0.011, '#2a2028')
                s.soft(P([(-0.11, 1.62), (-0.12, 1.75), (0.0, 1.82), (0.12, 1.75), (0.11, 1.62), (0.08, 1.71), (0.0, 1.74), (-0.08, 1.71)]), hair)
            else:
                s.soft(P([(-0.09, 1.53), (0.09, 1.53), (0.12, 1.66), (0.10, 1.77), (0.0, 1.82), (-0.10, 1.77), (-0.12, 1.66)]), hair)
            if kind in ('beanie', 'fur', 'cap'):
                s.soft(P([(-0.13, 1.70), (-0.11, 1.81), (0.0, 1.87), (0.11, 1.81), (0.13, 1.70), (0.0, 1.69)]), tone); s.line(P([(-0.125, 1.71), (0.0, 1.70), (0.125, 1.71)]), mix(tone, '#ffffff', 0.22), 0.05)
                if kind == 'beanie':
                    s.oval(x, 1.90 * k, 0.045, 0.045, mix(tone, '#ffffff', 0.3))
            if carry == 'pack' and back:
                s.soft(P([(-0.16, 1.40), (-0.18, 1.10), (-0.15, 0.93), (0.15, 0.93), (0.18, 1.10), (0.16, 1.40), (0.0, 1.45)]), s.fade([(0, mix(leather, '#101628', 0.35)), (1, leather)], 0, 0, 0, 1)); s.soft(P([(-0.12, 1.18), (-0.12, 0.98), (0.12, 0.98), (0.12, 1.18)]), mix(leather, '#101628', 0.3)); s.soft(P([(-0.16, 1.40), (0, 1.47), (0.16, 1.40), (0, 1.41)]), SNOW2, alpha=0.6)
            elif carry == 'pack':
                for q in (-1, 1):
                    s.line(P([(q * 0.11, 1.45), (q * 0.13, 1.15)]), leather, 0.035)
        s.save()
        kit[f'p{i}-{view}'].update(hip=round(hip, 3))
    for v in ('side', 'front', 'back'):
        make(v)
    # limbs, hung from their upper end in the middle
    a = S(0.34, 0.64 * k, ppm, 'people', f'p{i}-arm')
    top = 0.60 * k
    a.soft([(0.17 + p * k, top - q * k) for p, q in [(0.0, -0.03), (-0.065, 0.02), (-0.06, 0.26), (-0.05, 0.50), (0.05, 0.50), (0.065, 0.26), (0.065, 0.02)]], a.fade([(0, l), (0.5, coat), (1, d)], 0, 0, 1, 0)); a.oval(0.175, top - 0.54 * k, 0.045, 0.055, '#2b2f42'); a.save()
    thigh = 0.44 * k
    t = S(0.30, thigh + 0.16, ppm, 'people', f'p{i}-thigh')
    t.soft([(0.15 + p, thigh + 0.08 - q) for p, q in [(0.0, -0.06), (-0.095, 0.0), (-0.08, thigh * 0.6), (-0.06, thigh + 0.03), (0.0, thigh + 0.06), (0.06, thigh + 0.03), (0.085, thigh * 0.5), (0.095, 0.0)]], t.fade([(0, mix(trousers, '#cfd9f2', 0.16)), (1, mix(trousers, '#0c1020', 0.25))], 0, 0, 1, 0)); t.save()
    shin = 0.44 * k
    b = S(0.44, shin + 0.10, ppm, 'people', f'p{i}-shin')
    b.soft([(0.16 + p, shin + 0.05 - q) for p, q in [(0.0, -0.05), (-0.062, 0.0), (-0.065, shin * 0.4), (-0.055, shin * 0.78), (0.055, shin * 0.78), (0.06, shin * 0.4), (0.062, 0.0)]], b.fade([(0, mix(trousers, '#cfd9f2', 0.12)), (1, mix(trousers, '#0c1020', 0.3))], 0, 0, 1, 0))
    b.soft([(0.16 + p, shin + 0.05 - q) for p, q in [(-0.075, shin * 0.66), (-0.085, shin + 0.04), (0.0, shin + 0.045), (0.20, shin + 0.045), (0.205, shin - 0.01), (0.10, shin - 0.06), (0.075, shin * 0.66)]], '#2a2430'); b.save()
    f = S(0.30, hip + 0.12, ppm, 'people', f'p{i}-leg')
    f.soft([(0.15 + p, hip + 0.06 - q) for p, q in [(0.0, -0.05), (-0.095, 0.0), (-0.08, hip * 0.5), (-0.065, hip * 0.84), (0.065, hip * 0.84), (0.08, hip * 0.5), (0.095, 0.0)]], f.fade([(0, mix(trousers, '#cfd9f2', 0.14)), (1, mix(trousers, '#0c1020', 0.3))], 0, 0, 1, 0))
    f.soft([(0.15 + p, hip + 0.06 - q) for p, q in [(-0.075, hip * 0.80), (-0.085, hip + 0.03), (0.085, hip + 0.03), (0.075, hip * 0.80)]], '#2a2430'); f.save()
    if carry in ('case', 'hand'):
        c = S(0.62, 1.0 if carry == 'case' else 0.62, ppm, 'people', f'p{i}-bag')
        if carry == 'case':
            c.line([(0.12, 0.62), (0.12, 0.95)], '#6b769a', 0.02); c.line([(0.08, 0.96), (0.18, 0.96)], '#20273f', 0.035)
            c.rect(0.06, 0.05, 0.46, 0.60, c.fade([(0, mix(leather, '#dfe8ff', 0.15)), (1, mix(leather, '#101628', 0.35))], 0, 0, 1, 0), r=0.06)
            for q in (0.18, 0.29, 0.40):
                c.rect(q, 0.10, 0.018, 0.50, mix(leather, '#101628', 0.4))
            c.oval(0.13, 0.04, 0.04, 0.04, '#12162a'); c.oval(0.45, 0.04, 0.04, 0.04, '#12162a')
        else:
            c.rect(0.06, 0.0, 0.50, 0.32, leather, r=0.07); c.line([(0.20, 0.31), (0.24, 0.42), (0.38, 0.42), (0.42, 0.31)], leather, 0.03)
        c.save()
    kit[f'p{i}-side'].update(tall=tall, carry=carry)


def all_train():
    for k in ('seats', 'sleep', 'bistro', 'luggage'):
        coach(k, 0)
    leaf(); inside(); undercarriage(); engine(); along()
    for i, p in enumerate(PEOPLE):
        person(i, *p)
