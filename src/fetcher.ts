// Gets what waits, a few at a time, and goes on where it stopped: what is still to be had is in the database, not here.
import * as api from './api';
import { Refused } from './api';
import type { Playlist, Sound } from './data';
import * as db from './db';
import { listen as hear, tintOf } from './listen';
import { note } from './log';
import { add, arrived, inside, playlists, savePlaylist, saveSound, setProgress, sounds } from './state';

const AT_ONCE = 3, AGAIN = 2;
const busy = new Set<string>(), tries = new Map<string, number>();
let quiet = 0, timer = 0;
/** The app tells these in its own way. */
export const told: { already: (s: Sound) => void; playlist: (link: string, into: string) => void; arrived: (s: Sound) => void; gifts: () => void } = { already() {}, playlist() {}, arrived() {}, gifts() {} };

/** Codes that will not change by trying again at once. */
const FINAL = new Set(['link', 'host', 'redirects', 'none', 'gone', 'blocked', 'preview', 'protected', 'changed', 'long', 'check']);
const SAY: Record<string, string> = {
  none: 'Not available in Canada, or removed', gone: 'The video is gone or private', check: 'TikTok is checking browsers at the moment. The link is kept, so try later',
  blocked: 'SoundCloud blocks it in Canada', preview: 'Only a preview without Go+', protected: 'Only plays in SoundCloud', audio: 'The audio did not come through',
  refused: 'SoundCloud refused. Try later', network: 'No answer. Try later', full: 'No room left on this iPhone', long: 'Too long to keep',
  changed: 'SoundCloud has changed something. Setlist needs an update', link: 'That link leads to no sound', fault: 'Something broke on the server',
};
export const say = (code: string, text: string) => SAY[code] ?? text;

export const waiting = () => [...sounds.values()].filter(s => s.state === 'waiting');
const isOffline = () => !navigator.onLine;

export function wake() { quiet = 0; clearTimeout(timer); pump(); }
function later(ms: number) { quiet = Date.now() + ms; clearTimeout(timer); timer = window.setTimeout(pump, ms + 20); }

function pump() {
  if (!api.passcode() || api.access.off || isOffline() || Date.now() < quiet) { void awake(); return; }
  // In the order of the playlists, so that the first ones can be played first.
  for (const p of playlists) for (const id of p.order) {
    if (busy.size >= AT_ONCE) { void awake(); return; }
    const s = sounds.get(id);
    if (s?.state === 'waiting' && !busy.has(id)) { busy.add(id); void fetchOne(s).finally(() => { busy.delete(id); setProgress(id, null); pump(); }); }
  }
  void awake();
}

async function fetchOne(s: Sound) {
  const was = s.id, began = Date.now();
  try {
    setProgress(was, 0);
    const { about, data, type } = await api.sound(s.link, part => setProgress(was, part));
    const known = sounds.get(was); if (!known) return;
    // Names given by hand stay.
    const mine = known.title && !was.startsWith('new:');
    const got: Sound = {
      ...known, id: about.id, link: about.link || known.link, title: mine ? known.title : about.title, artist: known.artist || about.artist, seconds: about.seconds || known.seconds,
      state: 'ready', problem: undefined, low: about.from === 'video' || undefined, levelled: about.levelled, size: data.byteLength, type, suggested: mine ? undefined : about.suggested, cover: about.cover ?? known.cover, looked: false,
    };
    const { already } = await arrived(was, got, data);
    if (known.inbox) done([known.inbox]);
    note(`fetched "${got.title}" from ${about.from}, server ${about.ms}ms, in all ${Date.now() - began}ms`);
    if (already) { told.already(already); return; }
    tries.delete(was); told.arrived(got);
    void picture(got.id).then(() => look(got.id));
  } catch (e) { await failed(was, e); }
}

async function failed(id: string, e: unknown) {
  const s = sounds.get(id); if (!s) return;
  const name = (e as Error)?.name, code = e instanceof Refused ? e.code : name === 'QuotaExceededError' ? 'full' : name === 'AbortError' ? 'offline' : 'fault';
  note(`fetch failed ${code}: ${e instanceof Refused ? (e.more.steps ?? [e.message]).join(' / ') : String(e).slice(0, 120)}`);
  if (code === 'key' || code === 'setup' || code === 'off' || code === 'month') { later(3600e3); return; }
  // Too much at once, or the server cannot look up the passcode: the row waits, and is asked for again.
  if (code === 'busy' || code === 'later') { later(300e3); return; }
  if (code === 'offline') { later(isOffline() ? 3600e3 : 5000); return; }
  if (code === 'playlist') { const into = inside(id)[0]; if (into) { into.order = into.order.filter(x => x !== id); await savePlaylist(into); } sounds.delete(id); await db.dropSounds([id]); if (s.inbox) done([s.inbox]); told.playlist(s.link, into?.id ?? ''); return; }
  const n = (tries.get(id) ?? 0) + 1; tries.set(id, n);
  if (!FINAL.has(code) && code !== 'full' && n <= AGAIN) { later(3000 * n); return; }
  const more = e instanceof Refused ? e.more.suggested : undefined;
  await saveSound({ ...s, state: 'failed', problem: { code, text: say(code, (e as Error).message) }, suggested: s.suggested ?? more });
}

export async function again(s: Sound) { tries.delete(s.id); await saveSound({ ...s, state: 'waiting', problem: undefined }); wake(); }
/** For one that came in low quality: the one that is here stays until a better one has arrived. */
export async function better(s: Sound): Promise<string> {
  try {
    const { about, data, type } = await api.sound(s.link, part => setProgress(s.id, part));
    if (about.from === 'video') return 'Still only the low quality. Try again later.';
    const fresh = { ...(sounds.get(s.id) ?? s), low: undefined, type, size: data.byteLength, levelled: about.levelled, looked: false };
    await db.storeAudio(fresh, data); await saveSound(fresh); void look(s.id);
    return 'Now in full quality.';
  } catch (e) { return e instanceof Refused ? say(e.code, e.message) + '.' : 'That did not work.'; }
  finally { setProgress(s.id, null); }
}

