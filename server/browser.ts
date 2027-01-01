// The same, with a real browser that opens the page of the sound and listens to what the page itself asks for.
// It says what it is, and answers no check.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import { SoundError, type Jar, type Sound } from './net.js';
import { finish, resolve } from './tiktok.js';

export async function sound(text: string): Promise<Sound> {
  const steps: string[] = [], jar: Jar = new Map(), began = Date.now(), at = () => `${((Date.now() - began) / 1000).toFixed(1)} s`;
  const what = await resolve(text, jar, steps);
  if (!('music' in what)) throw new SoundError('link', 'That link does not lead to a sound.', steps);

  const local = process.env.LOCAL_CHROME;
  const browser = await puppeteer.launch({ executablePath: local ?? await chromium.executablePath(), args: local ? [] : chromium.args, headless: local ? true : 'shell' });
  steps.push(`browser ready: ${at()}`);
  try {
    const page = await browser.newPage();
    const answer = new Promise<any>(ok => page.on('response', async r => {
      if (!r.url().includes('/api/music/detail/')) return;
      const t = await r.text().catch(() => '');
      steps.push(`sound data: ${r.status()}, ${t.length} characters, ${at()}`);
      try { const j = JSON.parse(t); if (j.musicInfo?.music || j.statusCode) ok(j); } catch { /* empty, the page asks again */ }
    }));
    await page.goto(`https://www.tiktok.com/music/sound-${what.music}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    steps.push(`page open: ${at()}`);
    const j = await Promise.race([answer, new Promise<null>(ok => setTimeout(ok, 14000, null))]);
    const music = j?.musicInfo?.music;
    if (!music?.playUrl) {
      steps.push(`title "${(await page.title()).slice(0, 60)}", code ${j?.statusCode ?? '-'}`);
      throw new SoundError('none', 'TikTok did not give this sound to the browser.', steps);
    }
    for (const c of await browser.cookies()) jar.set(c.name, c.value);
    return await finish(music, music.playUrl, 'sound', {}, jar, steps);
  } finally { await browser.close().catch(() => {}); }
}
