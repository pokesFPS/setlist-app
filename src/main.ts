import * as api from './api';
import { Refused } from './api';
import { long, many } from './data';
import * as fetcher from './fetcher';
import * as keep from './keep';
import { note } from './log';
import * as player from './player';
import * as state from './state';
import { h, icon } from './ui/dom';
import { List } from './ui/list';
import { handed, handedOn, installed, invited, shouldInstall, welcome } from './ui/people';
import { Playing } from './ui/playing';
import { ask, sheets, toast } from './ui/sheet';
import { backSheet, importSheet, named_, playlistSheet, playlistsSheet, settingsSheet, soundSheet, trimSheet } from './ui/sheets';

const since = new Map<string, number>();
const name = h('span'), count = h('p', { class: 'count' }), busy = h('p', { class: 'busy', role: 'status', hidden: true }), heavyName = h('small');
const heavy = h('button', { class: 'heavy-button', onclick: () => player.heavySet(state.current()) }, icon('barbell', 28), h('span', { class: 'two' }, h('b', {}, 'Heavy set'), heavyName));
const paste = h('button', { class: 'main paste', onclick: () => void pasted() }, icon('paste', 22), 'Paste link'), shuffle = h('button', { class: 'square', 'aria-label': 'Shuffle', onclick: () => player.setShuffle(state.current(), !state.current().shuffle) }, icon('shuffle')), start = h('button', { class: 'square', 'aria-label': 'Play the playlist', onclick: () => player.play(state.current()) }, icon('play', 24));
const hello = h('h2'), empty = h('div', { class: 'empty' }, icon('barbell', 54), hello, h('p', {}, 'In TikTok or SoundCloud, tap Share and copy the link. Then tap Paste link.'));
const giftName = h('b'), giftHint = h('small'), gift = h('button', { class: 'gift', hidden: true, onclick: () => { const g = fetcher.gifts[0]; if (g) void importSheet(`#playlist=${g.share}`, state.open, undefined, g); } }, icon('share', 24), h('span', { class: 'two' }, giftName, giftHint), icon('right', 20));
const app = h('main', { class: 'app' });
const list = new List({
  play: id => { const s = state.sounds.get(id); if (s?.state === 'ready') { if (player.now()?.id === id && player.list()?.id === state.open) { if (player.silent()) player.resume(); else playing.show(true); } else player.play(state.current(), id); } else soundSheet(id, state.current()); },
  more: id => soundSheet(id, state.current()), again: id => { const s = state.sounds.get(id); if (s) void fetcher.again(s); }, name: (id, n) => void named_(id, n),
}, app);
app.append(h('header', { class: 'top' }, h('button', { class: 'title', 'aria-label': 'Choose a playlist', onclick: playlistsSheet }, h('h1', {}, name), icon('down', 22)), h('span', { class: 'tools' }, h('button', { class: 'round', 'aria-label': 'Options for this playlist', onclick: () => playlistSheet(state.current()) }, icon('more')), h('button', { class: 'round', 'aria-label': 'Settings', onclick: () => void settingsSheet() }, icon('gear')))),
  count, h('div', { class: 'acts' }, paste, shuffle, start), gift, heavy, busy, list.el, empty);

const playing = new Playing({
  more: () => { const s = player.now(), p = player.list(); if (s && p) soundSheet(s.id, p); },
  loop: () => { const s = player.now(); if (!s) return; const t = player.times(); void state.saveSound({ ...s, times: ([1, 2, 3, 0] as const)[([1, 2, 3, 0].indexOf(t) + 1) % 4] }); player.changed(); },
  heavy: () => { const p = player.list(), s = player.now(); if (!p || !s) return; if (p.heavy) player.heavySet(p); else { p.heavy = s.id; void state.savePlaylist(p); player.changed(); toast(`“${s.title}” is for the heavy set now`); } },
  shuffle: () => { const p = player.list(); if (p) player.setShuffle(p, !p.shuffle); },
  moved: open => { app.inert = open; playing.mini.inert = open; },
});

