"""Writes journey.json: the timetable of ../night-train-north-outside, with a camera that flies round the train. Overwrites it when run."""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
j = json.load(open(os.path.join(HERE, '../night-train-north-outside/journey.json')))
j.update(name='night-train-north-flight', title='Night Train North, from the air', view='flight', base='night-train-north-outside', seed=911,
         idea='The night train from Stockholm to Kiruna with a camera that flies round it: behind the red tail lamps, over the forest, ahead of the headlight, for three hours without a cut or a repeat. Its mountains are cut by water and ice, and houses, bridges and the train are solid bodies.',
         detail='fine')
j.pop('camera')
r = random.Random(17)

# X ahead of the nose, Y to the left, up; then what it looks at; how long the lens is
K = ('X', 'Y', 'up', 'toX', 'toY', 'toUp', 'f')
SHOTS = {
    'chase':  (-262, -10, 11, -40, 3, 13, 1350),    # behind the tail lamps, the whole train ahead
    'chase+': (-268, 9, 12, -40, -4, 14, 1350),
    'roof':   (-222, -3, 13, 20, 2, 7, 1250),       # low over the roofs, into the beam
    'high':   (-390, -58, 60, 60, 16, 2, 1300),     # above the forest: a string of lights
    'high+':  (-380, 64, 64, 60, -16, 3, 1300),
    'wide':   (-150, -215, 72, -60, 150, 40, 1400), # far off, mountains behind
    'wide+':  (-40, 220, 76, -140, -140, 42, 1400),
    'front':  (78, -26, 8, -70, 2, 13, 1450),       # ahead, the headlight comes towards us
    'front+': (92, 24, 11, -80, -2, 14, 1450),
    'side':   (-62, -46, 9, -44, 40, 17, 1250),     # beside it, across the line at the mountains
    'side+':  (-74, 48, 10, -58, -40, 18, 1250),
    'near':   (-2, -22, 5, -62, 6, 8, 1250),        # close to the engine, along the windows
    'over':   (-170, 34, 32, 10, -8, 8, 1250),
}
def key(at, name):
    v = list(SHOTS[name])
    v[0] += 14 * (r.random() - .5); v[1] *= .92 + .16 * r.random(); v[2] *= .93 + .16 * r.random()
    return dict(at=at, **{k: round(q, 1) for k, q in zip(K, v)})

# what suits a place: the open air over lakes and under northern lights, close by in the snow
sky = j['sky']
def weather(at, n):
    a = [s for s in sky if s['at'] <= at][-1]; b = ([s for s in sky if s['at'] > at] or [a])[0]
    k = 0 if a is b else (at - a['at']) / (b['at'] - a['at'])
    return a[n] + (b[n] - a[n]) * k
def side(n): return 1 if n in ('chase+', 'high+', 'wide+', 'front+', 'side+', 'over') else -1
# from one side of the train to the other it goes over the roofs, never through them
low = ('chase', 'chase+', 'front', 'front+', 'side', 'side+', 'near')
keys, names, last, before = [], [], 'near', 'near'
for i in range(len(j['stops']) - 1):
    spots = [.10, .30, .50, .70, .90]
    for q, k in enumerate(spots):
        at = i + k
        lights, snow = weather(at, 'aurora'), weather(at, 'snow')
        pool = {'chase': 3, 'chase+': 2, 'roof': 2, 'high': 2, 'high+': 1.4, 'wide': 1.5, 'wide+': 1.2, 'front': 2, 'front+': 1.5, 'side': 1.6, 'side+': 1.2, 'near': 1.6, 'over': 1.6}
        if lights > .4: pool.update({'wide': 4, 'wide+': 3, 'front': 3, 'chase': 4, 'near': .6, 'over': .5, 'roof': 1, 'side': 3})
        if snow > .45: pool.update({'wide': .1, 'wide+': .1, 'high': .4, 'high+': .3, 'near': 3, 'front': 3, 'roof': 3})
        # it comes from the platform and goes to the next one, which are both on the right
        if q in (0, 4): pool = {n: w for n, w in pool.items() if side(n) < 0}
        for n in (last, before): pool.pop(n, None)
        if side(last) != -1 or True:
            ok = {n: w for n, w in pool.items() if not (n in low and last in low and side(n) != side(last))}
            pool = ok or {'roof': 1}
        name = r.choices(list(pool), list(pool.values()))[0]
        keys.append(key(round(at, 3), name)); names.append(f'{at:.2f} {name}'); before, last = last, name
j['flight'] = [dict(keys[0], at=0)] + keys

# at the stops: beside the platform, looking along the train a little
P = K
def stop(i, first=False, end=False):
    a = r.random() < .5
    near = dict(X=-52 + 6 * r.random(), Y=-19.5 - 3 * r.random(), up=3.6 + 1.2 * r.random(), toX=-34, toY=2, toUp=3.4, f=1250)
    far = dict(X=-30 + 6 * r.random(), Y=-18 - 3 * r.random(), up=3.2 + 1.0 * r.random(), toX=-49, toY=2, toUp=3.4, f=1250)
    p, q = (near, far) if a else (far, near)
    if first: p, q = dict(X=-150, Y=-30, up=13, toX=-60, toY=6, toUp=5, f=1200), dict(X=-34, Y=-19, up=4.0, toX=-50, toY=2, toUp=3.4, f=1250)
    if end: p, q = dict(X=-28, Y=-19, up=3.8, toX=-46, toY=2, toUp=3.4, f=1250), dict(X=-118, Y=-34, up=15, toX=-52, toY=12, toUp=7, f=1200)
    return {'from': {'at': i, **{k: round(v, 1) for k, v in p.items()}}, 'to': {'at': i, **{k: round(v, 1) for k, v in q.items()}}}
for i, s in enumerate(j['stops']):
    s.pop('camera', None)
    s['flight'] = stop(i, i == 0, i == len(j['stops']) - 1)

# lakes on both sides
flip = random.Random(3)
for w in j['water']:
    if not w.get('bridge') and w['at'] not in (3.42, 6.75) and flip.random() < .45: w['side'] = -1
for m in j['landmarks']:
    if m['sprite'] == 'mine': m.update(z=680, height=150)
    if m['sprite'] == 'stockholm': m['z'] = 470
j['thumbnail'] = {'at': 16.5}
j['samples'] = {'stockholm-departure': {'stop': 0, 'offset': 100, 'seconds': 130}, 'behind-the-train': {'at': 7.3, 'seconds': 75}, 'snowfall': {'at': 4.2, 'seconds': 45}, 'stop-in-the-night': {'stop': 13, 'offset': -45, 'seconds': 130}, 'northern-lights': {'at': 16.5, 'seconds': 80}, 'kiruna-arrival': {'stop': 19, 'offset': -70, 'seconds': 150}}
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False, indent=1)
print('; '.join(names))
