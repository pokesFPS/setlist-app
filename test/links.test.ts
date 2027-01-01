import { afterEach, expect, test, vi } from 'vitest';
import { best } from '../server/best.js';
import { SOUNDCLOUD, SoundError, TIKTOK_PAGES, allowed, linkIn, type Sound } from '../server/net.js';
import { kind, nameFrom, sound } from '../server/tiktok.js';
import { internet, mp3, recorded } from './fakes';

const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; vi.restoreAllMocks(); });
const MUSIC = 'https://www.tiktok.com/music/original-sound-7710620979734645536';
const WAIT = '<html><body>Please wait...</body></html>';
const audio = { body: mp3, type: 'audio/mpeg' };
const fails = (p: Promise<unknown>) => p.then(() => { throw new Error('should have failed'); }, (e: SoundError) => e);

test('links are found in shared text', () => {
  expect(linkIn('Look at this http://vt.tiktok.com/ZS9/ now')!.href).toBe('https://vt.tiktok.com/ZS9/');
  expect(linkIn('hello')).toBeNull();
});
test.each([['https://www.tiktok.com/music/Sound-7712964344220519175', true], ['https://evil.com/music/x-7712964344220519175', false], ['https://tiktok.com.evil.com/x', false], ['https://tiktok.com@evil.com/x', false], ['https://a:b@tiktok.com/x', false],
  ['http://tiktok.com/x', false], ['https://tiktok.com:8443/x', false], ['https://nottiktok.com/x', false]])('host of %s', (l, ok) => expect(allowed(new URL(l), TIKTOK_PAGES)).toBe(ok));
test('SoundCloud hosts', () => { expect(allowed(new URL('https://i1.sndcdn.com/x.jpg'), SOUNDCLOUD)).toBe(true); expect(allowed(new URL('https://soundcloud.com.evil.com/x'), SOUNDCLOUD)).toBe(false); });
test('kinds of links', () => {
  expect(kind(new URL(MUSIC + '?_r=1'))).toEqual({ music: '7710620979734645536' });
  expect(kind(new URL('https://www.tiktok.com/@feevo6/video/7710620943277706528'))).toEqual({ video: '7710620943277706528', by: '@feevo6' });
  expect(kind(new URL('https://www.tiktok.com/@feevo6/photo/7710620943277706528'))).toEqual({ video: '7710620943277706528', by: '@feevo6' });
  expect(kind(new URL('https://www.tiktok.com/@feevo6'))).toBeNull();
});
test('names from captions', () => {
  expect(nameFrom('Lose Control bass boosted + sped up #targetaudience#viral#fyp ')).toBe('Lose Control bass boosted + sped up');
  expect(nameFrom('#ryan #nicolly @someone')).toBeUndefined();
  expect(nameFrom('🔥🔥 #fyp')).toBeUndefined();
  expect(nameFrom('| Faded - slowed, #x')).toBe('Faded - slowed');
});

