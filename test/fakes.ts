import { readFileSync } from 'node:fs';
export const recorded = (name: string) => readFileSync(new URL(`./recorded/${name}`, import.meta.url), 'utf8');

type Answer = { status?: number; body?: string | Uint8Array<ArrayBuffer>; type?: string; location?: string };
/** Instead of the internet: the first pattern that fits answers, and anything else is a mistake. */
export function internet(routes: [RegExp, Answer | ((url: URL) => Answer)][]) {
  const asked: string[] = [];
  globalThis.fetch = (async (u: string | URL) => {
    const url = new URL(u); asked.push(url.href);
    const hit = routes.find(([p]) => p.test(url.href));
    if (!hit) throw new Error(`nobody answers ${url.href}`);
    const a = typeof hit[1] === 'function' ? hit[1](url) : hit[1];
    return new Response(a.body ?? '', { status: a.status ?? 200, headers: { 'content-type': a.type ?? 'text/html', ...(a.location && { location: a.location }) } });
  }) as typeof fetch;
  return asked;
}
export const mp3 = new Uint8Array(5000).fill(1);
/** Random, but the same every time. */
export const dice = (seed = 1) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
