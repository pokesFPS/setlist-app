// Sheets from below, one on another, and the line that says what has just happened.
import { h, icon } from './dom';
import { Glide, draggable } from './glide';

interface Open { root: HTMLElement; close: () => void }
const stack: Open[] = [];
const under = () => [...document.body.children].filter((e): e is HTMLElement => e instanceof HTMLElement && !e.classList.contains('toast') && e.tagName !== 'SCRIPT');
/** Only the top one can be reached. */
function reach() { const top = stack.at(-1)?.root; for (const e of under()) e.inert = !!top && e !== top; }

export interface Sheet { body: HTMLElement; close: () => void; title: HTMLElement }
/** `high` is for a sheet with a field: at the top, and there at once. iOS pushes the whole page up to a field that is below the screen or under the keyboard when it gets the focus. */
export function sheet(title: string, o: { full?: boolean; high?: boolean; closed?: () => void; fixed?: boolean } = {}): Sheet {
  const before = document.activeElement as HTMLElement | null, body = h('div', { class: 'body' }), name = h('h2', { tabindex: '-1' }, title);
  const head = h('header', { class: 'grip' }, h('i', { class: 'handle' }), name, h('button', { class: 'round', 'aria-label': 'Close', onclick: () => close() }, icon('close', 20)));
  const card = h('div', { class: `card${o.full ? ' full' : ''}${o.high ? ' high' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, head, body), shade = h('div', { class: 'shade', onclick: () => close() }), root = h('div', { class: 'sheet' }, shade, card);
  let gone = false;
  const glide = new Glide(0, v => { card.style.transform = `translate3d(0,${(1 - v) * 102}%,0)`; shade.style.opacity = String(Math.min(1, v)); if (o.high) card.style.opacity = shade.style.opacity; });
  const close = () => {
    if (gone) return; gone = true;
    stack.splice(stack.indexOf(me), 1); reach(); o.closed?.();
    const held = document.activeElement; if (held instanceof HTMLElement && root.contains(held)) held.blur();
    glide.go(0, 0, () => root.remove()); if (before?.isConnected) before.focus({ preventScroll: true });
  };
  const me: Open = { root, close };
  draggable(head, glide, { height: () => card.offsetHeight, done: open => { if (!open) close(); }, ignore: 'button' });
  glide.set(o.high ? 1 : 0); document.body.append(root); stack.push(me); reach();
  if (!o.high) requestAnimationFrame(() => { if (!gone) glide.go(1); }); name.focus({ preventScroll: true });
  return { body, close, title: name };
}
addEventListener('keydown', e => { if (e.key === 'Escape') stack.at(-1)?.close(); });
export const sheets = () => stack.length;

/** The page never scrolls as a whole, so nobody could bring it back if iOS leaves it pushed up once the keyboard has gone. */
const back = () => { if (!document.activeElement?.matches('input, select') && (scrollY || visualViewport?.offsetTop)) scrollTo(0, 0); };
addEventListener('focusout', () => setTimeout(back)); visualViewport?.addEventListener('resize', back);

/** A name, or a link. */
export function ask(title: string, o: { value?: string; label: string; button: string; hint?: string; type?: 'url' }): Promise<string | null> {
  return new Promise(ok => {
    let out: string | null = null;
    const input = h('input', { 'aria-label': o.label, placeholder: o.label, value: o.value ?? '', enterkeyhint: 'done', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', ...(o.type && { inputmode: 'url', autocapitalize: 'none' }) });
    const s = sheet(title, { high: true, closed: () => ok(out) });
    s.body.append(h('form', { onsubmit: (e: Event) => { e.preventDefault(); out = input.value.trim() || null; input.blur(); s.close(); } }, o.hint && h('p', {}, o.hint), input, h('button', { class: 'main', type: 'submit' }, o.button)));
    input.focus({ preventScroll: true }); input.select();
  });
}

const line = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); let timer = 0, leaving = 0, over: (() => void) | undefined;
/** `over` is called when it goes away without the button having been pressed. */
export function toast(text: string, o: { button?: string; press?: () => void; over?: () => void; ms?: number } = {}) {
  if (!line.isConnected) document.body.append(line);
  end(); still(); over = o.over;
  line.replaceChildren(h('span', {}, text), ...(o.button ? [h('button', { onclick: () => { over = undefined; end(); o.press?.(); } }, o.button)] : []));
  line.classList.add('on'); timer = window.setTimeout(end, o.ms ?? (o.button ? 5000 : 3000));
}
function end() { clearTimeout(timer); line.classList.remove('on'); const f = over; over = undefined; f?.(); }
/** Where it belongs again, for the next one. */
function still() { clearTimeout(leaving); line.classList.remove('held'); line.style.transform = line.style.opacity = ''; }

// Swiped away to either side or down. It waits while a finger is on it.
let finger = -1, x0 = 0, y0 = 0, dx = 0, dy = 0, pace = 0, lastAt = 0, swiping = false;
const none = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
line.addEventListener('pointerdown', e => { if (finger !== -1 || e.button || !line.classList.contains('on')) return; finger = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = dy = pace = 0; lastAt = e.timeStamp; swiping = false; clearTimeout(timer); });
addEventListener('pointermove', e => {
  if (e.pointerId !== finger) return;
  const x = e.clientX - x0, y = Math.max(0, e.clientY - y0);
  if (!swiping) { if (Math.hypot(x, y) < 8) return; swiping = true; line.classList.add('held'); }
  const far = Math.hypot(dx, dy); [dx, dy] = Math.abs(x) >= y ? [x, 0] : [0, y];
  pace = 0.5 * pace + 0.5 * (Math.hypot(dx, dy) - far) / Math.max(1, e.timeStamp - lastAt); lastAt = e.timeStamp;
  line.style.transform = `translate3d(${dx}px,${dy}px,0)`; line.style.opacity = String(Math.max(0.3, 1 - Math.hypot(dx, dy) / 300));
});
const lift = (e: PointerEvent) => {
  if (e.pointerId !== finger) return;
  finger = -1;
  if (!line.classList.contains('on')) return;
  if (swiping) { addEventListener('click', none, { capture: true, once: true }); setTimeout(() => removeEventListener('click', none, { capture: true }), 60); }
  const far = Math.hypot(dx, dy), away = e.type === 'pointerup' && swiping && (far > 70 || (far > 16 && pace > 0.35 && e.timeStamp - lastAt < 80));
  line.classList.remove('held');
  if (!away) { line.style.transform = line.style.opacity = ''; timer = window.setTimeout(end, 2500); return; }
  line.style.transform = dx ? `translate3d(${Math.sign(dx) * (innerWidth + 20)}px,0,0)` : 'translate3d(0,140px,0)'; line.style.opacity = '0';
  leaving = window.setTimeout(still, 220); end();
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

/** One of a few. */
export function choice<T extends string | number>(label: string, list: [T, string][], value: T, pick: (v: T) => void): HTMLElement {
  const box = h('div', { class: 'choice', role: 'radiogroup', 'aria-label': label });
  const show = (v: T) => box.replaceChildren(...list.map(([k, name]) => h('button', { role: 'radio', 'aria-checked': k === v ? 'true' : 'false', onclick: () => { show(k); pick(k); (box.querySelector('[aria-checked=true]') as HTMLElement).focus({ preventScroll: true }); } }, name)));
  show(value); return box;
}
export function toggle(name: string, hint: string, on: boolean, change: (on: boolean) => void): HTMLElement {
  const b = h('button', { class: 'line', role: 'switch', 'aria-checked': String(on), onclick: () => { on = !on; b.setAttribute('aria-checked', String(on)); change(on); } }, h('span', { class: 'two' }, h('b', {}, name), hint && h('small', {}, hint)), h('i', { class: 'switch' }));
  return b;
}
