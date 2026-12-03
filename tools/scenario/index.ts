/**
 * Writes scenarios with an LLM, checks them and saves them in scenarios/. See docs/SCENARIOS.md.
 *   npm run scenario -- "a quiet square late at night" --count 3
 */
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compose } from '../../scenario/compose.ts';
import { checkSubscription, openChat, type Options } from '../../scenario/llm.ts';
import { instructions, repair, request, scenarioSchema } from '../../scenario/prompt.ts';
import { Scenario } from '../../scenario/schema.ts';
import { checkScene } from '../validate/scene.ts';

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    count: { type: 'string', default: '1' }, change: { type: 'string' }, from: { type: 'string' }, check: { type: 'string' }, prompt: { type: 'boolean', default: false },
    via: { type: 'string', default: 'claude' }, model: { type: 'string', default: 'claude-opus-5-5' }, effort: { type: 'string', default: 'medium' }, tries: { type: 'string', default: '4' }, help: { type: 'boolean', default: false },
  },
});
const wish = positionals.join(' ').trim(), root = new URL('../../', import.meta.url), file = (name: string) => new URL(`scenarios/${name}.json`, root);
mkdirSync(new URL('scenarios/', root), { recursive: true });

if (args.help || (!wish && !args.from && !args.check && !args.prompt)) {
  console.log(`npm run scenario -- "<what you want>"          write a scenario
  --count 5                  write several, each different from the others
  --change <name>            change scenarios/<name>.json as described
  --from <file.json>         check and save a scenario written elsewhere
  --check <name>             check scenarios/<name>.json after an edit by hand
  --prompt                   only print the prompt, to paste into any other LLM
  --model sonnet             another model, for example to save your subscription's limits (default: claude-opus-5-5)
  --effort, --tries          thinking effort, and how often a scenario may be repaired

Uses your Claude subscription through the claude command. --via api uses the Anthropic API instead, billed per use.`);
  process.exit(args.help ? 0 : 1);
}

/** Schema, then layout, then motion. Returns the scenario only if everything is fine. */
async function check(data: unknown): Promise<{ scenario?: Scenario; problems: string[]; bug?: boolean }> {
  const parsed = Scenario.safeParse(data);
  if (!parsed.success) return { problems: parsed.error.issues.slice(0, 20).map((i) => `${i.path.join('.') || 'scenario'}: ${i.message}`) };
  const s = parsed.data;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.name)) return { problems: [`The name "${s.name}" must be lowercase words with hyphens.`] };
  const { scene, problems } = compose(s);
  if (problems.length) return { scenario: s, problems };
  // what is wrong from here on is the composer's fault, so there is no point in asking the LLM
  const deep = await checkScene(scene);
  return { scenario: s, problems: deep.problems, bug: deep.problems.length > 0 };
}

function save(s: Scenario, replace: boolean) {
  if (!replace) for (let i = 2, base = s.name; existsSync(file(s.name)); i++) s.name = `${base}-${i}`;
  writeFileSync(file(s.name), `${JSON.stringify(s, null, 2)}\n`);
  const people = s.stalls.reduce((n, q) => n + 1 + q.customers.length, 0) + s.groups.reduce((n, g) => n + (g.doing === 'choir' ? 7 : g.members.length), 0) + s.walkers.reduce((n, w) => n + w.members.length, 0) + s.skaters.length + s.visitors.length;
  console.log(`\n${s.title}\n  ${s.idea}\n  ${s.framing}, ${s.setting.background}, ${s.setting.hour}, ${s.setting.weather}, theme ${s.theme}, filter ${s.filter}, center ${s.center}, ${s.stalls.length} stalls, ${people} people\n  saved as scenarios/${s.name}.json`);
  if (s.wishes.length) console.log(`  not possible yet: ${s.wishes.join('; ')}`);
}

const known = () => globSync('scenarios/*.json', { cwd: root }).map((f) => JSON.parse(readFileSync(new URL(f, root), 'utf8')) as Scenario).map(({ name, idea }) => ({ name, idea }));
const changing = args.change ? Scenario.parse(JSON.parse(readFileSync(file(args.change), 'utf8'))) : undefined;

if (args.prompt) {
  console.log(`${instructions}\n\nAnswer with one JSON object that follows this JSON Schema, and nothing else:\n\n${JSON.stringify(scenarioSchema())}\n\n${wish ? request(wish, known(), changing) : ''}`);
} else if (args.check) {
  const result = await check(JSON.parse(readFileSync(file(args.check), 'utf8')));
  if (result.scenario && result.scenario.name !== args.check) result.problems.push(`The name inside is "${result.scenario.name}", but the file is ${args.check}.json.`);
  console.log(result.problems.length ? `${result.problems.map((p) => `- ${p}`).join('\n')}${result.bug ? '\nThis is a fault in the composer (scenario/), not in the scenario.' : ''}` : `${args.check} is fine.`);
  process.exit(result.problems.length ? 1 : 0);
} else if (args.from) {
  const result = await check(JSON.parse(readFileSync(args.from, 'utf8')));
  if (result.problems.length) { console.error(`Not saved:\n${result.problems.map((p) => `- ${p}`).join('\n')}`); process.exit(1); }
  save(result.scenario!, false);
} else {
  if (args.via !== 'claude' && args.via !== 'api') { console.error('--via must be claude or api'); process.exit(1); }
  const options: Options = { via: args.via, model: args.model, effort: args.effort as Options['effort'] };
  if (options.via === 'claude') await checkSubscription().catch((e: Error) => { console.error(e.message); process.exit(1); });
  const count = Math.max(1, Number(args.count) || 1), tries = Math.max(1, Number(args.tries) || 1);
  const total = changing ? 1 : count;
  let failed = 0;
  for (let n = 1; n <= total; n++) {
    console.log(`\nScenario ${n} of ${total}, with ${options.model} through ${options.via === 'api' ? 'the API' : 'your Claude subscription'}…`);
    const chat = await openChat(options);
    let ask = request(wish, known(), changing), saved = false;
    for (let t = 1; t <= tries && !saved; t++) {
      try {
        const result = await check(await chat.ask(ask));
        if (!result.problems.length) { save(result.scenario!, result.scenario!.name === changing?.name); saved = true; break; }
        console.log(`  try ${t}: ${result.problems.length} to fix\n${result.problems.slice(0, 6).map((p) => `    - ${p}`).join('\n')}`);
        if (result.bug) { console.error('  This is a fault in the composer, not in the scenario.'); break; }
        ask = repair(result.problems);
      } catch (e) {
        // a login, a limit or the network: the next scenario would fail the same way
        console.error(`  ${(e as Error).message}`);
        console.error(`\nStopped. ${n - 1 - failed} of ${total} scenarios are saved.`);
        process.exit(1);
      }
    }
    if (!saved) failed++;
  }
  if (failed) { console.error(`\n${failed} of ${total} scenarios could not be written.`); process.exit(1); }
}
