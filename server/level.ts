// One loudness for every sound, baked into the file, as a web app on an iPhone cannot set the volume itself.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

export const TARGET = -9, NEAR = 1, MOST_UP = 12, PEAK = 0.89;
/** Measured on Vercel: a second of music takes about 20 ms. Longer ones would take over 3 s, and are left as they came. */
export const LONGEST = 125;

/** How much to turn a sound up or down, or 0 when it is near enough to be left as it is. */
export function gain(lufs: number): number {
  if (!Number.isFinite(lufs) || lufs < -50) return 0;
  const g = Math.min(MOST_UP, TARGET - lufs);
  return Math.abs(g) < NEAR ? 0 : Math.round(g * 10) / 10;
}
export const loudness = (report: string) => Number([...report.matchAll(/\bI:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1] ?? NaN);

const run = (args: string[], timeout: number) => new Promise<string>((ok, no) =>
  execFile(process.env.FFMPEG ?? (ffmpeg as unknown as string), ['-hide_banner', '-nostdin', '-nostats', ...args], { timeout, maxBuffer: 1e8, killSignal: 'SIGKILL' }, (e, _, err) => e ? no(e) : ok(err)));

export interface Levelled { bytes: Uint8Array<ArrayBuffer>; type: 'audio/mpeg' | 'audio/mp4'; say: string; done: boolean }

/** Gives the sound back as it came if anything fails or takes too long. A sound at the wrong loudness beats none. */
export async function level(bytes: Uint8Array<ArrayBuffer>, type: 'audio/mpeg' | 'audio/mp4', seconds: number, budget = 6000): Promise<Levelled> {
  if (seconds > LONGEST) return { bytes, type, done: false, say: `loudness: left as it is, ${seconds} s is too long` };
  const began = Date.now(), dir = await mkdtemp(path.join(tmpdir(), 'level-')), ms = () => Date.now() - began;
  try {
    const from = path.join(dir, 'in'), to = path.join(dir, 'out.mp3');
    await writeFile(from, bytes);
    const was = loudness(await run(['-i', from, '-map', '0:a:0', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], budget)), measured = ms(), by = gain(was);
    if (!by) return { bytes, type, done: Number.isFinite(was), say: `loudness: ${was} LUFS, left as it is, ${measured}ms` };
    await run(['-i', from, '-map', '0:a:0', '-map_metadata', '-1', '-af', `volume=${by}dB,alimiter=limit=${PEAK}:attack=2:release=60:level=false`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '160k', '-compression_level', '9', '-y', to], Math.max(1000, budget - ms()));
    return { bytes: new Uint8Array(await readFile(to)), type: 'audio/mpeg', done: true, say: `loudness: ${was} LUFS, ${by > 0 ? '+' : ''}${by} dB, measured in ${measured}ms, ${ms()}ms in all` };
  } catch (e) { return { bytes, type, done: false, say: `loudness: failed after ${ms()}ms, ${String((e as Error).message).slice(-120)}` }; }
  finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
