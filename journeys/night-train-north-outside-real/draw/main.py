"""What only this ride has: reindeer, snow lanterns, the sign at the Arctic Circle, the people of the stories in the windows, and the lone houses
(`~bodies` in kit.json). Drawn like everything else, in metres. Overwrites svg/. Needs nothing but Python 3."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../night-train-north-outside/draw'))
import pen
from pen import S, mix, rng, kit
pen.OUT = os.path.join(HERE, '../svg')
from houses import RED, YELLOW, SNOW, SNOW2

DARK = '#17131a'


# ---- reindeer, looking to the right; the parts turn about their upper ends. 1.05 m at the shoulder.
def antler(s, x, y, k, color, lean=0.0, far=False):
    """One antler in its long backward curve, with a few tines."""
    p = lambda a, b: (x + (a + lean * b) * k, y + b * k)
    w = 0.034 * (0.8 if far else 1)
    s.soft([p(0, 0), p(-0.10, 0.16), p(-0.20, 0.36), p(-0.17, 0.56), p(-0.03, 0.74), p(0.09, 0.82)], close=False, stroke=color, width=w)
    s.soft([p(-0.17, 0.56), p(-0.12, 0.74), p(-0.13, 0.86)], close=False, stroke=color, width=w * 0.72)
    s.soft([p(-0.03, 0.74), p(0.0, 0.84), p(-0.02, 0.92)], close=False, stroke=color, width=w * 0.65)
    s.soft([p(-0.20, 0.36), p(-0.29, 0.44), p(-0.31, 0.51)], close=False, stroke=color, width=w * 0.62)
    s.soft([p(-0.02, 0.05), p(0.10, 0.12), p(0.18, 0.22), p(0.20, 0.30)], close=False, stroke=color, width=w * 0.8)
    s.soft([p(0.12, 0.14), p(0.22, 0.17)], close=False, stroke=color, width=w * 0.55)


COATS = [('#6f5d50', '#b9ab98'), ('#8d7c6b', '#d2c8b8'), ('#584a42', '#a39483')]


def deer(i, coat, pale):
    ppm = 100
    d, l = mix(coat, '#1a1418', 0.45), mix(coat, '#f0ece4', 0.22)

    def trunk(s, x, y):
        P = lambda pts: [(x + a, y + b) for a, b in pts]
        s.soft(P([(-0.64, 0.04), (-0.59, 0.21), (-0.40, 0.30), (-0.10, 0.265), (0.18, 0.295), (0.38, 0.34), (0.56, 0.26), (0.62, 0.06), (0.56, -0.16), (0.40, -0.29), (0.10, -0.30), (-0.22, -0.225), (-0.44, -0.17), (-0.60, -0.12)]), s.fade([(0, d), (0.35, coat), (1, l)], 0, 0, 0, 1))
        # the flank and the mane under the neck grow paler without an edge
        for g, al in ((1.0, 0.16), (0.78, 0.16), (0.55, 0.20)):
            s.soft(P([(0.0 + g * u, -0.29 + g * v) for u, v in ((-0.34, 0.08), (-0.10, 0.19), (0.26, 0.17), (0.42, 0.04), (0.10, 0.0), (-0.22, 0.05))]), pale, alpha=al)
        for g, al in ((1.25, 0.22), (1.0, 0.34), (0.75, 0.40), (0.5, 0.45)):
            s.soft(P([(0.58 - g * u, v) for u, v in ((0.16, 0.29), (0.0, 0.24), (-0.06, 0.0), (0.0, -0.24), (0.09, -0.30), (0.20, -0.14), (0.23, 0.08))]), pale, alpha=al)
        for k in range(5):
            s.line(P([(0.50 + k * 0.03, 0.12 - k * 0.03), (0.52 + k * 0.025, -0.16 - k * 0.02)]), mix(pale, '#5a4a40', 0.35), 0.010, 0.6)
        s.soft(P([(-0.56, 0.19), (-0.67, 0.14), (-0.71, 0.0), (-0.63, -0.04), (-0.58, 0.04)]), pale, alpha=0.9)  # tail
        s.soft(P([(-0.52, 0.262), (-0.38, 0.308), (-0.10, 0.272), (0.18, 0.302), (0.38, 0.346), (0.48, 0.315), (0.36, 0.315), (0.16, 0.268), (-0.10, 0.238), (-0.36, 0.272)]), SNOW2, alpha=0.75)  # snow on the back

    def skull(s, x, y, grown):
        """Neck and head; x, y is where the neck leaves the shoulder."""
        P = lambda pts: [(x + a, y + b) for a, b in pts]
        if grown:
            antler(s, x + 0.36, y + 0.37, grown, mix('#8a7260', '#1a1418', 0.30), 0.10, True)
        s.soft(P([(-0.14, 0.10), (0.06, 0.20), (0.22, 0.36), (0.34, 0.40), (0.42, 0.34), (0.40, 0.20), (0.30, 0.10), (0.24, -0.08), (0.12, -0.24), (-0.06, -0.20)]), s.fade([(0, pale), (0.6, mix(pale, coat, 0.35)), (1, coat)], 0, 0, 0, 1))
        s.soft(P([(0.24, 0.34), (0.33, 0.41), (0.44, 0.37), (0.60, 0.25), (0.69, 0.19), (0.71, 0.12), (0.64, 0.08), (0.52, 0.12), (0.38, 0.17), (0.27, 0.22)]), s.fade([(0, coat), (0.75, d), (1, mix(d, '#cfc6ba', 0.35))], 0, 0, 1, 0))
        s.soft(P([(0.29, 0.36), (0.18, 0.45), (0.15, 0.42), (0.23, 0.33)]), l); s.oval(x + 0.44, y + 0.29, 0.016, 0.018, DARK); s.oval(x + 0.685, y + 0.145, 0.022, 0.020, DARK)
        if grown:
            antler(s, x + 0.33, y + 0.38, grown, '#a48d78')

    def limb(s, x, y, back):
        """A leg from its joint down: the hoof ends at y - 0.80 (fore) or y - 0.82."""
        P = lambda pts: [(x + a, y - b) for a, b in pts]
        if back:
            s.soft(P([(-0.13, -0.10), (0.11, -0.10), (0.11, 0.08), (0.02, 0.24), (-0.055, 0.36), (-0.065, 0.46), (-0.022, 0.72), (-0.075, 0.73), (-0.115, 0.48), (-0.12, 0.38), (-0.11, 0.16)]), s.fade([(0, d), (0.55, mix(coat, d, 0.5)), (1, coat)], 0, 0, 0, 1))
        else:
            s.soft(P([(-0.08, -0.12), (0.08, -0.12), (0.07, 0.12), (0.034, 0.34), (0.036, 0.42), (0.026, 0.70), (-0.026, 0.70), (-0.034, 0.42), (-0.036, 0.34), (-0.065, 0.12)]), s.fade([(0, d), (0.55, mix(coat, d, 0.5)), (1, coat)], 0, 0, 0, 1))
        s.line(P([(-0.05 if back else 0.0, 0.62), (-0.05 if back else 0.0, 0.70)]), pale, 0.056, 0.85)
        o = -0.05 if back else 0.0
        s.soft(P([(o - 0.032, 0.70), (o + 0.032, 0.70), (o + 0.075, 0.80), (o - 0.045, 0.80)]), DARK)

    grown = [0.98, 0.78, 0.60][i]
    s = S(1.60, 0.80, ppm, 'deer', f'deer-{i}-trunk'); trunk(s, 0.86, 0.40); s.save()
    s = S(1.50, 1.75, ppm, 'deer', f'deer-{i}-head'); skull(s, 0.55, 0.40, grown); s.save()
    s = S(0.46, 1.00, ppm, 'deer', f'deer-{i}-fore'); limb(s, 0.23, 0.86, False); s.save()
    s = S(0.46, 1.00, ppm, 'deer', f'deer-{i}-hind'); limb(s, 0.23, 0.86, True); s.save()
    # all in one, for its shadow
    s = S(2.4, 2.6, 40, 'deer', f'deer-{i}-whole')
    for x, b in ((0.52, True), (0.72, True), (1.36, False), (1.50, False)):
        limb(s, x, 0.82, b)
    trunk(s, 1.02, 1.02); skull(s, 1.52, 1.12, grown); s.save()


# ---- a snow lantern: snowballs in a ring with a candle inside
def lantern_of_snow():
    r = rng('lantern'); s = S(1.1, 0.95, 90, 'glim', 'snow-lantern')
    s.oval(0.55, 0.36, 0.46, 0.42, s.glow([(0, '#ffe2a0', 0.95), (0.5, '#ffb050', 0.55), (1, '#ff9030', 0)]))
    for row, (n, w, y) in enumerate([(5, 0.40, 0.10), (4, 0.31, 0.27), (3, 0.21, 0.43), (2, 0.10, 0.57), (1, 0, 0.69)]):
        for k in range(n):
            x = 0.55 + (0 if n == 1 else w * (2 * k / (n - 1) - 1)); q = 0.105 + 0.012 * r.random(); edge = abs(x - 0.55) / 0.42
            s.oval(x, y, q, q * 0.92, s.glow([(0, mix('#ffdca0', '#dfe6f4', min(1, edge * 0.9 + 0.1 * row)), 1), (0.72, mix('#f0a860', '#b9c6e2', min(1, edge)), 1), (1, mix('#c07838', '#8f9fc4', min(1, edge)), 1)]))
    for x, y in ((0.46, 0.19), (0.64, 0.19), (0.55, 0.34), (0.42, 0.35), (0.68, 0.35), (0.55, 0.51)):
        s.oval(x, y, 0.045, 0.040, '#fff0c0'); s.oval(x, y, 0.09, 0.08, s.glow([(0, '#ffd070', 0.8), (1, '#ffa040', 0)]))
    s.save()


# ---- the sign where the line crosses the Arctic Circle: a wooden gate with a painted board
def circle_sign():
    W, H = 7.6, 5.9
    s = S(W, H, 90, 'circle', 'circle-sign'); r = rng('circle')
    wood, deep, light = '#5b4032', '#33231d', '#8a6548'
    for x in (1.0, W - 1.0):
        s.rect(x - 0.15, 0, 0.30, 5.05, s.fade([(0, light), (0.4, wood), (1, deep)], 0, 0, 1, 0))
        for k in range(6):
            y = 0.3 + 0.75 * k + 0.3 * r.random(); s.line([(x - 0.05 + 0.1 * r.random(), y), (x - 0.03 + 0.08 * r.random(), y + 0.5)], deep, 0.014, 0.7)
        s.line([(x, 1.35), (x + (0.75 if x < W / 2 else -0.75), 2.18)], wood, 0.15)
    # the board: three planks, cream letters, a line for the circle
    x0, x1, y0, y1 = 0.45, W - 0.45, 2.15, 4.55
    s.rect(x0 - 0.06, y0 - 0.06, x1 - x0 + 0.12, y1 - y0 + 0.12, deep, r=0.05)
    for k in range(3):
        y = y0 + k * 0.8
        s.rect(x0, y + 0.012, x1 - x0, 0.776, s.fade([(0, mix('#6e2a2a', '#2a1418', 0.25 + 0.05 * k)), (1, '#7e3330')], 0, 0, 0, 1))
        for q in range(7):
            a = x0 + 0.2 + (x1 - x0 - 1.4) * r.random(); b = y + 0.1 + 0.55 * r.random(); s.line([(a, b), (a + 0.5 + 0.6 * r.random(), b + 0.02 * (r.random() - 0.5))], '#4a1c1e', 0.012, 0.6)
    s.rect(x0 + 0.10, y0 + 0.10, x1 - x0 - 0.20, y1 - y0 - 0.20, None, r=0.04, stroke='#e6d3a8', width=0.028)
    def text(y, size, words, gap, color='#f6e8c8', weight='bold'):
        s.add(f'<text x="{(W / 2) * s.u + gap / 2:.0f}" y="{(H - y) * s.u:.0f}" font-family="Georgia,serif" font-weight="{weight}" font-size="{size * s.u:.0f}" letter-spacing="{gap}" text-anchor="middle" fill="{color}">{words}</text>')
    text(3.64, 0.74, 'POLCIRKELN', 5); text(2.98, 0.46, 'ARCTIC CIRCLE', 7, '#ecd9ae', 'normal'); text(2.40, 0.42, '66° 33′ N', 5, '#ecd9ae', 'normal')
    # its little roof with snow, and two lamps under it
    s.poly([(0.1, 4.70), (W - 0.1, 4.70), (W - 0.35, 5.06), (0.35, 5.06)], deep); s.poly([(0.1, 4.70), (W - 0.1, 4.70), (W - 0.1, 4.62), (0.1, 4.62)], light)
    top = [(0.12 + (W - 0.24) * i / 14, 5.42 + 0.10 * math.sin(i * 1.7) + 0.07 * r.random()) for i in range(15)]
    s.soft([(0.0, 4.76), (0.06, 5.08)] + top + [(W - 0.06, 5.08), (W, 4.76), (W * 0.75, 4.69), (W * 0.5, 4.75), (W * 0.25, 4.68)], s.fade([(0, SNOW2), (0.35, SNOW), (1, '#eef3fc')], 0, 0, 0, 1))
    for x in (2.2, W - 2.2):
        s.oval(x, 4.40, 1.5, 0.95, s.glow([(0, '#ffe6b0', 0.55), (1, '#ffb050', 0)])); s.rect(x - 0.13, 4.50, 0.26, 0.13, '#fff3cf', r=0.04); s.rect(x - 0.17, 4.60, 0.34, 0.05, '#1c1620')
    for x in (1.0, W - 1.0):
        s.soft([(x - 0.75, 0), (x - 0.4, 0.26), (x, 0.42), (x + 0.45, 0.25), (x + 0.8, 0)], s.fade([(0, SNOW2), (1, SNOW)], 0, 0, 0, 1))
    s.save()


# ---- the people in the windows
SKIN, BLUSH = '#e3b294', '#d98a78'


def child(name, up=0.0, shut=False):
    """A child of six in striped pyjamas, seen through the glass from outside; up: the head tips back."""
    s = S(0.80, 1.02, 200, 'story', name); x = 0.40
    s.soft([(x - 0.21, 0.0), (x - 0.22, 0.26), (x - 0.17, 0.42), (x - 0.06, 0.47), (x + 0.06, 0.47), (x + 0.17, 0.42), (x + 0.22, 0.26), (x + 0.21, 0.0)], '#b8443e')
    for k in range(5):
        y = 0.04 + k * 0.085; w = 0.205 - 0.012 * max(0, k - 3) * 4; s.soft([(x - w, y), (x, y - 0.012), (x + w, y), (x + w, y + 0.03), (x, y + 0.018), (x - w, y + 0.03)], '#f0dcc0')
    s.soft([(x - 0.055, 0.44), (x + 0.055, 0.44), (x + 0.05, 0.54), (x - 0.05, 0.54)], mix(SKIN, '#8a5038', 0.25))
    y = 0.68
    s.soft([(x - 0.17, y - 0.06), (x - 0.19, y + 0.09), (x - 0.12, y + 0.23), (x, y + 0.26), (x + 0.12, y + 0.23), (x + 0.19, y + 0.09), (x + 0.17, y - 0.06), (x + 0.10, y - 0.02), (x - 0.10, y - 0.02)], '#7d4f2c')  # hair behind
    s.soft([(x - 0.135, y + 0.10), (x - 0.145, y - 0.02), (x - 0.09, y - 0.14), (x, y - 0.17), (x + 0.09, y - 0.14), (x + 0.145, y - 0.02), (x + 0.135, y + 0.10), (x, y + 0.17)], s.fade([(0, mix(SKIN, '#b06a50', 0.25)), (0.5, SKIN), (1, '#edc4a8')], 0, 0, 0, 1))
    e = y - 0.005 + 0.045 * up
    for q in (-1, 1):
        s.oval(x + q * 0.085, y - 0.065 + 0.03 * up, 0.034, 0.024, BLUSH, alpha=0.6)
        if shut:
            s.soft([(x + q * 0.055 - 0.022, e), (x + q * 0.055, e - 0.010), (x + q * 0.055 + 0.022, e)], close=False, stroke='#4a2c22', width=0.009)
        else:
            s.oval(x + q * 0.055, e, 0.021, 0.025, '#fbf6ee'); s.oval(x + q * 0.055, e + 0.008 * up, 0.015, 0.019, '#2e2a34'); s.oval(x + q * 0.055 + 0.006, e + 0.009 + 0.008 * up, 0.005, 0.006, '#ffffff')
            s.soft([(x + q * 0.055 - 0.026, e + 0.045), (x + q * 0.055, e + 0.056), (x + q * 0.055 + 0.026, e + 0.045)], close=False, stroke='#a87a42', width=0.009)
    s.oval(x, y - 0.045 + 0.04 * up, 0.014, 0.011, mix(SKIN, '#b05a48', 0.45))
    if up:
        s.oval(x, y - 0.095 + 0.03 * up, 0.020, 0.018, '#8a3c38')
    else:
        s.soft([(x - 0.036, y - 0.092), (x, y - 0.110), (x + 0.036, y - 0.092)], close=False, stroke='#8a3c38', width=0.011)
    h = 0.02 * up
    s.soft([(x - 0.155, y + 0.02), (x - 0.165, y + 0.15), (x - 0.08, y + 0.25), (x + 0.03, y + 0.265), (x + 0.13, y + 0.21), (x + 0.16, y + 0.10), (x + 0.15, y + 0.02), (x + 0.11, y + 0.10 + h), (x + 0.03, y + 0.085 + h), (x - 0.05, y + 0.115 + h), (x - 0.12, y + 0.08 + h)], s.fade([(0, '#75471f'), (1, '#9a6534')], 0, 0, 0, 1))
    s.save()


def child_arm():
    s = S(0.20, 0.50, 200, 'story', 'child-arm'); x = 0.10  # hangs from (0.10, 0.45)
    s.soft([(x - 0.055, 0.47), (x + 0.055, 0.47), (x + 0.050, 0.30), (x + 0.042, 0.13), (x - 0.042, 0.13), (x - 0.050, 0.30)], '#a93d38')
    for k in range(4):
        s.rect(x - 0.048, 0.155 + k * 0.08, 0.096, 0.026, '#f0dcc0')
    s.oval(x, 0.085, 0.040, 0.045, SKIN)
    for k in range(4):
        s.line([(x - 0.028 + k * 0.019, 0.07), (x - 0.036 + k * 0.024, 0.022)], SKIN, 0.017)
    s.line([(x + 0.03, 0.10), (x + 0.062, 0.075)], SKIN, 0.018); s.save()


def reader(name, look):
    """Sits facing right with a book; `look`: 'down' at the page, 'out' at us through the window."""
    s = S(1.10, 1.30, 160, 'story', name); x = 0.42
    s.soft([(x - 0.21, 0.0), (x - 0.24, 0.35), (x - 0.19, 0.62), (x - 0.07, 0.72), (x + 0.07, 0.70), (x + 0.15, 0.56), (x + 0.17, 0.30), (x + 0.20, 0.0)], s.fade([(0, '#3f5d52'), (0.5, '#4e7263'), (1, '#36504a')], 0, 0, 1, 0))
    for k in range(6):
        s.soft([(x - 0.20 + 0.01 * k, 0.08 + k * 0.09), (x - 0.02, 0.05 + k * 0.09), (x + 0.16 - 0.008 * k, 0.08 + k * 0.09)], close=False, stroke='#33493f', width=0.010, alpha=0.5)
    s.soft([(x - 0.10, 0.76), (x - 0.11, 0.67), (x + 0.03, 0.64), (x + 0.10, 0.68), (x + 0.08, 0.76)], '#d8c39a')
    if look == 'down':
        P = lambda pts: [(x + 0.03 + a * 0.94 + b * 0.30, 0.88 + b * 0.94 - a * 0.34) for a, b in pts]
        s.soft(P([(-0.06, -0.15), (0.04, -0.15), (0.11, -0.10), (0.115, -0.03), (0.145, -0.015), (0.12, 0.02), (0.115, 0.10), (0.02, 0.15), (-0.09, 0.10), (-0.10, -0.03)]), SKIN)
        s.soft(P([(-0.02, -0.17), (0.09, -0.15), (0.125, -0.075), (0.06, -0.06), (0.03, 0.0), (-0.03, 0.02), (-0.06, -0.10)]), '#7a5236')  # beard
        s.soft(P([(-0.09, -0.12), (-0.135, 0.0), (-0.11, 0.13), (0.0, 0.18), (0.11, 0.14), (0.09, 0.09), (0.0, 0.085), (-0.03, 0.0), (-0.04, -0.10)]), '#6a4630')
        g = P([(0.085, 0.035)])[0]; s.oval(g[0], g[1], 0.030, 0.026, None, stroke='#2a2028', width=0.009); s.line(P([(0.055, 0.035), (-0.05, 0.05)]), '#2a2028', 0.008)
    else:
        y = 0.90
        s.soft([(x - 0.11, y + 0.06), (x - 0.11, y - 0.05), (x - 0.05, y - 0.15), (x + 0.05, y - 0.15), (x + 0.11, y - 0.05), (x + 0.11, y + 0.06), (x, y + 0.15)], SKIN)
        s.soft([(x - 0.115, y - 0.02), (x - 0.10, y - 0.13), (x, y - 0.20), (x + 0.10, y - 0.13), (x + 0.115, y - 0.02), (x + 0.06, y - 0.055), (x, y - 0.05), (x - 0.06, y - 0.055)], '#7a5236')
        s.soft([(x - 0.125, y + 0.01), (x - 0.13, y + 0.12), (x, y + 0.20), (x + 0.13, y + 0.12), (x + 0.125, y + 0.01), (x + 0.09, y + 0.09), (x, y + 0.11), (x - 0.09, y + 0.09)], '#6a4630')
        for q in (-1, 1):
            s.oval(x + q * 0.045, y + 0.02, 0.011, 0.013, '#2a2028'); s.oval(x + q * 0.045, y + 0.02, 0.032, 0.028, None, stroke='#2a2028', width=0.008)
        s.line([(x - 0.013, y + 0.022), (x + 0.013, y + 0.022)], '#2a2028', 0.008)
    # the arm that holds the book
    s.line([(x - 0.03, 0.56), (x + 0.05, 0.30), (x + 0.30, 0.42)], '#456558', 0.13); s.line([(x - 0.03, 0.56), (x + 0.05, 0.30), (x + 0.30, 0.42)], '#527868', 0.09); s.oval(x + 0.335, 0.435, 0.042, 0.036, SKIN)
    s.save()


def book():
    s = S(0.46, 0.34, 220, 'story', 'book')  # open, seen from the side a little below: two leaves and the cover
    s.poly([(0.23, 0.04), (0.02, 0.13), (0.03, 0.31), (0.23, 0.23)], '#7a2e34'); s.poly([(0.23, 0.04), (0.44, 0.13), (0.43, 0.31), (0.23, 0.23)], '#8c363c')
    s.poly([(0.23, 0.06), (0.04, 0.145), (0.05, 0.315), (0.23, 0.245)], '#f4ead2'); s.poly([(0.23, 0.06), (0.42, 0.145), (0.41, 0.315), (0.23, 0.245)], '#fff8e4')
    for k in range(4):
        s.line([(0.21, 0.10 + k * 0.034), (0.07, 0.165 + k * 0.034)], '#a79a86', 0.006); s.line([(0.25, 0.10 + k * 0.034), (0.39, 0.165 + k * 0.034)], '#b3a690', 0.006)
    s.save()
    s = S(0.20, 0.27, 220, 'story', 'book-leaf'); s.poly([(0.0, 0.0), (0.19, 0.085), (0.18, 0.255), (0.0, 0.185)], '#fffaf0')
    for k in range(4):
        s.line([(0.02, 0.04 + k * 0.034), (0.16, 0.105 + k * 0.034)], '#b3a690', 0.006)
    s.save()
    s = S(0.26, 0.12, 220, 'story', 'book-shut'); s.rect(0.01, 0.01, 0.24, 0.085, '#7a2e34', r=0.012); s.rect(0.03, 0.028, 0.215, 0.045, '#f4ead2'); s.save()


def diner(name, wool, hair, bun, beard):
    """At the table in the bistro, facing right; the arm with the cup is apart."""
    s = S(0.80, 1.30, 160, 'story', name); x = 0.36; y = 0.92
    s.soft([(x - 0.18, 0.0), (x - 0.21, 0.35), (x - 0.17, 0.62), (x - 0.05, 0.73), (x + 0.07, 0.71), (x + 0.15, 0.55), (x + 0.16, 0.30), (x + 0.18, 0.0)], s.fade([(0, mix(wool, '#fff0d0', 0.12)), (0.5, wool), (1, mix(wool, '#2a1a18', 0.30))], 0, 0, 1, 0))
    s.soft([(x - 0.05, 0.70), (x + 0.05, 0.70), (x + 0.04, 0.80), (x - 0.05, 0.80)], mix(SKIN, '#8a5038', 0.22))
    if bun:
        s.oval(x - 0.13, y + 0.10, 0.065, 0.065, hair)
    s.soft([(x - 0.05, y - 0.15), (x + 0.05, y - 0.16), (x + 0.11, y - 0.10), (x + 0.115, y - 0.03), (x + 0.145, y - 0.015), (x + 0.12, y + 0.02), (x + 0.115, y + 0.10), (x + 0.02, y + 0.15), (x - 0.09, y + 0.10), (x - 0.09, y - 0.04)], SKIN)
    if beard:
        s.soft([(x - 0.03, y - 0.16), (x + 0.07, y - 0.18), (x + 0.12, y - 0.09), (x + 0.06, y - 0.06), (x + 0.0, y + 0.01), (x - 0.04, y - 0.04)], hair)
    s.soft([(x - 0.09, y - 0.10), (x - 0.13, y + 0.02), (x - 0.11, y + 0.14), (x + 0.0, y + 0.185), (x + 0.11, y + 0.14), (x + 0.10, y + 0.09), (x + 0.02, y + 0.095), (x - 0.02, y + 0.02), (x - 0.04, y - 0.08)], hair)
    s.oval(x + 0.085, y + 0.025, 0.010, 0.012, '#2a2028'); s.soft([(x + 0.07, y - 0.075), (x + 0.10, y - 0.08), (x + 0.115, y - 0.065)], close=False, stroke='#94483e', width=0.010); s.oval(x + 0.055, y - 0.035, 0.026, 0.020, BLUSH, alpha=0.55)
    s.save()
    s = S(0.56, 0.36, 160, 'story', f'{name}-arm')  # from the elbow at (0.08, 0.10) to the hand with its cup
    s.line([(0.08, 0.10), (0.36, 0.12)], mix(wool, '#2a1a18', 0.12), 0.095); s.oval(0.41, 0.125, 0.040, 0.036, SKIN); s.rect(0.395, 0.10, 0.085, 0.10, '#e8ddc8', r=0.012); s.rect(0.395, 0.18, 0.085, 0.02, '#6a3a2a'); s.save()


for i, c in enumerate(COATS):
    deer(i, *c)
def hand_lantern():
    s = S(0.26, 0.44, 160, 'glim', 'hand-lantern'); s.soft([(0.06, 0.32), (0.07, 0.42), (0.19, 0.42), (0.20, 0.32)], close=False, stroke='#2a2430', width=0.012)
    s.rect(0.05, 0.05, 0.16, 0.22, s.fade([(0, '#ffc060'), (0.4, '#fff0c0'), (1, '#ffd890')], 0, 0, 0, 1)); s.rect(0.04, 0.0, 0.18, 0.05, '#2a2430'); s.poly([(0.03, 0.27), (0.23, 0.27), (0.17, 0.34), (0.09, 0.34)], '#2a2430')
    for x in (0.05, 0.13, 0.21):
        s.line([(x, 0.05), (x, 0.27)], '#2a2430', 0.010)
    s.save()


lantern_of_snow(); hand_lantern(); circle_sign()
child('child'); child('child-shut', shut=True); child('child-up', up=1.0); child_arm()
reader('reader', 'down'); reader('reader-out', 'out'); book()
diner('diner-0', '#b9853e', '#7a4a2a', True, False); diner('diner-1', '#50688a', '#5a4236', False, True)

# ---- houses that stand alone: the measures as in ../../night-train-north-flight/draw/bodies.py; arches: a candle arch or a star in every window
def rgb(c): return [round(int(c[i:i + 2], 16) / 255, 4) for i in (1, 3, 5)]
kit['~bodies'] = {
    'home-0': dict(make='cottage', w=11, d=8, wall=3.6, roof=3.6, c=rgb(RED), floors=1, turned=0, cols=5, shed=False, arches=True),
    'home-1': dict(make='cottage', w=9.4, d=7.6, wall=5.5, roof=3.0, c=rgb(RED), floors=2, turned=0, cols=3, shed=False, arches=True),
    'home-2': dict(make='cottage', w=8.6, d=6.6, wall=3.0, roof=2.9, c=rgb('#6a4a38'), floors=1, turned=0, cols=3, shed=False, arches=True),
}
pen.write_kit()
print(len(kit) - 1, 'drawings,', len(kit['~bodies']), 'houses')
