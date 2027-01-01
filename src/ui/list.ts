// The playlist on the screen: its rows, and dragging them.
import { clock, source, timesOf, type Playlist, type Sound } from '../data';
import { move, progress, sounds } from '../state';
import { h, icon, tint } from './dom';

interface Row { id: string; el: HTMLElement; was: string; update: (s: Sound, p: Playlist, more: RowState) => void }
export interface RowState { on: boolean; offline: boolean; since?: number }
export interface Does { play: (id: string) => void; more: (id: string) => void; again: (id: string) => void; name: (id: string, name: string) => void }

const mark = (t: number) => t === 1 ? '' : t === 0 ? '∞' : `${t}×`;
const markSaid = (t: number) => t === 1 ? '' : t === 0 ? ', until you skip' : `, ${t} times`;

export class List {
  readonly el = h('ol', { class: 'rows' });
  private rows = new Map<string, Row>();
  private p: Playlist | undefined;
  constructor(private does: Does, private scroller: HTMLElement) { this.drags(); }

  private row(id: string): Row {
    const img = h('img', { alt: '', decoding: 'async', draggable: 'false' }), blank = icon('drop', 22), eq = h('i', { class: 'eq' }, h('b'), h('b'), h('b'), h('b')), art = h('span', { class: 'art' }, blank, img, eq);
    const title = h('b'), sub = h('small'), line = h('i', { class: 'line-in' }), length = h('span', { class: 'length' }), loops = h('span', { class: 'loops' });
    const tap = h('button', { class: 'tap', onclick: () => this.does.play(id) }, art, h('span', { class: 'two' }, title, sub), h('span', { class: 'meta' }, length, loops)), more = h('button', { class: 'more', onclick: () => this.does.more(id) }, icon('more', 22));
    const extra = h('div', { class: 'extra' }), el = h('li', { 'data-id': id }, tap, more, extra, line);
    const r: Row = { id, el, was: '', update: (s, p, o) => {
      const part = progress.get(id), t = timesOf(s, p), late = o.since && Date.now() - o.since > 8000;
      const key = [s.title, s.artist, s.seconds, s.state, s.thumb?.length, s.suggested, s.problem?.text, t, p.heavy === id, o.on, o.offline, part, late, s.low].join('|');
      if (key === r.was) return; r.was = key;
      const name = s.title || `${source(s)} ${source(s) === 'TikTok' ? 'sound' : 'song'}`;
      title.textContent = name;
      sub.textContent = s.state === 'failed' ? s.problem!.text : s.state === 'waiting'
        ? part === undefined ? (o.offline ? 'Waits for a connection' : 'In line') : part > 0 ? `${Math.round(part * 100)}%` : late ? `${source(s)} is slow, trying another way…` : `Asking ${source(s)}…`
        : [s.artist, s.low && 'low quality'].filter(Boolean).join(' · ');
      el.className = [s.state, o.on && 'on', p.heavy === id && 'heavy'].filter(Boolean).join(' ');
      if (o.on) tap.setAttribute('aria-current', 'true'); else tap.removeAttribute('aria-current');
      if (s.thumb) { if (img.src !== s.thumb) img.src = s.thumb; img.hidden = false; } else img.hidden = true;
      tint(el, s.tint);
      length.textContent = s.state === 'ready' || s.seconds ? clock(s.seconds) : ''; loops.textContent = s.state === 'ready' ? mark(t) : ''; loops.hidden = !loops.textContent;
      line.style.transform = `scaleX(${s.state === 'waiting' ? part ?? 0 : 0})`;
      tap.setAttribute('aria-label', `${name}${s.artist ? `, ${s.artist}` : ''}${s.state === 'ready' ? `, ${clock(s.seconds)}${markSaid(t)}` : `, ${sub.textContent}`}${p.heavy === id ? ', for the heavy set' : ''}`);
      more.setAttribute('aria-label', `Options for ${name}`);
      extra.replaceChildren(...(s.state === 'failed' ? [h('button', { class: 'chip', onclick: () => this.does.again(id) }, icon('again', 16), 'Try again')]
        : s.state === 'ready' && s.suggested ? [h('button', { class: 'chip', 'aria-label': `Name it ${s.suggested}`, onclick: () => this.does.name(id, s.suggested!) }, icon('pen', 15), h('span', {}, `Name it “${s.suggested}”`)), h('button', { class: 'chip bare', 'aria-label': 'Keep the name', onclick: () => this.does.name(id, '') }, icon('close', 14))] : []));
    } };
    return r;
  }

