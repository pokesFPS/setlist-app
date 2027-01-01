// Friends, what is kept of everybody, and the first steps of somebody who was invited.
import * as api from '../api';
import { Refused, type Friend } from '../api';
import { size } from '../data';
import * as fetcher from '../fetcher';
import * as keep from '../keep';
import { copy, h, icon } from './dom';
import { ask, sheet, toast, toggle } from './sheet';
import { line, value } from './sheets';

const why = (e: unknown) => e instanceof Refused ? e.message : 'That did not work.';
/** Behind the #, which a browser sends to nobody: not to the server, its logs or the preview of a message. */
export const linkFor = (code: string) => `${location.origin}/#invite=${code}`;
export const invited = () => api.codeIn(decodeURIComponent(/^#invite=(.+)$/.exec(location.hash)?.[1] ?? '')) ?? '';
export const inviteText = (f: Friend) => `${f.name}, here is Setlist. It plays TikTok sounds and SoundCloud songs in the gym with your iPhone locked.\n\nOpen this in Safari: ${linkFor(f.code)}\n\nYour passcode: ${f.code}\nIt is only for you, so please do not pass it on.`;

// --- Friends, for the owner ---
export async function friendsSheet() {
  const s = sheet('Friends'), wait = h('p', { class: 'wait' }, 'Asking who is there…'); s.body.append(wait);
  const add = h('button', { class: 'main', onclick: async () => { s.close(); const name = await ask('Invite a friend', { label: 'Name', button: 'Make an invite', hint: 'They get a passcode of their own, and their own list, inbox and backup.' }); if (name) try { friendSheet(await api.invite(name)); } catch (e) { toast(why(e), { ms: 6000 }); } } }, icon('plus', 22), 'Invite a friend');
  try {
    const { people, most, used, room } = await api.friends();
    wait.replaceWith(...(people.length ? people.map(f => line('people', f.name, f.off ? 'Turned off' : `Invited ${when(f.at)}${f.used ? `, ${size(f.used)} lately` : ''}`, () => { s.close(); friendSheet(f); }, f.off ? 'quiet' : '')) : [h('p', {}, 'Nobody yet. Each friend gets a passcode of their own. Nobody sees what the others play.')]), add, h('p', { class: 'fine' }, `Room for ${most} friends. ${used ? size(used) : 'Nothing'} of ${size(room)} fetched in the last 30 days, by you and them together. Setlist stops there, so that it stays free.`));
    add.disabled = people.length >= most;
  } catch (e) { wait.textContent = why(e); }
}
const when = (at: number) => new Date(at).toLocaleDateString('en-CA', { dateStyle: 'medium' });

function friendSheet(f: Friend) {
  const s = sheet(f.name), text = inviteText(f);
  const send = h('button', { class: 'main', onclick: async () => {
    if (!navigator.share) { void copy(text, send); return; }
    try { await navigator.share({ text }); } catch (e) { if ((e as Error).name !== 'AbortError') void copy(text, send); }
  } }, 'Send the invite');
  const welcome = toggle('May add sounds', 'Turned off, it takes up to a minute. What is on their phone still plays.', !f.off, async on => { try { f = await api.alter(f.id, { off: !on }); } catch (e) { toast(why(e)); welcome.setAttribute('aria-checked', String(!f.off)); } });
  s.body.append(send, value('Passcode', f.code), welcome,
    line('pen', 'Rename', '', async () => { s.close(); const name = await ask('Name', { label: 'Name', value: f.name, button: 'Save' }); if (name) try { await api.alter(f.id, { name }); } catch (e) { toast(why(e)); } void friendsSheet(); }),
    line('trash', `Remove ${f.name}`, 'For good, with their backup', () => { s.close(); removeSheet(f); }, 'danger'));
}
function removeSheet(f: Friend) {
  const s = sheet(`Remove ${f.name}?`), go = h('button', { class: 'main red', onclick: async () => { go.disabled = true; try { await api.removeFriend(f.id); s.close(); toast(`${f.name} was removed.`); } catch (e) { toast(why(e)); go.disabled = false; } } }, `Remove ${f.name}`);
  s.body.append(h('p', {}, 'Their passcode stops working, and their backup and waiting links are deleted. This cannot be undone. The sounds on their phone stay there. To only pause them, turn off “May add sounds”.'), go, h('button', { class: 'plain', onclick: () => { s.close(); friendSheet(f); } }, 'Keep'));
}

/** The link of a playlist, if that is what opened the app. */
export const handed = () => fetcher.linksIn(location.href).find(fetcher.isPlaylist) ?? '';

// --- What is kept, for everybody ---
export function aboutSheet() {
  const s = sheet('Privacy and about', { full: true }), part = (name: string, ...lines: string[]) => [h('h3', {}, name), ...lines.map(l => h('p', {}, l))];
  const online = toggle('Back up my list online', 'Turning it off deletes what is online', keep.backsUp(), async on => { try { await keep.setBackup(on); toast(on ? 'Backed up from now on.' : 'Deleted. The sounds on this iPhone stay.'); } catch (e) { toast(why(e)); online.setAttribute('aria-checked', String(keep.backsUp())); } });
  s.body.append(...part('On this iPhone', 'The sounds, their pictures, your playlists and a log of what happened lately. The log leaves it only if you copy the report and send it.'),
    ...part('Online', 'Your playlists, with the names, links and trims of the sounds, and links from the Shortcut until they are fetched. Never the sounds themselves. It is kept apart for each passcode, so other friends cannot see it. The person who runs Setlist could.', 'A playlist you share is kept for 30 days as it was then, with your name. Anybody here who has its link can open it.', 'Vercel hosts Setlist, and sees your IP address as with any website.'), online,
    ...part('What TikTok and SoundCloud see', 'Setlist’s server asks them for you. They see the server, not you, your account or your iPhone.'),
    ...part('What there is not', 'No account, no ads, no tracking, no cookies.'),
    ...part('Fair use', 'Setlist is a private project for a few friends, not a product of TikTok or SoundCloud. What you add is for your own training: do not pass the files or your passcode on. The music belongs to those who made it. Protected songs are left alone.'),
    h('p', { class: 'fine' }, `Version ${__VERSION__}`));
}

// --- The first steps ---
const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const installed = () => (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
/** In Safari, what is added would stay in Safari: a Home Screen app has a storage of its own. */
export const shouldInstall = () => iPhone() && !installed();

export function welcome(code: string, anyway: () => void): HTMLElement {
  const page = h('div', { class: 'gate welcome' }, h('img', { src: '/icon-180.png', alt: '', width: 84, height: 84 }), h('h1', {}, 'Setlist'), h('p', {}, 'TikTok sounds and SoundCloud songs for the gym, with your iPhone locked.'),
    h('ol', { class: 'steps' },
      code && h('li', {}, 'Copy your passcode:', value('Passcode', code)),
      h('li', {}, 'In Safari, tap ', h('b', {}, 'Share'), ', then ', h('b', {}, 'Add to Home Screen'), '. Share may be behind ', h('b', {}, '•••'), '.'),
      h('li', {}, 'Open ', h('b', {}, 'Setlist'), ' from your Home Screen and ', code ? 'paste the passcode.' : 'enter your passcode.')),
    h('button', { class: 'plain', onclick: () => { page.remove(); anyway(); } }, 'Use it in the browser instead'));
  return page;
}

/** Somebody has tapped the link of a playlist, and an iPhone opens that in Safari and never in the Home Screen app. */
export function handedOn(link: string, anyway: () => void): HTMLElement {
  const page = h('div', { class: 'gate welcome' }, h('img', { src: '/icon-180.png', alt: '', width: 84, height: 84 }), h('h1', {}, 'Setlist'), h('p', {}, 'Somebody shared a playlist with you.'),
    h('ol', { class: 'steps' },
      h('li', {}, 'Copy its link:', value('Link', link)),
      h('li', {}, 'Open ', h('b', {}, 'Setlist'), ' from your Home Screen.'),
      h('li', {}, 'Tap ', h('b', {}, 'Paste link'), '.')),
    h('p', {}, 'No Setlist yet? You need an invite from the person who runs it.'),
    h('button', { class: 'plain', onclick: () => { page.remove(); anyway(); } }, 'Use it in the browser instead'));
  return page;
}
