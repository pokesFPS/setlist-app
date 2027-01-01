import { answer, owned } from '../server/http.js';
import { MOST, all, alter, invite, remove } from '../server/people.js';
import { ROOM, used } from '../server/traffic.js';

const told = (r: { person?: unknown; no?: string }) => r.no ? answer(422, { code: 'people', error: r.no }) : answer(200, { person: r.person ?? null });

export const GET = (request: Request) => owned(request, async () => {
  const [list, u] = await Promise.all([all(), used().catch(() => null)]);
  return answer(200, { people: list.map(p => ({ ...p, used: u?.by[p.id] ?? 0 })), most: MOST, used: u?.all ?? 0, room: ROOM.all });
});
export const POST = (request: Request) => owned(request, async ({ name }) => told(await invite(name)));
export const PATCH = (request: Request) => owned(request, async ({ id, name, off }) => told(await alter(id, { name, off })));
/** With everything that was kept online for that friend. */
export const DELETE = (request: Request) => owned(request, async ({ id }) => told(await remove(id)));
