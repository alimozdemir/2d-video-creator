"""Writes journey.json: the timetable of ../night-train-north-outside, driven through the year. Overwrites it when run."""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
j = json.load(open(os.path.join(HERE, '../night-train-north-outside/journey.json')))
j.update(name='night-train-north-seasons', title='Night Train North, from the last leaves to the midnight sun', seed=523, base='night-train-north-outside',
         idea='The night train leaves Stockholm on an autumn evening, runs through rain, first snow and deep winter under northern lights, and arrives in Kiruna in the midnight sun. A year in one night, three hours without a repeat.')

K = ('at', 'cover', 'tops', 'leaf', 'hue', 'rain', 'falling', 'mist', 'load', 'grass', 'day', 'low', 'high', 'light', 'sun', 'sunX')
STRAW, BROWN, GREEN, LUSH = [.62, .52, .28], [.46, .39, .27], [.41, .43, .25], [.36, .45, .24]
# the sky after sunset; the grey of rain; the light nights of spring; the sun at midnight
DUSK, EMBER = ([.93, .47, .30], [.20, .22, .42], [.80, .62, .60]), ([.55, .29, .32], [.09, .11, .25], [.62, .55, .66])
DARK = ([.17, .20, .34], [.04, .06, .15], [.86, .92, 1.03])
PALE, ROSE, GOLD = ([.80, .62, .66], [.22, .29, .52], [.88, .84, .92]), ([1.0, .64, .50], [.36, .40, .64], [1.02, .84, .76]), ([1.0, .72, .40], [.50, .54, .72], [1.14, .90, .66])
j['seasons'] = [dict(zip(K, v)) for v in [
    # at cover tops leaf hue rain fall mist load grass  day  light     sun  x
    (0,    0,   0,    .95, .55, 0,   .35, .0,  0,   STRAW, .95, *DUSK,  -6,  1420),
    (.5,   0,   0,    .95, .55, 0,   .5,  .35, 0,   STRAW, .90, *DUSK,  -30, 1440),
    (1.1,  0,   0,    .9,  .60, 0,   .6,  .8,  0,   STRAW, .72, *EMBER, -60, 1460),
    (1.8,  0,   0,    .85, .62, 0,   .6,  1,   0,   STRAW, .42, *EMBER, -80, 1480),
    (2.5,  0,   0,    .8,  .64, .0,  .7,  .7,  0,   STRAW, .12, *EMBER, -90, 1500),
    (3.2,  0,   .05,  .65, .68, .75, .7,  .3,  0,   BROWN, .0,  *DARK,  -90, 1500),
    (4.0,  0,   .15,  .45, .72, 1,   .8,  .2,  0,   BROWN, .0,  *DARK,  -90, 1500),
    (4.5,  .05, .35,  .28, .74, .45, .5,  .4,  0,   BROWN, .0,  *DARK,  -90, 1500),
    (5.0,  .22, .6,   .12, .74, .0,  .25, .5,  .1,  BROWN, .0,  *DARK,  -90, 1500),
    (5.6,  .55, .85,  .04, .74, 0,   .05, .2,  .4,  BROWN, 0,   *DARK,  -90, 1500),
    (6.2,  .9,  1,    0,   .74, 0,   0,   0,   .8,  BROWN, 0,   *DARK,  -90, 1500),
    (6.7,  1,   1,    0,   .74, 0,   0,   0,   1,   BROWN, 0,   *DARK,  -90, 1500),
    (13.9, 1,   1,    0,   0,   0,   0,   0,   1,   BROWN, 0,   *DARK,  -60, 1480),
    (14.5, .97, 1,    0,   0,   0,   0,   0,   1,   BROWN, .22, *PALE,  -60, 1480),
    (15.0, .84, 1,    0,   0,   0,   0,   .3,  .8,  BROWN, .55, *PALE,  -40, 1485),
    (15.6, .62, .95,  .06, 0,   0,   0,   .6,  .45, BROWN, .78, *PALE,  0, 1490),
    (16.2, .36, .88,  .25, .02, .25, 0,   .5,  .15, GREEN, .9,  *ROSE,  60, 1500),
    (16.8, .16, .80,  .6,  .04, .55, 0,   .4,  0,   GREEN, .95, *ROSE,  130,  1510),
    (17.4, .06, .72,  .85, .06, .0,  0,   .8,  0,   LUSH,  1,   *ROSE,  215,  1525),
    (18.2, .03, .68,  1,   .08, 0,   0,   .35, 0,   LUSH,  1,   *GOLD,  330,  1545),
    (19,   .02, .66,  1,   .08, 0,   0,   .1,  0,   LUSH,  1,   *GOLD,  365, 1560)]]