const rowState = (id: string) => ({ on: player.now()?.id === id, offline: !navigator.onLine, since: since.get(id) });
function head() {
  const p = state.current(), all = state.soundsOf(p), waits = all.filter(s => s.state === 'waiting').length, h1 = p.heavy && state.sounds.get(p.heavy);
  name.textContent = p.name; count.textContent = all.length ? `${many(all.length, 'sound')}, ${long(all.reduce((n, s) => n + s.seconds, 0))}` : '';
  empty.hidden = all.length > 0; heavy.hidden = !h1 || h1.state !== 'ready'; if (h1) heavyName.textContent = h1.title;
  start.hidden = shuffle.hidden = !all.some(s => s.state === 'ready'); shuffle.setAttribute('aria-pressed', String(p.shuffle)); shuffle.classList.toggle('on', p.shuffle);
  hello.textContent = api.me().name ? `Welcome, ${api.me().name}` : 'Nothing here yet';
  const g = fetcher.gifts[0]; gift.hidden = !g; if (g) { giftName.textContent = g.name; giftHint.textContent = `Shared with you, ${many(g.count, 'sound')}`; }
  const full = api.access.full && waits > 0;
  busy.hidden = waits < 3 && !api.access.off && !full; busy.textContent = api.access.off ? 'Adding has been turned off for your passcode. What is on this iPhone still plays.' : full ? 'This month’s allowance for new sounds is used up. What waits comes in by itself when there is room again. The rest still plays.' : `${waits} still to come. Keep Setlist open.`;
}
let drawing = 0, changedList = false;
/** At most once a frame, however much changes. */
function draw(lists = false) { changedList ||= lists; drawing ||= requestAnimationFrame(() => { drawing = 0; head(); list.show(state.current(), rowState); if (changedList) { changedList = false; player.changed(); } }); }

state.listen((kind, id) => {
  if (kind === 'progress' && id) { if (state.progress.has(id)) { if (!since.has(id)) { since.set(id, Date.now()); setTimeout(() => list.one(id, rowState(id)), 8200); } } else since.delete(id); list.one(id, rowState(id)); return; }
  if (kind === 'sound' && id) { if (player.now()?.id === id) playing.update(); void player.renew(id); }
  if (kind === 'open') app.scrollTop = 0;
  draw(kind !== 'open');
});
player.listen(what => { if (what === 'sound') draw(); });

// --- Adding ---
async function pasted() {
  let text = ''; try { text = await navigator.clipboard.readText(); } catch { /* not allowed, so it is pasted by hand */ }
  let links = fetcher.linksIn(text);
  if (!links.length) { text = await ask('Add a link', { label: 'TikTok or SoundCloud link', button: 'Add', type: 'url', hint: text ? 'What you copied is not a TikTok or SoundCloud link.' : undefined }) ?? ''; if (!text) return; links = fetcher.linksIn(text); if (!links.length) { toast('That is not a TikTok or SoundCloud link.'); return; } }
  await take(links);
}
async function take(links: string[]) {
  const p = state.current();
  for (const l of links) if (fetcher.isPlaylist(l)) await importSheet(l, p.id); else await fetcher.addLink(l, p);
  if (api.access.off) toast('Adding has been turned off for your passcode. The link is kept.');
  else if (!navigator.onLine) toast('No connection. It comes by itself once there is one.');
}
const reveal = (id: string) => { playing.show(false); setTimeout(() => list.reveal(id), 60); };
fetcher.told.already = s => {
  if (s.state !== 'ready') { toast(s.state === 'waiting' ? 'That one is already on its way.' : 'That one is already in the list.'); return; }
  const p = state.current(), where = state.inside(s.id);
  if (where.includes(p)) toast(`“${s.title}” is already in ${p.name}.`, { button: 'Show', press: () => reveal(s.id) });
  else toast(`“${s.title}” is already in ${where[0]?.name ?? 'Setlist'}.`, { button: `Add to ${p.name}`, press: () => void state.add([s], p).then(() => { reveal(s.id); }) });
};
fetcher.told.playlist = (link, into) => void importSheet(link, into);
fetcher.told.gifts = () => draw();
fetcher.told.arrived = () => { player.changed(); player.warm(state.current()); };

