// Everything on the phone. Audio and covers are apart from the rest, so that 500 sounds can be listed without reading them.
import type { Playlist, Sound } from './data';

const STORES = ['sounds', 'playlists', 'audio', 'covers', 'kv'] as const;
type Store = typeof STORES[number];

let opening: Promise<IDBDatabase> | null = null;
const open = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('setlist', 1);
  r.onupgradeneeded = () => { for (const s of STORES) r.result.createObjectStore(s); };
  r.onsuccess = () => {
    // iOS may drop the connection of an app that has been away.
    r.result.onclose = () => { opening = null; };
    r.result.onversionchange = () => { r.result.close(); opening = null; };
    ok(r.result);
  };
  r.onerror = () => { opening = null; no(r.error); };
});

async function run<T>(stores: Store[], mode: IDBTransactionMode, work: (of: (s: Store) => IDBObjectStore) => IDBRequest<T> | void, again = true): Promise<T> {
  let t: IDBTransaction;
  try { t = (await open()).transaction(stores, mode); }
  catch (e) { opening = null; if (again) return run(stores, mode, work, false); throw e; }
  return new Promise((ok, no) => {
    const r = work(s => t.objectStore(s));
    t.oncomplete = () => ok(r ? r.result : undefined as T);
    t.onabort = t.onerror = () => no(t.error ?? new Error('aborted'));
  });
}

export const all = async () => {
  const [sounds, playlists] = await Promise.all([run<Sound[]>(['sounds'], 'readonly', of => of('sounds').getAll()), run<Playlist[]>(['playlists'], 'readonly', of => of('playlists').getAll())]);
  return { sounds, playlists };
};
export const saveSounds = (list: Sound[]) => run<void>(['sounds'], 'readwrite', of => { for (const s of list) of('sounds').put(s, s.id); });
export const savePlaylists = (list: Playlist[], gone: string[] = []) => run<void>(['playlists'], 'readwrite', of => { for (const p of list) of('playlists').put(p, p.id); for (const id of gone) of('playlists').delete(id); });
export const dropSounds = (ids: string[]) => run<void>(['sounds', 'audio', 'covers'], 'readwrite', of => { for (const id of ids) for (const s of ['sounds', 'audio', 'covers'] as const) of(s).delete(id); });

/** The audio and what is known about it, both or neither. */
export const storeAudio = (s: Sound, data: ArrayBuffer, instead?: string) => run<void>(['sounds', 'audio'], 'readwrite', of => { of('audio').put(data, s.id); of('sounds').put(s, s.id); if (instead && instead !== s.id) of('sounds').delete(instead); });
export const audio = (id: string) => run<ArrayBuffer | undefined>(['audio'], 'readonly', of => of('audio').get(id));
export const audioIds = () => run<IDBValidKey[]>(['audio'], 'readonly', of => of('audio').getAllKeys());
export const saveCover = (id: string, data: string) => run<void>(['covers'], 'readwrite', of => { of('covers').put(data, id); });
export const cover = (id: string) => run<string | undefined>(['covers'], 'readonly', of => of('covers').get(id));

export const get = <T>(key: string) => run<T | undefined>(['kv'], 'readonly', of => of('kv').get(key));
export const set = (key: string, value: unknown) => run<void>(['kv'], 'readwrite', of => { of('kv').put(value, key); });
