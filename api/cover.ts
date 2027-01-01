import { guarded, textIn } from '../server/http.js';
import { SOUNDCLOUD, SoundError, TIKTOK_MEDIA, allowed, get, linkIn } from '../server/net.js';
import { spend } from '../server/traffic.js';

/** The picture of a sound, as TikTok and SoundCloud do not let other sites read theirs. */
export const POST = (request: Request) => guarded(request, 'cover', async ({ url }, w) => {
  const from = linkIn(textIn(url));
  if (!from) throw new SoundError('link', 'There is no picture there.');
  const hosts = allowed(from, SOUNDCLOUD) ? SOUNDCLOUD : TIKTOK_MEDIA;
  const { res } = await get(from, { hosts, steps: [], what: 'picture', who: 'TikTok or SoundCloud' });
  const type = (res.headers.get('content-type') ?? '').split(';')[0]!, bytes = await res.arrayBuffer();
  if (!res.ok || !/^image\/(jpeg|png|webp|avif|heic|gif)$/.test(type) || bytes.byteLength > 4e6) throw new SoundError('none', 'There is no picture there.');
  await spend(w, bytes.byteLength);
  return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
});
