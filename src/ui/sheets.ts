// Every sheet: playlists, options, the trim, a SoundCloud playlist, settings, the Shortcut, and what was here before.
import * as api from '../api';
import { Refused, type Backup, type Gift, type Listing } from '../api';
import { LEAD, SHORT, beforeDrop, clock, handOn, long, many, partOf, size, sizeOf, source, timesOf, type Playlist, type Sound, type Times } from '../data';
import * as fetcher from '../fetcher';
import * as keep from '../keep';
import { log, note } from '../log';
import * as player from '../player';
import * as state from '../state';
import { copy, h, icon, tint, type Icon } from './dom';
import { ask, choice, sheet, toast, toggle } from './sheet';
import { aboutSheet, friendsSheet } from './people';
import { shareSheet } from './share';
import { Wave } from './wave';

const TIMES: [Times, string][] = [[1, 'Once'], [2, '2×'], [3, '3×'], [0, 'Until I skip']];
export const line = (i: Icon, name: string, hint: string, press: () => void, kind = '') => h('button', { class: `line ${kind}`, onclick: press }, icon(i, 22), h('span', { class: 'two' }, h('b', {}, name), hint && h('small', {}, hint)));
const LEADS = [0, 2, 3, 4, 8, 15].map(n => [n, n ? String(n) : 'None'] as [number, string]);
const named = (s: Sound) => s.title || `${source(s)} link`;

export async function free(): Promise<{ used: number; left: number }> { const e = await navigator.storage?.estimate?.().catch(() => undefined); return { used: e?.usage ?? 0, left: Math.max(0, (e?.quota ?? 0) - (e?.usage ?? 0)) }; }

// --- Playlists ---
export function playlistsSheet() {
  const s = sheet('Playlists');
  s.body.append(...state.playlists.map(p => { const list = state.soundsOf(p); return h('button', { class: `line${p.id === state.open ? ' on' : ''}`, 'aria-current': p.id === state.open && 'true', onclick: () => { state.show(p.id); s.close(); } }, h('span', { class: 'two' }, h('b', {}, p.name), h('small', {}, `${many(list.length, 'sound')}, ${long(list.reduce((n, x) => n + x.seconds, 0))}`)), p.id === state.open && icon('check')); }),
    line('plus', 'New playlist', '', () => { s.close(); void newPlaylist(); }));
}
export async function newPlaylist(): Promise<Playlist | null> { const name = await ask('New playlist', { label: 'Name', button: 'Create' }); if (!name) return null; const p = await state.create(name); state.show(p.id); return p; }

export function playlistSheet(p: Playlist) {
  const s = sheet(p.name), changed = () => { void state.savePlaylist(p); player.changed(); };
  const lead = h('div', { class: 'under', hidden: !p.atDrop }, h('h3', {}, 'Seconds before the drop'), choice('Seconds before the drop', LEADS, p.lead ?? LEAD, n => { p.lead = n; changed(); }), h('p', {}, 'A start you chose yourself for a sound comes first.'));
  s.body.append(
    line('pen', 'Rename', '', async () => { s.close(); const name = await ask('Rename playlist', { label: 'Name', value: p.name, button: 'Save' }); if (name) { p.name = name; await state.savePlaylist(p); } }),
    h('h3', {}, 'Play each sound'), choice('Play each sound', TIMES, p.times, t => { p.times = t; changed(); }), h('p', {}, `For sounds under ${SHORT} seconds. Longer songs play once, unless you choose otherwise for a song.`),
    toggle('Start before the drop', 'Skips the long beginning of every sound that has a drop', p.atDrop, on => { p.atDrop = on; lead.hidden = !on; changed(); }), lead,
    toggle('Shuffle', 'Nothing repeats until all have played', p.shuffle, on => player.setShuffle(p, on)));
  if (handOn(p, state.soundsOf(p)).sounds.length) s.body.append(line('share', 'Share playlist', 'Gives a friend a copy', () => { s.close(); shareSheet(p); }));
  if (p.from) s.body.append(line('again', 'Look for new songs', 'Adds what is new in the SoundCloud playlist. Removes nothing.', () => { s.close(); void importSheet(p.from!.link, p.id, p); }));
  s.body.append(line('trash', 'Delete playlist', '', () => { s.close(); const r = state.removePlaylist(p); player.changed(); toast(`Deleted “${p.name}”`, { button: 'Undo', press: () => { r.undo(); }, over: r.over }); }, 'danger'));
}

