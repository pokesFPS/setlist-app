/** How often a sound plays before the next one. 0 is "until I skip". */
export type Times = 0 | 1 | 2 | 3;

export interface Sound {
  /** tt:… or sc:…, or new:… while only the link is known. */
  id: string; link: string; title: string; artist: string; seconds: number; added: number;
  state: 'ready' | 'waiting' | 'failed';
  problem?: { code: string; text: string };
  /** The audio of the source video, which is mono and poor. */
  low?: boolean; levelled?: boolean; size?: number; type?: string;
  suggested?: string;
  times?: Times;
  /** Seconds. What was dragged by hand, which comes before the drop. */
  start?: number; end?: number;
  /** Undefined follows the playlist. */
  trim?: boolean;
  drop?: number; peaks?: number[]; looked?: boolean;
  cover?: string; thumb?: string; tint?: [hue: number, saturation: number];
  /** Came through the Shortcut, and waits there until the sound is stored. */
  inbox?: string;
}

export interface Playlist {
  id: string; name: string; order: string[]; times: Times; shuffle: boolean; atDrop: boolean;
  /** How many seconds before the drop, when `atDrop` is on. */
  lead?: number;
  /** The one for the heavy set. */
  heavy?: string;
  /** The SoundCloud playlist it came from, and every song of it that has been offered. */
  from?: { link: string; known: string[] };
}

/** What another phone needs of a playlist. Not which one is shuffled, where it came from, or the audio. */
export const handOn = (p: Playlist, list: Sound[]) => ({
  name: p.name, times: p.times, atDrop: p.atDrop, lead: p.lead, heavy: p.heavy,
  sounds: list.filter(s => s.state !== 'failed' && !s.id.startsWith('new:')).map(s => ({
    id: s.id, link: s.link, title: s.suggested || s.title, artist: s.artist, seconds: s.seconds, start: s.start, end: s.end, trim: s.trim, times: s.times,
    // A cover of TikTok is an address that ends after a while. One of SoundCloud stays.
    cover: s.id.startsWith('sc:') ? s.cover : undefined,
  })),
});
/** As in `server/share.ts`. */
export const DAYS_SHARED = 30;

export const SHORT = 90;
/** A drop needs what leads up to it. */
export const LEAD = 3;
export const beforeDrop = (drop: number, p?: Playlist) => Math.max(0, Math.round((drop - (p?.lead ?? LEAD)) * 100) / 100);
export const source = (s: Sound) => s.id.startsWith('sc:') || /soundcloud\.com/.test(s.link) ? 'SoundCloud' : 'TikTok';

/** Short sounds follow the playlist, songs play once, and what was chosen for a sound beats both. */
export const timesOf = (s: Sound, p?: Playlist): Times => s.times ?? (s.seconds < SHORT ? p?.times ?? 1 : 1);

/** Which part of a sound plays. `end` is undefined when it plays to its own end. */
export function partOf(s: Sound, p?: Playlist): { start: number; end?: number } {
  if (!(s.trim ?? p?.atDrop ?? false)) return { start: 0 };
  const last = s.seconds || Infinity, start = s.start ?? (s.drop === undefined ? 0 : beforeDrop(s.drop, p));
  const from = start > 0 && start < last - 1 ? start : 0;
  return { start: from, end: s.end && s.end > from + 0.5 && s.end < last - 0.15 ? s.end : undefined };
}

/** What happens when a sound has come to its end for the `played`th time. */
export const after = (times: Times, played: number): 'again' | 'next' => times === 0 || played < times ? 'again' : 'next';
/** Only a whole sound can be looped by the phone itself. */
export const loopsItself = (times: Times, part: { start: number; end?: number }) => times === 0 && part.start === 0 && part.end === undefined;

export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, z = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`;
};
export const spoken = (s: number) => { const t = Math.round(s), m = Math.floor(t / 60), z = t % 60; return [m && `${m} minute${m > 1 ? 's' : ''}`, (z || !m) && `${z} second${z === 1 ? '' : 's'}`].filter(Boolean).join(' '); };
export const long = (s: number) => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : m ? `${m} min` : `${Math.round(s)} s`; };
export const size = (b: number) => b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;
/** SoundCloud's AAC of 160 kbps. */
export const sizeOf = (seconds: number) => seconds * 20200;
export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
