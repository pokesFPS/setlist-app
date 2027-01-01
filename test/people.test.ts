import { beforeEach, expect, test, vi } from 'vitest';
import * as backup from '../api/backup.js';
import * as inbox from '../api/inbox.js';
import * as me from '../api/me.js';
import * as people from '../api/people.js';
import * as sound from '../api/sound.js';
import { LIMITS, over, reset } from '../server/limit.js';
import { MOST, forget } from '../server/people.js';
import { change, memory, read, use, type Store } from '../server/store.js';

const OWNER = 'abcd-efgh-jkmn', LINK = 'https://vt.tiktok.com/ZSmadeup1/';
const ask = (method: string, key: string, body?: unknown) => new Request('https://x/api', { method, headers: { 'X-Key': key, 'X-Real-IP': '1.2.3.4' }, body: body === undefined ? undefined : JSON.stringify(body) });
const json = async (r: Response | Promise<Response>) => { const x = await r; return { status: x.status, ...await x.json() }; };
const invite = async (name: string) => (await json(people.POST(ask('POST', OWNER, { name })))).person as { id: string; code: string; name: string };
const put = (key: string, install = 'phone', n = 1, take = false) => backup.PUT(ask('PUT', key, { install, take, data: { sounds: Array(n).fill({ id: 'x' }), playlists: [] } })).then(r => r.status);
beforeEach(() => { process.env.SETLIST_KEY = OWNER; process.env.SETLIST_SECRET = 'a secret'; use(memory()); forget(); reset(); });

