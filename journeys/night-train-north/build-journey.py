#!/usr/bin/env python3
"""Writes journey.json, one entry to a line so it can be read and changed by hand. Only needed to start over:
the data itself lives in journey.json. The tables below are the first version of it."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
stops = [
 ('Stockholm C', None, '18:12', 230, 'st-stockholm', 58, 1.0, dict(others=4)),
 ('Arlanda C', '18:36', '18:36', 75, 'st-arlanda', 15, .0, dict(underground=True, others=1)),
 ('Uppsala C', '19:01', '19:01', 80, 'station-2a', 56, .8, dict(others=3)),
 ('Gävle C', '19:53', '19:58', 90, 'station-2b', 56, .7, dict(others=2, train=dict(sprite='train-0', **{'from': 30}, speed=-5))),
 ('Söderhamn', '20:54', '20:54', 70, 'st-soderhamn', 38, .3, {}),
 ('Hudiksvall', '21:34', '21:34', 70, 'st-hudiksvall', 42, .4, dict(others=1)),
 ('Sundsvall C', '22:30', '22:49', 110, 'st-sundsvall', 52, .7, dict(others=2)),
 ('Härnösand C', '23:41', '23:41', 70, 'st-harnosand', 42, .4, {}),
 ('Kramfors', '00:11', '00:11', 70, 'st-kramfors', 42, .3, {}),
 ('Örnsköldsvik C', '01:01', '01:02', 75, 'st-ornskoldsvik', 48, .5, dict(others=1)),
 ('Umeå C', '02:08', '02:10', 95, 'st-umea', 54, .7, dict(others=2)),
 ('Vindeln', '02:55', '02:56', 65, 'st-vindeln', 36, .2, {}),
 ('Bastuträsk', '03:46', '03:46', 65, 'st-bastutrask', 38, .12, {}),
 ('Jörn', '04:09', '04:09', 65, 'st-jorn', 38, .15, {}),
 ('Älvsbyn', '05:13', '05:13', 65, 'st-alvsbyn', 32, .3, {}),
 ('Boden C', '05:43', '06:06', 120, 'st-boden', 52, .5, dict(others=2, train=dict(sprite='train-2', **{'from': 24}, speed=-3.5))),
 ('Murjek', '06:59', '06:59', 65, 'st-murjek', 30, .05, {}),
 ('Nattavaara', '07:25', '07:26', 65, 'st-nattavaara', 31, .06, {}),
 ('Gällivare C', '08:08', '08:08', 80, 'st-gallivare', 50, .5, dict(others=1)),
 ('Kiruna C', '09:13', None, 210, 'st-kiruna', 42, .25, dict(others=2)),
]
S = []
for n, a, d, stand, st, z, town, more in stops:
    s = dict(name=n)
    if a: s['arrive'] = a
    if d: s['depart'] = d
    S.append({**s, 'stand': stand, 'station': st, 'stationAt': z, 'town': town, **more})
def land(at, forest, edge, trees, tall, houses, hills, height, shrubs): return dict(at=at, forest=forest, edge=edge, trees=trees, tall=tall, houses=houses, hills=hills, height=height, shrubs=shrubs)
A, B, C = 'hill-a', 'hill-b', 'hill-c'
L = [
 land(0, .35, 90, dict(birch=2, pine=2, spruce=1), 13, 9, {A: 1}, .25, 1.5),
 land(.7, .55, 75, dict(spruce=3, pine=2, birch=1), 15, 5, {A: 1}, .3, 1.5),
 land(1.3, .25, 170, dict(birch=2, spruce=2, pine=1), 14, 4.5, {A: 1}, .2, 1.2),
 land(1.8, .15, 230, dict(birch=2, spruce=1), 13, 5, {A: 1}, .18, 1),
 land(2.25, .2, 210, dict(birch=2, spruce=2), 14, 4, {A: 1}, .2, 1.2),
 land(2.6, .7, 70, dict(spruce=4, pine=2, birch=1), 17, 1.5, {A: 1}, .25, 1.6),
 land(3.3, .75, 75, dict(spruce=3, pine=3, birch=1), 17, 1.6, {A: 1}, .3, 1.6),
 land(4.3, .6, 95, dict(spruce=3, birch=2, pine=1), 16, 2.4, {A: 1}, .45, 1.6),
 land(5.4, .55, 110, dict(spruce=3, birch=2), 16, 2.6, {A: 2, B: 1}, .55, 1.6),
 land(6.4, .55, 105, dict(spruce=3, birch=2), 16, 2.6, {A: 1, B: 1}, .7, 1.5),
 land(7.4, .5, 120, dict(spruce=3, birch=2), 16, 2.2, {B: 1}, .9, 1.5),
 land(8.5, .6, 105, dict(spruce=4, birch=1), 16, 1.6, {B: 1}, 1, 1.5),
 land(9.4, .65, 100, dict(spruce=3, pine=2, birch=1), 16, 1.5, {B: 1, A: 1}, .6, 1.5),
 land(10.4, .7, 85, dict(spruce=2, pine=4, birch=1), 16, 1.2, {A: 1}, .35, 1.8),
 land(11.5, .85, 62, dict(taiga=3, pine=3, spruce=2), 15, .7, {A: 1}, .35, 2),
 land(13.0, .9, 55, dict(taiga=4, spruce=3, pine=1), 15, .5, {A: 1}, .35, 2),
 land(14.2, .7, 85, dict(taiga=3, pine=3, birch=1), 14, 1.2, {A: 1}, .4, 2),
 land(15.3, .75, 75, dict(taiga=4, pine=2, birch=1), 13, .7, {A: 1}, .4, 2),
 land(16.4, .7, 80, dict(taiga=5, pine=1, birch=1), 11.5, .35, {A: 1}, .45, 2.4),
 land(17.3, .6, 95, dict(taiga=4, birch=2), 10.5, .4, {A: 1, C: 1}, .55, 2.6),
 land(18.2, .4, 130, dict(taiga=3, birch=3), 8.5, .3, {C: 1}, .8, 3),
 land(18.6, .25, 150, dict(taiga=2, birch=5), 6.5, .2, {C: 1}, 1, 3.4),
 land(19, .2, 170, dict(birch=5, taiga=1), 5.5, .4, {C: 1}, 1, 3.2)]
def sky(at, clouds, snow, sight, aurora, dawn): return dict(at=at, clouds=clouds, snow=snow, sight=sight, aurora=aurora, dawn=dawn)
K = [sky(0, .75, .4, 900, 0, 0), sky(.6, .7, .3, 1000, 0, 0), sky(1.4, .4, 0, 1800, 0, 0), sky(2.3, .25, 0, 2600, 0, 0), sky(3.1, .45, .1, 1700, 0, 0), sky(3.7, .8, .6, 700, 0, 0),
 sky(4.4, .9, .85, 480, 0, 0), sky(5, .7, .4, 900, 0, 0), sky(5.6, .3, 0, 2200, 0, 0), sky(6.6, .2, 0, 3000, 0, 0), sky(7.5, .15, 0, 3400, 0, 0), sky(8.4, .3, 0, 2600, 0, 0),
 sky(9.2, .65, .35, 1100, 0, 0), sky(10, .75, .5, 850, 0, 0), sky(10.8, .4, .05, 1900, 0, 0), sky(11.6, .1, 0, 3000, 0, 0), sky(12.6, .35, 0, 2300, 0, 0), sky(13.3, .8, .7, 600, 0, 0),
 sky(13.9, .55, .3, 1200, .05, 0), sky(14.6, .15, 0, 2800, .3, 0), sky(15.2, .05, 0, 3400, .6, 0), sky(16, .05, 0, 3600, .8, 0), sky(16.7, .03, 0, 3800, 1, 0), sky(17.4, .08, 0, 3600, .85, .04), sky(18.1, .12, 0, 3400, .4, .25), sky(18.6, .22, 0, 3200, .1, .62), sky(19, .3, .12, 2600, 0, 1)]
M = [dict(at=a, table=t, wall=w, candle=c) for a, t, w, c in [(0, .95, .9, 1), (1.6, .9, .8, 1), (3, .8, .6, 1), (4.5, .66, .42, 1), (6, .5, .28, 1), (7.5, .38, .2, .95), (9, .3, .16, .9), (12, .26, .15, .85), (15.4, .28, .16, .85), (17, .36, .22, .9), (18.2, .55, .42, 1), (18.8, .75, .66, 1), (19, .82, .74, 1)]]
def w(at, length, near, far, frozen, bridge=None): return {**dict(at=at, length=length, near=near, far=far, frozen=frozen), **({'bridge': bridge} if bridge else {})}
W = [w(.27, 1100, 26, 520, False, 7), w(1.62, 700, 90, 600, True), w(2.72, 420, 0, 1600, False, 11), w(3.42, 1800, 70, 1500, True), w(4.2, 900, 60, 700, True), w(4.66, 1500, 45, 1800, False), w(5.28, 800, 80, 900, True), w(5.86, 330, 0, 1500, False, 10),
 w(6.34, 420, 0, 1700, False, 11), w(6.75, 1900, 50, 2600, False), w(7.42, 2600, 45, 2200, False), w(8.12, 500, 0, 1900, False, 13), w(8.62, 1700, 55, 2600, False), w(9.35, 1300, 60, 2400, True), w(9.9, 480, 0, 1600, True, 12),
 w(10.55, 380, 0, 1500, True, 12), w(11.35, 1500, 60, 900, True), w(11.8, 900, 75, 1100, True), w(12.45, 1400, 55, 800, True), w(13.45, 1000, 70, 700, True), w(13.88, 360, 0, 1400, True, 11), w(14.5, 1200, 60, 1000, True), w(14.93, 460, 0, 1700, True, 11),
 w(15.4, 1700, 50, 1300, True), w(16.12, 1500, 60, 1400, True), w(16.62, 1900, 45, 1700, True), w(17.32, 340, 0, 1300, True, 10), w(17.62, 1500, 60, 1500, True), w(18.22, 2200, 60, 2400, True), w(18.52, 360, 0, 1500, True, 12), w(18.72, 2000, 55, 2300, True)]
def mark(at, sprite, z, **more): return dict(at=at, sprite=sprite, z=z, **more)
Q = [mark(.27, 'stockholm', 520, clear=500), mark(1.92, 'cathedral', 430, clear=420), mark(3.045, 'goat', 95, clear=110), mark(3.42, 'boathouse', 105, clear=60), mark(4.66, 'boat', 150, clear=60), mark(5.1, 'church', 190, clear=200),
 mark(5.93, 'mill', 420, clear=460), mark(6.75, 'lighthouse', 330, clear=60), mark(7.45, 'bridge', 1750, clear=300), mark(8.62, 'islet', 420), mark(18.985, 'mine', 2600, clear=0, height=640)]
X = [dict(at=a, car=c) for a, c in [(.48, True), (1.45, True), (2.35, False), (3.22, True), (4.45, True), (5.6, False), (6.9, True), (8.35, True), (9.6, False), (10.8, True), (11.62, False), (13.2, True), (14.7, True), (15.75, False), (17.7, True), (18.35, False)]]
T = [dict(at=a, sprite=s, speed=v, z=z) for a, s, v, z in [(.4, 'train-0', -9, 62), (5.45, 'train-0', -8, 75), (9.7, 'train-0', -7, 90), (18.3, 'train-2', -7, 80)]]
def trip(who, on, off, seat=None, frm=1, to=-1): return {**dict(who=who, on=on, off=off), **({'seat': seat} if seat is not None else {}), 'from': frm, 'to': to}
R = [trip('oldman', 0, 11, 0, -1, 1), trip('reindeer', 16, 19, 0, 1, -1), trip('office', 0, 3, 1, -1, -1), trip('father', 7, 12, 1, -1, -1), trip('miner', 13, 18, 1, -1, 1),
 trip('student', 0, 6, 2, 1, 1), trip('grandma', 9, 15, 2, -1, -1), trip('skier', 15, 19, 2, 1, 1), trip('beanie', 0, 19, 3, 1, -1),
 trip('commuter', 0, 1, None, 1, 1), trip('flyer', 0, 2, None, -1, -1), trip('traveller', 1, 4, None, 1, -1), trip('teacher', 2, 5, None, -1, 1), trip('nurse', 3, 10, None, 1, 1), trip('carpenter', 4, 7, None, 1, -1), trip('musician', 5, 8, None, -1, -1),
 trip('fisher', 6, 9, None, 1, 1), trip('doctor', 6, 11, None, -1, 1), trip('hunter', 8, 13, None, 1, 1), trip('artist', 10, 14, None, 1, -1), trip('priest', 11, 16, None, -1, 1), trip('baker', 12, 17, None, 1, -1), trip('sami', 13, 19, None, -1, 1),
 trip('soldier', 14, 19, None, 1, -1), trip('nomad', 15, 19, None, -1, 1), trip('guide', 17, 19, None, -1, -1), trip('forester', 18, 19, None, 1, -1), trip('engineer', 18, 19, None, 1, 1)]
J = dict(kind='journey', name='night-train-north', title='Night Train North: Stockholm to Kiruna',
 idea='One night train ride through the whole length of Sweden, from the lit platform of Stockholm Central to the blue morning in Kiruna, seen from a warm, dim carriage. Nothing repeats.',
 type='interior', seconds=10800, size=dict(width=1920, height=1080), seed=94,
 source='SJ night train 94, 23 December 2026: https://www.sj.se/en/traffic-information/train/94 (read 23 Dec 2026). Kiruna: the old station closed in 2013, trains use the provisional station outside the town, https://kirunalapland.se/en/travel-to-kiruna/train/',
 speed=[dict(at=0, value=15), dict(at=.5, value=21), dict(at=2, value=23), dict(at=6, value=22), dict(at=8, value=22), dict(at=10, value=23), dict(at=15, value=22), dict(at=19, value=20)],
 start=54, brake=60, stops=S, land=L, sky=K, lamps=M, water=W, landmarks=Q, crossings=X, trains=T, trips=R,
 thumbnail=dict(stop=17, offset=40), samples={'stockholm-departure': dict(stop=0, offset=18, seconds=300), 'uppsala-stop': dict(stop=2, offset=-50, seconds=165), 'forest-at-night': dict(at=13.05, seconds=90), 'northern-lights': dict(at=16.62, seconds=90), 'kiruna-arrival': dict(stop=19, offset=-90, seconds=290)})
def line(v): return json.dumps(v, ensure_ascii=False)
out = []
for k, v in J.items():
    if isinstance(v, list): out.append(f'  "{k}": [\n' + ',\n'.join('    ' + line(e) for e in v) + '\n  ]')
    elif k == 'samples': out.append(f'  "{k}": {{\n' + ',\n'.join(f'    "{a}": {line(b)}' for a, b in v.items()) + '\n  }')
    else: out.append(f'  "{k}": {line(v)}')
open(f'{HERE}/journey.json', 'w').write('{\n' + ',\n'.join(out) + '\n}\n')
