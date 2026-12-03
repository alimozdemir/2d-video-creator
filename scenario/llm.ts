/**
 * How the scenario engine reaches an LLM.
 *   claude  the Claude Code command on this machine, with your own Claude subscription. The default.
 *   api     the Anthropic API, billed per use. Only when asked for, see llm-api.ts.
 */
import { spawn } from 'node:child_process';
import { instructions, scenarioSchema } from './prompt.ts';

export type Via = 'claude' | 'api';
export interface Options { via: Via; model: string; effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max' }

/** A conversation about one scenario. `ask` returns whatever JSON came back, not yet checked. */
export interface Chat { ask(text: string): Promise<unknown> }

export async function openChat(options: Options): Promise<Chat> {
  // loaded only when needed, so the subscription path never touches the API code
  return options.via === 'api' ? (await import('./llm-api.ts')).apiChat(options) : commandChat(options);
}

/** Stops with a clear sentence when the claude command is missing or logged out. */
export async function checkSubscription(): Promise<void> {
  const out = await run(['auth', 'status'], '').catch((e: Error) => e.message);
  let status: { loggedIn?: boolean } | null = null;
  try { status = JSON.parse(out); } catch { /* an older version that answers in words; the first call will tell */ }
  if (status?.loggedIn === false) throw new Error('You are not logged in to the claude command. Run this once in a terminal:\n\n    claude auth login --claudeai\n');
  if (!status && out.startsWith('Could not start')) throw new Error(`${out}\nInstall Claude Code first: https://code.claude.com`);
}

function commandChat({ model, effort }: Options): Chat {
  // every call is a new session, so the conversation so far goes along as text
  const history: string[] = [];
  return {
    async ask(text) {
      history.push(text);
      const answer = JSON.parse(await run([
        '--print', '--output-format', 'json', '--model', model, '--effort', effort, '--tools', '', '--no-session-persistence',
        '--system-prompt', instructions, '--json-schema', JSON.stringify(scenarioSchema()),
      ], history.join('\n\n'))) as { is_error?: boolean; result?: string; structured_output?: unknown };
      if (answer.is_error) throw new Error(answer.result ?? 'The claude command failed');
      const scenario = answer.structured_output ?? JSON.parse(answer.result ?? '');
      history.push(`Your answer was:\n${JSON.stringify(scenario)}`);
      return scenario;
    },
  };
}

/**
 * The environment for the claude command. API keys are left out, so a run on the subscription can never be billed
 * to the API. Settings of a Claude session this might be started from are left out too.
 */
function ownLogin(): NodeJS.ProcessEnv {
  const keep = new Set(['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN']);
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => keep.has(name) || !/^(ANTHROPIC_|CLAUDE)/.test(name)));
}

function run(args: string[], input: string): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'], env: ownLogin() });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.stdin.on('error', () => { /* the command stopped before it read everything; `close` says why */ });
    child.on('error', (e) => fail(new Error(`Could not start the claude command: ${e.message}`)));
    // `auth status` uses its exit code for "logged out", but still answers in JSON
    child.on('close', (code) => (code === 0 || args[0] === 'auth' ? done(out) : fail(new Error(reason(out) || (err || out).trim().slice(0, 500) || `The claude command stopped with code ${code}`))));
    child.stdin.end(input);
  });
}

/** The command reports failures as JSON too; the sentence that matters is in `result`. */
function reason(out: string): string {
  try { return (JSON.parse(out) as { result?: string }).result ?? ''; } catch { return ''; }
}
