import { answer, guarded, textIn } from '../server/http.js';
import { list } from '../server/soundcloud.js';

export const POST = (request: Request) => guarded(request, 'list', async ({ link }) => answer(200, await list(textIn(link))));