  show(p: Playlist, state: (id: string) => RowState) {
    this.p = p; if (this.lifted) return;
    const keep = new Set(p.order);
    for (const [id, r] of this.rows) if (!keep.has(id)) { r.el.remove(); this.rows.delete(id); }
    let at: Element | null = this.el.firstElementChild;
    for (const id of p.order) {
      const s = sounds.get(id); if (!s) continue;
      let r = this.rows.get(id); if (!r) this.rows.set(id, r = this.row(id));
      r.update(s, p, state(id));
      if (r.el === at) at = at.nextElementSibling; else this.el.insertBefore(r.el, at);
    }
  }
  one(id: string, state: RowState) { const s = sounds.get(id), r = this.rows.get(id); if (s && r && this.p) r.update(s, this.p, state); }
  reveal(id: string) { const r = this.rows.get(id); if (!r) return; r.el.scrollIntoView({ block: 'center' }); r.el.classList.add('flash'); setTimeout(() => r.el.classList.remove('flash'), 1200); }

  // --- Held for a moment, a row comes off and can be put elsewhere ---
  private lifted = false;
  private drags() {
    let held: HTMLElement | null = null, id = -1, x0 = 0, y0 = 0, y = 0, wait = 0, from = 0, to = 0, top0 = 0, frame = 0;
    let items: { el: HTMLElement; top: number; height: number }[] = [];
    const place = () => {
      const me = items[from]!, d = y - y0 + this.scroller.scrollTop - top0, middle = me.top + me.height / 2 + d;
      me.el.style.transform = `translate3d(0,${d}px,0) scale(1.02)`;
      let n = from; while (n < items.length - 1 && middle > items[n + 1]!.top + items[n + 1]!.height / 2) n++; while (n > 0 && middle < items[n - 1]!.top + items[n - 1]!.height / 2) n--;
      if (n !== to) { const [a, b] = [Math.min(n, to), Math.max(n, to)]; to = n; for (let i = a; i <= b; i++) if (i !== from) items[i]!.el.style.transform = i > from && i <= to ? `translate3d(0,${-me.height}px,0)` : i < from && i >= to ? `translate3d(0,${me.height}px,0)` : ''; }
    };
    const roll = () => {
      const edge = 110, high = innerHeight, v = y < edge ? -(edge - y) / 8 : y > high - edge - 60 ? (y - high + edge + 60) / 8 : 0;
      if (v) { this.scroller.scrollTop += v; place(); } frame = requestAnimationFrame(roll);
    };
    const end = (keep: boolean) => {
      clearTimeout(wait); held = null; id = -1; if (!this.lifted) return;
      cancelAnimationFrame(frame); const p = this.p!, a = p.order.indexOf(items[from]!.el.dataset.id!), b = p.order.indexOf(items[to]!.el.dataset.id!);
      for (const i of items) i.el.style.transform = ''; this.el.classList.remove('lifting'); items[from]!.el.classList.remove('up'); this.lifted = false; items = [];
      addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 60);
      if (keep) void move(p, a, b);
    };
    const stop = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
    this.el.addEventListener('pointerdown', e => {
      const li = (e.target as Element).closest('li'); if (!li || id !== -1 || e.button || (e.target as Element).closest('.extra,.more')) return;
      held = li as HTMLElement; id = e.pointerId; x0 = e.clientX; y0 = y = e.clientY;
      wait = window.setTimeout(() => {
        this.lifted = true; top0 = this.scroller.scrollTop; items = ([...this.el.children] as HTMLElement[]).map(el => ({ el, top: el.offsetTop, height: el.offsetHeight })); from = to = items.findIndex(i => i.el === held);
        this.el.classList.add('lifting'); held!.classList.add('up'); place(); frame = requestAnimationFrame(roll);
      }, 380);
    });
    addEventListener('pointermove', e => { if (e.pointerId !== id) return; y = e.clientY; if (this.lifted) place(); else if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) end(false); });
    addEventListener('pointerup', e => { if (e.pointerId === id) end(true); }); addEventListener('pointercancel', e => { if (e.pointerId === id) end(false); });
    // Otherwise iOS scrolls the list under the finger.
    this.el.addEventListener('touchmove', e => { if (this.lifted) e.preventDefault(); }, { passive: false });
  }
}
