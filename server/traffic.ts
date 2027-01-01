// How much music has gone through the server in the last 30 days. Vercel's free plan has 10 GB a month of it for the
// whole account, and pauses what goes over. So Setlist stops earlier, and keeps the last part for the owner.
import type { Who } from './people.js';
import { change, read } from './store.js';

const GB = 1e9, DAY = 86_400_000, DAYS = 30, FRESH = 60_000;
export const ROOM = { all: 8 * GB, friends: 6 * GB, friend: 1.5 * GB };
/** Written down each time this much has come together, as writing is limited too. What a function forgets at its end is less than this. */
export const EVERY = 40e6;

type Days = Record<string, Record<string, number>>;
const name = (w: Pick<Who, 'id'>) => w.id || 'owner', day = (at: number) => new Date(at).toISOString().slice(0, 10);
let kept: { days: Days; until: number } | null = null, loose: Days = {}, more = 0;
export const forget = () => { kept = null; loose = {}; more = 0; };

function join(a: Days, b: Days, now: number): Days {
  const from = day(now - DAYS * DAY), out: Days = {};
  for (const days of [a, b]) for (const [d, who] of Object.entries(days)) if (d > from) for (const [id, n] of Object.entries(who)) (out[d] ??= {})[id] = (out[d]?.[id] ?? 0) + n;
  return out;
}

/** Bytes of each person, by id, and of everybody. */
export async function used(now = Date.now()): Promise<{ all: number; by: Record<string, number> }> {
  if (!kept || kept.until <= now) kept = { days: (await read<Days>('traffic'))?.value ?? {}, until: now + FRESH };
  const by: Record<string, number> = {}; let all = 0;
  for (const who of Object.values(join(kept.days, loose, now))) for (const [id, n] of Object.entries(who)) { by[id] = (by[id] ?? 0) + n; all += n; }
  return { all, by };
}

/** False when it has to wait until days from a month ago no longer count. */
export async function room(w: Who, now = Date.now()): Promise<boolean> {
  try { const u = await used(now); return w.owner ? u.all < ROOM.all : u.all < ROOM.friends && (u.by[name(w)] ?? 0) < ROOM.friend; }
  catch (e) { console.error(e); return true; }
}

export async function spend(w: Who, bytes: number, now = Date.now()): Promise<void> {
  loose = join(loose, { [day(now)]: { [name(w)]: bytes } }, now); more += bytes;
  if (more < EVERY) return;
  const mine = loose, n = more; loose = {}; more = 0;
  try { kept = { days: await change<Days, Days>('traffic', {}, was => { const value = join(was, mine, now); return { value, result: value }; }), until: now + FRESH }; }
  catch (e) { console.error(e); loose = join(loose, mine, now); more += n; }
}
