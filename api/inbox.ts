import { randomUUID } from 'node:crypto';
import { Unwelcome, answer, enter, guarded, textIn } from '../server/http.js';
import { MOST, type Waiting } from '../server/inbox.js';
import { SOUNDCLOUD, TIKTOK_PAGES, allowed, linkIn } from '../server/net.js';
import { mine, type Who } from '../server/people.js';
import { change, read } from '../server/store.js';

/** What waits. Playlists are apart, as an app from before there were any would take them for broken links. */
export const GET = (request: Request) => guarded(request, 'other', async (_, w) => {
  const list = (await read<Waiting[]>(mine(w, 'inbox')))?.value ?? [];
  return answer(200, { links: list.filter(x => x.link), shares: list.filter(x => x.share) });
});

/** From the Shortcut, which has the passcode in its form and shows the answer as it is. */
export async function POST(request: Request): Promise<Response> {
  const say = (status: number, text: string) => new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  const raw = await request.text();
  if (raw.length > 20000) return say(413, 'That is too much.');
  let body: any; try { body = JSON.parse(raw) ?? {}; } catch { return say(400, 'The Shortcut sent something unreadable.'); }
  let w: Who;
  try { w = await enter(request, request.headers.get('x-key') ?? textIn(body.key), 'inbox'); }
  catch (e) { if (e instanceof Unwelcome) return say(e.status, e.code === 'key' ? 'Wrong passcode in the Shortcut.' : e.message); throw e; }
  // Shared as a list when TikTok hands over more than one thing.
  const url = linkIn(textIn(Array.isArray(body.link) ? body.link.join(' ') : body.link));
  if (!url || !(allowed(url, TIKTOK_PAGES) || allowed(url, SOUNDCLOUD))) return say(422, 'That is not a TikTok or SoundCloud link.');
  try {
    return say(200, await change<Waiting[], string>(mine(w, 'inbox'), [], list => {
      if (list.some(w => w.link === url.href)) return { result: 'Already waiting' };
      if (list.length >= MOST) return { result: 'Setlist is full of waiting links. Open it once.' };
      return { value: [...list, { id: randomUUID(), link: url.href, at: Date.now() }], result: 'Added' };
    }));
  } catch (e) { console.error(e); return say(500, 'Not added. Try again.'); }
}

/** Only what is stored on the phone by now. */
export const DELETE = (request: Request) => guarded(request, 'other', async ({ ids }, w) => {
  const gone = new Set(Array.isArray(ids) ? ids : []);
  return answer(200, { left: await change<Waiting[], number>(mine(w, 'inbox'), [], list => {
    const left = list.filter(w => !gone.has(w.id));
    return left.length === list.length ? { result: left.length } : { value: left, result: left.length };
  }) });
});
