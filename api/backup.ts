import { answer, guarded } from '../server/http.js';
import { erase, mine } from '../server/people.js';
import { change, read } from '../server/store.js';

interface Backup { install: string; at: number; data: { sounds: unknown[]; playlists: unknown[] }; /** How many were saved on this day. */ day?: string; n?: number }
/** Everybody shares 2,000 free writes a month. */
const A_DAY = { owner: 12, friend: 3 };

export const GET = (request: Request) => guarded(request, 'other', async (_, w) => answer(200, { backup: (await read<Backup>(mine(w, 'backup')))?.value ?? null }));

/** An app that iOS has emptied must not write over what it lost, so another installation has to say that it means it. */
export const PUT = (request: Request) => guarded(request, 'other', async ({ install, data, take }, w) => {
  if (typeof install !== 'string' || install.length > 60 || !Array.isArray(data?.sounds) || !Array.isArray(data?.playlists)) return answer(400, { code: 'link', error: 'That is not a backup.' });
  const at = Date.now(), day = new Date(at).toISOString().slice(0, 10), most = w.owner ? A_DAY.owner : A_DAY.friend;
  let old: Backup | null = null;
  const done = await change<Backup | null, 'yes' | 'other' | 'soon'>(mine(w, 'backup'), null, was => {
    const n = was?.day === day ? was.n ?? 0 : 0, others = !!was && was.install !== install && was.data.sounds.length > 0;
    if (others && !take) return { result: 'other' };
    if (n >= most && !take) return { result: 'soon' };
    old = others ? was : null;
    return { value: { install, at, day, n: n + 1, data: { sounds: data.sounds, playlists: data.playlists } }, result: 'yes' };
  });
  if (done === 'other') return answer(409, { code: 'other', error: 'There is a backup from before.' });
  if (done === 'soon') return answer(429, { code: 'soon', error: 'Backed up often enough today.' });
  if (old) await change(mine(w, 'backup-before'), null as unknown, () => ({ value: old, result: null }));
  return answer(200, { at });
}, 2_000_000);

/** Everything that is kept online for this person. */
export const DELETE = (request: Request) => guarded(request, 'other', async (_, w) => { await erase(w); return answer(200, { gone: true }); });
