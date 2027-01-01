// node tools/serve.mjs   the built app on this Mac, with made-up sounds and the real inbox and backup code in memory. Asks nobody on the internet.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer } from 'vite';

const root = path.resolve(import.meta.dirname, '..'), port = Number(process.env.PORT ?? 47991);
process.env.SETLIST_KEY = 'test-test-test'; process.env.SETLIST_SECRET = 'made up';
const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { memory, use } = await vite.ssrLoadModule('/server/store.ts'); use(memory());
const { who } = await vite.ssrLoadModule('/server/people.ts');
const api = Object.fromEntries(await Promise.all(['inbox', 'backup', 'me', 'people', 'share', 'list'].map(async n => [n, await vite.ssrLoadModule(`/api/${n}.ts`)])));

// --- Made-up songs: a quiet beginning, and a drum and a bass from the drop on ---
const dir = path.join(root, '.shots', 'made'), made = new Map(); mkdirSync(dir, { recursive: true });
/** Kept between runs, and put in place only when whole, as several servers may make them at once. */
const make = (f, args) => { if (existsSync(f)) return; const t = `${f}.${process.pid}${path.extname(f)}`; execFileSync('ffmpeg', ['-loglevel', 'error', ...args, '-y', t]); renameSync(t, f); };
function song(seconds, n) {
  const k = `${seconds}-${n % 6}`; if (made.has(k)) return made.get(k);
  const f = path.join(dir, `${k}.mp3`), d = seconds * 0.36, hz = 48 + (n % 6) * 5;
  const loud = `if(gte(t,${d}),1,0.10+0.12*t/${d})`, e = `${loud}*(0.55*sin(2*PI*${hz}*t)*exp(-7*mod(t,0.46))+0.22*sin(2*PI*${hz * 4}*t)*(0.55+0.45*sin(2*PI*0.21*t))+0.2*(random(0)-0.5)*exp(-14*mod(t,0.23)))`;
  make(f, ['-f', 'lavfi', '-i', `aevalsrc='${e}':s=22050:d=${seconds}`, '-b:a', '64k']); const b = readFileSync(f); made.set(k, b); return b;
}
const HUES = [['#ff3d2e', '#3b0505'], ['#2f6bff', '#04102e'], ['#b25cff', '#16032b'], ['#24c98a', '#03251a'], ['#ffb020', '#331a02'], ['#d9d9de', '#26262b'], ['#ff4fa0', '#2d0319']];
function cover(n) {
  const k = `c${n % 7}`; if (made.has(k)) return made.get(k);
  const f = path.join(dir, `${k}.jpg`), [a, b] = HUES[n % 7].map(c => c.replace('#', '0x'));
  make(f, ['-f', 'lavfi', '-i', `gradients=s=600x600:c0=${a}:c1=${b}:x0=${80 + n * 50}:y0=40:x1=520:y1=560:d=1:r=1:seed=${n + 1}`, '-frames:v', '1']); const x = readFileSync(f); made.set(k, x); return x;
}
const NAMES = [['original sound', 'Feevo', 59, 'Lose Control bass boosted + sped up'], ['Montagem Coral', 'dj kizo', 41], ['NO BATIDÃO (Ultra Slowed)', 'zxkai', 73], ['original sound', 'gymtok.daily', 33, 'Rammstein x Phonk edit'], ['Close Eyes', 'DVRST', 132], ['I was never there but it is the last set and the gym is empty', 'nightlift', 58], ['METAMORPHOSIS', 'INTERWORLD', 142], ['Short one', 'test', 4], ['Short two', 'test', 5], ['Short three', 'test', 6]];
const FAIL = { 901: ['none', 'TikTok does not have this sound in Canada, or has removed it.'], 902: ['check', 'TikTok is checking for a real browser at the moment.'], 903: ['audio', 'TikTok did not hand over the audio.'], 904: ['refused', 'Refused.'] };
const set = { grown: 0, slow: 0, dead: false, full: false, asked: [] };
const songs = () => Array.from({ length: 80 + set.grown }, (_, i) => ({ id: `sc:${5000 + i}`, link: `https://soundcloud.com/made/up-${i}`, title: `${['Murder', 'Sahara', 'Neon', 'Rave', 'Shadow', 'Ghost', 'Tokyo', 'Midnight'][i % 8]} ${['Phonk', 'Drift', 'Blade', 'Engine'][i % 4]} ${i + 1}`, artist: ['KORDHELL', 'made up', 'Sxmid'][i % 3], seconds: 10 + i % 5, cover: `https://i1.sndcdn.com/${i}.jpg`, state: i % 9 === 4 ? 'protected' : i === 11 ? 'blocked' : i === 20 ? 'preview' : 'ok' }));
const json = (status, body) => Response.json(body, { status }), wait = ms => new Promise(ok => setTimeout(ok, ms));
async function fake(name, q, body) {
  if (name === 'control') { Object.assign(set, body); return json(200, { ...set, n: set.asked.length }); }
  if (name === 'list' ? /#playlist=/.test(body.link) : Object.hasOwn(api, name)) return api[name][q.method](new Request(`http://x/api/${name}`, { method: q.method, headers: q.headers, body: q.method === 'GET' ? undefined : JSON.stringify(body) }));
  const w = await who(q.headers['x-key'] ?? ''); if (!w || w === 'off') return json(w ? 403 : 401, { code: w ?? 'key', error: 'No.' });
  if (name === 'list') { await wait(300); return json(200, { kind: 'playlist', title: 'Phonk', count: 80, link: 'https://soundcloud.com/made/sets/phonk', tracks: songs() }); }
  if (name === 'cover') return new Response(cover(Number(/(\d+)\.jpg/.exec(body.url)[1])), { headers: { 'Content-Type': 'image/jpeg' } });
  if (set.full) return json(429, { code: 'month', error: 'Used up.' });
  await wait(set.slow || 60); set.asked.push(body.link);
  const sc = /up-(\d+)/.exec(body.link), id = /(\d+)\/?$/.exec(body.link)?.[1] ?? '0', n = sc ? Number(sc[1]) : Number(id.slice(-2));
  const code = Number(id.slice(-3)); if (!sc && FAIL[code]) return json(422, { code: FAIL[code][0], error: FAIL[code][1], steps: ['made up'] });
  const s = sc ? songs()[n] : { id: `tt:${id}`, link: body.link, title: NAMES[n % 10][0], artist: NAMES[n % 10][1], seconds: NAMES[n % 10][2], suggested: NAMES[n % 10][3], cover: `https://p16.tiktokcdn.com/${n}.jpg` }, data = song(s.seconds, n);
  if (code === 906 || code === 907) return new Response(new Uint8Array(4000).fill(7), { headers: { 'Content-Type': 'audio/mpeg', 'X-About': encodeURIComponent(JSON.stringify({ ...s, title: `Broken ${code}`, suggested: undefined, from: 'sound', size: 4000, levelled: false, ms: 1, where: 'fake', steps: [] })) } });
  return new Response(data, { headers: { 'Content-Type': 'audio/mpeg', 'X-About': encodeURIComponent(JSON.stringify({ ...s, from: code === 905 ? 'video' : 'sound', size: data.length, levelled: !sc, ms: 1, where: 'fake', steps: [] })) } });
}
const extra = Object.fromEntries(JSON.parse(readFileSync(path.join(root, 'vercel.json'))).headers[0].headers.map(h => [h.key, h.value]));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname, text = await new Response(q).text();
  if (set.dead && p !== '/api/control') { q.socket.destroy(); return; }
  if (p.startsWith('/api/')) { try { const a = await fake(p.slice(5), q, text ? JSON.parse(text) : undefined); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(Buffer.from(await a.arrayBuffer())); } catch (e) { console.error(e); r.writeHead(500); r.end('{}'); } return; }
  const f = path.join(root, 'dist', path.normalize(p === '/' ? '/index.html' : p));
  try { const b = readFileSync(f); r.writeHead(200, { ...extra, 'Content-Type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
// All of them made before anybody asks, so that no check waits for ffmpeg.
for (let i = 0; i < 10; i++) { song(NAMES[i][2], i); cover(i); }
for (let i = 0; i < 30; i++) song(10 + i % 5, i);
server.listen(port, '127.0.0.1', () => { console.log(`http://localhost:${port}`); console.log('ready'); });
