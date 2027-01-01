import { answer, guarded } from '../server/http.js';

/** Whose passcode this is. */
export const GET = (request: Request) => guarded(request, 'other', async (_, w) => answer(200, { name: w.name, owner: w.owner }));
