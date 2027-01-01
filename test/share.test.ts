import { beforeEach, expect, test, vi } from 'vitest';
import * as backup from '../api/backup.js';
import * as inbox from '../api/inbox.js';
import * as list from '../api/list.js';
import * as people from '../api/people.js';
import * as share from '../api/share.js';
import { reset } from '../server/limit.js';
import { forget } from '../server/people.js';
import { DAYS, ROOM, SOUNDS, clean, shareIn } from '../server/share.js';
import { memory, read, use, type Store } from '../server/store.js';
import { handOn, type Playlist, type Sound } from '../src/data';

const OWNER = 'abcd-efgh-jkmn', DAY = 86_400_000;
const ask = (method: string, key: string, body?: unknown) => new Request('https://x/api', { method, headers: { 'X-Key': key }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (r: Response | Promise<Response>) => { const x = await r; return { status: x.status, ...await x.json() }; };
const invite = async (name: string) => (await json(people.POST(ask('POST', OWNER, { name })))).person as { id: string; code: string };
const sound = (n: number, more: object = {}) => ({ id: `tt:77100000000000${n}`, link: 'x', title: `Sound ${n}`, artist: 'somebody', seconds: 40, ...more });
const gym = (name = 'Gym', more: object = {}) => ({ name, times: 2, atDrop: true, lead: 4, heavy: sound(2).id, sounds: [sound(1), sound(2, { start: 12.5, end: 30, trim: true, times: 3 })], ...more });
const give = (key: string, playlist: unknown = gym(), to?: unknown) => json(share.POST(ask('POST', key, { playlist, to })));
const open = (key: string, id: string) => json(list.POST(ask('POST', key, { link: `https://x/#playlist=${id}` })));
const gifts = async (key: string) => (await json(inbox.GET(ask('GET', key)))).shares;
beforeEach(() => { process.env.SETLIST_KEY = OWNER; process.env.SETLIST_SECRET = 'a secret'; use(memory()); forget(); reset(); });

test('a playlist arrives with its starts, repeats and heavy set', async () => {
  const a = await invite('Sam'), b = await invite('Alex'), { status, id } = await give(a.code); expect(status).toBe(200); expect(id).toMatch(/^[a-z2-9]{16}$/);
  const x = await open(b.code, id);
  expect(x).toMatchObject({ status: 200, kind: 'playlist', title: 'Gym', count: 2, shared: { by: 'Sam', times: 2, atDrop: true, lead: 4, heavy: sound(2).id } });
  expect(x.tracks[1]).toEqual({ ...sound(2), link: 'https://www.tiktok.com/music/sound-771000000000002', start: 12.5, end: 30, trim: true, times: 3, state: 'ok' });
});
test('only with a passcode, and only with the right link', async () => {
  const { id } = await give(OWNER); expect((await open('nope', id)).status).toBe(401); expect((await give('nope')).status).toBe(401);
  expect(await open(OWNER, 'a'.repeat(16))).toMatchObject({ status: 404, code: 'over' });
  for (const t of ['#playlist=short', `#playlist=${'a'.repeat(17)}`, '#playlist=../backup/aaaaaaaa', 'https://soundcloud.com/a/sets/b']) expect(shareIn(t)).toBeNull();
});
test('only what belongs in a playlist goes to other phones', () => {
  const p = clean({ name: ` ${'n'.repeat(99)}`, times: 9, lead: -1, heavy: 'sc:1', extra: 'x', sounds: [
    { ...sound(1), link: 'https://vt.tiktok.com/who-copied-this', title: 5, start: 'x', times: 7, trim: 'yes', thumb: 'data:', inbox: 'x' }, sound(1), null, { id: 'new:1', link: 'https://tiktok.com/x' }, { id: 'tt:12/../34', link: '' },
    { id: 'sc:5', link: 'https://soundcloud.com/a/b?si=who&secret_token=s-1#t=1', title: 'B', cover: 'https://evil.com/x.jpg', seconds: 1e9 }, { id: 'sc:6', link: 'https://evil.com/a/b' }, { id: 'sc:7', link: 'javascript:alert(1)' }] })!;
  expect(p).toMatchObject({ times: 1, atDrop: false }); expect(p.name).toHaveLength(60); expect(p.lead).toBeUndefined(); expect(p.heavy).toBeUndefined();
  expect(JSON.parse(JSON.stringify(p.sounds))).toEqual([{ id: sound(1).id, link: `https://www.tiktok.com/music/sound-${sound(1).id.slice(3)}`, title: '', artist: 'somebody', seconds: 40 }, { id: 'sc:5', link: 'https://soundcloud.com/a/b?secret_token=s-1', title: 'B', artist: '', seconds: 0 }]);
  for (const no of [undefined, null, {}, { sounds: [] }, { sounds: [{ id: 'x' }] }, { sounds: Array(SOUNDS + 1).fill(sound(1)) }]) expect(clean(no)).toBeNull();
});
test('the owner sends one to a friend, once, and the friend takes it out', async () => {
  const a = await invite('Sam'), b = await invite('Alex'), one = await give(OWNER, gym(), a.id), two = await give(OWNER, gym(), a.id);
  expect(two.id).toBe(one.id); expect(await gifts(a.code)).toMatchObject([{ share: one.id, name: 'Gym', count: 2 }]); expect(await gifts(b.code)).toEqual([]);
  // An app from before this takes everything in `links` for a sound.
  expect((await json(inbox.GET(ask('GET', a.code)))).links).toEqual([]);
  expect((await open(a.code, one.id)).shared.by).toBe('');
  await inbox.DELETE(ask('DELETE', a.code, { ids: [(await gifts(a.code))[0].id] })); expect(await gifts(a.code)).toEqual([]);
});
test('a friend cannot send to others or find out who they are', async () => {
  const a = await invite('Sam'), b = await invite('Alex'); expect((await give(a.code, gym(), b.id)).status).toBe(403); expect((await give(a.code, gym(), 'zzzz')).status).toBe(403); expect(await gifts(b.code)).toEqual([]);
  expect((await give(OWNER, gym(), 'zzzz')).status).toBe(422); await people.PATCH(ask('PATCH', OWNER, { id: b.id, off: true })); expect((await give(OWNER, gym(), b.id)).status).toBe(422);
});
test('the same playlist is written once, a changed one again', async () => {
  let writes = 0; const m = memory(); use({ ...m, write: (...x) => { writes++; return m.write(...x); } } as Store);
  const a = await give(OWNER), b = await give(OWNER); expect(b.id).toBe(a.id); expect(writes).toBe(2);
  const c = await give(OWNER, gym('Legs')); expect(c.id).not.toBe(a.id); expect((await open(OWNER, a.id)).title).toBe('Gym');
});
test('a friend shares so many at a time, and the old ones end and are deleted', async () => {
  vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
  try {
    const a = await invite('Sam'), ids: string[] = []; for (let i = 0; i < ROOM.friend; i++) ids.push((await give(a.code, gym(`P${i}`))).id);
    expect(await give(a.code, gym('one more'))).toMatchObject({ status: 422, code: 'share' }); expect((await give(a.code, gym('P3'))).id).toBe(ids[3]); expect((await give(OWNER)).status).toBe(200);
    vi.advanceTimersByTime(DAYS * DAY + 1000); reset(); forget(); expect((await open(a.code, ids[0]!)).status).toBe(404);
    expect((await give(a.code, gym('one more'))).status).toBe(200); expect(await read(`share-${ids[0]}`)).toBeNull(); expect((await read<unknown[]>('shares'))!.value).toHaveLength(1);
  } finally { vi.useRealTimers(); }
});
test('what was shared goes with the friend, or with everything that is online', async () => {
  const a = await invite('Sam'), x = await give(a.code), y = await give(OWNER, gym('Mine'));
  await people.DELETE(ask('DELETE', OWNER, { id: a.id })); expect((await open(OWNER, x.id)).status).toBe(404); expect(await read(`share-${x.id}`)).toBeNull(); expect((await open(OWNER, y.id)).status).toBe(200);
  await backup.DELETE(ask('DELETE', OWNER)); expect((await open(OWNER, y.id)).status).toBe(404);
});
test('what the app hands on: no links that wait, no failures, and the better name', () => {
  const s = (id: string, more: Partial<Sound> = {}): Sound => ({ id, link: 'l', title: 'original sound', artist: '', seconds: 9, added: 1, state: 'ready', ...more });
  const p: Playlist = { id: 'p', name: 'Gym', order: [], times: 1, shuffle: true, atDrop: false, from: { link: 'x', known: [] } };
  const out = handOn(p, [s('tt:1', { suggested: 'Lose Control', cover: 'signed', thumb: 'data:', inbox: 'i' }), s('new:2', { state: 'waiting' }), s('tt:3', { state: 'failed' }), s('sc:4', { cover: 'c', state: 'waiting' })]);
  expect(out.sounds.map(x => [x.id, x.title, x.cover])).toEqual([['tt:1', 'Lose Control', undefined], ['sc:4', 'original sound', 'c']]);
  expect(JSON.stringify(out)).not.toMatch(/thumb|inbox|shuffle|known/);
});
