"""A small pen for SVG pictures measured in metres: x to the right, y up from the foot."""
import json, math, os, random

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'svg')
kit = {}


def mix(a, b, k):
    A, B = [int(a[i:i + 2], 16) for i in (1, 3, 5)], [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join('%02x' % max(0, min(255, round(p + (q - p) * k))) for p, q in zip(A, B))


class S:
    def __init__(self, w, h, ppm, group, name, units=None, **more):
        self.w, self.h, self.name, self.u = w, h, name, units or ppm
        self.body, self.defs, self.n = [], [], 0
        kit[name] = dict(w=round(w, 3), h=round(h, 3), ppm=ppm, group=group, **more)

    def xy(self, x, y):
        return f'{x * self.u:.1f} {(self.h - y) * self.u:.1f}'

    def add(self, s):
        self.body.append(s)

    def look(self, fill, stroke=None, width=0, alpha=1, more=''):
        s = f' fill="{fill or "none"}"'
        if stroke:
            s += f' stroke="{stroke}" stroke-width="{width * self.u:.2f}" stroke-linecap="round" stroke-linejoin="round"'
        if alpha < 1:
            s += f' opacity="{alpha:.2f}"'
        return s + more

    def poly(self, pts, fill, **k):
        self.add(f'<path d="M{" L".join(self.xy(*p) for p in pts)} Z"{self.look(fill, **k)}/>')

    def line(self, pts, color, width, alpha=1, more=''):
        self.add(f'<path d="M{" L".join(self.xy(*p) for p in pts)}"{self.look(None, color, width, alpha, more)}/>')

    def soft(self, pts, fill=None, close=True, **k):
        """A smooth line through the points."""
        n = len(pts)
        at = (lambda i: pts[i % n]) if close else (lambda i: pts[max(0, min(n - 1, i))])
        d = 'M' + self.xy(*pts[0])
        for i in range(n if close else n - 1):
            a, b, c, e = at(i - 1), at(i), at(i + 1), at(i + 2)
            d += f' C{self.xy(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} {self.xy(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} {self.xy(*c)}'
        self.add(f'<path d="{d}{" Z" if close else ""}"{self.look(fill, **k)}/>')

    def rect(self, x, y, w, h, fill, r=0, **k):
        self.add(f'<rect x="{x * self.u:.1f}" y="{(self.h - y - h) * self.u:.1f}" width="{w * self.u:.1f}" height="{h * self.u:.1f}"{f" rx={chr(34)}{r * self.u:.1f}{chr(34)}" if r else ""}{self.look(fill, **k)}/>')

    def oval(self, x, y, a, b, fill, **k):
        self.add(f'<ellipse cx="{x * self.u:.1f}" cy="{(self.h - y) * self.u:.1f}" rx="{a * self.u:.1f}" ry="{b * self.u:.1f}"{self.look(fill, **k)}/>')

    def fade(self, stops, x1=0, y1=1, x2=0, y2=0):
        """A gradient; y counts up. stops: (offset, colour[, alpha])."""
        self.n += 1
        i = f'g{self.n}'
        self.defs.append(f'<linearGradient id="{i}" x1="{x1}" y1="{1 - y1}" x2="{x2}" y2="{1 - y2}">' + ''.join(f'<stop offset="{s[0]:.3f}" stop-color="{s[1]}"' + (f' stop-opacity="{s[2]}"' if len(s) > 2 else '') + '/>' for s in stops) + '</linearGradient>')
        return f'url(#{i})'

    def glow(self, stops):
        self.n += 1
        i = f'g{self.n}'
        self.defs.append(f'<radialGradient id="{i}">' + ''.join(f'<stop offset="{s[0]}" stop-color="{s[1]}" stop-opacity="{s[2]}"/>' for s in stops) + '</radialGradient>')
        return f'url(#{i})'

    def hole(self, holes, draw):
        """Draws with holes cut: holes are (x, y, w, h, r)."""
        self.n += 1
        i = f'm{self.n}'
        cut = ''.join(f'<rect x="{x * self.u:.1f}" y="{(self.h - y - h) * self.u:.1f}" width="{w * self.u:.1f}" height="{h * self.u:.1f}" rx="{r * self.u:.1f}" fill="black"/>' for x, y, w, h, r in holes)
        self.defs.append(f'<mask id="{i}" maskUnits="userSpaceOnUse" x="0" y="0" width="{self.w * self.u:.1f}" height="{self.h * self.u:.1f}"><rect width="100%" height="100%" fill="white"/>{cut}</mask>')
        self.add(f'<g mask="url(#{i})">')
        draw()
        self.add('</g>')

    def save(self):
        os.makedirs(OUT, exist_ok=True)
        W, H = self.w * self.u, self.h * self.u
        with open(os.path.join(OUT, self.name + '.svg'), 'w') as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {H:.1f}" width="{W:.0f}" height="{H:.0f}">' + (f'<defs>{"".join(self.defs)}</defs>' if self.defs else '') + '\n'.join(self.body) + '</svg>\n')


def write_kit():
    for f in os.listdir(OUT):
        if f.endswith('.svg') and f[:-4] not in kit:
            os.remove(os.path.join(OUT, f))
    with open(os.path.join(OUT, 'kit.json'), 'w') as f:
        json.dump(kit, f, indent=0)


def rng(*seed):
    return random.Random('/'.join(map(str, seed)))
