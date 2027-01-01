// What a sound looks like and where its drop is. Decoded only for this, one at a time, and never on the way to the speaker.

export const RATE = 11025, BARS = 400;

/** The loudest moment of each of `n` equal parts, 0 to 100. */
export function peaksOf(x: Float32Array, n = BARS): number[] {
  const out: number[] = [], step = x.length / n;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)); let sum = 0, top = 0;
    for (let k = a; k < b && k < x.length; k++) { const v = Math.abs(x[k]!); sum += v * v; if (v > top) top = v; }
    // Mostly how loud it feels, with a little of the peak, as loud music has the same peaks everywhere.
    out.push(0.75 * Math.sqrt(sum / (b - a)) * 2 + 0.25 * top);
  }
  const top = Math.max(...out, 1e-6);
  return out.map(v => Math.round(100 * (v / top) ** 1.3));
}

/**
 * The largest lasting rise in energy: the seconds after against the seconds before, with the bass counted twice.
 * The same idea as Reel's BeatFinder. Undefined when nothing stands out.
 */
export function dropOf(x: Float32Array, rate = RATE): number | undefined {
  const hop = Math.round(rate / 50), fps = rate / hop, n = Math.floor(x.length / hop), seconds = x.length / rate;
  if (seconds < 8) return undefined;
  const v = new Float32Array(n), k = 1 - Math.exp(-2 * Math.PI * 150 / rate); let low = 0, whole = 0;
  for (let t = 0; t < n; t++) {
    let e = 0, b = 0;
    for (let i = t * hop; i < (t + 1) * hop; i++) { const s = x[i]!; low += k * (s - low); e += s * s; b += low * low; }
    v[t] = Math.sqrt(e / hop) + Math.sqrt(b / hop); whole += v[t]!;
  }
  whole /= n;
  if (whole < 1e-4) return undefined;
  const sum = new Float64Array(n + 1); for (let t = 0; t < n; t++) sum[t + 1] = sum[t]! + v[t]!;
  const mean = (a: number, b: number) => (sum[b]! - sum[a]!) / Math.max(1, b - a);
  const second = 50, w = Math.round(Math.min(4, seconds / 5) * second);
  // Silence before the first sound says nothing: out of it, a song only begins.
  let begins = 0; while (begins < n - 12 && mean(begins, begins + 12) < whole * 0.02) begins++;
  let best = 0, at = -1;
  for (let t = begins + Math.round(1.5 * second); t < n - Math.max(w, 2 * second); t++) {
    const before = mean(Math.max(begins, t - w), t), behind = mean(t, t + w), score = (behind - before) / whole + 0.5 * (mean(t, t + 25) - mean(t - second, t)) / whole;
    if (score <= best || behind < before * 1.45) continue;
    // It has to stay up: the quietest quarter of what follows.
    const q = Math.floor(w / 4); let stays = Infinity;
    for (let i = 0; i < 4; i++) stays = Math.min(stays, mean(t + i * q, t + (i + 1) * q));
    if (stays > before * 1.2) { best = score; at = t; }
  }
  if (at < 0) return undefined;
  // Onto the hit itself: the steepest step close by.
  let steep = 0, hit = at;
  for (let t = Math.max(2, at - 35); t < Math.min(n - 2, at + 15); t++) { const d = (v[t]! + v[t + 1]!) - (v[t - 1]! + v[t - 2]!); if (d > steep) { steep = d; hit = t; } }
  return Math.max(0, Math.round((hit / fps - 0.04) * 100) / 100);
}

export async function listen(data: ArrayBuffer): Promise<{ seconds: number; peaks: number[]; drop?: number }> {
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data), x = audio.getChannelData(0);
  if (audio.numberOfChannels > 1) { const r = audio.getChannelData(1); for (let i = 0; i < x.length; i++) x[i] = (x[i]! + r[i]!) / 2; }
  return { seconds: audio.duration, peaks: peaksOf(x), drop: dropOf(x) };
}

/** The colour a picture is remembered by: what is vivid counts more than what is large. */
export function tintOf(px: Uint8ClampedArray): [number, number] {
  let x = 0, y = 0, w = 0, vivid = 0;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i]! / 255, g = px[i + 1]! / 255, b = px[i + 2]! / 255, max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
    if (c < 0.04) continue;
    const h = (max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4) * Math.PI / 3, k = c * c * max;
    x += Math.cos(h) * k; y += Math.sin(h) * k; w += k; vivid += c;
  }
  if (w < 0.02 || vivid < px.length / 4 * 0.02) return [30, 8];
  return [Math.round(((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360), Math.round(Math.min(95, 45 + 200 * vivid / (px.length / 4)))];
}