// --- The door ---
function gate(code = invited()) {
  if (document.querySelector('.gate')) return;
  app.inert = true; playing.show(false); playing.mini.inert = true;
  const link = handed();
  if (shouldInstall()) document.body.append(link ? handedOn(link, () => door(code)) : welcome(code, () => door(code))); else door(code);
}
function door(code: string) {
  const say = h('p', { role: 'alert' }), input = h('input', { 'aria-label': 'Passcode', placeholder: 'xxxx-xxxx-xxxx-xxxx', value: code, autocapitalize: 'none', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go' }), go = h('button', { class: 'main', type: 'submit' }, 'Open');
  const open = async () => {
    if (!input.value.trim()) { input.focus(); return; }
    go.disabled = true; say.textContent = ''; api.setPasscode(input.value);
    try {
      await api.check(); form.remove(); app.inert = playing.open; playing.mini.inert = false;
      const link = handed(); if (location.hash) history.replaceState(null, '', '/');
      draw(); await inside(); void keep.entered(); if (link) void importSheet(link, state.open);
    } catch (x) { api.setPasscode(''); say.textContent = x instanceof Refused ? x.code === 'key' ? 'That is not a passcode. Copy it once more from your invite.' : x.message : 'That did not work.'; go.disabled = false; }
  };
  const form = h('form', { class: 'gate', onsubmit: (e: Event) => { e.preventDefault(); void open(); } }, h('img', { src: '/icon-180.png', alt: '', width: 84, height: 84 }), h('h1', {}, 'Setlist'), h('p', {}, 'Enter your passcode once.'), input, go,
    h('button', { class: 'plain', type: 'button', onclick: async () => { const text = await navigator.clipboard.readText().catch(() => ''); const c = api.codeIn(text); if (c) { input.value = c; void open(); } else { say.textContent = 'There is no passcode in what you copied.'; } } }, 'Paste passcode'), say);
  document.body.append(form);
}
async function inside() {
  if (!state.sounds.size) await keep.seek().catch(() => {});
  fetcher.wake(); void fetcher.collect(state.current);
}
/** The app was opened with the link of a playlist. */
function handOver() {
  const link = handed(); if (!link || !api.passcode() || document.querySelector('.gate')) return;
  const show = () => { app.inert = playing.mini.inert = playing.open; history.replaceState(null, '', '/'); void importSheet(link, state.open); };
  if (!shouldInstall()) { show(); return; }
  app.inert = playing.mini.inert = true; document.body.append(handedOn(link, show));
}
addEventListener('hashchange', handOver);
api.onLocked.then = () => { api.setPasscode(''); gate(); };
api.access.changed = () => { if (!api.access.off && !api.access.full) fetcher.wake(); draw(); };
keep.found.then = b => { void backSheet(b); };

async function begin() {
  document.body.append(app, h('i', { class: 'fade up' }), h('i', { class: 'fade low' }), playing.mini, playing.panel);
  await state.load(); head(); list.show(state.current(), rowState); note(`opened, ${installed() ? 'Home Screen' : 'browser'}, ${state.sounds.size} sounds, in ${Math.round(performance.now())} ms`);
  document.body.dataset.ready = String(Math.round(performance.now()));
  await player.restore(); player.warm(state.current()); playing.update();
  await keep.begin();
  // Who this is, for apps from before there were friends, and whether that is still so.
  if (api.passcode()) { void inside(); handOver(); void api.check().then(() => draw(), () => {}); } else gate();
  fetcher.catchUp(); void navigator.storage?.persist?.().catch(() => {});
  if (import.meta.env.PROD) void updates();
}
// --- A new version is fetched as a whole, and taken when asked to, never while something plays ---
let fresh = false, looked = Date.now();
async function updates() {
  const worker = navigator.serviceWorker; if (!worker) return;
  const had = !!worker.controller;
  worker.addEventListener('controllerchange', () => { if (had) { fresh = true; note('a new version is here'); offer(); } });
  const r = await worker.register('/sw.js').catch(() => { note('no service worker'); return null; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - looked > 3600e3) { looked = Date.now(); r?.update().catch(() => {}); } });
}
function offer() { if (fresh && !document.hidden && player.silent() && !sheets() && !state.progress.size) { fresh = false; toast('There is a new version of Setlist.', { button: 'Update', press: () => location.reload(), ms: 8000 }); } }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  offer();
  if (player.trouble) { toast(player.trouble, { ms: 6000 }); player.heard(); }
  draw(); void fetcher.collect(state.current); fetcher.catchUp(); if (keep.pending() && !sheets()) void backSheet(keep.pending()!);
});
addEventListener('online', () => { draw(); void fetcher.collect(state.current); }); addEventListener('offline', () => draw());
// No zooming by pinching.
document.addEventListener('gesturestart', e => e.preventDefault());

/** For checking in WebKit, and for the report. */
(window as any).setlist = { state, player, fetcher, keep, api, take, trimSheet, playing, gate, welcome, handedOn, offer: () => { fresh = true; offer(); } };
begin().catch(e => { note(`did not open: ${e?.name} ${e?.message}`); document.body.append(h('p', { class: 'fatal', role: 'alert' }, 'Setlist could not read its storage. Close it and open it again.')); });
