"""Writes journey.json: the ride of ../night-train-north-outside with the same stops and most of its camera, in the land with depth of
../night-train-north-flight, with what only this ride has: a snowy start, early northern lights, life beside the line, stories in the windows,
the Arctic Circle, and a card at every stop. Overwrites it when run."""
import json, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
j = json.load(open(os.path.join(HERE, '../night-train-north-outside/journey.json')))
j.update(name='night-train-north-outside-real', title='Night Train North, seen from the snow, realistic', view='flight', base='night-train-north-flight', detail='fine', cards=True, flakes=26000,
         idea='The night train from Stockholm to Kiruna, seen from outside: the camera runs along beside it and looks across the line at real mountains, snow and northern lights, for three hours without a repeat.')
for m in j['landmarks']:
    if m['sprite'] == 'mine': m.update(z=680, height=150)
    if m['sprite'] == 'stockholm': m['z'] = 470

# ---- the first hour: thick snow over Stockholm, then it clears and the first faint green stands over the woods
K = ('at', 'clouds', 'snow', 'sight', 'aurora', 'dawn')
early = [(0, 1, .95, 900, 0, 0), (.45, 1, .9, 950, 0, 0), (.95, .70, .45, 1600, 0, 0), (1.35, .22, .06, 3000, .08, 0), (1.75, .10, 0, 3600, .22, 0), (2.15, .06, 0, 3900, .36, 0), (2.55, .08, 0, 3900, .34, 0), (2.9, .20, 0, 3200, .16, 0), (3.3, .45, .15, 2000, 0, 0)]
j['sky'] = [dict(zip(K, v)) for v in early] + [s for s in j['sky'] if s['at'] >= 3.7]

# ---- the Arctic Circle: the driver slows down, the lamps are turned low, and everybody comes to the windows
CIRCLE = 16.565
j['circle'] = dict(at=CIRCLE, sign=-10, row=330, card=['Arctic Circle', '66° 33′ N'])
j['speed'] = [s for s in j['speed'] if s['at'] < 16.3] + [{'at': 16.30, 'value': 20}, {'at': 16.44, 'value': 4.6}, {'at': 16.70, 'value': 4.6}, {'at': 16.82, 'value': 15}, {'at': 17.1, 'value': 20}, {'at': 19, 'value': 20}]
lamp = lambda at, table: dict(at=at, table=table, wall=.16, candle=.85)
j['lamps'] = [l for l in j['lamps'] if l['at'] < 16.2] + [lamp(16.25, .74), lamp(16.44, .30), lamp(16.70, .30), lamp(16.92, .76)] + [l for l in j['lamps'] if l['at'] > 17]
# rapids keep the river open just beyond the circle, so the lights stand in it twice
for w in j['water']:
    if w['at'] == 16.62: w.update(at=16.66, length=290, near=34, far=430, frozen=False)

# ---- life beside the line, one every few minutes. `when`: the stop before it and how much of the way to the next has gone, in time.
# The driver slows down for reindeer and for people with a lantern, so there is time to see them
LEG = {2: 549, 3: 591, 5: 591, 7: 317, 8: 528, 10: 475, 11: 528, 12: 243, 13: 676, 14: 317, 15: 560, 17: 443, 18: 686}
PACE = dict(home=15, greets=9.5, herd=6)
def home(when, Y, house, greets=False): return dict(when=when, kind='home', Y=Y, house=house, **({'greets': True} if greets else {}))
def herd(when, Y, many): return dict(when=when, kind='herd', Y=Y, many=many)
life = [home(2.338, 38, 1), home(3.604, 36, 0, True), home(5.62, 40, 2), home(7.266, 38, 1), home(8.759, 36, 0, True), herd(10.416, -17, 7), home(11.137, 38, 2), herd(11.691, -18, 9),
        home(12.437, 36, 0, True), herd(13.312, -18, 6), home(13.676, 38, 1), home(14.374, 37, 2, True), herd(15.595, -18, 10), herd(17.225, -17, 8), home(17.746, 37, 0), herd(18.401, -18, 9)]
def pace(at):
    k = j['speed']
    for p, q in zip(k, k[1:]):
        if p['at'] <= at <= q['at']: return p['value'] + (q['value'] - p['value']) * (at - p['at']) / (q['at'] - p['at'])
    return k[-1]['value']
slow = []
for l in life:
    s, v, hold = LEG[int(l['when'])], PACE['greets' if l.get('greets') else l['kind']], 9 if l['kind'] == 'herd' or l.get('greets') else 4
    slow += [dict(at=l['when'] + e * d / s, value=v if d == hold else pace(l['when'] + e * d / s)) for e, d in ((-1, hold + 34), (-1, hold), (1, hold), (1, hold + 34))]
