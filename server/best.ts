import type { Sound, SoundError } from './net.js';
type Way = (link: string) => Promise<Sound>;

/** The quick way first. If TikTok asks for a real browser, a real browser. If that fails, the source video's audio. */
export async function best(link: string, plain: Way, browser: Way): Promise<Sound> {
  let low: Sound | undefined, why: SoundError | undefined;
  try { const s = await plain(link); if (s.from === 'sound') return s; low = s; }
  catch (e) { if ((e as SoundError).code !== 'check') throw e; why = e as SoundError; }
  const known = low ?? why!.hints ?? {}, before = (low ?? why!).steps ?? [];
  try {
    const s = await browser(link);
    return { ...s, suggested: s.suggested ?? known.suggested, cover: known.cover ?? s.cover, steps: [...before, ...s.steps] };
  } catch (e) {
    const steps = [...before, ...((e as SoundError).steps ?? [String(e).slice(0, 200)])];
    if (low) return { ...low, steps };
    why!.steps = steps; throw why;
  }
}