// --- One sound ---
export function removeSound(p: Playlist, id: string) {
  const s = state.sounds.get(id); if (!s) return;
  const r = state.remove(p, id); player.changed();
  toast(`Removed “${named(s)}”`, { button: 'Undo', press: () => { r.undo(); player.changed(); fetcher.wake(); }, over: () => { r.over(); if (s.inbox && !state.inside(id).length) fetcher.done([s.inbox]); } });
}
export async function rename(id: string) { const s = state.sounds.get(id); if (!s) return; const name = await ask('Name', { label: 'Name', value: s.suggested || s.title, button: 'Save' }); if (name) await named_(id, name); }
export async function named_(id: string, name: string) { const s = state.sounds.get(id); if (!s) return; await state.saveSound({ ...s, title: name || s.title, suggested: undefined }); void player.renew(id); }

export function soundSheet(id: string, p: Playlist) {
  const s = state.sounds.get(id); if (!s) return;
  const box = sheet(named(s)), go = (f: () => void) => () => { box.close(); f(); }, at = p.order.indexOf(id);
  const change = (x: Partial<Sound>) => { void state.saveSound({ ...state.sounds.get(id)!, ...x }); player.changed(); };
  if (s.state === 'ready') {
    // Where it is at the moment of opening this, and not of finding the line in it.
    const here = player.now()?.id === id ? player.at() : 0;
    if (here >= 1 && here < s.seconds - 1) box.body.append(line('check', `Always start at ${exact(here)}`, 'Where it is right now', go(() => {
      const was = state.sounds.get(id)!, end = was.end && was.end > here + 1 ? was.end : undefined; change({ start: Math.round(here * 100) / 100, end, trim: true });
      toast(`Starts at ${exact(here)} from now on.`, { button: 'Undo', press: () => change({ start: was.start, end: was.end, trim: was.trim }) });
    })));
    box.body.append(line('drop', 'Choose where it starts', partSaid(s, p), go(() => trimSheet(id, p))), line('pen', 'Rename', '', go(() => void rename(id))),
      h('h3', {}, 'Play this sound'), choice<string>('Play this sound', [['', 'As playlist'], ...TIMES.map(([t, n]) => [String(t), t === 0 ? '∞' : n] as [string, string])], s.times === undefined ? '' : String(s.times), t => change({ times: t === '' ? undefined : Number(t) as Times })),
      h('p', {}, s.times === undefined ? `Now: ${TIMES.find(([t]) => t === timesOf(s, p))![1].toLowerCase()}.` : '∞ plays until you skip.'),
      toggle('For the heavy set', 'One large button plays it at once', p.heavy === id, on => { if (on) p.heavy = id; else delete p.heavy; void state.savePlaylist(p); player.changed(); }),
      line('lists', 'Put in playlists', state.inside(id).map(x => x.name).join(', '), go(() => inSheet(id))));
    if (s.low) box.body.append(line('again', 'Try again for full quality', 'TikTok gave only the sound of the video', go(async () => { toast('Asking TikTok…', { ms: 30000 }); toast(await fetcher.better(s)); void player.renew(id); })));
  } else if (s.state === 'failed') box.body.append(h('p', {}, s.problem?.text ?? ''), line('again', 'Try again', '', go(() => void fetcher.again(s))));
  box.body.append(...(at > 0 ? [line('up', 'Move up', '', () => void state.move(p, p.order.indexOf(id), p.order.indexOf(id) - 1))] : []), ...(at < p.order.length - 1 ? [line('down', 'Move down', '', () => void state.move(p, p.order.indexOf(id), p.order.indexOf(id) + 1))] : []),
    line('copy', 'Copy link', s.link.replace(/^https:\/\/(www\.)?/, '').slice(0, 44), () => { void navigator.clipboard.writeText(s.link).then(() => toast('Copied'), () => toast('Could not copy')); }),
    line('trash', `Remove from ${p.name}`, '', go(() => removeSound(p, id)), 'danger'));
  if (s.state === 'ready') box.body.append(h('p', { class: 'fine' }, [source(s), s.size && size(s.size), s.low ? 'low quality' : '', s.levelled ? 'loudness evened out' : 'loudness as it came'].filter(Boolean).join(' · ')));
}
const partSaid = (s: Sound, p: Playlist) => { const { start, end } = partOf(s, p); return end ? `Plays ${clock(start)} to ${clock(end)}` : start ? `Starts at ${clock(start)}` : s.drop ? `Plays all of it. The drop is at ${clock(s.drop)}` : 'Plays all of it'; };

