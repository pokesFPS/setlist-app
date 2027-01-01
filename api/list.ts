import { answer, guarded, textIn } from '../server/http.js';
import { opened, shareIn } from '../server/share.js';
import { list } from '../server/soundcloud.js';

/** The songs of a SoundCloud playlist, or of one that somebody shared. */
export const POST = (request: Request) => guarded(request, 'list', async ({ link }) => {
  const id = shareIn(textIn(link)); if (!id) return answer(200, await list(textIn(link)));
  const p = await opened(id);
  return p ? answer(200, p) : answer(404, { code: 'over', error: 'That playlist is no longer shared. Ask for a new link.' });
});
