// Requests that can only reach TikTok and SoundCloud. Redirects are followed by hand, so no link leads anywhere else.

export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
export const TIKTOK_PAGES = ['tiktok.com'];
export const TIKTOK_MEDIA = ['tiktok.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'tiktokv.com', 'tiktokv.us', 'tiktokv.eu', 'muscdn.com', 'ibytedtos.com', 'byteoversea.com'];
export const SOUNDCLOUD = ['soundcloud.com', 'sndcdn.com', 'soundcloud.cloud'];

/** Why a sound could not be had. The app decides what to say and offer by the code. */
export type Code = 'link' | 'host' | 'network' | 'redirects' | 'check' | 'none' | 'gone' | 'audio' | 'changed' | 'refused' | 'blocked' | 'preview' | 'protected' | 'playlist' | 'long';

export class SoundError extends Error {
  /** What is known about the sound even though it could not be had. */
  hints?: { suggested?: string; cover?: string };
  constructor(readonly code: Code, message: string, public steps: string[] = []) { super(message); }
}

export interface Sound {
  id: string; link: string; title: string; artist: string; seconds: number;
  suggested?: string; cover?: string;
  from: 'sound' | 'video' | 'hls' | 'progressive';
  type: 'audio/mpeg' | 'audio/mp4'; bytes: Uint8Array<ArrayBuffer>; steps: string[];
}

export type Jar = Map<string, string>;

export const allowed = (url: URL, hosts: string[]) => url.protocol === 'https:' && !url.port && !url.username && !url.password
  && hosts.some(h => url.hostname === h || url.hostname.endsWith('.' + h));

/** The first link in a shared text, which often has words around it. */
export function linkIn(text: string): URL | null {
  const found = /https?:\/\/[^\s"'<>]+/i.exec(text)?.[0]?.replace(/^http:/i, 'https:');
  try { return found ? new URL(found) : null; } catch { return null; }
}

interface Asking { hosts: string[]; steps: string[]; what: string; who: string; jar?: Jar; referer?: string; timeout?: number }

export async function get(address: string | URL, o: Asking): Promise<{ res: Response; url: URL }> {
  let url = new URL(address);
  for (let hop = 0; hop < 6; hop++) {
    if (!allowed(url, o.hosts)) {
      o.steps.push(`${o.what}: refused host ${url.hostname}`);
      throw new SoundError('host', `Not a ${o.who} address: ${url.hostname}`, o.steps);
    }
    const headers: Record<string, string> = { 'User-Agent': UA, 'Accept-Language': 'en-CA,en;q=0.9', Accept: '*/*' };
    if (o.referer) headers.Referer = o.referer;
    if (o.jar?.size) headers.Cookie = [...o.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let res: Response;
    try { res = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(o.timeout ?? 10000) }); }
    catch (e) { o.steps.push(`${o.what}: ${(e as Error).name}`); throw new SoundError('network', `${o.who} did not answer.`, o.steps); }
    if (o.jar) for (const c of res.headers.getSetCookie()) { const m = /^([^=;]+)=([^;]*)/.exec(c); if (m) o.jar.set(m[1]!, m[2]!); }
    const to = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && to) { await res.body?.cancel(); url = new URL(to, url); continue; }
    return { res, url };
  }
  throw new SoundError('redirects', 'The link goes round in circles.', o.steps);
}