/** The id a link already tells, to find what is here without asking anybody. */
const idIn = (link: string) => { const m = /tiktok\.com\/music\/(?:[^/?]*-)?(\d{6,25})/.exec(link); return m ? `tt:${m[1]}` : null; };
const isShared = (link: string) => /\/#playlist=[a-z2-9]{16}(?![a-z0-9])/.test(link);
export const isPlaylist = (link: string) => isShared(link) || /soundcloud\.com\/[^/]+\/sets\//.test(link);
export const linksIn = (text: string) => [...new Set((text.match(/https?:\/\/[^\s"'<>]+/gi) ?? []).filter(l => { try { return isShared(l) || /(^|\.)(tiktok|soundcloud)\.com$/.test(new URL(l).hostname); } catch { return false; } }))];

export async function addLink(link: string, p: Playlist, inbox?: string) {
  const id = idIn(link), here = (id && sounds.get(id)) || [...sounds.values()].find(s => s.link === link || (inbox && s.inbox === inbox));
  if (here) { if (inbox && here.state === 'ready') done([inbox]); if (!inbox || here.state === 'ready') told.already(here); return; }
  const from = /soundcloud/.test(link) ? 'SoundCloud' : 'TikTok';
  await add([{ id: id ?? `new:${crypto.randomUUID()}`, link, title: '', artist: '', seconds: 0, added: Date.now(), state: 'waiting', inbox }], p);
  note(`added a link from ${from}${inbox ? ' through the Shortcut' : ''}`);
  wake();
}

// --- The inbox of the Shortcut ---
const gone = new Set<string>();
/** Only once the sound is stored, or the row was deleted. */
export function done(ids: string[]) { for (const id of ids) gone.add(id); api.clearInbox([...gone]).then(() => { for (const id of ids) gone.delete(id); }, () => {}); }
let asking = false;
/** Playlists the owner has sent. They wait to be looked at, as nobody wants one to open in the middle of a set. */
export let gifts: api.Gift[] = [];
export function settled(g: api.Gift) { gifts = gifts.filter(x => x !== g); done([g.id]); told.gifts(); }
export async function collect(into: () => Playlist) {
  if (asking || !api.passcode() || isOffline()) return;
  asking = true;
  try {
    const { links, shares = [] } = await api.inbox();
    gifts = shares.filter(g => !gone.has(g.id)); told.gifts();
    for (const w of links) {
      if (gone.has(w.id)) continue;
      if (isPlaylist(w.link)) { done([w.id]); told.playlist(w.link, into().id); } else await addLink(w.link, into(), w.id);
    }
    if (gone.size) done([...gone]);
  } catch { /* the next time */ } finally { asking = false; }
}

// --- Pictures, waveforms and drops, one at a time and only while the app is in sight ---
async function picture(id: string): Promise<void> {
  const s = sounds.get(id); if (!s?.cover || s.thumb) return;
  try {
    const bitmap = await createImageBitmap(await api.cover(s.cover)), side = Math.min(bitmap.width, bitmap.height);
    const draw = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: n < 50 })!; g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, n, n); return { c, g }; };
    const large = draw(600).c.toDataURL('image/jpeg', 0.84), thumb = draw(120).c.toDataURL('image/jpeg', 0.8), tint = tintOf(draw(24).g.getImageData(0, 0, 24, 24).data);
    bitmap.close();
    await db.saveCover(id, large);
    const now = sounds.get(id); if (now) await saveSound({ ...now, thumb, tint });
  } catch (e) { note(`no picture for "${s.title}": ${(e as Error).message?.slice(0, 60)}`); }
}
let looking = false; const due: string[] = [];
export async function look(id?: string) {
  if (id) due.push(id);
  if (looking) return;
  looking = true;
  try {
    while (due.length && !document.hidden) {
      const next = due.shift()!, s = sounds.get(next); if (!s || s.state !== 'ready' || s.looked) continue;
      const data = await db.audio(next); if (!data) continue;
      let seen: Partial<Sound> = {};
      try { const x = await hear(data); seen = { peaks: x.peaks, drop: x.drop, seconds: Math.round(x.seconds * 100) / 100 }; } catch { note(`"${s.title}" cannot be decoded`); }
      const fresh = sounds.get(next); if (fresh) await saveSound({ ...fresh, ...seen, looked: true });
      await new Promise(ok => setTimeout(ok, 30));
    }
  } finally { looking = false; }
}
/** What was left undone when the app was closed. */
export function catchUp() { for (const s of sounds.values()) if (s.state === 'ready') { if (!s.looked && !due.includes(s.id)) due.push(s.id); } void look(); void (async () => { for (const s of [...sounds.values()]) if (s.state === 'ready' && s.cover && !s.thumb && !isOffline() && !document.hidden) await picture(s.id); })(); }

// --- The screen stays on while a playlist comes in, as iOS stops web apps in the background ---
let lock: WakeLockSentinel | null = null;
async function awake() {
  const need = !document.hidden && !isOffline() && !api.access.off && !api.access.full && waiting().length > 2;
  if (!need) { const l = lock; lock = null; await l?.release().catch(() => {}); return; }
  if (lock && !lock.released) return;
  try { lock = await navigator.wakeLock.request('screen'); } catch { /* low battery, or too old */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
addEventListener('online', wake);
