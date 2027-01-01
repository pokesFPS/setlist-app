// Who may come in. The owner's passcode is in the environment. A friend's is signed by the server, so that a guess
// is refused without reading anything, and the list of friends only says who is still welcome.
import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { over } from './limit.js';
import { withdraw } from './share.js';
import { change, drop, read } from './store.js';

export interface Who { id: string; name: string; owner: boolean }
export interface Person { id: string; name: string; at: number; off?: boolean }
interface People { list: Person[]; /** Never given out again, as the old passcode would work once more. */ gone: string[] }

/** With three backups a day each, and twelve of the owner, about 1,500 of the 2,000 free writes of a month at the very most. Shared playlists add at most a few hundred. */
export const MOST = 12;
const FRESH = 60_000, LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', NONE: People = { list: [], gone: [] };

const same = (a: string, b: string) => { const h = (s: string) => createHash('sha256').update(s).digest(); return timingSafeEqual(h(a), h(b)); };
const plain = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, '');

function sign(id: string): string {
  const secret = process.env.SETLIST_SECRET; if (!secret) throw new Error('SETLIST_SECRET is not set');
  return [...createHmac('sha256', secret).update(`friend:${id}`).digest().subarray(0, 12)].map(b => LETTERS[b % LETTERS.length]).join('');
}
export const codeOf = (id: string) => (id + sign(id)).match(/.{4}/g)!.join('-');

let kept: { value: People; until: number } | null = null;
export const forget = () => { kept = null; };
/** Read at most once a minute, so somebody who is turned off is out after a minute at the latest. */
async function people(fresh = false): Promise<People> {
  if (!fresh && kept && kept.until > Date.now()) return kept.value;
  const value = (await read<People>('people'))?.value ?? NONE;
  kept = { value, until: Date.now() + FRESH };
  return value;
}

/** Null for a wrong passcode, and "off" for a right one that is no longer welcome. */
export async function who(key: string): Promise<Who | 'off' | null> {
  const k = plain(key), owner = process.env.SETLIST_KEY;
  if (owner && same(k, plain(owner))) return { id: '', name: '', owner: true };
  if (k.length !== 16 || !process.env.SETLIST_SECRET || !same(k.slice(4), sign(k.slice(0, 4)))) return null;
  const find = async (fresh?: boolean) => (await people(fresh)).list.find(p => p.id === k.slice(0, 4));
  let p = await find();
  // Invited or turned on again a moment ago, perhaps through another copy of this function, which this one has not heard of.
  if ((!p || p.off) && !over('again', k.slice(0, 4))) p = await find(true);
  return p && !p.off ? { id: p.id, name: p.name, owner: false } : 'off';
}

/** Everybody's own files. The owner's have the names they had before there were friends. */
export const mine = (w: Who, file: 'inbox' | 'backup' | 'backup-before') => w.id ? `${file}-${w.id}` : file;
export const erase = async (w: Who) => { await withdraw(w.id); await drop([mine(w, 'inbox'), mine(w, 'backup'), mine(w, 'backup-before')]); };

const clean = (name: unknown) => typeof name === 'string' ? [...name.replace(/\s+/g, ' ').trim()].slice(0, 30).join('') : '';
const shown = (p: Person) => ({ ...p, code: codeOf(p.id) });
export const all = async () => (await people(true)).list.map(shown);

type Result = { person?: ReturnType<typeof shown>; no?: string };
async function edit(work: (p: People) => { value: People; result: Result } | { result: Result }): Promise<Result> {
  try { return await change<People, Result>('people', NONE, work); } finally { forget(); }
}
export const invite = (name: unknown) => edit(p => {
  const n = clean(name);
  if (!n) return { result: { no: 'A friend needs a name.' } };
  if (p.list.length >= MOST) return { result: { no: `There is room for ${MOST} friends. Remove one first.` } };
  if (p.list.some(x => x.name.toLowerCase() === n.toLowerCase())) return { result: { no: `There is already somebody called ${n}.` } };
  let id: string; do id = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (p.gone.includes(id) || p.list.some(x => x.id === id));
  const person: Person = { id, name: n, at: Date.now() };
  return { value: { ...p, list: [...p.list, person] }, result: { person: shown(person) } };
});
export const alter = (id: unknown, to: { name?: unknown; off?: unknown }) => edit(p => {
  const was = p.list.find(x => x.id === id); if (!was) return { result: { no: 'That friend is no longer in the list.' } };
  const person: Person = { ...was, name: clean(to.name) || was.name, off: typeof to.off === 'boolean' ? to.off || undefined : was.off };
  return { value: { ...p, list: p.list.map(x => x === was ? person : x) }, result: { person: shown(person) } };
});
export async function remove(id: unknown): Promise<Result> {
  const r = await edit(p => p.list.some(x => x.id === id) ? { value: { list: p.list.filter(x => x.id !== id), gone: [...p.gone, String(id)] }, result: {} } : { result: { no: 'That friend is no longer in the list.' } });
  if (!r.no) await erase({ id: String(id), name: '', owner: false });
  return r;
}
