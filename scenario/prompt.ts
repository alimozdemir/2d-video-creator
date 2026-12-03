/** The instructions an LLM gets. They follow from the schema, so a new choice there is known here at once. */
import { z } from 'zod';
import { limits, Scenario } from './schema.ts';

/** JSON Schema of a scenario, without the `$schema` line, which the claude command does not accept. */
export function scenarioSchema(): Record<string, unknown> {
  const { $schema: _, ...schema } = z.toJSONSchema(Scenario) as Record<string, unknown>;
  return schema;
}

export const instructions = `You design scenes for long, calm ambience videos: cozy winter evenings in a Swedish city, drawn in a warm, flat storybook style. Each scene is a seamless 60-second loop that people leave on for hours while they read, work or fall asleep.

You write a scenario: what the place is, what the weather is like, and who is there doing what. You never give coordinates. A composer places everything.

What makes a good scenario
- One clear idea that you could say in a sentence, with every choice serving it. A quiet late-night square has few people, dark windows and thick snow. A busy opening night has many groups, bright windows and music.
- Every person has a reason to be there. Walkers are going home with a bag, coming with a lantern, or strolling together. Nothing moves only to fill space.
- Small stories: a child who waves at a straw goat, two friends who share hot drinks, a parent and child who hurry past with a present.
- Calm. Leave empty ground so the eye can rest. Few and well chosen beats many. Only use the maximum when the idea is a crowd.
- Balance left, center and right, and mix adults and children.
- People look different from each other. Vary coats, hats and hair. Neighbors in a group never wear the same coat. The accent color always differs from the coat, and contrasts with it.
- Dogs and a carriage make a place feel lived in, but they are guests: at most two or three dogs in a wide scene, one in a close one, and a carriage only where it has a reason to be, such as a ride round the square or a wait for guests. Most scenes have neither.
- Buildings: vary forms and colors, and let the lit windows follow the hour. Old-town houses and city buildings can stand side by side, but usually one kind should dominate.
- Signs are short Swedish words in capitals that fit the goods: GLÖGG, PEPPARKAKOR, LJUS, HANTVERK, KORV, POLKAGRIS, or another word that fits.

What fits
${Object.entries(limits).map(([framing, m]) => `- ${framing}: at most ${m.stalls} stalls, ${m.props} props, ${m.groups} groups, ${m.walkers} walking groups.`).join('\n')}
- At wide framing the back row holds about 6 stalls and a large tree, or fewer stalls and more props. At close framing it holds 2 stalls, or 1 stall beside a tree.
- With a choir, leave the center of the middle row to it, and put watchers in front.

The title and idea are in English. Use names of real places only if the request does.`;

export function request(wish: string, known: { name: string; idea: string }[], change?: Scenario): string {
  const others = known.length ? `\n\nThese scenarios exist already. Yours needs a different name and a clearly different idea, place, hour or center:\n${known.map((k) => `- ${k.name}: ${k.idea}`).join('\n')}` : '';
  return change
    ? `Here is a scenario:\n\n${JSON.stringify(change)}\n\nChange it as asked and keep everything else. Keep its name unless the request gives a new one.\n\nRequest: ${wish}`
    : `Write one scenario for this request: ${wish}${others}`;
}

export const repair = (problems: string[]) => `The composer could not use the scenario as it is:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nWrite the whole scenario again with these problems fixed. Keep the idea.`;