S = ('at', 'clouds', 'snow', 'sight', 'aurora', 'dawn')
j['sky'] = [dict(zip(S, v)) for v in [
    (0, .35, 0, 2600, 0, 0), (.6, .30, 0, 2800, 0, 0), (1.4, .22, 0, 3000, 0, 0), (2.2, .25, 0, 3000, 0, 0), (2.9, .6, 0, 1800, 0, 0), (3.4, .9, 0, 1100, 0, 0), (4.1, .92, 0, 950, 0, 0), (4.6, .7, 0, 1500, 0, 0),
    (4.95, .5, .10, 1700, 0, 0), (5.5, .7, .55, 1000, 0, 0), (6.0, .75, .75, 800, 0, 0), (6.6, .3, .1, 2600, .05, 0), (7.1, .06, 0, 4200, .6, 0), (7.7, .05, 0, 4200, .8, 0), (8.3, .12, 0, 3600, .3, 0), (8.9, .4, .15, 2400, 0, 0),
    (9.6, .8, .9, 640, 0, 0), (10.2, .7, .6, 900, 0, 0), (10.8, .25, 0, 3000, .1, 0), (11.4, .06, 0, 4000, .7, 0), (12.0, .04, 0, 4400, 1, 0), (12.7, .08, 0, 4200, .8, 0), (13.3, .15, 0, 3800, .5, 0), (13.9, .2, 0, 3600, .25, 0),
    (14.5, .3, 0, 3400, .06, 0), (15.0, .35, 0, 3200, 0, 0), (15.8, .5, 0, 2600, 0, 0), (16.5, .72, 0, 2000, 0, 0), (16.9, .6, 0, 2200, 0, 0), (17.4, .35, 0, 3400, 0, 0), (18.2, .25, 0, 4400, 0, 0), (19, .3, 0, 4400, 0, 0)]]
# lakes freeze in November and open again in May
for w in j['water']:
    w['frozen'] = 6.5 < w['at'] < 15.2 and not (6.5 < w['at'] < 8.2)
# more broad-leaved trees, so that autumn and spring can be seen
for l in j['land']:
    if 'birch' in l['trees']:
        l['trees']['birch'] = round(l['trees']['birch'] * (2.6 if l['at'] < 5 or l['at'] > 15.5 else 1.3), 2)
    elif l['at'] > 15: l['trees']['birch'] = 3
# it is lighter at the end: the lamps go out one after the other
for l in j['lamps']:
    if l['at'] > 16: l['table'] = round(l['table'] * .8, 2)
r = random.Random(11)
for c in j['camera']:
    c['far'] = round(c['far'] * (.86 + .22 * r.random()), 1); c['lead'] = round(c['lead'] + r.uniform(-8, 8))
for i, s in enumerate(j['stops']):
    c = s['camera']
    if 0 < i < 19: c['from'], c['to'] = c['to'], c['from']
j['thumbnail'] = {'at': 18.3}
j['samples'] = {'autumn-evening': {'stop': 0, 'offset': 205, 'seconds': 75}, 'mist-and-leaves': {'at': 1.45, 'seconds': 45}, 'first-snow': {'at': 5.2, 'seconds': 60}, 'winter-lights': {'at': 11.9, 'seconds': 45}, 'thaw': {'at': 15.75, 'seconds': 45}, 'midnight-sun': {'at': 18.25, 'seconds': 60}, 'kiruna-arrival': {'stop': 19, 'offset': -45, 'seconds': 120}}
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False, indent=1)
