"""What the solid bodies of the flight need beside the drawings; main.py runs it. What hangs and stands in lit windows (`pane-…`, clear where one sees into the room),
and `~bodies` in kit.json: the measures and paints of everything engine/flight/fine builds as a solid body. Needs nothing but Python 3."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../../night-train-north-outside/draw'))
import pen
from pen import S, mix, rng, kit
pen.OUT = os.path.join(HERE, '../svg')
from houses import RED, YELLOW, WHITE, GREEN, BRICK, TRIM, SLATE


def rgb(c): return [round(int(c[i:i + 2], 16) / 255, 4) for i in (1, 3, 5)]


# ---- windows: 1.2 m wide and 1.6 m high, stretched to fit
def panes():
    W, H = 1.2, 1.6
    cloth = ['#e9c79a', '#d98f5c', '#f0dcb4', '#c9724e', '#e4b47c', '#dcc9a6', '#b8604a', '#efd2a0']
    for i in range(8):
        r = rng('pane', i); s = S(W, H, 110, 'pane', f'pane-{i}'); c = cloth[i]
        def side(q):
            f = (lambda x: x) if q == 0 else (lambda x: W - x)
            deep = 0.30 + 0.08 * r.random()
            s.soft([(f(-0.05), H + 0.05), (f(deep), H + 0.05), (f(deep * 0.94), H * 0.72), (f(deep * 0.62), H * 0.40), (f(deep * 0.46), H * 0.12), (f(deep * 0.52), -0.05), (f(-0.05), -0.05)], s.fade([(0, mix(c, '#6a3520', 0.42)), (0.5, mix(c, '#8a4a28', 0.12)), (1, mix(c, '#fff2cc', 0.12))], 0, 0, 0, 1), alpha=0.95)
            for k in range(4):
                x = 0.05 + k * deep * 0.24
                s.soft([(f(x + 0.03), H), (f(x + 0.015), H * 0.6), (f(x * 0.72), H * 0.28), (f(x * 0.60), 0)], close=False, stroke=mix(c, '#5a2c1a', 0.55), width=0.018, alpha=0.55)
                s.soft([(f(x + 0.055), H), (f(x + 0.04), H * 0.6), (f(x * 0.72 + 0.02), H * 0.28), (f(x * 0.60 + 0.02), 0)], close=False, stroke=mix(c, '#fff4d8', 0.6), width=0.012, alpha=0.5)
        if i != 5:
            side(0); side(1)
        else:  # a blind, half down
            s.rect(0, H * 0.55, W, H * 0.45, s.fade([(0, '#d9a868'), (1, '#c98d50')], 0, 0, 0, 1), alpha=0.95); s.rect(0, H * 0.55 - 0.02, W, 0.03, '#8a5a34')
        # a pelmet of cloth along the top
        if i in (0, 2, 3, 7):
            s.soft([(-0.05, H + 0.05), (W + 0.05, H + 0.05), (W + 0.05, H * 0.86)] + [(W * (1 - k / 6), H * (0.84 + 0.025 * (k % 2))) for k in range(1, 6)] + [(-0.05, H * 0.86)], mix(c, '#7a3c22', 0.22), alpha=0.95)
        cx = W / 2
        if i in (0, 3, 6):  # the arch of seven candles
            for k in range(7):
                t = (k - 3) / 3; up = 0.12 + 0.30 * (1 - abs(t) * 0.85)
                s.line([(cx + t * 0.30, 0.07), (cx + t * 0.30, up)], '#8a4a2c', 0.018); s.oval(cx + t * 0.30, up + 0.05, 0.10, 0.11, s.glow([(0, '#fff2c0', 0.85), (1, '#ffc060', 0)])); s.oval(cx + t * 0.30, up + 0.035, 0.014, 0.032, '#fffdf0')
            s.poly([(cx - 0.36, 0.0), (cx + 0.36, 0.0), (cx + 0.32, 0.08), (cx - 0.32, 0.08)], '#74402a')
        if i in (1, 4, 7):  # a paper star
            y = H * 0.60; s.oval(cx, y, 0.42, 0.42, s.glow([(0, '#ffd890', 0.75), (1, '#ff9a40', 0)])); s.line([(cx, H), (cx, y)], '#6b4a30', 0.008)
            pts = [(cx + math.cos(1.571 + k * math.pi / 7) * (0.25 if k % 2 == 0 else 0.11), y + math.sin(1.571 + k * math.pi / 7) * (0.25 if k % 2 == 0 else 0.11)) for k in range(14)]
            s.poly(pts, '#ff9850')
            for k in range(0, 14, 2):
                s.poly([(cx, y), pts[k], pts[k + 1]], '#ffc070')
            s.oval(cx, y, 0.055, 0.055, '#fff3cc')
        if i in (2, 4):  # flowers on the sill
            for x in (cx - 0.22, cx + 0.16):
                s.poly([(x - 0.06, 0), (x + 0.06, 0), (x + 0.075, 0.13), (x - 0.075, 0.13)], '#8d4a34')
                for k in range(7):
                    a = r.random() * 6.28; s.oval(x + math.cos(a) * 0.07, 0.24 + math.sin(a) * 0.08, 0.045, 0.045, ['#c23a3a', '#3f6a44', '#2f5838'][k % 3])
        s.save()


# ---- the gold lettering on the train
def mark(name, w, h, text, size, gap):
    s = S(w, h, 130, 'mark', name)
    s.add(f'<text x="{w / 2 * 130 + gap / 2}" y="{h * 130 * 0.74:.0f}" font-family="Georgia,serif" font-size="{size}" letter-spacing="{gap}" text-anchor="middle" fill="#d9b26a">{text}</text>'); s.save()


mark('mark-nattag', 3.4, 0.46, 'NATTÅG', 50, 28); mark('mark-sovvagn', 3.4, 0.46, 'SOVVAGN', 50, 28); mark('mark-bistro', 2.8, 0.40, 'BISTRO', 44, 32); mark('mark-engine', 4.2, 0.46, 'NATTÅG&#160; 94', 50, 20); mark('mark-number', 0.7, 0.42, '94', 46, 0)

bodies = {}
def body(name, make, **k):
    for n, v in list(k.items()):
        if isinstance(v, str) and v.startswith('#'):
            k[n] = rgb(v)
    bodies[name] = dict(make=make, **k)


panes()
# the same measures as the flat drawings, so clocks, clearings and lamps stay right
for n, w, d, wall, roof, c, fl, turned, cols in [('cottage-0', 9, 7, 3.2, 2.8, RED, 1, 0, 3), ('cottage-1', 6.8, 9, 3.4, 3.4, RED, 1, 1, 2), ('cottage-2', 11.5, 8, 5.6, 3.0, RED, 2, 0, 5), ('cottage-3', 8.4, 7.4, 5.4, 3.0, YELLOW, 2, 0, 3),
                                                ('cottage-4', 7.6, 9.5, 5.2, 3.8, WHITE, 2, 1, 3), ('cottage-5', 10, 7, 3.3, 3.0, GREEN, 1, 0, 3), ('cottage-6', 5.6, 5, 2.8, 2.4, RED, 1, 0, 3), ('boathouse', 6, 8, 2.6, 2.6, RED, 1, 1, 2)]:
    body(n, 'cottage', w=w, d=d, wall=wall, roof=roof, c=c, floors=fl, turned=turned, cols=cols, shed=n == 'boathouse')
body('barn-0', 'barn', w=15, d=8, wall=4.6, roof=3.6, c=RED); body('barn-1', 'barn', w=9, d=6, wall=3.4, roof=2.8, c='#574650')
for i, (w, d, f, c) in enumerate([(26, 12, 4, '#6e5f58'), (20, 14, 6, '#5b6380'), (34, 11, 3, '#7a6a55'), (16, 15, 8, '#566078'), (24, 12, 5, '#6b4a4c'), (30, 12, 4, '#8a8078')]):
    body(f'block-{i}', 'block', w=w, d=d, floors=f, c=c, brick=i in (4,), flat=i in (1, 3))
for n, w, c, fl, roof, stuff in [('station-stockholm', 44, '#8d7b62', 3, 3.6, 'stone'), ('station-a', 27, YELLOW, 2, 3.2, 'boards'), ('station-b', 25, BRICK, 2, 3.2, 'brick'), ('station-c', 19, RED, 2, 2.6, 'boards'), ('station-d', 21, '#7f8aa8', 2, 3.2, 'boards'),
                                 ('station-e', 14, RED, 1, 2.6, 'boards'), ('station-f', 16, YELLOW, 1, 2.6, 'boards'), ('station-g', 21, GREEN, 2, 3.2, 'boards'), ('station-kiruna', 25, '#5d3038', 1, 1.8, 'boards')]:
    body(n, 'station', w=w, d=14 if n == 'station-stockholm' else 10, c=c, floors=fl, roof=roof, stuff=stuff, grand=n == 'station-stockholm', plain=n == 'station-kiruna')
body('church', 'church', c='#9aa3bf', roof='#3b4a66'); body('cathedral', 'cathedral', c='#6e4850', roof='#34486a'); body('lighthouse', 'lighthouse', c='#b3bfdf', band='#8a3a42')
body('stockholm', 'stockholm', c='#6d4240', roof='#6f93a0', gold='#c9a25a', walls=[rgb(mix(q, '#2b3558', 0.30)) for q in ('#6b5a4e', '#7a6150', '#5d4a4c', '#6f6a70', '#7b6a52')])
body('mine', 'mine', c='#6f7fae')
bodies['paints'] = dict(trim=rgb(TRIM), slate=rgb(SLATE), foot=rgb('#39405e'), snow=[1, 1, 1], ice=rgb('#a9b8df'), chimney=rgb('#5a3d44'), iron=rgb('#2b3350'), steel=rgb('#5d6a94'), bright=rgb('#8fa0c8'), door=rgb('#34504f'), wood=rgb('#5c4238'), concrete=rgb('#5a6484'), glow=rgb('#ffcf7c'), copper=rgb('#5f9084'), dark=rgb('#12162a'),
                       red=rgb('#74282e'), low=rgb('#4a1c26'), gold=rgb('#d9b26a'), cream=rgb('#d8c6a4'), under=rgb('#1a1f30'), grey=rgb('#39415d'), wheel=rgb('#4b556f'), tyre=rgb('#8b97b6'), lens=rgb('#fff7dd'), tail=rgb('#ff4a34'), roof=rgb('#363d58'), rubber=rgb('#2b3250'))
kit['~bodies'] = bodies