function inSheet(id: string) {
  const s = state.sounds.get(id)!, box = sheet(`“${s.title}” is in`);
  for (const p of state.playlists) box.body.append(toggle(p.name, many(p.order.length, 'sound'), p.order.includes(id), on => {
    if (on) void state.add([state.sounds.get(id) ?? s], p).then(player.changed); else removeSound(p, id);
  }));
  box.body.append(line('plus', 'New playlist', '', async () => { box.close(); const p = await newPlaylist(); if (p) await state.add([s], p); }));
}

// --- Start and end ---
const exact = (v: number) => `${clock(v)}.${Math.floor(v * 10 + 1e-6) % 10}`;
export function trimSheet(id: string, p: Playlist) {
  const s0 = state.sounds.get(id)!, length = s0.seconds, active = s0.trim ?? p.atDrop, was = active || s0.start !== undefined || s0.end !== undefined ? partOf({ ...s0, trim: true }, p) : { start: 0 };
  let start = was.start, end = was.end ?? length, on = active, hold: 'a' | 'b' | null = null, frame = 0;
  const box = sheet('Where it starts', { closed: () => cancelAnimationFrame(frame) }), canvas = h('canvas', { class: 'wave' }), wave = new Wave(canvas);
  const grip = (k: 'a' | 'b') => h('button', { class: `grip-${k}`, role: 'slider', 'aria-label': k === 'a' ? 'Start' : 'End', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(length)) }, h('i'));
  const a = grip('a'), b = grip('b'), field = h('div', { class: 'trim' }, canvas, a, b), ta = h('b'), tb = h('b');
  const say = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
  const listen = h('button', { class: 'plain', onclick: () => { if (player.now()?.id === id && !player.silent()) player.pause(); else if (player.now()?.id === id && player.at() > (on ? start : 0) && player.at() < end - 0.2) player.resume(); else preview(on ? start : 0); } }, 'Play');
  const here = h('button', { class: 'main', onclick: () => put('a', player.at()) }, 'Start here');
  const show = () => {
    for (const [e, v] of [[a, start], [b, end]] as const) { e.style.transform = `translate3d(${v / length * canvas.clientWidth}px,0,0)`; e.setAttribute('aria-valuenow', String(Math.round(v * 10) / 10)); e.setAttribute('aria-valuetext', `${v.toFixed(1)} seconds`); }
    ta.textContent = exact(start); tb.textContent = exact(end); field.classList.toggle('off', !on);
    const mine = player.now()?.id === id, at = mine ? player.at() : 0, sounding = mine && !player.silent();
    say(listen, sounding ? 'Pause' : 'Play'); say(here, at >= 0.5 ? `Start here, ${exact(at)}` : 'Start here'); here.disabled = at < 0.5 || at > end - 1;
    wave.draw(s0, { at: mine ? player.at() : on ? start : 0, length, start: on ? start : 0, end: on ? end : undefined, moving: false, mark: s0.drop });
  };
  const save = () => { const s = state.sounds.get(id); if (s) void state.saveSound({ ...s, start, end: end < length - 0.15 ? end : undefined, trim: on }); player.changed(); };
  const put = (k: 'a' | 'b', v: number, store = true) => { v = Math.round(v * 100) / 100; if (k === 'a') start = Math.max(0, Math.min(v, end - 1)); else end = Math.min(length, Math.max(v, start + 1)); if (!on) { on = true; sw.setAttribute('aria-checked', 'true'); } show(); if (store) save(); };
  const preview = (from: number) => { if (player.now()?.id !== id) player.play(p, id); else if (player.silent()) player.resume(); player.seek(from); watch(); };
  const watch = () => { cancelAnimationFrame(frame); show(); frame = requestAnimationFrame(watch); };
  field.addEventListener('pointerdown', e => { const x = wave.partAt(e.clientX) * length; hold = Math.abs(x - start) <= Math.abs(x - end) ? 'a' : 'b'; field.setPointerCapture(e.pointerId); put(hold, x, false); });
  field.addEventListener('pointermove', e => { if (hold) put(hold, wave.partAt(e.clientX) * length, false); });
  field.addEventListener('pointerup', () => { if (!hold) return; const k = hold; hold = null; save(); preview(k === 'a' ? start : Math.max(start, end - 2)); }); field.addEventListener('pointercancel', () => { hold = null; save(); });
  for (const [e, k] of [[a, 'a'], [b, 'b']] as const) e.addEventListener('keydown', ev => { const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[ev.key]; if (d) { ev.preventDefault(); put(k, (k === 'a' ? start : end) + d); } });
  /** A tap is a tenth of a second. Held, it goes on, and faster after a while. What it gives is heard afterwards. */
  const step = (k: 'a' | 'b', by: number, name: string) => {
    let timer = 0, n = 0; const move = (d: number) => put(k, (k === 'a' ? start : end) + by * d, false), hear = () => { save(); preview(k === 'a' ? start : Math.max(start, end - 2)); };
    const more = () => { move(++n > 25 ? 1 : n > 8 ? 0.3 : 0.1); timer = window.setTimeout(more, 90); }, stop = () => { if (!timer) return; clearTimeout(timer); timer = 0; if (n) { hear(); setTimeout(() => { n = 0; }, 60); } };
    return h('button', { class: 'round', 'aria-label': name, onpointerdown: () => { n = 0; clearTimeout(timer); timer = window.setTimeout(more, 350); }, onpointerup: stop, onpointercancel: stop, onpointerleave: stop, onclick: () => { if (!n) { move(0.1); hear(); } } }, by < 0 ? '−' : '+');
  };
  const nudge = (k: 'a' | 'b', out: HTMLElement, name: string) => h('div', { class: 'nudge' }, step(k, -1, `${name} earlier`), h('span', { class: 'two' }, h('small', {}, name), out), step(k, 1, `${name} later`));
  const sw = toggle('Play only this part', 'The file itself stays whole', on, v => { on = v; show(); save(); });
  tint(box.body, s0.tint);
  const early = s0.drop === undefined ? 0 : beforeDrop(s0.drop, p), lead = p.lead ?? LEAD;
  box.body.append(h('p', {}, 'Play it and tap “Start here” when the part you want begins, or drag the left line.'), field, h('div', { class: 'row here' }, listen, here), h('div', { class: 'row' }, nudge('a', ta, 'Start'), nudge('b', tb, 'End')),
    s0.drop ? h('button', { class: 'plain', onclick: () => { put('a', early); preview(early); } }, lead ? `${lead} s before the drop, ${clock(early)}` : `At the drop, ${clock(early)}`) : h('p', {}, 'No clear drop was found in this one.'), sw,
    h('button', { class: 'plain', onclick: () => {
      start = 0; end = length; on = false; sw.setAttribute('aria-checked', 'false'); const s = state.sounds.get(id);
      // In a playlist that starts before the drop, "all of it" has to be said.
      if (s) void state.saveSound({ ...s, start: undefined, end: undefined, trim: p.atDrop ? false : undefined }); player.changed(); show();
    } }, 'Use all of it'));
  requestAnimationFrame(show); setTimeout(show, 350); watch();
}

