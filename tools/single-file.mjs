// Packs the built game into one self-contained page: dist-single/index.html.
// Run after `vite build`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
let html = readFileSync('dist/index.html', 'utf8');
const m = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/);
if (!m) throw new Error('script tag not found in dist/index.html');
const js = readFileSync('dist/' + m[1], 'utf8').replace(/<\/script/gi, '<\\/script');
html = html.replace(m[0], '').replace(',viewport-fit=cover', '')
  .replace('</title>', '</title>\n<meta name="claude:search" content="Waylight, a wordless side-scrolling survival platformer. An old dog carries a lantern through a blizzard at night, shelters the flame from the wind and relights the lamps of a snowy trail. Dark blue snow scenes, one amber light. Play with touch or keyboard.">')
  .replace('</body>', () => `<script type="module">${js}</script></body>`);
mkdirSync('dist-single', { recursive: true });
writeFileSync('dist-single/index.html', html);
