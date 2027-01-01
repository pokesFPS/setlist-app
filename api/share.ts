import { randomUUID } from 'node:crypto';
import { answer, guarded } from '../server/http.js';
import { MOST, type Waiting } from '../server/inbox.js';
import { all, mine } from '../server/people.js';
import { clean, share } from '../server/share.js';
import { change } from '../server/store.js';

/** Makes a link to a playlist as it is now. The owner, who alone knows who the friends are, can also put it into the inbox of one. */
export const POST = (request: Request) => guarded(request, 'share', async ({ playlist, to }, w) => {
  const p = clean(playlist); if (!p) return answer(400, { code: 'share', error: 'There is nothing in it that can be shared.' });
  if (to !== undefined && !w.owner) return answer(403, { code: 'owner', error: 'Only the owner can do that.' });
  const friend = to === undefined ? null : (await all()).find(f => f.id === to && !f.off);
  if (friend === undefined) return answer(422, { code: 'people', error: 'That friend is no longer in the list, or turned off.' });
  const r = await share(w, p); if ('no' in r) return answer(422, { code: 'share', error: r.no });
  if (friend) {
    const room = await change<Waiting[], boolean>(mine({ ...friend, owner: false }, 'inbox'), [], list => list.some(x => x.share === r.id) ? { result: true } : list.length >= MOST ? { result: false }
      : { value: [...list, { id: randomUUID(), share: r.id, name: p.name, count: p.sounds.length, at: Date.now() }], result: true });
    if (!room) return answer(422, { code: 'share', error: `Too much is waiting for ${friend.name} already.` });
  }
  return answer(200, { id: r.id });
}, 1_000_000);
