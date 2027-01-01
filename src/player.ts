// One <audio>, and a new file in it when a sound has ended. An iPhone goes on with this while it is locked.
// Nothing goes through Web Audio, which stops when the phone is locked.
import * as db from './db';
import { after, loopsItself, partOf, timesOf, type Playlist } from './data';
import { note } from './log';
import { Order } from './order';
import { playlist, savePlaylist, sounds } from './state';

export const audio = new Audio();
audio.preload = 'auto';
const session = (navigator as { audioSession?: EventTarget & { type: string; state: string } }).audioSession;
try { if (session) { session.type = 'playback'; session.addEventListener('statechange', () => session.state && note(`session ${session.state}`)); } } catch { /* older iOS */ }

/** How much is read ahead: as many as fit, so that a locked phone hardly needs the database. */
const AHEAD = 10, ROOM = 60e6, LATE = 3000;

let order = new Order([]);
let listId = '';
let current: string | null = null;
let loaded: string | null = null;
let played = 1;
let want = false;
/** Where to go on when the file is opened again. */
let place = 0;
let missed = 0, watch = 0, turn = 0;

const listeners: ((what: 'sound' | 'state') => void)[] = [];
export const listen = (f: (what: 'sound' | 'state') => void) => { listeners.push(f); };
const tell = (what: 'sound' | 'state') => { for (const f of listeners) f(what); };
/** Said when the app is opened again. */
export let trouble = '';
export const heard = () => { trouble = ''; };

export const now = () => current ? sounds.get(current) : undefined;
export const list = (): Playlist | undefined => playlist(listId);
export const playing = () => want && !audio.ended;
export const silent = () => audio.paused;
export const at = () => loaded === current && audio.readyState > 0 ? audio.currentTime : place;
export const lengthOf = () => (loaded === current && Number.isFinite(audio.duration) && audio.duration) || now()?.seconds || 0;
export const times = () => { const s = now(); return s ? timesOf(s, list()) : 1; };
export const part = () => { const s = now(); return s ? partOf(s, list()) : { start: 0 }; };
export const nameOf = (id: string) => sounds.get(id)?.title;
export const upcoming = (n: number) => order.peek(n);

// --- Files, ready before they are needed ---
interface File { url: string; size: number; art: MediaImage[] }
const files = new Map<string, File>(), opening = new Map<string, Promise<File | null>>();
const ICON: MediaImage = { src: '/icon-512.png', sizes: '512x512', type: 'image/png' };

function file(id: string): Promise<File | null> {
  const ready = files.get(id); if (ready) return Promise.resolve(ready);
  const busy = opening.get(id); if (busy) return busy;
  const work = (async () => {
    try {
      const [data, cover] = await Promise.all([db.audio(id), db.cover(id)]), s = sounds.get(id);
      if (!data || !s) return null;
      const f: File = { url: URL.createObjectURL(new Blob([data], { type: s.type })), size: data.byteLength, art: cover ? [{ src: cover, sizes: '600x600', type: 'image/jpeg' }] : [ICON] };
      files.set(id, f);
      return f;
    } catch (e) { note(`file of "${sounds.get(id)?.title}" not read: ${(e as Error)?.name}`); return null; }
    finally { opening.delete(id); }
  })();
  opening.set(id, work);
  return work;
}
function forget(id: string) { const f = files.get(id); if (f) { URL.revokeObjectURL(f.url); files.delete(id); } }

async function readAhead() {
  const mine = ++turn, heavy = list()?.heavy, want = [...new Set([current, heavy, ...order.peek(AHEAD)].filter(id => !!id) as string[])], keep = new Set<string>();
  let room = ROOM;
  for (const [i, id] of want.entries()) {
    const f = await file(id);
    if (mine !== turn) return;
    if (f) { keep.add(id); room -= f.size; }
    if (room < 0 && i > 2) break;
  }
  for (const id of [...files.keys()]) if (!keep.has(id) && id !== loaded) forget(id);
}