// --- A SoundCloud playlist, or one from a friend ---
const REASON = { protected: 'Only plays in SoundCloud', preview: 'Only a preview without Go+', blocked: 'Blocked in Canada', ok: '' };
/** With `only`, just what is new since the last time. */
export async function importSheet(link: string, into: string, only?: Playlist, gift?: Gift) {
  const theirs = link.includes('#playlist='), box = sheet(only ? 'New songs' : theirs ? gift?.name ?? 'Shared playlist' : 'SoundCloud playlist', { full: true }), wait = h('p', { class: 'wait' }, theirs ? 'Getting the list…' : 'Asking SoundCloud for the songs…'); box.body.append(wait);
  let x: Listing; try { x = await api.list(link); } catch (e) {
    wait.textContent = e instanceof Refused ? fetcher.say(e.code, e.message).replace(/\.$/, '') + '.' : 'That did not work.';
    if (e instanceof Refused && e.code === 'over') { if (gift) fetcher.settled(gift); return; }
    box.body.append(h('button', { class: 'plain', onclick: () => { box.close(); void importSheet(link, into, only, gift); } }, 'Try again')); return;
  }
  if (!box.body.isConnected) return;
  const known = new Set(only?.from?.known), list = only ? x.tracks.filter(t => !known.has(t.id)) : x.tracks, can = list.filter(t => t.state === 'ok'), picked = new Set(can.map(t => t.id)), { left } = await free();
  if (!list.length) { wait.textContent = `Nothing new. SoundCloud lists ${many(x.tracks.length, 'song')}, and you have seen them all.`; return; }
  const sum = h('p', { class: 'sum' }), all = h('button', { class: 'plain' }), add = h('button', { class: 'main' });
  const rows = list.map(t => {
    const ok = t.state === 'ok', have = state.sounds.get(t.id)?.state === 'ready';
    const b = h('button', { class: 'line pick', role: 'checkbox', 'aria-checked': String(ok), disabled: !ok, onclick: () => { if (picked.has(t.id)) picked.delete(t.id); else picked.add(t.id); show(); } }, h('i', { class: 'box' }, icon('check', 16)), h('span', { class: 'two' }, h('b', {}, t.title || 'TikTok sound'), h('small', {}, ok ? have ? 'Already on this iPhone' : t.artist : REASON[t.state])), h('span', { class: 'length' }, clock(t.seconds)));
    return { t, b };
  });
  const targets: [string, string][] = only ? [] : [['', 'New playlist'], ...state.playlists.map(p => [p.id, p.name] as [string, string])];
  // Everybody starts with a playlist called Gym.
  const taken = (n: string) => state.playlists.some(p => p.name === n); let called = x.title;
  if (x.shared && taken(called)) { if (x.shared.by) called = `${x.title} from ${x.shared.by}`; for (let i = 2, n = called; taken(called); i++) called = `${n} ${i}`; }
  const same = state.playlists.find(p => p.from?.link === x.link); let target = same?.id ?? '';
  const show = () => {
    for (const { t, b } of rows) b.setAttribute('aria-checked', String(picked.has(t.id)));
    const mine = can.filter(t => picked.has(t.id)), fresh = mine.filter(t => state.sounds.get(t.id)?.state !== 'ready'), need = fresh.reduce((n, t) => n + sizeOf(t.seconds), 0), locked = list.length - can.length;
    sum.replaceChildren(h('b', {}, `${many(mine.length, 'song')}, ${long(mine.reduce((n, t) => n + t.seconds, 0))}`), h('br'), `About ${size(need)} to get. ${size(left)} free.`, ...(locked ? [h('br'), `${many(locked, 'song')} cannot be had.`] : []));
    sum.classList.toggle('bad', need > left); all.textContent = picked.size ? 'Untick all' : 'Tick all'; add.textContent = mine.length ? `Add ${many(mine.length, 'song')}` : 'Nothing ticked'; add.disabled = !mine.length || need > left;
  };
  all.onclick = () => { if (picked.size) picked.clear(); else for (const t of can) picked.add(t.id); show(); };
  add.onclick = async () => {
    add.disabled = true;
    const p = only ?? (target ? state.playlist(target) : undefined) ?? await state.create(called), at = Date.now(), made = !only && !target;
    const seen = new Set([...(p.from?.link === x.link || !p.from ? p.from?.known ?? [] : []), ...x.tracks.map(t => t.id)]);
    // One from a friend brings its options along, but never changes those of a playlist that is here already. Being a copy, it follows nothing.
    if (x.shared && made) Object.assign(p, { times: x.shared.times, atDrop: x.shared.atDrop, lead: x.shared.lead, heavy: x.shared.heavy && picked.has(x.shared.heavy) ? x.shared.heavy : undefined });
    // A playlist follows the one it was made from. One made by hand that gets songs put in does not.
    if (!x.shared && (only || !target || p.from?.link === x.link)) p.from = { link: x.link, known: [...seen] };
    await state.add(can.filter(t => picked.has(t.id)).map((t, i) => state.sounds.get(t.id) ?? { id: t.id, link: t.link, title: t.title, artist: t.artist, seconds: t.seconds, cover: t.cover, start: t.start, end: t.end, trim: t.trim, times: t.times, added: at + i, state: 'waiting' as const }), p);
    if (gift) fetcher.settled(gift);
    note(`took ${picked.size} of ${x.tracks.length} songs into "${p.name}"`); state.show(p.id); box.close(); fetcher.wake();
  };
  const pick = h('select', { 'aria-label': 'Put them in', onchange: () => { target = pick.value; } }, ...targets.map(([v, n]) => h('option', { value: v }, v ? n : `New playlist “${called}”`))); pick.value = target;
  box.title.textContent = only ? `New in “${x.title}”` : x.title;
  box.body.classList.add('import');
  box.body.replaceChildren(...(x.shared ? [h('p', {}, `${x.shared.by ? `From ${x.shared.by}` : 'Shared with you'} on ${new Date(x.shared.at).toLocaleDateString('en-CA', { dateStyle: 'medium' })}. It becomes yours to change, and theirs stays as it is.`)] : []), sum, ...(only ? [] : [h('label', { class: 'into' }, 'Put them in', pick)]), all, h('div', { class: 'songs' }, ...rows.map(r => r.b)), h('div', { class: 'foot' }, add, h('p', { class: 'fine' }, 'Keep Setlist open until they are here. You can play the first ones right away.'), gift && h('button', { class: 'plain', onclick: () => { fetcher.settled(gift); box.close(); } }, 'No thanks')));
  show();
}

