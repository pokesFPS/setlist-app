import { afterEach, expect, test } from 'vitest';
import { list, sound, type Track } from '../server/soundcloud.js';
import type { SoundError } from '../server/net.js';
import { internet, recorded } from './fakes';

const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; });
const fails = (p: Promise<unknown>) => p.then(() => { throw new Error('should have failed'); }, (e: SoundError) => e);
const song = JSON.parse(recorded('sc-song.json')) as Track, site: [RegExp, object] = [/^https:\/\/soundcloud\.com\/$/, { body: recorded('sc-site.html') }];
const json = (x: unknown) => ({ body: JSON.stringify(x), type: 'application/json' });
const set = (name: string) => {
  const r = JSON.parse(recorded(name)) as { resolve: { tracks: Track[] }; tracks: Track[] };
  return internet([site as any, [/\/resolve/, json(r.resolve)], [/\/tracks\?/, u => { const ids = u.searchParams.get('ids')!.split(','); expect(ids.length).toBeLessThanOrEqual(50); return json(r.tracks.filter(t => ids.includes(String(t.id))).reverse()); }]]);
};
const one = (t: Track, more: any[] = []) => internet([site as any, [/\/resolve/, json(t)], ...more]);

test('a song: its parts joined in the right order', async () => {
  const parts = recorded('sc-playlist.m3u8').split('\n').filter(l => l && !l.startsWith('#')).length;
  one(song, [[/\/media\//, json({ url: 'https://playback.media-streaming.soundcloud.cloud/x/playlist.m3u8' })], [/playlist\.m3u8/, { body: recorded('sc-playlist.m3u8') }], [/init\.mp4/, { body: new Uint8Array([255]) }], [/data\d+\.m4s/, (u: URL) => ({ body: new Uint8Array([Number(/data(\d+)/.exec(u.href)![1])]) })]]);
  const s = await sound('https://soundcloud.com/forss/flickermood?si=abc&utm_source=x');
  expect(s).toMatchObject({ id: 'sc:293', title: 'Flickermood', artist: 'Forss', seconds: 214, type: 'audio/mp4', from: 'hls' });
  expect([...s.bytes]).toEqual([255, ...Array.from({ length: parts }, (_, i) => i)]); expect(parts).toBeGreaterThan(20);
  expect(s.cover).toContain('-t500x500.jpg');
});
test('a playlist: all songs, in its order, though most come only as numbers', async () => {
  const asked = set('sc-phonk.json'), r = JSON.parse(recorded('sc-phonk.json')), x = await list('https://soundcloud.com/moxtec/sets/phonk');
  expect(x.tracks.map(t => t.id)).toEqual(r.resolve.tracks.map((t: Track) => `sc:${t.id}`));
  const n: Record<string, number> = {}; for (const t of x.tracks) n[t.state] = (n[t.state] ?? 0) + 1;
  expect(n.ok).toBeGreaterThan(60); expect(n.protected).toBeGreaterThan(5); expect(asked.length).toBeLessThan(8);
});
test('a small playlist', async () => { set('sc-soulhack.json'); expect(await list('https://m.soundcloud.com/forss/sets/soulhack')).toMatchObject({ kind: 'playlist', title: 'Soulhack', count: 11, tracks: { length: 11 } }); });
test.each([['protected', { media: { transcodings: song.media!.transcodings.map(m => ({ ...m, format: { ...m.format, protocol: 'cbc-encrypted-hls' } })) } }], ['preview', { policy: 'SNIP' }], ['blocked', { policy: 'BLOCK' }]])('%s songs are left alone', async (code, change) => {
  const asked = one({ ...song, ...change } as Track); expect((await fails(sound('https://soundcloud.com/a/b'))).code).toBe(code); expect(asked.some(a => /media/.test(a))).toBe(false);
});
test('a key in the list of parts means protected, and no part is asked for', async () => {
  const asked = one(song, [[/\/media\//, json({ url: 'https://playback.media-streaming.soundcloud.cloud/x/p.m3u8' })], [/p\.m3u8/, { body: '#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://x"\nhttps://playback.media-streaming.soundcloud.cloud/a.m4s' }]]);
  expect((await fails(sound('https://soundcloud.com/a/b'))).code).toBe('protected'); expect(asked.some(a => /m4s/.test(a))).toBe(false);
});
test('a playlist where a song was meant', async () => { set('sc-soulhack.json'); expect((await fails(sound('https://on.soundcloud.com/x'.replace('on.', '')))).code).toBe('playlist'); });
test('private or gone', async () => { internet([site as any, [/\/resolve/, { status: 404 }]]); expect((await fails(list('https://soundcloud.com/a/sets/b'))).code).toBe('none'); });
test('a key that has run out is asked for again, once', async () => {
  let n = 0; const asked = internet([site as any, [/\/resolve/, () => n++ ? json(song) : { status: 401 }]]);
  expect((await list('https://soundcloud.com/a/b')).tracks).toHaveLength(1); expect(asked.filter(a => a === 'https://soundcloud.com/').length).toBeGreaterThanOrEqual(1);
});
test('not SoundCloud', async () => { internet([]); expect((await fails(list('https://soundcloud.com.evil.com/a'))).code).toBe('link'); });
