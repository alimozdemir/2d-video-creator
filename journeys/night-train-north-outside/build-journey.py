"""Writes journey.json: the timetable of ../night-train-north, seen from outside. Overwrites it when run."""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
j = json.load(open(os.path.join(HERE, '../night-train-north/journey.json')))
j.update(name='night-train-north-outside', title='Night Train North, seen from the snow', type='exterior', view='outside', seed=127,
         idea='The night train from Stockholm to Kiruna, seen from outside: lit windows under mountains, snow and northern lights, for three hours without a repeat.',
         consist=['seats', 'seats', 'bistro', 'sleep', 'sleep', 'sleep', 'luggage'])

names = ['station-stockholm', 'station-e', 'station-b', 'station-a', 'station-c', 'station-g', 'station-b', 'station-d', 'station-f', 'station-a', 'station-g', 'station-e', 'station-f', 'station-c', 'station-d', 'station-b', 'station-e', 'station-f', 'station-a', 'station-kiruna']
r = random.Random(5)
for i, s in enumerate(j['stops']):
    s['station'] = names[i]
    s['stationAt'] = [44, 24, 34, 34, 26, 27, 32, 27, 26, 30, 34, 23, 24, 25, 24, 32, 22, 22, 32, 27][i]
    # the camera sees no tunnel: Arlanda is shown as a halt in the open
    s.pop('underground', None); s.pop('others', None); s.pop('train', None)
    a = r.choice([(9, -7), (-8, 8), (5, -9), (-5, 6)])
    s['camera'] = dict(far=round(31 + 5 * r.random(), 1), eye=round(5.4 + 1.6 * r.random(), 2), horizon=round(640 + 45 * r.random()), **{'from': a[0], 'to': a[1]})
j['stops'][0]['camera'] = {'far': 36, 'eye': 6.2, 'horizon': 665, 'from': -40, 'to': 18}
j['stops'][19]['camera'] = {'far': 36, 'eye': 6.4, 'horizon': 680, 'from': 14, 'to': -22}

# mountains come into sight early and grow northwards
hill = [(0, {'wood': 1}, .35), (1.3, {'wood': 2, 'fell': 1}, .45), (2.6, {'wood': 1, 'fell': 2}, .55), (4.3, {'fell': 3, 'peak': 1}, .65), (5.4, {'fell': 1, 'peak': 1}, .8), (7.4, {'peak': 3, 'fell': 1}, 1), (8.5, {'peak': 3, 'fell': 1}, 1.05), (9.4, {'fell': 2, 'peak': 1}, .7), (11, {'fell': 3, 'wood': 1}, .55), (12.4, {'fell': 1, 'peak': 1}, .75), (13.6, {'fell': 2, 'peak': 2}, .8), (15.3, {'fell': 2, 'peak': 1}, .7), (16.4, {'peak': 2, 'fell': 1}, .95), (17.6, {'peak': 3}, 1.1), (19, {'peak': 4, 'fell': 1}, 1.2)]
for l in j['land']:
    at = min(range(len(hill)), key=lambda k: abs(hill[k][0] - l['at']))
    l['hills'], l['height'] = hill[at][1], hill[at][2]
    l['shrubs'] = round(l['shrubs'] * 1.5, 2)
    l['edge'] = round(l['edge'] * 0.9)

# the seats stay warm all night, only a little dimmer
for l in j['lamps']:
    l['table'] = round(.62 + .38 * l['table'], 2)

K = ('at', 'clouds', 'snow', 'sight', 'aurora', 'dawn')
j['sky'] = [dict(zip(K, v)) for v in [
    (0, .55, .35, 1500, 0, 0), (.6, .5, .25, 1700, 0, 0), (1.2, .3, 0, 2800, 0, 0), (2.3, .15, 0, 3600, 0, 0), (3.1, .3, .05, 2600, 0, 0), (3.7, .75, .6, 900, 0, 0), (4.3, .85, .85, 620, 0, 0),
    (4.9, .55, .3, 1500, 0, 0), (5.4, .15, 0, 3400, 0, 0), (6.3, .08, 0, 3900, .12, 0), (7.0, .05, 0, 4200, .55, 0), (7.6, .05, 0, 4200, .75, 0), (8.2, .15, 0, 3600, .2, 0), (8.9, .4, .1, 2400, 0, 0),
    (9.6, .75, .55, 950, 0, 0), (10.2, .7, .5, 1000, 0, 0), (10.8, .25, 0, 3000, 0, 0), (11.4, .06, 0, 4000, .5, 0), (12.0, .05, 0, 4200, .85, 0), (12.6, .2, 0, 3200, .35, 0), (13.2, .75, .75, 750, 0, 0), (13.8, .5, .3, 1500, .05, 0),
    (14.4, .12, 0, 3800, .5, 0), (15.1, .05, 0, 4200, .9, 0), (15.7, .12, 0, 3800, .4, 0), (16.2, .05, 0, 4400, .8, 0), (16.7, .03, 0, 4600, 1, 0), (17.4, .08, 0, 4400, .8, .04), (18.1, .12, 0, 4200, .4, .25), (18.6, .22, 0, 4000, .1, .62), (19, .3, .12, 3600, 0, 1)]]

