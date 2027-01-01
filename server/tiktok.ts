// A TikTok link to the bytes of its sound, with plain requests only.
import { SoundError, TIKTOK_MEDIA, TIKTOK_PAGES, allowed, get, linkIn, type Jar, type Sound } from './net.js';

const MOST = 20 * 1024 * 1024;
const REFERER = 'https://www.tiktok.com/';
const GENERIC = /^(original sound|sonido original|som original|son original|suono originale|originalton|оригинальный звук|orijinal ses|suara asli|nhạc nền|оригінальний звук|الصوت الأصلي|オリジナル楽曲|오리지널 사운드|原声)/i;

interface Music { id: string; title?: string; authorName?: string; duration?: number; playUrl?: string; coverLarge?: string; coverMedium?: string }
interface Listed { id: string; desc?: string; authorUniqueId: string; playAddr?: string; coverUrl?: string }
interface Hints { suggested?: string; cover?: string }

/** The JSON a page carries in one of its script elements. */
const json = (html: string, id: string): any => {
  const m = new RegExp(`id="${id}"[^>]*>([\\s\\S]*?)</script>`).exec(html);
  try { return m && JSON.parse(m[1]!); } catch { return null; }
};

export type What = { music: string } | { video: string; by: string };
export const kind = (url: URL): What | null => {
  const music = /\/music\/(?:.*-)?(\d{6,25})\/?$/.exec(url.pathname);
  if (music) return { music: music[1]! };
  const video = /\/(@[^/]*)\/(?:video|photo)\/(\d{6,25})/.exec(url.pathname);
  return video ? { video: video[2]!, by: video[1]! } : null;
};

/** What a text leads to, after following a short link. */
export async function resolve(text: string, jar: Jar, steps: string[]): Promise<What> {
  const url = linkIn(text);
  if (!url) throw new SoundError('link', 'There is no link in that.', steps);
  if (!allowed(url, TIKTOK_PAGES)) throw new SoundError('link', 'That is not a TikTok link.', steps);
  const direct = kind(url);
  if (direct) return direct;
  const r = await get(url, { hosts: TIKTOK_PAGES, steps, jar, what: 'short link', who: 'TikTok', referer: REFERER });
  await r.res.body?.cancel();
  const what = kind(r.url);
  steps.push(`short link: ${r.res.status}, leads to ${what ? Object.keys(what)[0] : 'something else'}`);
  if (!what) throw new SoundError('link', 'That link does not lead to a sound or a video.', steps);
  return what;
}

