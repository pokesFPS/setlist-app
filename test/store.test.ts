import { beforeEach, expect, test, vi } from 'vitest';

// Vercel Blob as it was seen on 31 December 2026: a file over 1 KB comes back compressed, with a weak tag, and a weak tag never matches.
const files = new Map<string, { text: string; tag: string }>(); let n = 0;
class BlobPreconditionFailedError extends Error {}
vi.mock('@vercel/blob', () => ({
  BlobPreconditionFailedError,
  del: async (names: string[]) => { for (const x of names) files.delete(x); },
  get: async (name: string) => { const f = files.get(name); return f ? { statusCode: 200, stream: new Response(f.text).body, blob: { etag: f.text.length > 1024 ? `W/${f.tag}` : f.tag } } : null; },
  put: async (name: string, text: string, o: { ifMatch?: string; allowOverwrite?: boolean }) => {
    const f = files.get(name); if (f && !o.allowOverwrite) throw new Error('This blob already exists'); if (o.ifMatch && o.ifMatch !== f?.tag) throw new BlobPreconditionFailedError();
    files.set(name, { text, tag: `"${++n}"` });
  },
}));
const { blob, change, read, use } = await import('../server/store.js');
beforeEach(() => { files.clear(); use(blob); });

test('a file is changed again and again, however large it is', async () => {
  for (const size of [1, 40, 400]) for (let i = 0; i < 3; i++) await change<string[], null>(`list-${size}`, [], was => ({ value: [...was, ...Array<string>(size).fill('a link of some length')], result: null }));
  expect((await read<string[]>('list-400'))!.value).toHaveLength(1200); expect((await read<string[]>('list-1'))!.value).toHaveLength(3);
});
test('two at the same moment: both arrive', async () => {
  const add = (x: string) => change<string[], null>('inbox', [], was => ({ value: [...was, x], result: null })); await add('a'.repeat(2000)); await Promise.all([add('b'), add('c')]);
  expect((await read<string[]>('inbox'))!.value.map(x => x[0]).sort()).toEqual(['a', 'b', 'c']);
});