j['speed'] = sorted(j['speed'] + slow, key=lambda k: k['at'])
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False)
# when turned into places, by the engine's own timetable
ask = "import { readFileSync } from 'node:fs'; import { timeline } from './engine/journey/timeline.ts'; const l = timeline(JSON.parse(readFileSync(process.argv[1], 'utf8'))); console.log(JSON.stringify(JSON.parse(process.argv[2]).map((w) => { const k = Math.floor(w), a = l.stops[k].depart, b = l.stops[k + 1].arrive; return +l.place(l.way(a + (w - k) * (b - a))).toFixed(4); })));"
places = json.loads(subprocess.run(['node', '--input-type=module', '-e', ask, os.path.join(HERE, 'journey.json'), json.dumps([l['when'] for l in life])], cwd=os.path.join(HERE, '../..'), capture_output=True, text=True, check=True).stdout)
for l, at in zip(life, places): del l['when']; l['at'] = at
j['life'] = life

# ---- what can be seen in the windows. The reader takes the place of the passenger who had that window the whole way
j['trips'] = [t for t in j['trips'] if not (t['coach'] == 1 and t['window'] == 4)]
j['stories'] = [dict(kind='child', coach=3, window=5, awake=[[0, 4.55], [16.36, 16.95], [17.95, 19]]), dict(kind='reader', coach=1, window=4), dict(kind='diners', coach=2, table=12.38, to=5.6), dict(kind='rounds', night=[6.5, 17.5]), {'kind': 'gather', 'from': 16.33, 'to': 16.72}]

# ---- the camera: higher and nearer where something lives by the line, close to the windows where a story is told
C = ('at', 'far', 'eye', 'horizon', 'lead')
def seen(l):
    """Over the roof of the train to what stands behind it; low, with the train behind them, where reindeer stand on this side."""
    if l['Y'] < 0: return (l['at'], 52, 6.4, 652, 6)
    return (l['at'], 44, 13.4, 606, 4)
# at the height of the windows, close to them
def close(at, lead): return (at, 26, 2.7, 768, lead)
own = [close(.78, -6), close(1.03, -14), close(2.72, -39), close(2.86, -40), close(4.12, -59), close(4.42, -63),
       (16.40, 47, 8.0, 720, 10), (16.52, 45, 7.6, 730, 2), (16.572, 45, 7.6, 730, -6), (16.61, 46, 8.2, 735, -42), (16.67, 66, 10.5, 745, -30), (16.95, 100, 14, 760, 0)] + [seen(l) for l in life]
near = lambda at: any(abs(at - o[0]) < .13 for o in own) or 4 < at < 4.5
j['camera'] = sorted([c for c in j['camera'] if not near(c['at'])] + [dict(zip(C, o)) for o in own], key=lambda c: c['at'])

j['thumbnail'] = {'at': CIRCLE, 'offset': -2}
j['samples'].update({'arctic-circle': {'at': CIRCLE, 'offset': -30, 'seconds': 75}})
j['upload'] = dict(
    title='Night Train to the Arctic | Snow & Northern Lights | 3 Hours',
    lines=['Watch the night train travel from snowy Stockholm to Kiruna, far above the Arctic Circle: lit windows, sleeping forests, mountains and northern lights. One ride from beginning to end, for sleeping, studying, reading or simply watching.',
           'Look closely: somebody reads all night, a child waves from the sleeping car, and lanterns are held up to the train. Which ones did you find?'],
    chapters=[dict(at=1.45, name='The first northern lights'), dict(at=4.2, name='Snowfall in the forest'), dict(at=7.4, name='Mountains under the northern lights'), dict(at=life[7]['at'], name='Reindeer at the edge of the forest'), dict(at=CIRCLE, name='Crossing the Arctic Circle'), dict(at=life[15]['at'], name='First light over Lapland')],
    note='The scene is animated by us, not filmed, and follows the timetable of the real night train; the ride is shortened. An AI image tool helped to paint the surface of the snow.',
    tags=['night train', 'northern lights', 'train ambience', 'snow ambience', 'sleep ambience', 'study ambience', 'Arctic Circle', 'Lapland', 'Sweden', 'cozy winter', 'slow tv', 'Kiruna'])
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False, indent=1)
print(j['name'], len(j['camera']), 'places of the camera,', len(j['life']), 'places with life')
