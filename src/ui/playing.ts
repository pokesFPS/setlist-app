// The whole screen for what plays, and the small one it grows out of.
import { clock, spoken, type Times } from '../data';
import * as db from '../db';
import * as player from '../player';
import { h, icon, tint } from './dom';
import { Glide, draggable } from './glide';
import { Wave } from './wave';

const LOOPS: Record<Times, [string, string]> = { 1: ['Once', 'Plays once'], 2: ['2×', 'Plays twice'], 3: ['3×', 'Plays three times'], 0: ['∞', 'Plays until you skip'] };
export interface Does { more: () => void; loop: () => void; heavy: () => void; shuffle: () => void; moved: (open: boolean) => void }

export class Playing {
  private wave: Wave; private glide: Glide; private frame = 0; private slow = 0; private seeking: number | null = null; private shown = ''; private coverOf = ''; open = false;
  private title = h('h1'); private artist = h('p', { class: 'artist' }); private from = h('span', { class: 'from' }); private cover = h('img', { alt: '', draggable: 'false' });
  private now = h('span'); private left = h('span'); private canvas = h('canvas', { class: 'wave', role: 'slider', tabindex: '0', 'aria-label': 'Position', 'aria-valuemin': '0' });
  private play = h('button', { class: 'big play', onclick: player.toggle }); private loopText = h('b'); private loop: HTMLElement; private heavy: HTMLElement; private heavyName = h('small'); private shuffle: HTMLElement;
  private miniArt = h('img', { alt: '', draggable: 'false' }); private miniTitle = h('b'); private miniSub = h('small'); private miniPlay = h('button', { class: 'press', onclick: player.toggle }); private miniLine = h('i', { class: 'line-in' });
  readonly panel: HTMLElement; readonly mini: HTMLElement;

