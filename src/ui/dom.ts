type Child = Node | string | number | false | null | undefined;
type Props = { [k: string]: unknown; class?: string; onclick?: (e: MouseEvent) => void };

/** An element with its attributes, listeners and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'value' || k === 'checked' || k === 'hidden') (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...children.filter(c => c !== false && c !== null && c !== undefined).map(c => typeof c === 'number' ? String(c) : c as Node | string));
  return e;
}

const PATHS = {
  play: '<path d="M7 4.6v14.8c0 1 1.1 1.6 2 1.1l11.6-7.4c.8-.5.8-1.7 0-2.2L9 3.5c-.9-.5-2 .1-2 1.1z" fill="currentColor"/>',
  pause: '<rect x="5" y="3.5" width="5" height="17" rx="1.6" fill="currentColor"/><rect x="14" y="3.5" width="5" height="17" rx="1.6" fill="currentColor"/>',
  next: '<path d="M4 5.2v13.6c0 1 1.1 1.5 1.9 1l9.6-6.7c.7-.5.7-1.6 0-2.1L5.9 4.2c-.8-.5-1.9 0-1.9 1z" fill="currentColor"/><rect x="17" y="4" width="3.4" height="16" rx="1.5" fill="currentColor"/>',
  previous: '<path d="M20 5.2v13.6c0 1-1.1 1.5-1.9 1l-9.6-6.7c-.7-.5-.7-1.6 0-2.1l9.6-6.8c.8-.5 1.9 0 1.9 1z" fill="currentColor"/><rect x="3.6" y="4" width="3.4" height="16" rx="1.5" fill="currentColor"/>',
  shuffle: '<path d="M3 7h3.2c1.4 0 2.7.7 3.5 1.9l4.6 6.2A4.3 4.3 0 0 0 17.800 17H21M3 17h3.200c1.400 0 2.700-.7 3.500-1.900l.5-.7M13.500 9.700l.8-.8A4.300 4.300 0 0 1 17.800 7H21M18.500 4.300 21.200 7l-2.700 2.700M18.500 14.300 21.200 17l-2.700 2.700"/>',
  loop: '<path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19M16.200 3.200 19 6l-2.800 2.800M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M7.800 20.800 5 18l2.800-2.800"/>',
  barbell: '<path d="M1.500 12h21"/><path d="M6.200 5v14M17.800 5v14" stroke-width="3.400"/><path d="M3 8.500v7M21 8.500v7" stroke-width="2.600"/>',
  down: '<path d="m5 9 7 7 7-7"/>', right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>', up: '<path d="m5 15 7-7 7 7"/>',
  more: '<circle cx="5" cy="12" r="1.900" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.900" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.900" fill="currentColor" stroke="none"/>',
  paste: '<path d="M10 14a4.500 4.500 0 0 0 6.600.4l3-3a4.500 4.500 0 0 0-6.400-6.400l-1.400 1.400M14 10a4.500 4.500 0 0 0-6.600-.4l-3 3a4.500 4.500 0 0 0 6.400 6.400l1.400-1.400"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
  check: '<path d="m4.500 12.500 5 5 10-11"/>', plus: '<path d="M12 4.500v15M4.500 12h15"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  drop: '<path d="M3 15h3l2-3 2 5 3-13 3 15 2-4h3"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>', lists: '<path d="M4 6h16M4 12h10M4 18h7M18 13v7M14.500 16.500h7"/>', again: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500V8H15"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 6.500 16H8"/>',
  people: '<circle cx="9" cy="8" r="3.600"/><path d="M2.500 20c.3-3.800 2.900-6 6.500-6s6.200 2.200 6.500 6M15.500 4.700a3.600 3.600 0 0 1 0 6.600M18 14.600c2 .8 3.300 2.700 3.500 5.400"/>', lock: '<rect x="5" y="10.500" width="14" height="10" rx="3"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', share: '<path d="M12 15V3.500M8 7l4-4 4 4M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/>',
} as const;
export type Icon = keyof typeof PATHS;
export function icon(name: Icon, size = 24): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, String(v));
  s.innerHTML = PATHS[name]; return s;
}
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const tint = (e: HTMLElement, t?: [number, number]) => { e.style.setProperty('--h', String(t?.[0] ?? 30)); e.style.setProperty('--s', `${t?.[1] ?? 8}%`); };
export async function copy(text: string, button: HTMLElement) {
  const was = button.textContent; let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  button.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(() => { button.textContent = was; }, 1600);
}
