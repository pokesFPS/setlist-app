// node tools/live.mjs <address> <link>…   a link through the live site, with the passcode from .env.local. Be gentle: a few links, once.
import { readFileSync, writeFileSync } from 'node:fs';
const key = /^SETLIST_KEY=(.*)$/m.exec(readFileSync(new URL('../.env.local', import.meta.url), 'utf8'))[1];
const [at, ...links] = process.argv.slice(2), browser = links[0] === '--browser' && links.shift();
for (const link of links) {
  const b = Date.now(), r = await fetch(`${at}/api/sound`, { method: 'POST', headers: { 'X-Key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ link, way: browser ? 'browser' : undefined }) });
  if (!r.ok) { console.log('NO', r.status, (await r.text()).slice(0, 700)); continue; }
  const a = JSON.parse(decodeURIComponent(r.headers.get('X-About'))), d = new Uint8Array(await r.arrayBuffer());
  a.cover &&= a.cover.slice(0, 50); console.log(d.length, 'bytes,', Date.now() - b, 'ms in all', a);
  if (process.env.KEEP) writeFileSync(`${process.env.KEEP}/${a.id.replace(':', '-')}.audio`, d);
}
