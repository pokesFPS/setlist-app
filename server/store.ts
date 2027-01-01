// A few small JSON files in a private Vercel Blob store: who is welcome, and for each person the links that wait and the backup. Never audio.
import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob';

export interface Kept<T> { value: T; tag: string }
export interface Store {
  read<T>(name: string): Promise<Kept<T> | null>;
  /** Writes only if nobody else has written since `tag` was read. */
  write(name: string, value: unknown, tag: string | null): Promise<boolean>;
  drop(names: string[]): Promise<void>;
}

/** From about 1 KB on, a file comes back compressed and its tag marked as weak, and a write with such a tag is always refused. */
const strong = (tag: string) => tag.replace(/^W\//, '');

export const blob: Store = {
  async read<T>(name: string) {
    const r = await get(`${name}.json`, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return { value: await new Response(r.stream).json() as T, tag: strong(r.blob.etag) };
  },
  async write(name, value, tag) {
    try {
      await put(`${name}.json`, JSON.stringify(value), { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60, ...(tag ? { allowOverwrite: true, ifMatch: tag } : { allowOverwrite: false }) });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!tag && /already exists/i.test(String(e)))) return false;
      throw e;
    }
  },
  async drop(names) { await del(names.map(n => `${n}.json`)); },
};

export const memory = (): Store => {
  const kept = new Map<string, { text: string; tag: string }>(); let n = 0;
  return {
    async read<T>(name: string) { const k = kept.get(name); return k ? { value: JSON.parse(k.text) as T, tag: k.tag } : null; },
    async write(name, value, tag) {
      if ((kept.get(name)?.tag ?? null) !== tag) return false;
      kept.set(name, { text: JSON.stringify(value), tag: `"${++n}"` }); return true;
    },
    async drop(names) { for (const x of names) kept.delete(x); },
  };
};

let store = blob;
export const use = (s: Store) => { store = s; };
export const read = <T>(name: string) => store.read<T>(name);
export const write = (name: string, value: unknown, tag: string | null) => store.write(name, value, tag);

export const drop = (names: string[]) => store.drop(names);

/** Reads, changes and writes, again if another device was faster. */
export async function change<T, R>(name: string, empty: T, work: (value: T) => { value: T; result: R } | { result: R }): Promise<R> {
  for (let i = 0; i < 5; i++) {
    const was = await store.read<T>(name), out = work(was?.value ?? empty);
    if (!('value' in out) || await store.write(name, out.value, was?.tag ?? null)) return out.result;
    await new Promise(ok => setTimeout(ok, 50 + Math.random() * 200));
  }
  throw new Error(`${name} is busy`);
}
