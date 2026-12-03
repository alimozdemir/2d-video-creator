/**
 * What a scenario is: the idea of a scene in plain words and choices, without coordinates.
 * An LLM (or a person) writes it as JSON, `compose.ts` turns it into a scene.
 * The descriptions below are part of the prompt, so write them for the LLM.
 */
import { z } from 'zod';
import { breedNames } from '../assets/animals/breeds.ts';
import { horseCoats } from '../assets/animals/horse.ts';
import { peopleNames, peopleStyles } from '../styles/people.ts';
import { themeNames, themes } from '../styles/themes.ts';
import { filterNames, filters } from '../styles/filters/index.ts';

export const coats = ['red', 'blue', 'yellow', 'green', 'purple', 'beige'] as const;
export const accents = ['red', 'yellow', 'green', 'blue', 'purple', 'cream'] as const;
export const walls = ['red', 'orange', 'green', 'cream', 'rose', 'mustard', 'slate', 'granite'] as const;

const side = z.enum(['left', 'center', 'right']).describe('Which part of the picture. Center is taken when there is a tree, a goat, a well or a choir.');

export const Look = z.object({
  age: z.enum(['child', 'adult']),
  coat: z.enum(coats),
  accent: z.enum(accents).describe('Hat, scarf and mittens. Must differ from the coat.'),
  hat: z.enum(['bobble', 'beanie', 'fur', 'hood', 'none']).describe('Skaters wear bobble, beanie or none; children on skates always get a helmet.'),
  hair: z.enum(['short', 'long', 'braid']),
  hairColor: z.enum(['dark', 'blond', 'auburn']),
  beard: z.boolean().describe('Only for adults with short hair.'),
});

const Dog = z.object({
  breed: z.enum(breedNames).describe('retriever, husky and standardPoodle (a big poodle) are large, poodle is medium, terrier and dachshund are small and trot with quick steps.'),
  color: z.enum(['usual', 'second', 'third']).describe('retriever: golden, black, brown. husky: grey, red, white. dachshund: brown and tan, black and tan, red. terrier: white with brown, white with black, reddish. poodle and standardPoodle: apricot, black, white.'),
  jacket: z.boolean().describe('A winter coat for the dog. Suits dachshund, terrier and both poodles.'),
  accent: z.enum(accents).describe('Collar, leash and jacket.'),
});
export type Dog = z.infer<typeof Dog>;

const Carriage = z.object({
  doing: z.enum(['driving', 'waiting']).describe('driving: crosses the square once per loop on its own lane behind the groups, in view for about half of the time. waiting: stands in the back row and needs as much room as two stalls.'),
  side: side.describe('Where it waits. Ignored when it drives.'),
  direction: z.enum(['left', 'right']).describe('Which way it drives. A waiting carriage always faces right.'),
  horses: z.enum(['one', 'two']),
  horse: z.enum(horseCoats),
  color: z.enum(coats).describe('Paint of the carriage. In the 1900s theme red becomes black lacquer.'),
  driver: Look.describe('An adult.'),
  guests: z.array(Look).describe('0 to 2 people under a blanket. Usually none while it waits.'),
});

const Building = z.object({
  form: z.enum(['stepped', 'bell', 'triangle', 'mansard', 'block', 'tall-block', 'clock-tower'])
    .describe('stepped, bell and triangle are narrow old-town gable houses, mansard is one with a steep roof. block, tall-block and clock-tower are wide city buildings with a shopping arcade.'),
  wall: z.enum(walls).describe('granite only for city buildings.'),
  windows: z.enum(['dark', 'some', 'bright']).describe('How many windows are lit.'),
});

const Stall = z.object({
  goods: z.enum(['glogg', 'cookies', 'crafts', 'candles', 'sausage', 'candy']).describe('What is sold. glogg and sausage steam, candles flicker.'),
  sign: z.string().describe('1 to 11 capital letters (A-Z, Å, Ä, Ö), no spaces. Must fit the goods.'),
  side,
  vendor: Look,
  customers: z.array(Look).describe('0 to 3 people at the counter, seen from behind.'),
});

const Prop = z.object({
  kind: z.enum(['street-lamp', 'globe-lamp', 'light-tree', 'small-christmas-tree', 'tree-sale', 'stone-well', 'straw-goat', 'bench'])
    .describe('light-tree is a bare tree full of lights. tree-sale is a rack of cut spruces.'),
  side,
  row: z.enum(['back', 'middle']).describe('back is level with the stalls, middle is open ground in front of them. Lamps, light trees and tree sales belong in the back.'),
});

