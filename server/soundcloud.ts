// A SoundCloud song or playlist, with the requests its own website makes. Encrypted songs and previews are left alone.
import { SOUNDCLOUD, SoundError, allowed, get, linkIn, type Sound } from './net.js';

const API = 'https://api-v2.soundcloud.com', MOST = 120 * 1024 * 1024;

interface Transcoding { url: string; preset: string; snipped: boolean; quality: string; format: { protocol: string; mime_type: string } }
export interface Track {
  id: number; kind?: string; title?: string; permalink_url: string; policy?: string; duration: number; full_duration?: number; artwork_url?: string | null;
  track_authorization?: string; publisher_metadata?: { artist?: string } | null; user?: { username?: string; avatar_url?: string };
  media?: { transcodings: Transcoding[] };
}
export type State = 'ok' | 'protected' | 'preview' | 'blocked';
const WHY = { blocked: 'SoundCloud blocks this song in Canada.', preview: 'Without Go+, SoundCloud gives only a preview of this song.', protected: 'This song is protected and only plays in SoundCloud.' };

let client: string | undefined;
const ask = (address: string | URL, steps: string[], what: string) => get(address, { hosts: SOUNDCLOUD, steps, what, who: 'SoundCloud' });

async function clientId(steps: string[], again: boolean): Promise<string> {
  if (client && !again) return client;
  const html = await (await ask('https://soundcloud.com/', steps, 'site')).res.text();
  const find = (s: string) => /client_id[:=]"?([A-Za-z0-9]{32})/.exec(s)?.[1] ?? /"hydratable":"apiClient","data":\{"id":"([A-Za-z0-9]{32})/.exec(s)?.[1];
  client = find(html);
  if (!client) for (const m of [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].reverse()) {
    client = find(await (await ask(m[1]!, steps, 'script')).res.text());
    if (client) break;
  }
  steps.push(`site: ${html.length} characters, key ${!!client}`);
  if (!client) throw new SoundError('changed', 'SoundCloud has changed something, and Setlist needs an update.', steps);
  return client;
}

async function api(path: string, query: Record<string, string>, steps: string[]): Promise<any> {
  for (const again of [false, true]) {
    const u = new URL(path.startsWith('https:') ? path : API + path);
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
    u.searchParams.set('client_id', await clientId(steps, again));
    const { res } = await ask(u, steps, 'api');
    if (res.ok) return res.json();
    steps.push(`${u.pathname.slice(0, 40)}: ${res.status}`);
    await res.body?.cancel();
    if (res.status === 404) throw new SoundError('none', 'SoundCloud does not have that, or it is private.', steps);
    if (res.status !== 401 && res.status !== 403) break;
  }
  throw new SoundError('refused', 'SoundCloud refused. Try again in a while.', steps);
}

const cover = (t: Track) => (t.artwork_url ?? t.user?.avatar_url)?.replace(/-large(\.\w+)/, '-t500x500$1');
const about = (t: Track) => ({
  id: `sc:${t.id}`, title: t.title ?? 'Song', artist: t.publisher_metadata?.artist || t.user?.username || '',
  seconds: Math.round((t.full_duration || t.duration) / 1000), cover: cover(t), link: t.permalink_url,
});
const plain = (m: Transcoding) => ['progressive', 'hls'].includes(m.format.protocol) && /^audio\/(mpeg|mp4)($|;)/.test(m.format.mime_type);

export const state = (t: Track): State => {
  const open = (t.media?.transcodings ?? []).filter(plain);
  return t.policy === 'BLOCK' ? 'blocked' : t.policy === 'SNIP' || (open.length > 0 && open.every(m => m.snipped)) ? 'preview' : !open.length ? 'protected' : 'ok';
};

interface Looked { kind: 'track' | 'playlist'; title: string; count: number; link: string; tracks: Track[]; steps: string[] }