// --- Settings ---
export async function settingsSheet() {
  const s = sheet('Settings'), { used, left } = await free(), kept = await navigator.storage?.persisted?.().catch(() => false), ready = [...state.sounds.values()].filter(x => x.state === 'ready');
  s.body.append(...[
    h('div', { class: 'stat' }, h('b', {}, size(ready.reduce((n, x) => n + (x.size ?? 0), 0) || 0)), h('span', {}, `${many(ready.length, 'sound')} on this iPhone. ${size(used)} used in all, ${size(left)} free.`), h('small', {}, kept ? 'iOS has agreed to keep them.' : 'iOS may clear them if the iPhone runs out of room.')),
    api.me().owner && line('people', 'Friends', 'Invite them, or turn off their access', () => void friendsSheet()),
    line('plus', 'Add from the share sheet', 'How to make the Shortcut', () => shortcutSheet()),
    line('again', 'Get everything back', keep.failing ? 'The last backup did not work. It is tried again after the next change.' : keep.savedAt ? `Backup of ${new Date(keep.savedAt).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}` : 'After iOS has cleared the app', () => void backSheet()),
    line('copy', 'Copy report', 'What happened lately, to find a fault', async () => { await navigator.clipboard.writeText(await report()).then(() => toast('Copied'), () => toast('Could not copy')); }),
    line('lock', 'Privacy and about', 'What is kept, and where', () => aboutSheet()),
    line('close', 'Forget the passcode', 'The sounds stay', () => { s.close(); api.onLocked.then(); }),
    h('p', { class: 'fine' }, `Setlist ${__VERSION__}${api.me().name ? `, ${api.me().name}` : ''}`)].filter(e => e instanceof Node));
}
export async function report() {
  const e = await free(), list = [...state.sounds.values()], n = (k: string) => list.filter(s => s.state === k).length;
  return [`Setlist ${__VERSION__}, ${navigator.userAgent}`, `Home Screen: ${matchMedia('(display-mode: standalone)').matches}, kept: ${await navigator.storage?.persisted?.()}, used ${size(e.used)}, free ${size(e.left)}`, `sounds: ${n('ready')} ready, ${n('waiting')} waiting, ${n('failed')} failed`, ...list.filter(s => s.problem).slice(0, 20).map(s => `  ${s.problem!.code}: ${s.link}`), ...log()].join('\n');
}