const Group = z.object({
  doing: z.enum(['drinking', 'chatting', 'playing', 'watching', 'choir', 'with-dog', 'elder'])
    .describe('drinking: 2 adults with hot cups at a barrel table. chatting: 2 people face each other. playing: 1 or 2 children build a snowman. watching: 1 to 3 people seen from behind, looking at what is in the middle. choir: a Lucia choir of 7 that always stands in the center; members is empty; at most one. with-dog: 1 person who takes a rest with a dog on a leash beside them; needs dog. elder: 1 old gentleman in a long overcoat and a hat of his era who stands with a walking stick and smokes a pipe; middle row only; hat is ignored, blond hair turns silver, other hair grey.'),
  side,
  row: z.enum(['middle', 'front']).describe('front is closest to the viewer and only for watching and with-dog.'),
  members: z.array(Look),
  dog: Dog.nullable().default(null).describe('A dog that sits beside a watching or chatting group, or the dog of with-dog. null for none.'),
});

const Walker = z.object({
  direction: z.enum(['left', 'right']).describe('Which way they walk.'),
  near: z.boolean().describe('true: passes close to the viewer. false: passes between the stalls and the groups.'),
  members: z.array(Look.extend({ carries: z.enum(['nothing', 'bag', 'present', 'lantern']) })).describe('1 to 3 people who walk together.'),
  dog: Dog.nullable().default(null).describe('A dog on a leash. The last member holds it and must carry nothing. null for none.'),
});

const Skater = z.object({
  look: Look,
  style: z.enum(['relaxed', 'hands-behind-back', 'arms-out', 'with-partner', 'pirouettes'])
    .describe('with-partner: holds hands with the NEXT skater in the list, who must also be with-partner. pirouettes: at most one person, an adult, who stops to spin in front of the tree.'),
});

export const Scenario = z.object({
  name: z.string().describe('Short file name in lowercase with hyphens, for example quiet-late-market.'),
  title: z.string().describe('A title for the video, up to 70 characters.'),
  idea: z.string().describe('One or two sentences: what is happening here tonight and what makes this scene different from others.'),
  framing: z.enum(['wide', 'medium', 'close']).describe('wide shows whole houses and a large square. medium shows the stalls and people larger. close is intimate, with few things. Use wide when the center is an ice rink.'),
  theme: z.enum(themeNames).describe(`What people, stalls, lamps and buildings look like. Use pastel unless the request names an era. ${themeNames.map((n) => `${n}: ${themes[n].about}`).join(' ')}`),
  filter: z.enum(filterNames).describe(`Colors and film effects over the finished picture, chosen apart from the theme. Use none unless the request names a kind of film or print, or a mood that one of these fits. ${filterNames.map((n) => `${n}: ${filters[n].about}`).join(' ')}`),
  people: z.enum(peopleNames).default('painted').describe(`How people are drawn. Use painted unless the request asks for storybook or toy-like figures. ${peopleNames.map((n) => `${n}: ${peopleStyles[n].about}`).join(' ')}`),
  setting: z.object({
    background: z.enum(['street', 'park']).describe('street: the buildings listed below. park: lit trees and lamps with distant roofs, buildings is ignored and may be empty.'),
    ground: z.enum(['cobbles', 'snow']).describe('cobbles with snow drifts, or a snowy square. An ice rink always lies on snow.'),
    hour: z.enum(['dusk', 'evening', 'late-night']),
    weather: z.enum(['clear', 'light-snow', 'heavy-snow']).describe('clear shows stars. The others hide them behind clouds.'),
    fog: z.enum(['none', 'thin', 'thick']),
    stringLights: z.boolean().describe('Lights hung across old-town houses.'),
  }),
  buildings: z.array(Building).describe('4 to 10 buildings from left to right. They repeat if the street needs more. Neighbors need different wall colors.'),
  center: z.enum(['large-christmas-tree', 'christmas-tree', 'light-tree', 'straw-goat', 'stone-well', 'ice-rink', 'open'])
    .describe('The main thing in the middle of the square. straw-goat is a giant one. ice-rink brings its own railing, gates, skate hut, chocolate hut and a tree on a podium; stalls, props and groups other than watching are not used with it.'),
  stalls: z.array(Stall),
  props: z.array(Prop),
  groups: z.array(Group),
  walkers: z.array(Walker),
  carriage: Carriage.nullable().default(null).describe('A horse-drawn carriage, at most one, when the idea calls for it. With an ice rink it must be driving. null for none.'),
  skaters: z.array(Skater).describe('Only with an ice rink: 6 to 15 people who skate all the time.'),
  visitors: z.array(Look).describe('Only with an ice rink: 3 to 6 people who come, skate and leave during the loop.'),
  wishes: z.array(z.string()).describe('Things the idea would need that this vocabulary does not have, one short phrase each. Empty if nothing is missing.'),
});

export type Scenario = z.infer<typeof Scenario>;
export type Look = z.infer<typeof Look>;

/** How much fits at each framing. Also told to the LLM. */
export const limits = {
  wide: { width: 3100, stalls: 6, props: 8, groups: 7, walkers: 8 },
  medium: { width: 2300, stalls: 4, props: 5, groups: 5, walkers: 6 },
  close: { width: 1700, stalls: 2, props: 3, groups: 3, walkers: 4 },
} as const;
