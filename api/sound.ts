import { best } from '../server/best.js';
import { answer, guarded, textIn, where } from '../server/http.js';
import { level } from '../server/level.js';
import { SOUNDCLOUD, SoundError, allowed, linkIn } from '../server/net.js';
import * as soundcloud from '../server/soundcloud.js';
import * as tiktok from '../server/tiktok.js';
import { room, spend } from '../server/traffic.js';

const browser = async (link: string) => (await import('../server/browser.js')).sound(link);

export const POST = (request: Request) => guarded(request, 'sound', async ({ link, way }, w) => {
  const began = Date.now(), text = textIn(link), url = linkIn(text);
  if (!url) throw new SoundError('link', 'There is no link in that.');
  if (!await room(w)) return answer(429, { code: 'month', error: 'The free allowance of this month is used up.' });
  const s = allowed(url, SOUNDCLOUD) ? await soundcloud.sound(text) : way === 'browser' ? await browser(text) : await best(text, tiktok.sound, browser);
  const got = Date.now() - began, l = await level(s.bytes, s.type, s.seconds);
  const about = { id: s.id, link: s.link, title: s.title, artist: s.artist, seconds: s.seconds, suggested: s.suggested, cover: s.cover, from: s.from, size: l.bytes.length, levelled: l.done, got, ms: Date.now() - began, where: where(), steps: [...s.steps, l.say] };
  await spend(w, l.bytes.length);
  let o = 0; // in pieces, as an answer in one piece may only have 4.5 MB
  const body = new ReadableStream({ pull(c) { if (o >= l.bytes.length) return c.close(); c.enqueue(l.bytes.slice(o, o += 262144)); } });
  return new Response(body, { headers: { 'Content-Type': l.type, 'Cache-Control': 'no-store', 'X-Size': String(l.bytes.length), 'X-About': encodeURIComponent(JSON.stringify(about)) } });
});

/** Is the passcode right? Asked by apps from before there were friends. */
export const GET = (request: Request) => guarded(request, 'other', async () => answer(200, { ok: true, where: where() }));
