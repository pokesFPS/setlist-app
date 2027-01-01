// What happened, kept even if iOS throws the page away. Shown nowhere, but copied with "Copy report".
let lines: string[] = [];
try { lines = JSON.parse(localStorage.getItem('log') ?? '[]'); } catch { /* starts anew */ }
let writing = 0;
const write = () => { writing = 0; try { localStorage.setItem('log', JSON.stringify(lines)); } catch { /* full */ } };

export function note(text: string) {
  lines.push(`${new Date().toISOString().slice(5, 19).replace('T', ' ')} ${document.hidden ? 'locked' : 'open  '} ${text}`);
  lines = lines.slice(-400);
  // While locked at once, as iOS may end the app at any time.
  if (document.hidden) write(); else if (!writing) writing = window.setTimeout(write, 500);
}
export const log = () => lines;
