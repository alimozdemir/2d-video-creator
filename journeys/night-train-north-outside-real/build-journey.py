"""Writes journey.json: the ride of ../night-train-north-outside with the same stops, camera and weather, in the land with depth of ../night-train-north-flight. Overwrites it when run."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
j = json.load(open(os.path.join(HERE, '../night-train-north-outside/journey.json')))
j.update(name='night-train-north-outside-real', title='Night Train North, seen from the snow, realistic', view='flight', base='night-train-north-flight', detail='fine',
         idea='The night train from Stockholm to Kiruna, seen from outside: the camera runs along beside it and looks across the line at real mountains, snow and northern lights, for three hours without a repeat.')
for m in j['landmarks']:
    if m['sprite'] == 'mine': m.update(z=680, height=150)
    if m['sprite'] == 'stockholm': m['z'] = 470
json.dump(j, open(os.path.join(HERE, 'journey.json'), 'w'), ensure_ascii=False, indent=1)
print(j['name'], len(j['camera']), 'places of the camera')
