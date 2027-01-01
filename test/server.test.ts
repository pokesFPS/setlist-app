import { beforeEach, expect, test } from 'vitest';
import * as backup from '../api/backup.js';
import * as cover from '../api/cover.js';
import * as inbox from '../api/inbox.js';
import * as sound from '../api/sound.js';
import { reset } from '../server/limit.js';
import { memory, use } from '../server/store.js';
import { internet } from './fakes';

const KEY = 'abcd-efgh-jkmn', LINK = 'https://vt.tiktok.com/ZSmadeup1/';
const ask = (method: string, body?: unknown, key = KEY) => new Request('https://x/api', { method, headers: key ? { 'X-Key': key } : {}, body: body === undefined ? undefined : JSON.stringify(body) });
beforeEach(() => { process.env.SETLIST_KEY = KEY; use(memory()); reset(); internet([]); });

test('nothing without the passcode', async () => {
  for (const [f, m] of [[sound.POST, 'POST'], [sound.GET, 'GET'], [cover.POST, 'POST'], [inbox.GET, 'GET'], [inbox.DELETE, 'DELETE'], [backup.GET, 'GET'], [backup.PUT, 'PUT']] as const) for (const k of ['', 'nope', KEY + 'x']) {
    reset(); expect((await f(ask(m, m === 'GET' ? undefined : { link: LINK }, k))).status).toBe(401);
  }
  delete process.env.SETLIST_KEY; expect((await sound.GET(ask('GET'))).status).toBe(500);
});
test('a link from the Shortcut arrives, once, and goes when it is stored', async () => {
  const send = (link: unknown, key = KEY) => inbox.POST(new Request('https://x/api/inbox', { method: 'POST', body: JSON.stringify({ key, link }) })).then(async r => [r.status, await r.text()]);
  expect(await send(`Check this ${LINK}`)).toEqual([200, 'Added']); expect(await send(LINK)).toEqual([200, 'Already waiting']); expect(await send(['https://soundcloud.com/a/b'])).toEqual([200, 'Added']);
  expect((await send('https://evil.com/x'))[0]).toBe(422); expect((await send(LINK, 'nope'))[0]).toBe(401); expect((await send(undefined))[0]).toBe(422);
  const { links } = await (await inbox.GET(ask('GET'))).json(); expect(links.map((l: any) => l.link)).toEqual([LINK, 'https://soundcloud.com/a/b']);
  expect(await (await inbox.DELETE(ask('DELETE', { ids: [links[0].id] }))).json()).toEqual({ left: 1 });
});
test('two links at the same moment both arrive', async () => {
  await Promise.all([1, 2, 3].map(n => inbox.POST(ask('POST', { link: `https://vt.tiktok.com/${n}/` }))));
  expect((await (await inbox.GET(ask('GET'))).json()).links).toHaveLength(3);
});
test('an emptied app does not write over what it lost', async () => {
  const put = (install: string, n: number, take = false) => backup.PUT(ask('PUT', { install, take, data: { sounds: Array(n).fill({}), playlists: [] } })).then(r => r.status);
  expect(await put('old', 3)).toBe(200); expect(await put('old', 4)).toBe(200); expect(await put('new', 1)).toBe(409);
  expect((await (await backup.GET(ask('GET'))).json()).backup).toMatchObject({ install: 'old', data: { sounds: { length: 4 } } });
  expect(await put('new', 1, true)).toBe(200); expect((await (await backup.GET(ask('GET'))).json()).backup.install).toBe('new');
  expect((await backup.PUT(ask('PUT', { install: 'new', data: {} }))).status).toBe(400);
});
test('pictures only from TikTok and SoundCloud, and only pictures', async () => {
  const get = (url: string) => cover.POST(ask('POST', { url })).then(r => r.status);
  internet([[/sndcdn/, { body: 'jpg', type: 'image/jpeg' }], [/tiktokcdn/, { body: '<svg/>', type: 'image/svg+xml' }], [/evil/, { body: 'x', type: 'image/png' }]]);
  expect(await get('https://i1.sndcdn.com/a.jpg')).toBe(200); expect(await get('https://p16.tiktokcdn.com/a')).toBe(422); expect(await get('https://evil.com/a.png')).toBe(422); expect(await get('http://169.254.169.254/')).toBe(422);
});
