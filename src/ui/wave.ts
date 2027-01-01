// The sound itself as the picture and the way through it.
import type { Sound } from '../data';
import { calm } from './dom';

export interface Scene { at: number; length: number; start: number; end?: number; moving: boolean; mark?: number }
const BAR = 3.2, GAP = 2.2, FLOOR = 0.72;

export class Wave {
  private g: CanvasRenderingContext2D; private w = 0; private hh = 0; private bars: number[] = []; private of = ''; private born = 0;
  constructor(readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; new ResizeObserver(() => this.fit()).observe(canvas); }
  private fit() {
    const r = Math.min(3, devicePixelRatio), b = { w: this.canvas.clientWidth, h: this.canvas.clientHeight }; if (!b.w) return;
    this.w = b.w; this.hh = b.h; this.canvas.width = b.w * r; this.canvas.height = b.h * r; this.g.setTransform(r, 0, 0, r, 0, 0); this.of = ''; this.last && this.draw(...this.last);
  }
  private last?: [Sound | undefined, Scene];
  /** Grows once when another sound comes. */
  get growing() { return performance.now() - this.born < 320; }

  draw(s: Sound | undefined, o: Scene) {
    this.last = [s, o];
    if (!this.w) { this.fit(); if (!this.w) return; }
    const { g, w, hh } = this, n = Math.floor((w + GAP) / (BAR + GAP)), key = `${s?.id} ${s?.peaks?.length ?? 0} ${n}`;
    if (key !== this.of) {
      this.of = key; this.born = performance.now(); const p = s?.peaks;
      this.bars = Array.from({ length: n }, (_, i) => { if (!p?.length) return 0.1; const a = Math.floor(i * p.length / n), b = Math.max(a + 1, Math.floor((i + 1) * p.length / n)); let m = 0; for (let k = a; k < b; k++) m += p[k]!; return Math.max(0.035, m / (b - a) / 100); });
    }
    const [hue, sat] = s?.tint ?? [30, 8], length = o.length || 1, head = o.at / length, grow = calm.matches ? 1 : Math.min(1, (performance.now() - this.born) / 300), ease = 1 - (1 - grow) ** 3;
    const up = hh * FLOOR - 10, down = hh * (1 - FLOOR) - 2, left = (w - (n * (BAR + GAP) - GAP)) / 2, t = performance.now() / 1000;
    g.clearRect(0, 0, w, hh);
    const lit = g.createLinearGradient(0, hh * FLOOR - up, 0, hh * FLOOR); lit.addColorStop(0, `hsl(${hue} ${sat}% 84%)`); lit.addColorStop(1, `hsl(${hue} ${sat}% 58%)`);
    for (let i = 0; i < n; i++) {
      const x = left + i * (BAR + GAP), c = (i + 0.5) / n, at = c * length, out = at < o.start - 0.01 || (o.end !== undefined && at > o.end), near = o.moving && !calm.matches ? Math.exp(-(((c - head) * n) ** 2) / 14) : 0;
      // What is heard now breathes a little.
      const v = Math.min(1, this.bars[i]! * ease * (1 + near * (0.16 + 0.14 * Math.sin(t * 9 + i * 1.7)))), on = c <= head && !out;
      g.globalAlpha = out ? 0.1 : on ? 1 : 0.26; g.fillStyle = on ? lit : '#fff';
      pill(g, x, hh * FLOOR - v * up, BAR, Math.max(BAR, v * up));
      g.globalAlpha = out ? 0.04 : on ? 0.3 : 0.08; pill(g, x, hh * FLOOR + 3, BAR, Math.max(1.5, v * down));
    }
    g.globalAlpha = 1;
    if (o.mark !== undefined && o.mark > 0) { const x = Math.round(left + o.mark / length * (w - 2 * left)); g.fillStyle = `hsl(${hue} ${sat}% 86%)`; g.beginPath(); g.moveTo(x - 5, 0); g.lineTo(x + 5, 0); g.lineTo(x, 7); g.fill(); g.globalAlpha = 0.5; g.fillRect(x - 0.5, 7, 1, hh * FLOOR - 7); g.globalAlpha = 1; }
  }
  /** Where a finger is, in parts of the whole. */
  partAt(x: number) { const b = this.canvas.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - b.left) / b.width)); }
}
function pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(w / 2, h / 2)); g.fill(); }