// --- Playing ---
function load(id: string, from: number) {
  const f = files.get(id)!;
  loaded = id; place = from;
  audio.loop = loopsItself(times(), part());
  audio.src = f.url;
  if (from > 0) audio.currentTime = from; // kept by the element until it knows the file
  card(f);
}
/** Without waiting when the file is ready, as iOS may stop an app between two sounds. */
function start(id: string, from?: number): void {
  current = id; place = from ?? part().start; want = true;
  if (files.has(id)) { load(id, place); go(); }
  else void file(id).then(f => { if (current !== id || !want) return; if (f) { load(id, place); go(); } else { note('no file'); late(id); } });
  tell('sound'); remember(); void readAhead();
}
function go() {
  want = true;
  const id = current;
  audio.play().catch((e: Error) => { if (e.name !== 'AbortError') { note(`play refused: ${e.name}`); if (e.name === 'NotAllowedError') { want = false; tell('state'); } } });
  clearTimeout(watch);
  watch = window.setTimeout(() => { if (want && current === id && (audio.paused || audio.readyState < 2)) { note(`silent after ${LATE} ms, ready ${audio.readyState}, error ${audio.error?.code ?? '-'}`); late(id!); } }, LATE);
  tell('state');
}
/** One that does not start is passed over once. After that it is said, and not tried on and on. */
function late(id: string) {
  const s = sounds.get(id);
  if (missed++ < 1) { trouble = `“${s?.title ?? 'A sound'}” did not start, so it was skipped.`; note('skipped'); next(); return; }
  trouble = 'Playing stopped, because two sounds in a row did not start.'; note('gave up'); pause();
}

function repeat() { played++; note(`again, ${played}`); start(current!, part().start); }
function ended() {
  note('ended');
  if (!current) return;
  if (after(times(), played) === 'again') return repeat();
  next();
}
export function next() { const id = order.next(); if (id) { played = 1; note(`next -> "${sounds.get(id)?.title}"`); start(id); } else pause(); }
export function previous() {
  // As everywhere: first back to the beginning, then to the one before.
  if (at() > part().start + 3) { seek(part().start); if (!want) resume(); return; }
  const id = order.previous(); if (id) { played = 1; note(`back -> "${sounds.get(id)?.title}"`); start(id); }
}

const readyOnes = (p: Playlist) => p.order.filter(id => sounds.get(id)?.state === 'ready');
function use(p: Playlist) {
  if (listId === p.id) { order.update(readyOnes(p)); return; }
  listId = p.id; order = new Order(readyOnes(p), p.shuffle);
}
export function play(p: Playlist, id?: string) {
  use(p); missed = 0; played = 1; note(`tap in "${p.name}"`);
  if (id) { order.jump(id); start(id); } else next();
}
export function heavySet(p: Playlist) {
  const id = p.heavy; if (!id || sounds.get(id)?.state !== 'ready') return;
  use(p); missed = 0; played = 1; note('heavy set');
  order.interject(id); start(id);
}
export function pause() { want = false; clearTimeout(watch); place = at(); audio.pause(); remember(); tell('state'); }
/** Also after a call or Siri, and when iOS has taken the file away in between. */
export function resume() {
  if (!current) { const p = list(); if (p) play(p); return; }
  missed = 0; note(`play at ${Math.round(at())} s`);
  const { start: from, end } = part();
  if (audio.error || loaded !== current || !audio.src) { start(current, place); return; }
  if (audio.ended || (end && audio.currentTime >= end - 0.1)) { played = 1; seek(from); }
  go();
}
export const toggle = () => { if (want && !audio.paused) pause(); else resume(); };
export function seek(t: number) { place = Math.max(0, Math.min(t, lengthOf() - 0.05)); if (loaded === current) audio.currentTime = place; tell('state'); }

/** Times, trims, shuffle or the list have changed while it plays. */
export function changed() {
  const p = list(); if (!p) { if (listId && current) { pause(); stop(); } return; }
  order.update(readyOnes(p)); order.setShuffle(p.shuffle);
  if (current && !sounds.has(current)) { pause(); stop(); return; }
  if (loaded === current) audio.loop = loopsItself(times(), part());
  void readAhead(); tell('state');
}
function stop() { current = loaded = null; audio.removeAttribute('src'); audio.load(); tell('sound'); }
export function setShuffle(p: Playlist, on: boolean) { p.shuffle = on; void savePlaylist(p); if (listId === p.id) changed(); }

