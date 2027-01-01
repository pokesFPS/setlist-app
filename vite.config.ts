import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const version = `${JSON.parse(readFileSync('package.json', 'utf8')).version} (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`;
/** The service worker knows every file of this build, and has another name when any of them changes. */
const worker = (): Plugin => ({
  name: 'setlist-worker', apply: 'build',
  generateBundle(_, bundle) {
    const files = ['/', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => `/${f}`), ...readdirSync('public').map(f => `/${f}`)], mark = createHash('sha256').update(files.join() + version).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', mark) });
  },
});
export default defineConfig({ plugins: [worker()], define: { __VERSION__: JSON.stringify(version) }, build: { target: 'safari17', modulePreload: false, assetsInlineLimit: 0, reportCompressedSize: true } });