  constructor(private does: Does) {
    this.loop = h('button', { class: 'side', onclick: does.loop }, icon('loop', 22), this.loopText);
    this.shuffle = h('button', { class: 'side', 'aria-label': 'Shuffle', onclick: does.shuffle }, icon('shuffle', 24));
    this.heavy = h('button', { class: 'heavy-button', onclick: does.heavy }, icon('barbell', 30), h('span', { class: 'two' }, h('b', {}, 'Heavy set'), this.heavyName));
    this.panel = h('section', { class: 'playing', 'aria-label': 'Now playing' },
      h('div', { class: 'light' }),
      h('header', {}, h('button', { class: 'round', 'aria-label': 'Close', onclick: () => this.show(false) }, icon('down')), this.from, h('button', { class: 'round', 'aria-label': 'Options for this sound', onclick: does.more }, icon('more'))),
      h('div', { class: 'name' }, h('span', { class: 'art' }, icon('drop', 34), this.cover), this.title, this.artist),
      this.canvas, h('div', { class: 'clock' }, this.now, this.left),
      h('div', { class: 'keys' }, h('button', { class: 'big', 'aria-label': 'Previous', onclick: player.previous }, icon('previous', 42)), this.play, h('button', { class: 'big', 'aria-label': 'Next', onclick: player.next }, icon('next', 42))),
      h('footer', {}, this.loop, this.heavy, this.shuffle));
    this.mini = h('section', { class: 'mini', 'aria-label': 'Player' },
      h('button', { class: 'tap', 'aria-label': 'Open the player', onclick: () => this.show(true) }, h('span', { class: 'art' }, icon('drop', 20), this.miniArt), h('span', { class: 'two' }, this.miniTitle, this.miniSub)),
      this.miniPlay, h('button', { class: 'press', 'aria-label': 'Next', onclick: player.next }, icon('next', 26)), this.miniLine);
    this.wave = new Wave(this.canvas);
    const height = () => innerHeight;
    this.glide = new Glide(0, v => {
      this.panel.style.transform = `translate3d(0,${(1 - v) * 100}%,0)`; this.panel.style.visibility = v > 0 ? 'visible' : 'hidden';
      this.mini.style.opacity = String(Math.max(0, 1 - v * 3)); this.mini.style.transform = `translate3d(0,${-v * 60}px,0)`; this.mini.style.visibility = v >= 1 ? 'hidden' : 'visible';
    });
    const done = (open: boolean) => this.settle(open), begin = () => { this.update(); };
    draggable(this.panel, this.glide, { height, done, begin, ignore: '.wave' }); draggable(this.mini, this.glide, { height, done, begin });
    this.glide.set(0); this.panel.inert = true;
    this.seeks();
    player.listen(() => this.update());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.update(); });
  }

  private settle(open: boolean) { const was = this.open; this.open = open; this.panel.inert = !open; if (was !== open) this.does.moved(open); this.update(); }
  show(open: boolean) { this.glide.go(open ? 1 : 0); this.settle(open); }

  private seeks() {
    const c = this.canvas, to = (e: PointerEvent) => { this.seeking = this.wave.partAt(e.clientX) * player.lengthOf(); this.update(); };
    c.addEventListener('pointerdown', e => { if (!player.now()) return; c.setPointerCapture(e.pointerId); to(e); });
    c.addEventListener('pointermove', e => { if (this.seeking !== null) to(e); });
    c.addEventListener('pointerup', () => { if (this.seeking !== null) { player.seek(this.seeking); this.seeking = null; this.update(); } });
    c.addEventListener('pointercancel', () => { this.seeking = null; this.update(); });
    c.addEventListener('keydown', e => { const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (d) { e.preventDefault(); player.seek(player.at() + d); } });
  }

  update() {
    const s = player.now(), on = !player.silent(), p = player.list(), key = on ? 'pause' : 'play';
    document.body.classList.toggle('sounding', on); document.body.classList.toggle('has-sound', !!s);
    this.mini.hidden = !s; if (!s) { if (this.open) this.show(false); return; }
    for (const b of [this.play, this.miniPlay]) if (b.dataset.is !== key) { b.dataset.is = key; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); b.replaceChildren(icon(key, b === this.play ? 44 : 28)); }
    const t = player.times(), shown = [s.id, s.title, s.artist, s.thumb?.length, s.tint, t, p?.name, p?.heavy, p?.shuffle].join('|');
    if (shown !== this.shown) {
      this.shown = shown; const heavy = p?.heavy && p.heavy !== s.id ? player.nameOf(p.heavy) : undefined;
      this.title.textContent = this.miniTitle.textContent = s.title; const word = Math.max(...s.title.split(/\s+/).map(w => w.length)); this.title.className = s.title.length > 42 || word > 14 ? 'small' : s.title.length > 22 || word > 10 ? 'middle' : ''; this.artist.textContent = this.miniSub.textContent = s.artist; this.from.textContent = p?.name ?? '';
      for (const e of [this.panel, this.mini]) tint(e, s.tint);
      for (const i of [this.cover, this.miniArt]) { i.hidden = !s.thumb; if (s.thumb) i.src = s.thumb; }
      this.coverOf = ''; this.loopText.textContent = LOOPS[t][0]; this.loop.setAttribute('aria-label', `${LOOPS[t][1]}. Change`); this.loop.classList.toggle('on', t !== 1);
      this.shuffle.setAttribute('aria-pressed', String(!!p?.shuffle)); this.shuffle.classList.toggle('on', !!p?.shuffle);
      const is = p?.heavy === s.id; this.heavy.classList.toggle('on', is); this.heavy.classList.toggle('unset', !p?.heavy); this.heavyName.textContent = is ? 'Playing now' : heavy ?? 'Use this sound';
      this.heavy.setAttribute('aria-label', is ? 'Heavy set, playing now. Start again' : heavy ? `Heavy set: play ${heavy}` : 'Use this sound for the heavy set');
    }
    // The large picture only once it is looked at.
    if (this.glide.value > 0 && this.coverOf !== s.id) { const id = this.coverOf = s.id; if (s.thumb) void db.cover(id).then(c => { if (c && this.coverOf === id) this.cover.src = c; }); }
    this.tick();
  }

  private tick = () => {
    cancelAnimationFrame(this.frame); clearTimeout(this.slow); this.frame = 0;
    const s = player.now(); if (!s || document.hidden) return;
    const length = player.lengthOf(), at = this.seeking ?? player.at(), moving = !player.silent();
    if (this.open || this.glide.value > 0) {
      const { start, end } = player.part();
      this.wave.draw(s, { at, length, start, end, moving: moving || this.seeking !== null, mark: s.drop });
      const a = clock(at), b = `-${clock(Math.max(0, length - at))}`;
      if (this.now.textContent !== a) { this.now.textContent = a; this.canvas.setAttribute('aria-valuenow', String(Math.round(at))); this.canvas.setAttribute('aria-valuemax', String(Math.round(length))); this.canvas.setAttribute('aria-valuetext', `${spoken(at)} of ${spoken(length)}`); }
      if (this.left.textContent !== b) this.left.textContent = b;
      if (moving || this.wave.growing) this.frame = requestAnimationFrame(this.tick);
    } else {
      this.miniLine.style.transform = `scaleX(${length ? Math.min(1, at / length) : 0})`;
      if (moving) this.slow = window.setTimeout(this.tick, 250);
    }
  };
}
