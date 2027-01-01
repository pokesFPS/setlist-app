// Playlists, names, trims and links go to the server after changes. Never audio. If iOS clears the app, they come back from there.
import * as api from './api';
import { Refused, type Backup } from './api';
import type { Playlist, Sound } from './data';
import * as db from './db';
import { note } from './log';
import { add, create, listen, playlists, savePlaylist, sounds } from './state';

/** Shortly after a change, but not again and again: everybody shares the free writes of the store. */
const WAIT = 20000, APART = 600e3, TOMORROW = 4 * 3600e3;
let timer = 0, dirty = false, off = false, last = '', install = '', take = false, held: Backup | null = null;
export let savedAt = 0;
/** The last try was refused, and it was not for the lack of a connection. Said in the settings. */
export let failing = false;
/** Told when there is a backup of an app that was here before this one. */
export const found: { then: (b: Backup) => void } = { then() {} };

const KEEP = ['id', 'link', 'title', 'artist', 'seconds', 'added', 'times', 'start', 'end', 'trim', 'drop', 'low', 'cover'] as const;
export function pack(list: Iterable<Sound>, lists: Playlist[]): Backup['data'] {
  // A cover of TikTok is an address that ends after a while. One of SoundCloud stays.
  return { sounds: [...list].filter(s => !s.id.startsWith('new:') || s.link).map(s => Object.fromEntries(KEEP.filter(k => s[k] !== undefined && (k !== 'cover' || s.id.startsWith('sc:'))).map(k => [k, s[k]]))), playlists: lists };
}

export async function begin() {
  install = (await db.get<string>('install')) ?? '';
  if (!install) { install = crypto.randomUUID(); await db.set('install', install); }
  last = (await db.get<string>('backed')) ?? ''; savedAt = (await db.get<number>('backedAt')) ?? 0; take = (await db.get<boolean>('take')) ?? false;
  off = (await db.get<boolean>('noBackup')) ?? false;
  // What changed just before the app was closed the last time.
  if (last && JSON.stringify(pack(sounds.values(), playlists)) !== last) soon();
  listen(kind => { if (kind === 'sound' || kind === 'playlists') soon(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty && Date.now() - savedAt > APART) void save(); });
  addEventListener('online', () => { if (dirty) void save(); });
}
function soon(wait = Math.max(WAIT, savedAt + APART - Date.now())) { dirty = true; if (!timer && !off) timer = window.setTimeout(() => { timer = 0; void save(); }, Math.min(wait, TOMORROW)); }
export const backsUp = () => !off;
/** Turning it off takes away what is online. */
export async function setBackup(on: boolean) {
  if (!on) await api.eraseOnline();
  off = !on; last = ''; savedAt = 0; clearTimeout(timer); timer = 0;
  await Promise.all([db.set('noBackup', off), db.set('backed', ''), db.set('backedAt', 0)]);
  if (on) await save();
}
/** After a passcode was typed in: what was saved before was perhaps saved for another one. */
export async function entered() { last = ''; savedAt = 0; dirty = sounds.size > 0; if (dirty) await save(); }

export async function save() {
  clearTimeout(timer); timer = 0;
  // One that was found earlier is never written over before it has been decided.
  if (off || !api.passcode() || api.access.off || held || !navigator.onLine) return;
  const data = pack(sounds.values(), playlists), text = JSON.stringify(data);
  if (text === last || (!data.sounds.length && !last)) { dirty = false; return; }
  try {
    await api.saveBackup(install, data, take);
    last = text; dirty = false; take = false; failing = false; savedAt = Date.now();
    await Promise.all([db.set('backed', last), db.set('backedAt', savedAt), db.set('take', false)]);
  } catch (e) {
    if (e instanceof Refused && e.code === 'other') await seek(); else if (e instanceof Refused && e.code === 'soon') soon(TOMORROW); else { failing = !(e instanceof Refused && e.code === 'offline'); note(`backup not saved: ${(e as Error).message}`); }
  }
}

/** For an app that is empty, or whose backup was refused because of an earlier one. */
export async function seek(): Promise<Backup | null> {
  const b = await api.backup();
  if (b && b.install !== install && b.data.sounds.length) { held = b; found.then(b); return b; }
  return null;
}
export const pending = () => held;
/** The earlier one is kept once more on the server, and this app's own takes its place. */
export async function startNew() { held = null; take = true; await db.set('take', true); dirty = true; await save(); }

export async function restore(b: Backup): Promise<number> {
  const back: Sound[] = b.data.sounds.filter(s => s.id && s.link).map(s => ({ title: '', artist: '', seconds: 0, added: Date.now(), ...s, id: s.id!, link: s.link!, low: undefined, state: 'waiting' }));
  const by = new Map(back.map(s => [s.id, s]));
  for (const p of b.data.playlists) {
    const mine = playlists.find(x => x.id === p.id) ?? playlists.find(x => x.name === p.name && !x.order.length) ?? playlists.find(x => x.name === p.name) ?? await create(p.name);
    Object.assign(mine, { times: p.times, shuffle: p.shuffle, atDrop: p.atDrop, lead: p.lead, heavy: mine.heavy ?? p.heavy, from: p.from ?? mine.from });
    await add(p.order.map(id => by.get(id)).filter(s => !!s), mine); await savePlaylist(mine);
  }
  held = null; take = true; await db.set('take', true);
  note(`restored ${back.length} sounds`);
  return back.length;
}
