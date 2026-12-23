/**
 * A spending ledger with a hard limit, for scenes made on a fixed budget: `npm run gen -- ... --ledger journeys/<name>/ledger.json`.
 * Every call is written down before it is made (as `pending`, at its highest expected price) and settled afterwards, so a call that
 * crashes still counts. A call that could pass the limit is refused, and only one call runs at a time (`busy`).
 * The key's own usage counter at OpenRouter is read before and after, so spending that no answer reported shows up too.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export interface Entry { at: string; what: string; status: 'pending' | 'ok' | 'failed'; estimate: number; cost: number; aspect?: string; resolution?: string; quality?: string; refs?: number; note?: string }
export interface Ledger { limit: number; stopAt: number; spent: number; busy?: string | null; keyUsageAtStart?: number; keyUsageNow?: number; entries: Entry[] }

/** The highest price seen for a size in the pictures made so far (their `.json` files), in dollars. */
const prices: Record<string, number> = { '1K': 0.03, '1.5K': 0.045, '2K': 0.06, '2.5K': 0.14, '3.5K': 0.42, '4K': 0.42 };

export async function keyUsage(): Promise<number | undefined> {
  const response = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } }).catch(() => undefined);
  if (!response?.ok) return undefined;
  return ((await response.json()) as { data?: { usage?: number } }).data?.usage;
}

export async function booked<T extends { cost?: number }>(file: string, info: Pick<Entry, 'what' | 'aspect' | 'resolution' | 'quality' | 'refs'>, call: () => Promise<T>): Promise<T> {
  if (!existsSync(file)) throw new Error(`There is no ledger ${file}. Start one: { "limit": 3, "stopAt": 2.7, "spent": 0, "entries": [] }`);
  const ledger = JSON.parse(readFileSync(file, 'utf8')) as Ledger;
  const save = () => {
    ledger.spent = +ledger.entries.reduce((s, e) => s + (e.status === 'pending' ? e.estimate : e.cost), 0).toFixed(4);
    writeFileSync(file, `${JSON.stringify(ledger, null, 2)}\n`);
  };
  if (ledger.busy) throw new Error(`The ledger is busy with ${ledger.busy}. If that call crashed, settle its pending entry by hand and set "busy" to null.`);
  const estimate = prices[info.resolution ?? '2K'] ?? 0.42;
  if (ledger.spent + estimate > Math.min(ledger.limit, ledger.stopAt) + 1e-9) throw new Error(`Refused: $${ledger.spent.toFixed(4)} spent, this call may cost $${estimate}, and the ledger stops at $${ledger.stopAt} (limit $${ledger.limit})`);
  const entry: Entry = { at: new Date().toISOString(), ...info, status: 'pending', estimate, cost: 0 };
  ledger.busy = info.what;
  ledger.entries.push(entry);
  save();
  const before = await keyUsage();
  ledger.keyUsageAtStart ??= before;
  try {
    const result = await call();
    entry.status = 'ok';
    entry.cost = result.cost ?? estimate;
    if (result.cost === undefined) entry.note = 'no cost in the answer, booked at the estimate';
    return result;
  } catch (e) {
    const after = await keyUsage();
    entry.status = 'failed';
    entry.cost = before !== undefined && after !== undefined ? Math.max(0, +(after - before).toFixed(4)) : estimate;
    entry.note = (e as Error).message.slice(0, 200);
    throw e;
  } finally {
    ledger.keyUsageNow = await keyUsage();
    ledger.busy = null;
    save();
    console.log(`  Ledger: $${ledger.spent.toFixed(4)} of $${ledger.limit}`);
  }
}
