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

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  renderer.resize(canvas.width, canvas.height);
  input.viewW = renderer.W; input.viewH = 360;
}
window.addEventListener('resize', resize);
resize();

input.attach(canvas, (cx, cy) => {
  const k = 360 / window.innerHeight;
  return [cx * k, cy * k];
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
