import type { Playlist, Sound, handOn } from './data';

let key = localStorage.getItem('key') ?? '';
export const passcode = () => key;
export const setPasscode = (k: string) => { key = codeIn(k) ?? k.trim().toLowerCase(); if (key) localStorage.setItem('key', key); else { localStorage.removeItem('key'); localStorage.removeItem('me'); } };
/** A passcode somewhere in a text, as the whole invite may have been copied. */
export const codeIn = (text: string) => /(?<![a-z0-9-])[a-z0-9]{4}(-[a-z0-9]{4}){2,3}(?![a-z0-9-])/i.exec(text)?.[0].toLowerCase();

export interface Me { name: string; owner: boolean }
let known: Me = { name: '', owner: false }; try { known = JSON.parse(localStorage.getItem('me') ?? '') as Me; } catch { /* asked for when there is a connection */ }
export const me = () => known;
/** Turned off by the owner, or the free allowance of the month is used up. What is on the phone still plays. */
export const access = { off: false, full: false, changed: () => {} };
const turned = (to: { off?: boolean; full?: boolean }) => { const { off, full } = access; Object.assign(access, to); if (access.off !== off || access.full !== full) access.changed(); };

export class Refused extends Error {
  constructor(readonly code: string, message: string, readonly more: { steps?: string[]; suggested?: string } = {}) { super(message); }
}
/** Told when the passcode is wrong, so that every call ends at the same door. */
export const onLocked: { then: () => void } = { then: () => {} };

async function call(path: string, method: string, body?: unknown, o: { signal?: AbortSignal; keepalive?: boolean } = {}): Promise<Response> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method, headers: { 'X-Key': key, ...(body !== undefined && { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: o.signal, keepalive: o.keepalive }); }
  catch { throw new Refused('offline', 'No connection.'); }
  if (r.ok) { turned({ off: false, ...(path === 'sound' && { full: false }) }); return r; }
  const e = await r.json().catch(() => ({})) as { code?: string; error?: string; steps?: string[]; suggested?: string };
  if (r.status === 401) onLocked.then();
  if (e.code === 'off') turned({ off: true }); else if (e.code === 'month') turned({ full: true });
  throw new Refused(e.code ?? `http${r.status}`, e.error ?? `The server answered ${r.status}.`, e);
}

export interface About { id: string; link: string; title: string; artist: string; seconds: number; suggested?: string; cover?: string; from: 'sound' | 'video' | 'hls' | 'progressive'; size: number; levelled: boolean; ms: number; where: string; steps: string[] }
export interface Listed { id: string; link: string; title: string; artist: string; seconds: number; cover?: string; state: 'ok' | 'protected' | 'preview' | 'blocked'; /** From a friend. */ start?: number; end?: number; trim?: boolean; times?: Sound['times'] }
export interface Listing { kind: 'track' | 'playlist'; title: string; count: number; link: string; tracks: Listed[]; shared?: { by: string; at: number } & Pick<Playlist, 'times' | 'atDrop' | 'lead' | 'heavy'> }
/** A playlist that the owner sent, until it is taken or declined. */
export interface Gift { id: string; share: string; name: string; count: number }
export interface Backup { install: string; at: number; data: { sounds: Partial<Sound>[]; playlists: Playlist[] } }

export async function sound(link: string, progress: (part: number) => void): Promise<{ about: About; data: ArrayBuffer; type: string }> {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 90000);
  try {
    const r = await call('sound', 'POST', { link }, { signal: stop.signal });
    const about = JSON.parse(decodeURIComponent(r.headers.get('X-About')!)) as About, data = new Uint8Array(about.size);
    let got = 0;
    progress(0);
    try {
      for (const reader = r.body!.getReader(); ;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (got + value.length > data.length) throw new Error('too much');
        data.set(value, got); got += value.length; progress(got / about.size);
      }
    } catch { throw new Refused('offline', 'The connection was lost.'); }
    if (got !== about.size) throw new Refused('offline', 'The connection was lost.');
    return { about, data: data.buffer, type: r.headers.get('Content-Type')! };
  } finally { clearTimeout(late); }
}
export const list = async (link: string) => await (await call('list', 'POST', { link })).json() as Listing;
export const cover = async (url: string) => await (await call('cover', 'POST', { url })).blob();
export const check = async () => { known = await (await call('me', 'GET')).json() as Me; localStorage.setItem('me', JSON.stringify(known)); return known; };
export interface Friend { id: string; name: string; at: number; off?: boolean; code: string; used?: number }
export const friends = async () => await (await call('people', 'GET')).json() as { people: Friend[]; most: number; used: number; room: number };
export const invite = async (name: string) => (await (await call('people', 'POST', { name })).json() as { person: Friend }).person;
export const alter = async (id: string, to: { name?: string; off?: boolean }) => (await (await call('people', 'PATCH', { id, ...to })).json() as { person: Friend }).person;
export const removeFriend = async (id: string) => { await call('people', 'DELETE', { id }); };
export const inbox = async () => await (await call('inbox', 'GET')).json() as { links: { id: string; link: string }[]; shares?: Gift[] };
/** Gives back the id of the link. With `to`, it is also put into the inbox of that friend. */
export const share = async (playlist: ReturnType<typeof handOn>, to?: string) => (await (await call('share', 'POST', { playlist, to })).json() as { id: string }).id;
export const clearInbox = async (ids: string[]) => { await call('inbox', 'DELETE', { ids }); };
export const backup = async () => (await (await call('backup', 'GET')).json() as { backup: Backup | null }).backup;
export const eraseOnline = async () => { await call('backup', 'DELETE'); };
export const saveBackup = async (install: string, data: Backup['data'], take: boolean) => { await call('backup', 'PUT', { install, data, take }); };