audio.addEventListener('playing', () => { missed = 0; clearTimeout(watch); note(`playing "${now()?.title}"`); controls(); position(); tell('state'); });
audio.addEventListener('pause', () => { if (!audio.ended && want && loaded === current && document.visibilityState) note('paused from outside or between two'); tell('state'); });
audio.addEventListener('ended', ended);
audio.addEventListener('error', () => {
  if (!audio.src) return;
  note(`audio error ${audio.error?.code}`);
  // No need to wait for what will not come.
  if (want && current && loaded === current) { clearTimeout(watch); late(current); }
});
audio.addEventListener('loadedmetadata', () => { if (place > 0.3 && Math.abs(audio.currentTime - place) > 0.5 && loaded === current) audio.currentTime = place; });
audio.addEventListener('seeked', () => position());
let kept = 0;
let close = 0;
audio.addEventListener('timeupdate', moved);
function moved() {
  if (loaded !== current || audio.seeking) return;
  const t = audio.currentTime, { end } = part();
  place = t;
  // The end that was dragged, which the file does not know about.
  if (end && t >= end && !audio.paused) { if (after(times(), played) === 'again') { played++; audio.currentTime = part().start; } else next(); return; }
  // iOS tells only four times a second where it is, so close to a dragged end it is asked once more.
  clearTimeout(close);
  if (end && end - t < 0.4 && !audio.paused) close = window.setTimeout(moved, (end - t) * 1000);
  if (Date.now() - kept > 5000) remember();
}
// --- Lock Screen and AirPods ---
function card(f: File) {
  const s = now(), m = navigator.mediaSession; if (!s || !m) return;
  m.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: list()?.name ?? 'Setlist', artwork: f.art });
}
/** A new name or picture for a sound. */
export async function renew(id: string) {
  const c = await db.cover(id).catch(() => undefined), f = files.get(id); if (!f) return;
  if (c) f.art = [{ src: c, sizes: '600x600', type: 'image/jpeg' }];
  if (id === loaded) card(f);
}
/** Set again at every start: iOS forgets those that were set before it played. */
function controls() {
  const m = navigator.mediaSession; if (!m) return;
  const set = (k: MediaSessionAction, f: (() => void) | null) => { try { m.setActionHandler(k, f); } catch { /* not known here */ } };
  set('play', () => { note('Lock Screen: play'); resume(); }); set('pause', () => { note('Lock Screen: pause'); pause(); });
  set('nexttrack', () => { note('Lock Screen: next'); missed = 0; next(); }); set('previoustrack', () => { note('Lock Screen: back'); missed = 0; previous(); });
  set('seekforward', null); set('seekbackward', null);
}
function position() { try { if (Number.isFinite(audio.duration)) navigator.mediaSession?.setPositionState({ duration: audio.duration, playbackRate: 1, position: Math.min(audio.currentTime, audio.duration) }); } catch { /* not exact enough for it */ } }

// --- Where it was left ---
function remember() { kept = Date.now(); if (current) void db.set('now', { list: listId, id: current, at: place }).catch(() => {}); }
export async function restore() {
  const was = await db.get<{ list: string; id: string; at: number }>('now'), p = was && playlist(was.list);
  if (!p || !sounds.get(was.id) || sounds.get(was.id)!.state !== 'ready') return;
  use(p); order.jump(was.id); current = was.id; place = was.at;
  await readAhead();
  // Loaded before play is pressed, so that the press itself can start it.
  if (current === was.id && !want && !loaded && files.has(was.id)) load(was.id, place);
  tell('sound');
}
/** Gets the first ones of the playlist on the screen ready, for the first press. */
export function warm(p: Playlist) { if (!current) for (const id of readyOnes(p).slice(0, 3)) void file(id); }
document.addEventListener('visibilitychange', () => { note(document.hidden ? 'went away' : 'came back'); if (document.hidden) remember(); });