export const value = (name: string, text: string) => { const b = h('button', { class: 'plain small', 'aria-label': `Copy ${name}`, onclick: () => void copy(text, b) }, 'Copy'); return h('div', { class: 'value' }, h('span', { class: 'two' }, h('small', {}, name), h('code', {}, text)), b); };
export function shortcutSheet() {
  const s = sheet('The Shortcut', { full: true }), address = `${location.origin}/api/inbox`;
  s.body.append(h('p', {}, 'Made once, it puts “Setlist” into the share sheet of TikTok and SoundCloud. What you share waits online and comes in the next time you open Setlist.'),
    value('Address', address), value('Passcode', api.passcode()),
    h('ol', { class: 'steps' },
      h('li', {}, 'Open the ', h('b', {}, 'Shortcuts'), ' app, tap ', h('b', {}, '+'), ', and name it ', h('b', {}, 'Setlist'), '.'),
      h('li', {}, 'Tap the ', h('b', {}, 'ⓘ'), ' and turn on ', h('b', {}, 'Show in Share Sheet'), '. At the top of the shortcut, let it receive only ', h('b', {}, 'URLs'), ' and ', h('b', {}, 'Text'), '.'),
      h('li', {}, 'Add the action ', h('b', {}, 'Get Contents of URL'), ' and paste the address above into it.'),
      h('li', {}, 'Open that action with its arrow. Method: ', h('b', {}, 'POST'), '. Request Body: ', h('b', {}, 'JSON'), '.'),
      h('li', {}, 'Add a ', h('b', {}, 'Text'), ' field named ', h('code', {}, 'key'), ' and paste the passcode as its text.'),
      h('li', {}, 'Add a second ', h('b', {}, 'Text'), ' field named ', h('code', {}, 'link'), ' and choose ', h('b', {}, 'Shortcut Input'), ' as its text.'),
      h('li', {}, 'Add the action ', h('b', {}, 'Show Notification'), ' and choose ', h('b', {}, 'Contents of URL'), ' as its text. It will say “Added”.')),
    h('p', {}, 'In TikTok: Share, then More, then Setlist. The first time, iOS asks whether the shortcut may connect to this address.'));
}

