// A playlist for a friend: names, links and starts, as they are now. Each phone fetches the sounds itself.
import * as api from '../api';
import { Refused } from '../api';
import { DAYS_SHARED, handOn, long, many, type Playlist } from '../data';
import * as state from '../state';
import { copy, h, icon } from './dom';
import { sheet } from './sheet';
import { line, value } from './sheets';

const why = (e: unknown) => e instanceof Refused ? e.message : 'That did not work.';
const linkTo = (id: string) => `${location.origin}/#playlist=${id}`;

export function shareSheet(p: Playlist) {
  const s = sheet(`Share “${p.name}”`), given = handOn(p, state.soundsOf(p)), out = p.order.length - given.sounds.length;
  const say = h('p', { role: 'alert' }), friends = h('div');
  const make = h('button', { class: 'main', onclick: async () => {
    make.disabled = true; say.textContent = '';
    try {
      const link = linkTo(await api.share(given)), text = `My Setlist playlist “${p.name}”, ${many(given.sounds.length, 'sound')}.\n\nCopy this message, open Setlist and tap Paste link.\n\n${link}`;
      // A second tap, as an iPhone opens its share sheet only right after one, and asking the server may take longer than that.
      const send = h('button', { class: 'main', onclick: async () => {
        if (!navigator.share) { void copy(text, send); return; }
        try { await navigator.share({ text }); } catch (e) { if ((e as Error).name !== 'AbortError') void copy(text, send); }
      } }, icon('share', 22), 'Send the link');
      make.replaceWith(send, value('Link', link)); send.focus({ preventScroll: true });
    } catch (e) { say.textContent = why(e); make.disabled = false; }
  } }, icon('share', 22), 'Make a link');
  s.body.append(h('p', {}, `${many(given.sounds.length, 'sound')}, ${long(given.sounds.reduce((n, x) => n + x.seconds, 0))}, with the names, starts and repeats you chose. They get a copy, so what you change later stays with you.`),
    ...(out ? [h('p', {}, `${many(out, 'sound')} that never arrived here ${out === 1 ? 'is' : 'are'} left out.`)] : []), friends, make, say,
    h('p', { class: 'fine' }, `The link works for ${DAYS_SHARED} days, and only for somebody with a passcode of this Setlist.`));
  if (api.me().owner) void offer();

  /** Only the owner knows who the friends are. */
  async function offer() {
    const list = (await api.friends().catch(() => null))?.people.filter(f => !f.off); if (!list?.length) return;
    friends.append(h('h3', {}, 'Send it to'), ...list.map(f => {
      let busy = false; const hint = (text: string) => { b.querySelector('small')!.textContent = text; };
      const b = line('people', f.name, 'Shows up in their Setlist', async () => {
        if (busy) return; busy = true; hint('Sending…');
        try { await api.share(given, f.id); hint('Sent. They see it when they next open Setlist.'); b.classList.add('on'); b.querySelector('svg')!.replaceWith(icon('check', 22)); } catch (e) { hint(why(e)); busy = false; }
      });
      return b;
    }), h('h3', {}, 'Or with a link'));
  }
}
