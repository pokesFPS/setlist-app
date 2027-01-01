// Playlists that were handed on: names, links and starts, as they were at that moment. Never audio. Each is a file of its own,
// and `shares` says whose they are and since when, so that old ones can be thrown away.
import { createHash, randomInt } from 'node:crypto';
import { SOUNDCLOUD, allowed, linkIn } from './net.js';
import type { Who } from './people.js';
import { change, drop, read, write } from './store.js';

const DAY = 86_400_000, LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const DAYS = 30;
/** At any one time. Each takes two of the 2,000 free writes of a month. */
export const ROOM = { all: 60, friend: 10 };
export const SOUNDS = 1000;

type Times = 0 | 1 | 2 | 3;
export interface SharedSound { id: string; link: string; title: string; artist: string; seconds: number; cover?: string; start?: number; end?: number; trim?: boolean; times?: Times }
export interface Shared { name: string; times: Times; atDrop: boolean; lead?: number; heavy?: string; sounds: SharedSound[] }
interface File extends Shared { by: string; at: number }
interface Row { id: string; by: string; at: number; hash: string }

const live = (x: { at: number }) => x.at > Date.now() - DAYS * DAY, file = (id: string) => `share-${id}`;
export const shareIn = (text: string) => /#playlist=([a-z2-9]{16})(?![a-z0-9])/.exec(text)?.[1] ?? null;

// --- It goes to other people's phones, so only what is known is let through, and only as what it should be ---
const text = (v: unknown, most: number) => typeof v === 'string' ? [...v.replace(/\s+/g, ' ').trim()].slice(0, most).join('') : '';
const number = (v: unknown, most: number) => typeof v === 'number' && v >= 0 && v <= most ? v : undefined;
const times = (v: unknown) => v === 0 || v === 1 || v === 2 || v === 3 ? v : undefined;
const from = (v: unknown) => { const url = linkIn(text(v, 2000)); return url && allowed(url, SOUNDCLOUD) ? url : null; };

function sound(s: any): SharedSound | null {
  const id = text(s?.id, 40), tiktok = /^tt:(\d{6,25})$/.exec(id)?.[1]; let link: string, cover: string | undefined;
  // Written anew, as a link copied in TikTok says who copied it.
  if (tiktok) link = `https://www.tiktok.com/music/sound-${tiktok}`;
  else {
    const url = /^sc:\d{1,15}$/.test(id) ? from(s.link) : null; if (!url) return null;
    const secret = url.searchParams.get('secret_token'); url.search = url.hash = ''; if (secret) url.searchParams.set('secret_token', secret);
    link = url.href; cover = from(s.cover)?.href;
  }
  return { id, link, title: text(s.title, 200), artist: text(s.artist, 200), seconds: number(s.seconds, 36000) ?? 0, cover, start: number(s.start, 36000), end: number(s.end, 36000), trim: typeof s.trim === 'boolean' ? s.trim : undefined, times: times(s.times) };
}
export function clean(p: any): Shared | null {
  if (!Array.isArray(p?.sounds) || p.sounds.length > SOUNDS) return null;
  const sounds = new Map<string, SharedSound>(); for (const x of p.sounds) { const s = sound(x); if (s && !sounds.has(s.id)) sounds.set(s.id, s); }
  if (!sounds.size) return null;
  return { name: text(p.name, 60) || 'Playlist', times: times(p.times) ?? 1, atDrop: p.atDrop === true, lead: number(p.lead, 60), heavy: sounds.has(p.heavy) ? p.heavy : undefined, sounds: [...sounds.values()] };
}

/** The same playlist, unchanged, keeps its link, so that sending it to five friends is one file. */
export async function share(w: Who, p: Shared): Promise<{ id: string } | { no: string }> {
  const hash = createHash('sha256').update(JSON.stringify(p)).digest('hex'), at = Date.now(), list = ((await read<Row[]>('shares'))?.value ?? []).filter(live);
  const had = list.find(r => r.by === w.id && r.hash === hash && r.at > at - DAYS / 2 * DAY); if (had) return { id: had.id };
  if (list.length >= ROOM.all || (!w.owner && list.filter(r => r.by === w.id).length >= ROOM.friend)) return { no: `Too many playlists are shared at the moment. Each one ends after ${DAYS} days.` };
  const id = Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  // The file first: a link is never given out before there is something behind it.
  if (!await write(file(id), { ...p, by: w.name, at } satisfies File, null)) throw new Error('that share is there already');
  const old = await change<Row[], string[]>('shares', [], l => ({ value: [...l.filter(live), { id, by: w.id, at, hash }], result: l.filter(r => !live(r)).map(r => r.id) }));
  if (old.length) await drop(old.map(file)).catch(console.error);
  return { id };
}

/** In the form of a SoundCloud playlist, as the app shows both in the same way. Null when it has ended or was taken back. */
export async function opened(id: string) {
  const f = (await read<File>(file(id)))?.value; if (!f || !live(f)) return null;
  const { sounds, name, ...shared } = f;
  return { kind: 'playlist', title: name, count: sounds.length, link: `#playlist=${id}`, tracks: sounds.map(s => ({ ...s, state: 'ok' })), shared };
}

/** Everything this person has shared. */
export async function withdraw(by: string): Promise<void> {
  if (!(await read<Row[]>('shares'))?.value.some(r => r.by === by)) return;
  const gone = await change<Row[], string[]>('shares', [], l => ({ value: l.filter(r => r.by !== by), result: l.filter(r => r.by === by).map(r => r.id) }));
  if (gone.length) await drop(gone.map(file));
}