test('a friend gets a passcode that works, however it is typed', async () => {
  const a = await invite('  Sam  '); expect(a.code).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/);
  for (const k of [a.code, a.code.toUpperCase(), a.code.replaceAll('-', ''), ` ${a.code} `]) expect(await json(me.GET(ask('GET', k)))).toEqual({ status: 200, name: 'Sam', owner: false });
  expect(await json(me.GET(ask('GET', OWNER)))).toEqual({ status: 200, name: '', owner: true });
});
test('made-up passcodes are refused without reading anything', async () => {
  const a = await invite('Sam'), last = a.code.at(-1) === 'a' ? 'b' : 'a'; let reads = 0;
  use({ ...memory(), read: async () => { reads++; return null; } } as Store); forget();
  for (const k of ['', 'x', a.code.slice(0, -1) + last, 'aaaa' + a.code.slice(4), a.code + 'a', OWNER + 'a']) expect((await me.GET(ask('GET', k))).status).toBe(401);
  expect(reads).toBe(0);
});
test('another secret makes other passcodes', async () => { const a = await invite('Sam'); process.env.SETLIST_SECRET = 'another'; expect((await me.GET(ask('GET', a.code))).status).toBe(401); delete process.env.SETLIST_SECRET; expect((await me.GET(ask('GET', a.code))).status).toBe(401); expect((await me.GET(ask('GET', OWNER))).status).toBe(200); });
test('everybody has an inbox and a backup of their own', async () => {
  const a = await invite('Sam'), b = await invite('Alex'), send = (key: string, link: string) => inbox.POST(new Request('https://x', { method: 'POST', body: JSON.stringify({ key, link }) })).then(r => r.text());
  expect(await send(a.code, LINK)).toBe('Added'); expect(await send(OWNER, 'https://soundcloud.com/a/b')).toBe('Added');
  const links = async (k: string) => (await json(inbox.GET(ask('GET', k)))).links.map((l: any) => l.link);
  expect([await links(a.code), await links(b.code), await links(OWNER)]).toEqual([[LINK], [], ['https://soundcloud.com/a/b']]);
  // Before this, a friend's new app was offered the owner's sounds, or wrote over them.
  expect(await put(OWNER, 'phone a', 7)).toBe(200); expect(await put(a.code, 'phone b', 2)).toBe(200); expect(await put(b.code, 'phone c', 3)).toBe(200);
  const kept = async (k: string) => (await json(backup.GET(ask('GET', k)))).backup.data.sounds.length; expect([await kept(OWNER), await kept(a.code), await kept(b.code)]).toEqual([7, 2, 3]);
  const id = (await json(inbox.GET(ask('GET', OWNER)))).links[0].id; await inbox.DELETE(ask('DELETE', a.code, { ids: [id] })); expect(await links(OWNER)).toHaveLength(1);
});
test('the owner keeps the files from before there were friends', async () => { await put(OWNER); expect(await read('backup')).not.toBeNull(); });
test('turned off, turned on again, and removed with everything', async () => {
  const a = await invite('Sam'); await put(a.code); const status = () => me.GET(ask('GET', a.code)).then(r => r.status);
  await people.PATCH(ask('PATCH', OWNER, { id: a.id, off: true })); expect(await json(me.GET(ask('GET', a.code)))).toMatchObject({ status: 403, code: 'off' });
  await people.PATCH(ask('PATCH', OWNER, { id: a.id, off: false })); expect(await status()).toBe(200); expect(await read(`backup-${a.id}`)).not.toBeNull();
  expect((await people.DELETE(ask('DELETE', OWNER, { id: a.id }))).status).toBe(200); expect(await status()).toBe(403); expect(await read(`backup-${a.id}`)).toBeNull();
  expect((await json(people.GET(ask('GET', OWNER)))).people).toEqual([]);
});
test('only the owner sees and changes friends', async () => {
  const a = await invite('Sam');
  for (const [f, m] of [[people.GET, 'GET'], [people.POST, 'POST'], [people.PATCH, 'PATCH'], [people.DELETE, 'DELETE']] as const) { expect((await f(ask(m, a.code, m === 'GET' ? undefined : { id: a.id, name: 'x' }))).status).toBe(403); expect((await f(ask(m, 'nope', m === 'GET' ? undefined : {}))).status).toBe(401); }
  expect((await json(people.GET(ask('GET', OWNER)))).people).toHaveLength(1);
});
test('names', async () => {
  await invite('Sam'); expect(await json(people.POST(ask('POST', OWNER, { name: 'sam' })))).toMatchObject({ status: 422 }); expect((await people.POST(ask('POST', OWNER, { name: ' ' }))).status).toBe(422); expect((await people.POST(ask('POST', OWNER, { name: { a: 1 } }))).status).toBe(422);
  expect((await invite('x'.repeat(99))).name).toHaveLength(30);
  for (let i = 2; i < MOST; i++) await invite(`f${i}`); expect(await json(people.POST(ask('POST', OWNER, { name: 'one more' })))).toMatchObject({ status: 422 });
});
test('a friend can take everything back', async () => { const a = await invite('Sam'); await put(a.code); await put(OWNER); expect((await backup.DELETE(ask('DELETE', a.code))).status).toBe(200); expect((await json(backup.GET(ask('GET', a.code)))).backup).toBeNull(); expect((await json(backup.GET(ask('GET', OWNER)))).backup).not.toBeNull(); });
test('a friend backs up three times a day, and "start new" always works', async () => {
  const a = await invite('Sam'), got: number[] = []; for (let i = 0; i < 4; i++) got.push(await put(a.code)); expect(got).toEqual([200, 200, 200, 429]); expect(await put(a.code, 'new phone', 1, true)).toBe(200);
});
test('no answer about friends is no way in', async () => {
  const a = await invite('Sam'); use({ ...memory(), read: async () => { throw new Error('the store is closed'); } } as Store); forget();
  expect(await json(me.GET(ask('GET', a.code)))).toMatchObject({ status: 503, code: 'later' }); expect((await me.GET(ask('GET', OWNER))).status).toBe(200);
});
test('limits', async () => {
  const [most, time] = LIMITS.list; for (let i = 0; i < most; i++) expect(over('list', 'a', 0)).toBe(false); expect(over('list', 'a', 1)).toBe(true); expect(over('list', 'b', 1)).toBe(false); expect(over('list', 'a', time + 1)).toBe(false);
  let last = 0; for (let i = 0; i <= LIMITS.wrong[0]; i++) last = (await me.GET(ask('GET', 'guess'))).status; expect(last).toBe(429); expect((await me.GET(ask('GET', OWNER))).status).toBe(200);
  for (let i = 0; i < LIMITS.sound[0]; i++) over('sound', ''); expect((await sound.POST(ask('POST', OWNER, { link: LINK }))).status).toBe(429);
});
test('invited through another copy of the function: known at once', async () => {
  const a = await invite('Sam'), list = (await read<any>('people'))!.value; vi.useFakeTimers({ now: Date.now() });
  try {
    const other = (value: unknown) => change<any, null>('people', null, () => ({ value, result: null })), status = () => me.GET(ask('GET', a.code)).then(r => r.status);
    await other({ list: [], gone: [] }); forget(); expect(await status()).toBe(403);
    await other(list); expect(await status()).toBe(200);
    // And one that was turned off cannot make it read without end.
    await other({ list: [], gone: [] }); vi.advanceTimersByTime(60_001); let reads = 0; const kept = memory(); use({ ...kept, read: async <T>(n: string) => { reads++; return kept.read<T>(n); } });
    reset(); for (let i = 0; i < 200; i++) expect(await status()).toBe(403); expect(reads).toBe(1 + LIMITS.again[0]);
  } finally { vi.useRealTimers(); }
});
