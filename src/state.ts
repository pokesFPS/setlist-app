// The sounds and playlists in memory, and every way to change them. Each change is stored at once and told to whoever shows it.
import * as db from './db';
import { beforeDrop, type Playlist, type Sound } from './data';

export const sounds = new Map<string, Sound>();
export let playlists: Playlist[] = [];
/** The playlist on the screen. */
export let open = '';

type Kind = 'sound' | 'playlists' | 'progress' | 'open';
const listeners: ((kind: Kind, id?: string) => void)[] = [];
export const listen = (f: (kind: Kind, id?: string) => void) => { listeners.push(f); };
const tell = (kind: Kind, id?: string) => { for (const f of listeners) f(kind, id); };

const newPlaylist = (name: string, more: Partial<Playlist> = {}): Playlist => ({ id: crypto.randomUUID(), name, order: [], times: 1, shuffle: false, atDrop: false, ...more });

export async function load() {
  const kept = await db.all();
  sounds.clear();
  for (const s of kept.sounds) sounds.set(s.id, s);
  const place = (await db.get<string[]>('places')) ?? [];
  playlists = kept.playlists.sort((a, b) => place.indexOf(a.id) - place.indexOf(b.id));
  if (!playlists.length) { playlists = [newPlaylist('Gym')]; await db.savePlaylists(playlists); }
  for (const p of playlists) p.order = p.order.filter(id => sounds.has(id));
  // Once: the button "Start at the drop" of 1.0 kept the drop itself as the start, which is too late to hear it come.
  if (!await db.get('led')) {
    const late = [...sounds.values()].filter(s => s.drop && s.start === s.drop).map(s => ({ ...s, start: beforeDrop(s.drop!) }));
    for (const s of late) sounds.set(s.id, s);
    await db.saveSounds(late); await db.set('led', true);
  }
  open = (await db.get<string>('open')) ?? '';
  if (!playlists.some(p => p.id === open)) open = playlists[0]!.id;
  await sweep();
}

/** Sounds that are in no playlist any more, once they cannot be undone. */
export async function sweep() {
  const used = new Set([...playlists, ...undoing].flatMap(p => p.order)), gone = [...sounds.keys()].filter(id => !used.has(id));
  if (!gone.length) return;
  for (const id of gone) sounds.delete(id);
  await db.dropSounds(gone);
}
/** What can still be undone is kept here as playlists, so that sweeping leaves its sounds alone. */
const undoing = new Set<Playlist>();

export const current = () => playlists.find(p => p.id === open)!;
export const playlist = (id: string) => playlists.find(p => p.id === id);
export const inside = (id: string) => playlists.filter(p => p.order.includes(id));
export const soundsOf = (p: Playlist) => p.order.map(id => sounds.get(id)).filter(s => !!s);

export function show(id: string) { open = id; void db.set('open', id); tell('open'); }

export async function saveSound(s: Sound) { sounds.set(s.id, s); tell('sound', s.id); await db.saveSounds([s]); }
export async function savePlaylist(...changed: Playlist[]) { tell('playlists'); await db.savePlaylists(changed); }

/** New rows at the end of a playlist. Those already known are only put there. */
export async function add(list: Sound[], p: Playlist) {
  const fresh = list.filter(s => !sounds.has(s.id)), has = new Set(p.order);
  for (const s of fresh) sounds.set(s.id, s);
  for (const s of list) if (!has.has(s.id)) { p.order.push(s.id); has.add(s.id); }
  tell('playlists');
  await db.saveSounds(fresh); await db.savePlaylists([p]);
}

/** A sound has arrived. A link whose sound was not known gets its real id, and a sound that is already here takes its place. */
export async function arrived(was: string, s: Sound, data: ArrayBuffer): Promise<{ already?: Sound }> {
  if (!sounds.has(was)) return {}; // deleted while it was on its way
  const old = was !== s.id ? sounds.get(s.id) : undefined, already = old?.state === 'ready' && !(old.low && !s.low) ? old : undefined;
  if (old && !already) s = { ...s, title: old.title, added: old.added, times: old.times, start: old.start, end: old.end, trim: old.trim };
  if (!already) await db.storeAudio(s, data, was);
  if (!sounds.has(was)) { if (!already && !old) await db.dropSounds([s.id]); return {}; }
  if (!already) sounds.set(s.id, s);
  if (was !== s.id) {
    sounds.delete(was);
    const changed = playlists.filter(p => p.order.includes(was));
    for (const p of changed) {
      p.order = p.order.includes(s.id) || already ? p.order.filter(id => id !== was) : p.order.map(id => id === was ? s.id : id);
      if (p.heavy === was) p.heavy = s.id;
    }
    if (already) await db.dropSounds([was]);
    await db.savePlaylists(changed);
    tell('playlists');
  }
  tell('sound', s.id);
  return { already };
}

export async function create(name: string, more: Partial<Playlist> = {}) {
  const p = newPlaylist(name, more);
  playlists = [...playlists, p]; await savePlaylist(p); await db.set('places', playlists.map(p => p.id));
  return p;
}

/** Gives back a function that undoes it. What was removed goes for good when `over` is called. */
export function remove(p: Playlist, id: string): { undo: () => void; over: () => void } {
  const at = p.order.indexOf(id), heavy = p.heavy === id, kept = newPlaylist('', { order: [id] });
  undoing.add(kept);
  p.order = p.order.filter(x => x !== id); if (heavy) delete p.heavy;
  void savePlaylist(p);
  return {
    undo() { undoing.delete(kept); if (!p.order.includes(id)) p.order.splice(Math.min(at, p.order.length), 0, id); if (heavy) p.heavy = id; void savePlaylist(p); },
    over() { if (undoing.delete(kept)) void sweep(); },
  };
}
export function removePlaylist(p: Playlist): { undo: () => void; over: () => void } {
  const at = playlists.indexOf(p); undoing.add(p);
  playlists = playlists.filter(x => x !== p);
  const extra = playlists.length ? [] : [newPlaylist('Gym')]; playlists.push(...extra);
  if (open === p.id) show(playlists[Math.max(0, at - 1)]!.id);
  tell('playlists'); void db.savePlaylists(extra, [p.id]);
  return {
    undo() { undoing.delete(p); playlists.splice(at, 0, p); show(p.id); void savePlaylist(p); void db.set('places', playlists.map(p => p.id)); },
    over() { if (undoing.delete(p)) void sweep(); },
  };
}
export async function move(p: Playlist, from: number, to: number) {
  if (from === to || to < 0 || to >= p.order.length) return;
  p.order.splice(to, 0, ...p.order.splice(from, 1)); await savePlaylist(p);
}

/** How far the ones on their way are. Not stored. */
export const progress = new Map<string, number>();
export function setProgress(id: string, part: number | null) { if (part === null) progress.delete(id); else progress.set(id, part); tell('progress', id); }
