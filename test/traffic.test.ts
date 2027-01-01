import { beforeEach, expect, test } from 'vitest';
import * as people from '../api/people.js';
import * as sound from '../api/sound.js';
import { reset } from '../server/limit.js';
import { forget as forgetPeople, invite } from '../server/people.js';
import { memory, read, use, type Store } from '../server/store.js';
import { EVERY, ROOM, forget, room, spend, used } from '../server/traffic.js';

const OWNER = 'abcd-efgh-jkmn', DAY = 86_400_000, T = Date.UTC(2027, 0, 31, 12), boss = { id: '', name: '', owner: true }, sam = { id: 'samm', name: 'Sam', owner: false }, alex = { id: 'alex', name: 'Alex', owner: false };
beforeEach(() => { process.env.SETLIST_KEY = OWNER; process.env.SETLIST_SECRET = 'a secret'; use(memory()); forget(); forgetPeople(); reset(); });

test('one friend can use up only their own part', async () => {
  await spend(sam, ROOM.friend, T); expect([await room(sam, T), await room(alex, T), await room(boss, T)]).toEqual([false, true, true]);
});
test('friends stop before the owner does', async () => {
  await spend(boss, ROOM.friends, T); expect([await room(alex, T), await room(boss, T)]).toEqual([false, true]);
  await spend(boss, ROOM.all - ROOM.friends, T); expect(await room(boss, T)).toBe(false);
});
test('after 30 days it no longer counts, nor is it kept', async () => {
  await spend(sam, ROOM.friend, T); expect(await room(sam, T + 29 * DAY)).toBe(false); expect(await room(sam, T + 30 * DAY)).toBe(true);
  await spend(alex, EVERY, T + 40 * DAY); expect(Object.keys((await read<object>('traffic'))!.value)).toHaveLength(1);
});
test('written down now and then, and counted from the first byte', async () => {
  const kept = memory(); let writes = 0; use({ ...kept, write: (...a) => { writes++; return kept.write(...a); } });
  for (let i = 0; i < 100; i++) await spend(i % 2 ? sam : alex, 1e6, T); expect(writes).toBe(2); expect(await used(T)).toEqual({ all: 100e6, by: { samm: 50e6, alex: 50e6 } });
  forget(); expect((await used(T)).all).toBe(80e6);
});
test('two functions at once lose nothing', async () => { await spend(sam, EVERY, T); forget(); await Promise.all([spend(sam, EVERY, T), spend(alex, EVERY, T)]); forget(); expect((await used(T)).all).toBe(3 * EVERY); });
test('a closed store stops nobody, and it is written down later', async () => {
  const closed = async () => { throw new Error('closed'); }; use({ read: closed, write: closed, drop: closed } as Store); expect(await room(boss, T)).toBe(true); await spend(sam, EVERY, T);
  use(memory()); await spend(sam, 1, T); forget(); expect((await used(T)).all).toBe(EVERY + 1);
});
test('said to the friend, and shown to the owner', async () => {
  const { person } = await invite('Sam'); await spend({ ...sam, id: person!.id }, ROOM.friend);
  const r = await sound.POST(new Request('https://x', { method: 'POST', headers: { 'X-Key': person!.code }, body: JSON.stringify({ link: 'https://vt.tiktok.com/ZSmadeup1/' }) })); expect([r.status, (await r.json()).code]).toEqual([429, 'month']);
  const told = await (await people.GET(new Request('https://x', { headers: { 'X-Key': OWNER } }))).json(); expect(told).toMatchObject({ used: ROOM.friend, room: ROOM.all, people: [{ name: 'Sam', used: ROOM.friend }] });
});
