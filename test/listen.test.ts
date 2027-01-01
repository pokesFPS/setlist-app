import { expect, test } from 'vitest';
import { RATE, dropOf, peaksOf, tintOf } from '../src/listen';
import { gain, loudness } from '../server/level.js';
import { dice } from './fakes';

/** A made-up song: quiet and thin, then from `at` on loud with a deep drum twice a second. */
const song = (seconds: number, at: number, quiet = 0.08) => {
  const r = dice(7), x = new Float32Array(seconds * RATE);
  for (let i = 0; i < x.length; i++) { const t = i / RATE, loud = t >= at; x[i] = (r() - 0.5) * (loud ? 0.5 : quiet) + (loud ? 0.6 * Math.sin(2 * Math.PI * 55 * t) * Math.exp(-((t - at) % 0.5) * 6) : 0); }
  return x;
};
test.each([[59, 21.3], [30, 12], [200, 64.5], [15, 6]])('the drop of a %i s sound at %f s', (n, at) => expect(Math.abs(dropOf(song(n, at))! - at)).toBeLessThan(0.15));
test('no drop where nothing rises', () => { expect(dropOf(song(40, 0))).toBeUndefined(); expect(dropOf(song(40, 99))).toBeUndefined(); expect(dropOf(new Float32Array(RATE * 30))).toBeUndefined(); expect(dropOf(song(5, 2))).toBeUndefined(); });
test('silence at the beginning is no drop', () => { const x = song(40, 0); x.fill(0, 0, RATE * 3); expect(dropOf(x)).toBeUndefined(); });
test('a short hit is no drop', () => { const x = song(40, 99); const r = dice(3); for (let i = RATE * 20; i < RATE * 21; i++) x[i] = r() - 0.5; expect(dropOf(x)).toBeUndefined(); });
test('the waveform', () => { const p = peaksOf(song(60, 30)); expect(p).toHaveLength(400); expect(Math.max(...p)).toBe(100); expect(p[100]!).toBeLessThan(p[300]!); expect(peaksOf(new Float32Array(4000)).every(v => v === 0)).toBe(true); });
test('the colour of a cover', () => {
  const px = (...c: number[][]) => new Uint8ClampedArray(Array.from({ length: 576 }, (_, i) => [...c[i % c.length]!, 255]).flat());
  const [h, s] = tintOf(px([200, 30, 30], [20, 20, 20], [22, 22, 22])); expect(Math.min(h, 360 - h)).toBeLessThan(5); expect(s).toBeGreaterThan(60);
  expect(tintOf(px([128, 128, 128]))).toEqual([30, 8]); expect(tintOf(px([30, 60, 220]))[0]).toBeGreaterThan(220);
});
test('one loudness', () => {
  expect(gain(-2)).toBe(-7); expect(gain(-12)).toBe(3); expect(gain(-9.5)).toBe(0); expect(gain(-40)).toBe(12); expect(gain(NaN)).toBe(0); expect(gain(-70)).toBe(0);
  expect(loudness('  I: -70.0 LUFS\n Integrated loudness:\n    I:         -12.0 LUFS\n')).toBe(-12);
});