test('1: a short link, plainly, in full quality, with a name from the caption', async () => {
  const asked = internet([[/vt\.tiktok\.com/, { status: 301, location: MUSIC + '?_d=1' }], [/embed\/music/, { body: recorded('tiktok-embed.html') }], [/\/music\//, { body: '' }], [/@feevo6\/video/, { body: recorded('tiktok-video.html') }], [/tiktokcdn/, audio]]);
  const s = await sound('look https://vt.tiktok.com/ZSmadeup1/');
  expect(s).toMatchObject({ id: 'tt:7710620979734645536', title: 'original sound', artist: 'Feevo', seconds: 59, from: 'sound', type: 'audio/mpeg', suggested: 'Lose Control bass boosted + sped up' });
  expect(s.cover).toMatch(/^https:\/\/p16-common-sign\.tiktokcdn\.com/);
  expect(asked.filter(a => /embed/.test(a))).toHaveLength(1);
});
test('a video link leads to its sound', async () => {
  internet([[/@feevo6\/video/, { body: recorded('tiktok-video.html') }], [/tiktokcdn/, audio]]);
  expect(await sound('https://www.tiktok.com/@feevo6/video/7710620943277706528')).toMatchObject({ id: 'tt:7710620979734645536', suggested: 'Lose Control bass boosted + sped up', link: 'https://www.tiktok.com/music/sound-7710620979734645536' });
});
test('a caption of somebody else is no name for the sound', async () => {
  internet([[/@x\/video/, { body: recorded('tiktok-video.html') }], [/tiktokcdn/, audio]]);
  expect((await sound('https://www.tiktok.com/@x/video/7725134801103031583')).suggested).toBeUndefined();
});
test('3: with a check on the video page, the audio of the source video', async () => {
  internet([[/embed\/music/, { body: recorded('tiktok-embed.html') }], [/@feevo6\/video/, { body: WAIT }], [/tiktokcdn/, { body: mp3, type: 'video/mp4' }]]);
  expect(await sound(MUSIC)).toMatchObject({ from: 'video', artist: 'Feevo', suggested: 'Lose Control bass boosted + sped up' });
});
test('blocked here has its own code', async () => {
  internet([[/embed\/music/, { status: 400, body: recorded('tiktok-embed-blocked.html') }]]);
  expect((await fails(sound('https://www.tiktok.com/music/x-7192634636336367618'))).code).toBe('none');
});
test('a check on the page of the sound is no "not available"', async () => {
  internet([[/embed\/music/, { body: WAIT }]]); expect((await fails(sound(MUSIC))).code).toBe('check');
});
test('a check on a video link says so', async () => {
  internet([[/video/, { body: WAIT }]]); expect((await fails(sound('https://www.tiktok.com/@x/video/7710620943277706528'))).code).toBe('check');
});
test('a redirect never leads out of TikTok', async () => {
  const asked = internet([[/vt\.tiktok/, { status: 302, location: 'https://evil.com/music/x-7710620979734645536' }], [/evil/, { body: 'x' }]]);
  expect((await fails(sound('https://vt.tiktok.com/abc/'))).code).toBe('host'); expect(asked.some(a => /evil/.test(a))).toBe(false);
});
test('round in circles', async () => { internet([[/vt\.tiktok/, { status: 302, location: 'https://vt.tiktok.com/abc/' }]]); expect((await fails(sound('https://vt.tiktok.com/abc/'))).code).toBe('redirects'); });
test('no answer', async () => { internet([]); expect((await fails(sound(MUSIC))).code).toBe('network'); });
test('a page instead of audio is refused', async () => {
  internet([[/embed\/music/, { body: recorded('tiktok-embed.html') }], [/@feevo6\/video/, { body: recorded('tiktok-video.html') }], [/tiktokcdn/, { body: 'x'.repeat(5000), type: 'text/html' }]]);
  expect((await fails(sound(MUSIC))).code).toBe('audio');
});

const gives = (from: string) => async () => ({ from, steps: [from], suggested: from === 'sound' ? undefined : 'A name' }) as unknown as Sound;
const no = (code: string) => async () => { throw new SoundError(code as 'check', code, [code]); }, never = async () => { throw new Error('must not be asked'); };
test('the quick way is enough', async () => expect((await best('', gives('sound'), never)).from).toBe('sound'));
test('2: a browser takes over from the video, and the name stays', async () => expect(await best('', gives('video'), gives('sound'))).toMatchObject({ from: 'sound', steps: ['video', 'sound'], suggested: 'A name' }));
test('2: a browser takes over from a check', async () => expect((await best('', no('check'), gives('sound'))).from).toBe('sound'));
test('3: the video if the browser fails', async () => expect((await best('', gives('video'), no('none'))).from).toBe('video'));
test('a check and no browser says so', async () => expect(await fails(best('', no('check'), no('none')))).toMatchObject({ code: 'check', steps: ['check', 'none'] }));
test('a bad link starts no browser', async () => expect((await fails(best('', no('link'), never))).code).toBe('link'));