// --- What was here before ---
export async function backSheet(known?: Backup) {
  const s = sheet('Get everything back'), wait = h('p', { class: 'wait' }, 'Looking for the backup…'); s.body.append(wait);
  let b: Backup | null | undefined = known; try { b ??= await api.backup(); } catch (e) { wait.textContent = e instanceof Refused ? e.message : 'That did not work.'; return; }
  if (!b?.data.sounds.length) { wait.textContent = 'There is no backup yet. One is made by itself after you add something.'; return; }
  const missing = b.data.sounds.filter(x => state.sounds.get(x.id!)?.state !== 'ready').length, when = new Date(b.at).toLocaleDateString('en-CA', { dateStyle: 'long' });
  wait.replaceWith(h('div', { class: 'stat' }, h('b', {}, many(b.data.sounds.length, 'sound')), h('span', {}, `${b.data.playlists.map(p => p.name).join(', ')}. From ${when}.`)),
    h('p', {}, missing ? `${many(missing, 'sound')} will be fetched again from TikTok and SoundCloud. Any that were removed there since are lost, and will say so.` : 'All of them are on this iPhone already.'),
    h('button', { class: 'main', disabled: !missing && !known, onclick: async () => { s.close(); const n = await keep.restore(b); player.changed(); fetcher.wake(); toast(`Getting ${many(n, 'sound')} back. Keep Setlist open.`); } }, 'Get everything back'),
    ...(known ? [h('button', { class: 'plain', onclick: () => { s.close(); void keep.startNew(); } }, 'Start new instead')] : []));
}