/** A caption as a name: without hashtags, mentions and links. */
export function nameFrom(caption = ''): string | undefined {
  const name = caption.replace(/https?:\/\/\S+/g, ' ').replace(/[#@][^\s#@]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s|,.:;–—-]+|[\s|,:;–—-]+$/g, '');
  return /[\p{L}\p{N}]{2}/u.test(name) ? [...name].slice(0, 70).join('').trim() : undefined;
}

/** TikTok ids carry the second they were made in. A sound is made right after its video. */
const second = (id: string) => Number(BigInt(id) >> 32n);
const isSource = (music: string, video: string) => { const gap = second(music) - second(video); return gap >= 0 && gap < 900; };

async function fromVideo(by: string, id: string, jar: Jar, steps: string[]): Promise<{ music?: Music; desc?: string; cover?: string }> {
  const { res } = await get(`https://www.tiktok.com/${by}/video/${id}`, { hosts: TIKTOK_PAGES, steps, jar, what: 'video page', who: 'TikTok', referer: REFERER });
  const html = await res.text();
  const d = json(html, '__UNIVERSAL_DATA_FOR_REHYDRATION__')?.__DEFAULT_SCOPE__?.['webapp.video-detail'];
  const item = d?.itemInfo?.itemStruct;
  steps.push(`video page: ${res.status}, ${html.length} characters, data ${!!d}, status ${d?.statusCode ?? '-'}, sound ${!!item?.music?.playUrl}`);
  // 10204 and its neighbours are TikTok's own "this video is not here", which is no check.
  if (d && d.statusCode && !item) throw new SoundError('gone', 'TikTok no longer has this video, or it is private.', steps);
  return { music: item?.music, desc: item?.desc, cover: item?.video?.cover };
}

export async function sound(text: string): Promise<Sound> {
  const steps: string[] = [], jar: Jar = new Map();
  const what = await resolve(text, jar, steps);

  if ('video' in what) {
    const v = await fromVideo(what.by, what.video, jar, steps);
    if (!v.music?.playUrl) throw new SoundError('check', 'TikTok is checking for a real browser, so video links do not work at the moment. The link of the sound may.', steps);
    const mine = isSource(v.music.id, what.video);
    return finish(v.music, v.music.playUrl, 'sound', { suggested: mine ? nameFrom(v.desc) : undefined, cover: mine ? v.cover : undefined }, jar, steps);
  }

  // TikTok now and then asks video pages for a real browser. That check is left alone. The pages it makes
  // for other sites stay open: the one of a sound lists videos, first the one the sound was made from.
  const id = what.music;
  const { res: page } = await get(`https://www.tiktok.com/embed/music/${id}`, { hosts: TIKTOK_PAGES, steps, jar, what: 'sound page', who: 'TikTok', referer: REFERER });
  const html = await page.text();
  const state = json(html, '__FRONTITY_CONNECT_STATE__');
  const data = Object.values<any>(state?.source?.data ?? {}).find(x => Array.isArray(x?.videoList));
  const list: Listed[] = data?.videoList ?? [];
  steps.push(`sound page: ${page.status}, ${html.length} characters, ${list.length} videos`);
  if (!list.length) {
    // A page without TikTok's own data is not an answer about the sound.
    if (!state && page.status !== 404) throw new SoundError('check', 'TikTok is checking for a real browser at the moment.', steps);
    throw new SoundError('none', 'TikTok does not have this sound in Canada, or has removed it.', steps);
  }
  const source = list.find(v => isSource(id, v.id));
  const hints: Hints = { suggested: nameFrom(source?.desc), cover: source?.coverUrl ?? data.embedInfo?.coverUrl };
  const first = (await fromVideo('@' + list[0]!.authorUniqueId, list[0]!.id, jar, steps).catch(e => { if ((e as SoundError).code === 'gone') return {}; throw e; })) as { music?: Music };
  if (first.music?.playUrl && first.music.id === id) return finish(first.music, first.music.playUrl, 'sound', hints, jar, steps);

  steps.push(`source video: ${source?.playAddr ? 'listed' : 'not listed'}`);
  if (!source?.playAddr) throw Object.assign(new SoundError('check', 'TikTok is checking for a real browser at the moment.', steps), { hints });
  return finish({ id, title: 'original sound', authorName: data.embedInfo?.artist }, source.playAddr, 'video', hints, jar, steps);
}

export async function finish(music: Music, address: string, from: 'sound' | 'video', hints: Hints, jar: Jar, steps: string[]): Promise<Sound> {
  const { res } = await get(address, { hosts: TIKTOK_MEDIA, steps, jar, what: 'audio', who: 'TikTok', referer: REFERER });
  const bytes = new Uint8Array(await res.arrayBuffer()), type = (res.headers.get('content-type') ?? '').split(';')[0]!;
  steps.push(`audio: ${res.status}, ${type}, ${bytes.length} bytes`);
  if (!res.ok || bytes.length < 2000 || bytes.length > MOST || !/^(audio|video)\//.test(type)) throw new SoundError('audio', 'TikTok did not hand over the audio.', steps);
  // MP3 is sometimes served as video/mp4, which a player may refuse.
  const mp4 = String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp';
  const title = music.title?.trim() || 'original sound', named = !GENERIC.test(title);
  return {
    id: `tt:${music.id}`, link: `https://www.tiktok.com/music/sound-${music.id}`, title, artist: music.authorName ?? '', seconds: music.duration ?? 0,
    suggested: named ? undefined : hints.suggested, cover: hints.cover ?? music.coverLarge ?? music.coverMedium,
    from, type: mp4 ? 'audio/mp4' : 'audio/mpeg', bytes, steps,
  };
}
