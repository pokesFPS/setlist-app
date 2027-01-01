// Movement that starts where the finger left off, and can be caught again at any time.
import { calm } from './dom';

export class Glide {
  value: number; private speed = 0; private to: number; private last = 0; private frame = 0; private settled: (() => void) | undefined;
  constructor(value: number, private show: (v: number) => void) { this.value = this.to = value; }
  get target() { return this.to; }
  set(v: number) { cancelAnimationFrame(this.frame); this.frame = 0; this.value = this.to = v; this.speed = 0; this.settled = undefined; this.show(v); }
  /** `speed` in units a second. */
  go(to: number, speed = 0, settled?: () => void) {
    this.to = to; this.speed = speed || this.speed; this.settled = settled;
    if (calm.matches || document.hidden) { this.value = to; this.speed = 0; this.show(to); this.done(); return; }
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.step); }
  }
  private done() { const f = this.settled; this.settled = undefined; f?.(); }
  private step = (t: number) => {
    // A critically damped spring, which is there after about a quarter of a second and never swings over.
    const d = Math.min(0.032, Math.max(0.001, (t - this.last) / 1000)), w = 24, x = this.value - this.to, k = this.speed + w * x, e = Math.exp(-w * d);
    this.last = t; this.value = this.to + (x + k * d) * e; this.speed = (this.speed - w * k * d) * e;
    if (Math.abs(this.value - this.to) < 0.0008 && Math.abs(this.speed) < 0.02) { this.value = this.to; this.speed = 0; this.frame = 0; this.show(this.to); this.done(); return; }
    this.show(this.value); this.frame = requestAnimationFrame(this.step);
  };
}

/** Drags something up and down between 0 (away) and 1 (here). Taps on what is inside still work. */
export function draggable(handle: HTMLElement, glide: Glide, o: { height: () => number; done: (open: boolean) => void; ignore?: string; begin?: () => void }) {
  let id = -1, y0 = 0, x0 = 0, from = 0, moving = false, last = 0, time = 0, speed = 0;
  handle.addEventListener('pointerdown', e => {
    if (id !== -1 || (o.ignore && (e.target as Element).closest(o.ignore)) || e.button) return;
    id = e.pointerId; y0 = last = e.clientY; x0 = e.clientX; time = e.timeStamp; speed = 0; moving = false; from = glide.value;
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dy = e.clientY - y0;
    if (!moving) {
      if (Math.abs(e.clientX - x0) > 10 && Math.abs(e.clientX - x0) > Math.abs(dy)) { id = -1; return; }
      if (Math.abs(dy) < 7) return;
      moving = true; y0 = e.clientY; from = glide.value; o.begin?.(); return;
    }
    const d = Math.max(1, e.timeStamp - time); speed = 0.6 * speed + 0.4 * (-(e.clientY - last) / o.height() / (d / 1000)); last = e.clientY; time = e.timeStamp;
    const v = from - dy / o.height(); glide.set(v > 1 ? 1 + (v - 1) * 0.06 : Math.max(0, v));
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1; if (!moving) return;
    // The tap that iOS makes of the end of a drag is none.
    addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 60);
    if (e.timeStamp - time > 80) speed = 0;
    const open = Math.abs(speed) > 0.7 ? speed > 0 : glide.value > 0.5;
    glide.go(open ? 1 : 0, Math.max(-8, Math.min(8, speed))); o.done(open);
  };
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
