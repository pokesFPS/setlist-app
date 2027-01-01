import { over, type Kind } from './limit.js';
import { SoundError } from './net.js';
import { who, type Who } from './people.js';

export const where = () => process.env.VERCEL_REGION ?? 'local';
export const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export class Unwelcome extends Error { constructor(readonly status: number, readonly code: string, message: string) { super(message); } }

/** Nothing is done before the passcode is right. */
export async function enter(request: Request, key: string, kind: Kind): Promise<Who> {
  if (!process.env.SETLIST_KEY) throw new Unwelcome(500, 'setup', 'The site has no passcode set.');
  let w: Awaited<ReturnType<typeof who>>;
  try { w = await who(key); } catch (e) { console.error(e); throw new Unwelcome(503, 'later', 'Setlist cannot check your passcode at the moment. Try again later.'); }
  // Only wrong ones are counted by address, as friends in one gym share theirs.
  if (!w) throw over('wrong', request.headers.get('x-real-ip') ?? 'unknown') ? new Unwelcome(429, 'busy', 'Too many wrong passcodes. Try again in ten minutes.') : new Unwelcome(401, 'key', 'Wrong passcode.');
  if (w === 'off') throw new Unwelcome(403, 'off', 'This passcode has been turned off.');
  if (over(kind, w.id)) throw new Unwelcome(429, 'busy', 'That was a lot at once. Try again later.');
  return w;
}

export async function guarded(request: Request, kind: Kind, work: (body: any, who: Who) => Promise<Response>, most = 20000): Promise<Response> {
  const began = Date.now();
  try {
    const w = await enter(request, request.headers.get('x-key') ?? '', kind), text = request.method === 'GET' ? '' : await request.text();
    if (text.length > most) return answer(413, { code: 'link', error: 'That is too much.' });
    let body: unknown = {};
    try { body = text ? JSON.parse(text) : {}; } catch { return answer(400, { code: 'link', error: 'That cannot be read.' }); }
    return await work(body ?? {}, w);
  } catch (e) {
    if (e instanceof Unwelcome) return answer(e.status, { code: e.code, error: e.message });
    if (e instanceof SoundError) return answer(422, { code: e.code, error: e.message, steps: e.steps, ...e.hints, ms: Date.now() - began, where: where() });
    console.error(e);
    return answer(500, { code: 'fault', error: 'Something broke on the server.', ms: Date.now() - began, where: where() });
  }
}
/** What only the owner may do. */
export const owned = (request: Request, work: (body: any) => Promise<Response>) => guarded(request, 'other', async (body, w) => w.owner ? work(body) : answer(403, { code: 'owner', error: 'Only the owner can do that.' }));
export const textIn = (v: unknown) => typeof v === 'string' && v.length <= 2000 ? v : '';