/** What a link leads to: one song, or a playlist as a list of songs. */
export async function look(text: string, steps: string[] = []): Promise<Looked> {
  let url = linkIn(text);
  if (!url) throw new SoundError('link', 'There is no link in that.', steps);
  if (!allowed(url, SOUNDCLOUD)) throw new SoundError('link', 'That is not a SoundCloud link.', steps);
  if (url.hostname === 'on.soundcloud.com') { const r = await ask(url, steps, 'short link'); await r.res.body?.cancel(); url = r.url; }
  const secret = url.searchParams.get('secret_token');
  url.search = ''; url.hash = '';
  if (secret) url.searchParams.set('secret_token', secret);
  const x = await api('/resolve', { url: url.href.replace('//m.', '//') }, steps);
  if (x.kind === 'track') return { kind: 'track', title: x.title, count: 1, link: x.permalink_url, tracks: [x], steps };
  if (x.kind !== 'playlist') throw new SoundError('link', 'That is not a song or a playlist.', steps);
  // The first few songs come whole, the others only as numbers.
  const all: Track[] = x.tracks, full = new Map(all.filter(t => t.title).map(t => [t.id, t])), rest = all.filter(t => !t.title).map(t => t.id);
  for (let i = 0; i < rest.length; i += 50) for (const t of await api('/tracks', { ids: rest.slice(i, i + 50).join(',') }, steps) as Track[]) full.set(t.id, t);
  return { kind: 'playlist', title: x.title, count: x.track_count, link: url.href, tracks: all.map(t => full.get(t.id)).filter(t => !!t), steps };
}

export async function list(link: string) {
  const x = await look(link);
  return { kind: x.kind, title: x.title, count: x.count, link: x.link, tracks: x.tracks.map(t => ({ ...about(t), state: state(t) })) };
}

/** The audio of one song. */
export async function sound(link: string): Promise<Sound> {
  const { kind, tracks: [t], steps } = await look(link);
  if (kind !== 'track') throw new SoundError('playlist', 'That is a playlist.', steps);
  const how = state(t!);
  if (how !== 'ok') throw new SoundError(how, WHY[how], steps);
  const rank = (m: Transcoding) => (m.format.protocol === 'progressive' ? 0 : /mp4/.test(m.format.mime_type) ? 1 : 2) + (m.quality === 'lq' ? 5 : 0);
  const m = t!.media!.transcodings.filter(m => !m.snipped && plain(m)).sort((a, b) => rank(a) - rank(b))[0]!;
  const { url } = await api(m.url, t!.track_authorization ? { track_authorization: t!.track_authorization } : {}, steps);
  const first = (await ask(url, steps, 'audio')).res;
  if (!first.ok) throw new SoundError('audio', 'SoundCloud did not hand over the song.', steps);

  let bytes: Uint8Array<ArrayBuffer>;
  if (m.format.protocol === 'progressive') bytes = new Uint8Array(await first.arrayBuffer());
  else {
    const text = await first.text();
    if (/#EXT-X-KEY:(?!METHOD=NONE)/.test(text)) throw new SoundError('protected', WHY.protected, steps);
    const parts = [/#EXT-X-MAP:URI="([^"]+)"/.exec(text)?.[1], ...text.split('\n').filter(l => l.trim() && !l.startsWith('#'))].filter(p => !!p).map(p => new URL(p!.trim(), url).href);
    const got: Uint8Array[] = [];
    let size = 0;
    for (let i = 0; i < parts.length; i += 8) {
      for (const g of await Promise.all(parts.slice(i, i + 8).map(async p => {
        const r = (await ask(p, steps, 'part')).res;
        if (!r.ok) throw new SoundError('audio', 'Part of the song is missing. Try again.', steps);
        return new Uint8Array(await r.arrayBuffer());
      }))) { got.push(g); size += g.length; }
      if (size > MOST) throw new SoundError('long', 'That is too long to keep on the phone.', steps);
    }
    bytes = new Uint8Array(size);
    let o = 0;
    for (const g of got) { bytes.set(g, o); o += g.length; }
    steps.push(`${parts.length} parts`);
  }
  steps.push(`${m.format.protocol} ${m.preset}: ${bytes.length} bytes`);
  return { ...about(t!), from: m.format.protocol as 'hls' | 'progressive', type: /mp4/.test(m.format.mime_type) ? 'audio/mp4' : 'audio/mpeg', bytes, steps };
}