# the ride: along the engine, along the windows, far back when the sky is worth it
C = ('at', 'far', 'eye', 'horizon', 'lead')
j['camera'] = [dict(zip(C, v)) for v in [
    (0, 40, 7, 560, 20), (.25, 58, 9, 600, 22), (.6, 46, 7.5, 560, 26), (1.3, 62, 9, 590, 12), (1.7, 44, 7.2, 560, -20), (2.25, 78, 11, 640, 4), (2.72, 88, 9, 600, 10), (3.25, 50, 8, 570, 24), (3.6, 66, 10, 610, -10),
    (4.3, 40, 7, 545, 20), (4.66, 60, 9, 590, -30), (5.3, 84, 12, 650, 0), (5.86, 92, 8, 600, 8), (6.34, 90, 9, 640, 6), (6.75, 72, 10, 680, 22), (7.3, 100, 13, 740, -8), (7.6, 96, 12, 730, 10), (8.12, 94, 9, 620, 4),
    (8.62, 52, 8, 575, -36), (9.4, 44, 7.2, 555, 22), (9.9, 86, 8, 600, 8), (10.4, 46, 7.5, 560, -14), (10.9, 74, 10, 620, 24), (11.5, 92, 12, 720, 0), (12.0, 104, 13, 750, -14), (12.5, 58, 9, 600, 20), (13.05, 48, 8, 570, 22),
    (13.45, 42, 7, 550, -24), (13.88, 84, 9, 610, 6), (14.5, 76, 11, 680, 20), (15.1, 102, 13, 750, 0), (15.5, 60, 9, 630, -30), (16.12, 84, 11, 710, 18), (16.62, 106, 14, 765, 2), (17.3, 90, 10, 700, 10), (17.62, 70, 10, 680, -16),
    (18.22, 96, 13, 700, 12), (18.52, 88, 9, 620, 6), (18.75, 64, 9, 610, 22), (19, 44, 7.5, 580, 8)]]

# more sky than snow
for c in j['camera']:
    c['horizon'] = round(c['horizon'] + max(0, 700 - c['horizon']) * .55)

for m in j['landmarks']:
    m.pop('flip', None)
j['landmarks'] = [m for m in j['landmarks'] if m['sprite'] in ('stockholm', 'cathedral', 'church', 'lighthouse', 'boathouse', 'mine')] + [{'at': 8.45, 'sprite': 'church', 'z': 150, 'clear': 130}, {'at': 14.7, 'sprite': 'church', 'z': 170, 'clear': 150}]
for m in j['landmarks']:
    if m['sprite'] == 'boathouse': m['z'] = 78
    if m['sprite'] == 'lighthouse': m['z'] = 190
    if m['sprite'] == 'mine': m.update(at=18.93, z=2100, height=420)
    if m['sprite'] == 'stockholm': m['z'] = 430
# only where there are two tracks
j['trains'] = [{'at': .35, 'sprite': 'coach-seats', 'speed': -13, 'z': 4.6}, {'at': 1.55, 'sprite': 'coach-seats', 'speed': -17, 'z': 4.6}, {'at': 2.45, 'sprite': 'coach-seats', 'speed': -18, 'z': 4.6}]

# who gets on and off: more in the towns; at the end everybody
on = [16, 2, 4, 4, 2, 2, 4, 2, 2, 3, 4, 2, 2, 2, 2, 4, 1, 2, 3, 0]
trips, free, n = [], {(c, w): 0 for c in (0, 1) for w in range(10)}, 0
last = len(on) - 1
for i, k in enumerate(on):
    for q in range(k):
        beds = r.random() < (.30 if i < 12 else .1)
        if beds:
            c, w = r.choice([3, 4, 5]), r.randrange(9)
        else:
            c = r.choice([0, 1])
            open_ = [s for s in free if free[s] <= i and s[0] == c] or [s for s in free if free[s] <= i]
            c, w = r.choice(open_)
        off = last if r.random() < (.22 if i < 14 else .7) else min(last, i + 1 + r.randrange(1, 7))
        if not beds: free[(c, w)] = off + 1
        trips.append({'who': f'p{n % 11}', 'on': i, 'off': off, 'coach': c, 'window': w}); n += 1
# somebody gets off everywhere
for i in range(1, last):
    if not any(t['off'] == i for t in trips):
        c = [t for t in trips if t['on'] < i < t['off'] and sum(u['off'] == t['off'] for u in trips) > 1]
        r.choice(c)['off'] = i
j['trips'] = trips
j['thumbnail'] = {'at': 16.62}
j['samples'] = {'stockholm-departure': {'stop': 0, 'offset': 110, 'seconds': 190}, 'mountains': {'at': 7.35, 'seconds': 60}, 'snowfall': {'at': 4.2, 'seconds': 45}, 'stop-in-the-night': {'stop': 13, 'offset': -40, 'seconds': 130}, 'northern-lights': {'at': 16.5, 'seconds': 75}, 'kiruna-arrival': {'stop': 19, 'offset': -60, 'seconds': 150}}
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False, indent=1)
print(len(trips), 'trips;', [sum(t['off'] == i for t in trips) for i in range(20)])
