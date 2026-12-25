import { Input } from './input';
import { Sound } from './audio';
import { Game } from './game';
import { Renderer } from './render';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const input = new Input();
const KEY = 'waylight.chapter';
const store = {
  get: () => { try { return parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch { return 0; } },
  set: (c: number) => { try { localStorage.setItem(KEY, String(c)); } catch { /* private mode */ } },
};
const game = new Game(input, new Sound(), store);
const renderer = new Renderer(ctx, input);

const MIN_W = 560;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Fill the screen when it is wide enough; otherwise (a phone held upright, a narrow pane)
  // keep at least MIN_W units in view and centre the picture.
  const w = window.innerWidth, h = Math.min(window.innerHeight, w * 360 / MIN_W);
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  canvas.style.marginTop = `${(window.innerHeight - h) / 2}px`;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  renderer.resize(canvas.width, canvas.height);
  input.viewW = renderer.W; input.viewH = 360;
}
window.addEventListener('resize', resize);
resize();

input.attach(canvas, (cx, cy) => {
  const r = canvas.getBoundingClientRect(), k = 360 / r.height;
  return [(cx - r.left) * k, (cy - r.top) * k];
});

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  input.poll();
  game.update(dt);
  renderer.draw(game, dt);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

(window as any).__game = game;   // for automated play-tests
