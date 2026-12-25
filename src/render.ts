import { Game } from './game';
import * as L from './level';
import type { Input } from './input';

const H = 360;
const TAU = Math.PI * 2;

// Palette: blue hour in snow, one warm light.
const C = {
  skyTop: '#141c3a', skyMid: '#3a4a7a', skyLow: '#8f9cc0',
  far: '#4a5a8c', mid: '#34446f', pineFar: '#27365c',
  snowTop: '#eef3fa', snowDeep: '#9fb1d2', snowEdge: '#ffffff',
  pine: '#1d3346', pineSnow: '#dfe8f5', trunk: '#3a2c2c',
  rock: '#5a6485', rockDark: '#3f4868',
  coat: '#b9693a', coatDark: '#7d4426', cream: '#eadfcd', nose: '#2a2024',
  iron: '#23232e', glass: '#ffd98f', flame: '#fff3c4', warm: '255,190,110',
  red: '#c8363a', green: '#4fc79a', deer: '#8a7868', deerDark: '#5e5148', water: '#1d3557',
};

function rand(i: number): number { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

interface Flake { x: number; y: number; z: number; r: number }

export class Renderer {
  private dark: HTMLCanvasElement;
  private dctx: CanvasRenderingContext2D;
  private flakes: Flake[] = [];
  private camX = 0; private camY = 0;
  W = 640; scale = 1;

  constructor(private ctx: CanvasRenderingContext2D, private input: Input) {
    this.dark = document.createElement('canvas');
    this.dctx = this.dark.getContext('2d')!;
    for (let i = 0; i < 170; i++) this.flakes.push({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6, r: 0.6 + Math.random() * 1.5 });
  }

  resize(pxW: number, pxH: number) {
    this.scale = pxH / H; this.W = pxW / this.scale;
    this.dark.width = Math.ceil(pxW / 3); this.dark.height = Math.ceil(pxH / 3);
  }

  draw(g: Game, dt: number) {
    const ctx = this.ctx, W = this.W, d = g.dog;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    // --- camera
    let tx = d.x - W * 0.38, ty = g.ground(d.x) - 250;
    if (g.mode === 'ending' || g.mode === 'card') { tx = g.lv.lampX - W * 0.6; ty = g.ground(g.lv.lampX) - 262; }
    if (g.lv.prologue && (g.mode === 'title' || g.mode === 'wake')) { tx = g.lv.startX - W * 0.45; }
    const k = g.time < 0.1 ? 1 : Math.min(1, dt * 2.5);
    this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k;
    const cx = this.camX, cy = this.camY;

    this.sky(W);
    this.backdrop(cx, W);

    ctx.save(); ctx.translate(-cx, -cy);
    this.backPines(cx, W, g);
    this.lampPost(g, false);
    this.scenery(g, cx, W);
    this.memory(g);
    this.snowGround(g, cx, W);
    this.lampPost(g, true);
    this.deer(g);
    this.lanternSprite(g);
    this.dogSprite(g);
    this.driftSnow(g);
    this.puffsAndBark(g);
    ctx.restore();

    this.snowfall(g, dt, W);
    this.lighting(g, cx, cy, W);
    this.ui(g, W);

    if (g.fade > 0) { ctx.fillStyle = `rgba(9,12,26,${g.fade})`; ctx.fillRect(0, 0, W, H); }
    if (g.mode === 'title') this.title(g, W);
    if (g.mode === 'card') this.card(g, W);
  }

  // ---------------------------------------------------------------- backdrop

  private sky(W: number) {
    const ctx = this.ctx, gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, C.skyTop); gr.addColorStop(0.55, C.skyMid); gr.addColorStop(1, C.skyLow);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // a veiled moon
    const m = ctx.createRadialGradient(W * 0.72, 70, 0, W * 0.72, 70, 150);
    m.addColorStop(0, 'rgba(210,222,255,0.35)'); m.addColorStop(1, 'rgba(210,222,255,0)');
    ctx.fillStyle = m; ctx.fillRect(0, 0, W, H);
  }

  private backdrop(cx: number, W: number) {
    const ctx = this.ctx;
    const ridge = (par: number, base: number, amp: number, col: string, seed: number) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let sx = 0; sx <= W + 8; sx += 8) {
        const wx = (sx + cx * par) * 0.01 + seed;
        ctx.lineTo(sx, base - amp * (Math.sin(wx) * 0.6 + Math.sin(wx * 2.3 + 1) * 0.3 + Math.sin(wx * 5.1) * 0.1));
      }
      ctx.lineTo(W, H); ctx.fill();
    };
    ridge(0.06, 190, 46, C.far, 3);
    ridge(0.14, 215, 30, C.mid, 9);
    // a distant line of pines
    const par = 0.3, sp = 38, first = Math.floor((cx * par) / sp) - 1;
    ctx.fillStyle = C.pineFar;
    for (let i = first; i < first + W / sp + 3; i++) {
      const x = i * sp - cx * par + rand(i) * 20, h = 40 + rand(i + 50) * 45, by = 250;
      ctx.beginPath(); ctx.moveTo(x - h * 0.2, by); ctx.lineTo(x, by - h); ctx.lineTo(x + h * 0.2, by); ctx.fill();
    }
    const fog = ctx.createLinearGradient(0, 170, 0, 270);
    fog.addColorStop(0, 'rgba(160,175,210,0)'); fog.addColorStop(1, 'rgba(160,175,210,0.55)');
    ctx.fillStyle = fog; ctx.fillRect(0, 170, W, 100);
  }

  private pine(x: number, by: number, h: number, load = 0) {
    const ctx = this.ctx, w = h * 0.26;
    ctx.fillStyle = C.trunk; ctx.fillRect(x - 3, by - h * 0.2, 6, h * 0.2 + 4);
    for (let i = 0; i < 4; i++) {
      const y0 = by - h * (0.14 + i * 0.2), tw = w * (1 - i * 0.2), th = h * 0.36;
      ctx.fillStyle = C.pine;
      ctx.beginPath(); ctx.moveTo(x - tw, y0); ctx.lineTo(x, y0 - th); ctx.lineTo(x + tw, y0); ctx.fill();
      ctx.fillStyle = C.pineSnow;   // snow lying on each tier
      ctx.beginPath(); ctx.moveTo(x - tw * 0.55, y0 - th * 0.42); ctx.lineTo(x, y0 - th); ctx.lineTo(x + tw * 0.4, y0 - th * 0.55);
      ctx.quadraticCurveTo(x, y0 - th * 0.5, x - tw * 0.55, y0 - th * 0.42); ctx.fill();
    }
    if (load > 0) {                // the heavy bough: an obvious, sagging mass of snow
      const y = by - h * 0.34;
      ctx.fillStyle = 'rgba(150,170,205,0.6)';
      ctx.beginPath(); ctx.ellipse(x, y + 4, w * 0.8 * load, 5 * load, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = C.snowEdge;
      for (const [dx, dy, r] of [[-22, 0, 10], [-8, -5, 13], [8, -4, 12], [22, 1, 9], [0, -14, 9]]) {
        ctx.beginPath(); ctx.arc(x + dx * load, y + dy, r * load, 0, TAU); ctx.fill();
      }
    }
  }

  private backPines(cx: number, W: number, g: Game) {
    const sp = 120, first = Math.floor(cx / sp) - 1, open = g.lv.id === 'meadow';
    for (let i = first; i < first + W / sp + 3; i++) {
      if (rand(i + 7) < (open ? 0.8 : 0.3)) continue;
      const x = i * sp + rand(i) * 70;
      if (Math.abs(x - g.lv.lampX) < 190 || x < 300 || g.lv.water.some(w => x > w.a - 30 && x < w.b + 30)) continue;
      this.pine(x, L.baseGround(g.lv, x) + 6, 110 + rand(i + 3) * 70);
    }
    for (const b of g.boughs) {
      const load = b.dumped ? 0 : b.dumpIn >= 0 ? 1 + Math.sin(g.time * 60) * 0.05 : 1;
      this.pine(b.x + 6, b.by + 6, 190, load);
    }
  }

  // ---------------------------------------------------------------- world

  private scenery(g: Game, cx: number, W: number) {
    const ctx = this.ctx;
    if (g.lv.prologue) this.prologueProps(g);
    this.fences(g);
    for (const w of g.lv.windbreaks) {
      if (w.x < cx - 80 || w.x > cx + W + 80) continue;
      const y = L.baseGround(g.lv, w.x) + 3, x = w.x;
      if (w.kind === 'rock') {
        ctx.fillStyle = C.rock;
        ctx.beginPath(); ctx.moveTo(x - w.h * 1.0, y); ctx.lineTo(x - w.h * 0.7, y - w.h * 0.8); ctx.lineTo(x - w.h * 0.1, y - w.h);
        ctx.lineTo(x + w.h * 0.45, y - w.h * 0.6); ctx.lineTo(x + w.h * 0.6, y); ctx.fill();
        ctx.fillStyle = C.rockDark;
        ctx.beginPath(); ctx.moveTo(x - w.h * 0.1, y - w.h); ctx.lineTo(x + w.h * 0.45, y - w.h * 0.6); ctx.lineTo(x + w.h * 0.6, y); ctx.lineTo(x + w.h * 0.05, y); ctx.fill();
        ctx.fillStyle = C.snowEdge;
        ctx.beginPath(); ctx.moveTo(x - w.h * 0.74, y - w.h * 0.76); ctx.lineTo(x - w.h * 0.1, y - w.h - 3); ctx.lineTo(x + w.h * 0.47, y - w.h * 0.6);
        ctx.quadraticCurveTo(x - w.h * 0.1, y - w.h * 0.82, x - w.h * 0.74, y - w.h * 0.76); ctx.fill();
      } else if (w.kind === 'stump') {
        ctx.fillStyle = C.trunk; ctx.fillRect(x - 13, y - w.h, 26, w.h);
        ctx.fillStyle = '#5a4640'; ctx.fillRect(x - 13, y - w.h, 7, w.h);
        ctx.fillStyle = C.snowEdge; ctx.beginPath(); ctx.ellipse(x, y - w.h, 15, 5, 0, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = C.rockDark;   // a stretch of old dry-stone wall
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (r + c) % 2 ? C.rock : C.rockDark;
          ctx.fillRect(x - 20 + c * 11 + (r % 2) * 4, y - (r + 1) * 9, 10, 8);
        }
        ctx.fillStyle = C.snowEdge; ctx.beginPath(); ctx.ellipse(x - 3, y - w.h, 19, 4, 0, 0, TAU); ctx.fill();
      }
    }
    for (const w of g.lv.water) {
      ctx.fillStyle = C.water; ctx.fillRect(w.a - 3, w.y - 4, w.b - w.a + 6, 30);
      ctx.fillStyle = 'rgba(190,215,245,0.5)';
      const sh = Math.sin(g.time * 1.5) * 3;
      ctx.fillRect(w.a + 6 + sh, w.y - 1, 10, 1.2); ctx.fillRect(w.a + 22 - sh, w.y + 3, 12, 1.2);
    }
  }

  private prologueProps(g: Game) {
    const ctx = this.ctx, GX = 62, SX = 110;
    // the stone on the hill: a piece of green glass set in it, a candle jar at its foot
    const gy = L.baseGround(g.lv, GX);
    ctx.fillStyle = C.rockDark;
    ctx.beginPath(); ctx.moveTo(GX - 9, gy + 4); ctx.lineTo(GX - 9, gy - 20);
    ctx.quadraticCurveTo(GX, gy - 32, GX + 9, gy - 20); ctx.lineTo(GX + 9, gy + 4); ctx.fill();
    ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(GX, gy - 17, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = C.pineSnow; ctx.beginPath(); ctx.ellipse(GX, gy - 26, 8, 3.5, 0, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(200,215,240,0.7)'; ctx.fillRect(GX + 13, gy - 6, 5, 7);
    // the overturned sled
    const sy = L.baseGround(g.lv, SX);
    ctx.save(); ctx.translate(SX, sy - 4); ctx.rotate(2.5);
    ctx.fillStyle = '#7a4a34'; ctx.fillRect(-20, -3, 40, 5);
    ctx.strokeStyle = '#4a2e24'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, 8); ctx.lineTo(18, 8); ctx.quadraticCurveTo(26, 8, 26, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-14, 8); ctx.moveTo(12, 2); ctx.lineTo(12, 8); ctx.stroke();
    ctx.restore();
  }

  private fences(g: Game) {
    const ctx = this.ctx;
    ctx.strokeStyle = C.trunk; ctx.lineCap = 'round';
    for (const x of g.lv.fences) {
      const y = L.baseGround(g.lv, x);
      ctx.lineWidth = 3.5;
      for (const dx of [-22, 0, 22]) { ctx.beginPath(); ctx.moveTo(x + dx, y + 3); ctx.lineTo(x + dx, y - 26); ctx.stroke(); }
      ctx.lineWidth = 2.2;
      for (const dy of [-21, -11]) { ctx.beginPath(); ctx.moveTo(x - 26, y + dy); ctx.lineTo(x + 26, y + dy + 1.5); ctx.stroke(); }
      ctx.fillStyle = C.snowEdge; for (const dx of [-22, 0, 22]) { ctx.beginPath(); ctx.ellipse(x + dx, y - 27, 3, 1.8, 0, 0, TAU); ctx.fill(); }
    }
  }

  private deer(g: Game) {
    const ctx = this.ctx;
    for (const h of g.herds) {
      const run = h.tx !== h.x;
      for (let i = 0; i < h.n; i++) {
        const ox = (i - (h.n - 1) / 2) * 19 + (rand(i + 3) - 0.5) * 6, sc = 0.9 + rand(i + 11) * 0.25;
        const x = h.x + ox, y = g.ground(x) + 1, ph = h.phase + i * 1.7;
        ctx.save(); ctx.translate(x, y - (run ? Math.abs(Math.sin(ph)) * 5 : 0)); ctx.scale(h.dir * sc, sc);
        ctx.strokeStyle = C.deerDark; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (const [lx, k] of [[-8, 0], [-5, 2], [6, 1], [9, 3]]) {
          const sw = run ? Math.sin(ph + k * 1.5) * 7 : 0;
          ctx.beginPath(); ctx.moveTo(lx, -15); ctx.lineTo(lx + sw, 0); ctx.stroke();
        }
        ctx.fillStyle = C.deer; ctx.beginPath(); ctx.ellipse(0, -19, 12, 6, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = C.cream; ctx.beginPath(); ctx.ellipse(-11, -20, 2.5, 3, 0, 0, TAU); ctx.fill();          // tail
        const down = !run && rand(i + 20 + Math.floor(g.time / 5 + i)) < 0.35;                                    // some graze
        const hx = 14, hy = down ? -12 : -31;
        ctx.strokeStyle = C.deer; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(9, -21); ctx.lineTo(hx - 1, hy + 2); ctx.stroke();
        ctx.fillStyle = C.deer; ctx.beginPath(); ctx.ellipse(hx + 2, hy, 5, 3, 0.2, 0, TAU); ctx.fill();
        ctx.fillStyle = C.deerDark; ctx.beginPath(); ctx.ellipse(hx - 2, hy - 3.5, 1.6, 3.4, -0.5, 0, TAU); ctx.fill();
        if (i % 3 === 0) {                                                                                         // a stag or two
          ctx.strokeStyle = C.cream; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(hx, hy - 3); ctx.lineTo(hx - 3, hy - 13); ctx.lineTo(hx + 2, hy - 17);
          ctx.moveTo(hx - 3, hy - 13); ctx.lineTo(hx - 8, hy - 16); ctx.moveTo(hx - 1.5, hy - 8); ctx.lineTo(hx + 4, hy - 11); ctx.stroke();
        }
        ctx.fillStyle = C.snowEdge; ctx.globalAlpha = run ? 0 : 0.8;                                               // snow on their backs
        ctx.beginPath(); ctx.ellipse(-1, -24, 9, 1.8, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
  }

  /** Deep snow, heaped over the dog's legs; hoof-pocked where deer have been through. */
  private driftSnow(g: Game) {
    const ctx = this.ctx;
    for (const d of g.drifts) {
      ctx.fillStyle = 'rgba(120,140,185,0.45)';
      for (let x = d.a + 6; x < Math.min(d.tr, d.b); x += 9) { ctx.beginPath(); ctx.ellipse(x + rand(x) * 5, g.ground(x) + 3 + rand(x + 1) * 5, 2, 1.1, 0, 0, TAU); ctx.fill(); }
      const from = Math.max(d.a, d.tr); if (from >= d.b) continue;
      const gr = ctx.createLinearGradient(0, g.ground(from) - 14, 0, g.ground(from) + 6);
      gr.addColorStop(0, C.snowEdge); gr.addColorStop(1, C.snowTop);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(from, g.ground(from) + 4);
      for (let x = from; x <= d.b; x += 6) {
        const edge = Math.min(1, (x - from) / 14, (d.b - x) / 14);
        ctx.lineTo(x, g.ground(x) - edge * (9 + Math.sin(x * 0.11) * 2.5 + Math.sin(x * 0.37) * 1.5));
      }
      ctx.lineTo(d.b, g.ground(d.b) + 4); ctx.fill();
    }
  }

  private snowGround(g: Game, cx: number, W: number) {
    const ctx = this.ctx, cy = this.camY;
    const gr = ctx.createLinearGradient(0, 200, 0, cy + H);
    gr.addColorStop(0, C.snowTop); gr.addColorStop(1, C.snowDeep);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx - 4, cy + H + 4);
    const pts: [number, number][] = [];
    for (let x = cx - 4; x <= cx + W + 4; x += 2) pts.push([x, g.ground(x)]);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(cx + W + 4, cy + H + 4); ctx.fill();
    ctx.strokeStyle = C.snowEdge; ctx.lineWidth = 2; ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    // soft blue shadows in the lee of things
    ctx.fillStyle = 'rgba(110,135,185,0.28)';
    for (const w of g.lv.windbreaks) { const y = L.baseGround(g.lv, w.x - w.h); ctx.beginPath(); ctx.ellipse(w.x - w.h * 0.9, y + 5, w.h * 1.1, 4, 0, 0, TAU); ctx.fill(); }
  }

  private lampPost(g: Game, front: boolean) {
    const ctx = this.ctx, x = g.lv.lampX, y = L.baseGround(g.lv, x);
    if (!front) {
      ctx.fillStyle = C.iron; ctx.fillRect(x - 2.5, y - 92, 5, 96);
      ctx.fillRect(x - 9, y - 96, 18, 4);
      ctx.beginPath(); ctx.moveTo(x - 10, y - 118); ctx.lineTo(x + 10, y - 118); ctx.lineTo(x + 7, y - 96); ctx.lineTo(x - 7, y - 96); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 13, y - 118); ctx.lineTo(x, y - 128); ctx.lineTo(x + 13, y - 118); ctx.fill();
      ctx.fillStyle = g.lampLit > 0 ? `rgba(255,${200 + 30 * g.lampLit},${130 + 60 * g.lampLit},${0.35 + 0.65 * g.lampLit})` : 'rgba(150,165,200,0.35)';
      ctx.fillRect(x - 6, y - 116, 12, 19);
      ctx.fillStyle = C.pineSnow; ctx.beginPath(); ctx.ellipse(x, y - 126, 9, 3, 0, Math.PI, TAU); ctx.fill();
      return;
    }
    if (g.lv.id === 'pines') {            // a red mitten, hung on a nail
      ctx.fillStyle = C.red;
      ctx.beginPath(); ctx.ellipse(x + 5, y - 26, 4.2, 6, 0.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 9.5, y - 27, 2, 3.2, 0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = C.cream; ctx.fillRect(x + 1.5, y - 34, 7, 3);
    } else if (g.lv.id === 'meadow') {    // a snow-angel, and a little snow-dog beside it, half blown away
      const ax = x - 150, ay = L.baseGround(g.lv, ax);
      ctx.fillStyle = 'rgba(120,140,190,0.5)';
      ctx.beginPath(); ctx.ellipse(ax, ay + 7, 5, 2.2, 0, 0, TAU); ctx.fill();                 // head
      ctx.beginPath(); ctx.ellipse(ax + 16, ay + 8, 10, 2.6, 0, 0, TAU); ctx.fill();           // body
      ctx.beginPath(); ctx.ellipse(ax + 12, ay + 5, 9, 2, -0.25, 0, TAU); ctx.fill();          // wings
      ctx.beginPath(); ctx.ellipse(ax + 12, ay + 11, 9, 2, 0.25, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ax + 30, ay + 6, 7, 1.8, -0.2, 0, TAU); ctx.fill();         // skirt
      ctx.beginPath(); ctx.ellipse(ax + 30, ay + 10, 7, 1.8, 0.2, 0, TAU); ctx.fill();
      const sx = x - 104, sy = L.baseGround(g.lv, sx) + 1;
      ctx.fillStyle = C.snowEdge;
      ctx.beginPath(); ctx.ellipse(sx, sy - 5, 9, 5.5, 0, 0, TAU); ctx.fill();                 // snow-dog body
      ctx.beginPath(); ctx.arc(sx + 9, sy - 11, 4.5, 0, TAU); ctx.fill();                      // head
      ctx.beginPath(); ctx.ellipse(sx - 9, sy - 3, 4, 2, 0.5, 0, TAU); ctx.fill();             // slumped tail end
      ctx.fillStyle = C.trunk; ctx.fillRect(sx + 6, sy - 17, 1.4, 4);                          // one twig ear; the other is gone
      ctx.beginPath(); ctx.arc(sx + 12.5, sy - 11, 1, 0, TAU); ctx.fill();                     // pebble nose
    }
  }

  /** The shadow-memory: an old man lighting the lamp, a puppy at his feet. */
  private memory(g: Game) {
    const a = g.memoryAlpha(); if (a <= 0) return;
    const ctx = this.ctx, x = g.lv.lampX - 150, y = L.baseGround(g.lv, g.lv.lampX) - 6;
    const sway = Math.sin(g.time * 0.8) * 2;
    ctx.save(); ctx.translate(x + sway, y); ctx.scale(2.1, 2.1);
    const disc = ctx.createRadialGradient(10, -45, 5, 10, -45, 95);
    disc.addColorStop(0, `rgba(${C.warm},${0.34 * a})`); disc.addColorStop(1, `rgba(${C.warm},0)`);
    ctx.fillStyle = disc; ctx.fillRect(-100, -150, 220, 190);
    ctx.fillStyle = `rgba(38,44,84,${0.6 * a})`; ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round';
    if (g.lv.id === 'pines') {
    // man: long coat, stooped, arm raised with a taper
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-7, -50); ctx.quadraticCurveTo(0, -60, 8, -50); ctx.lineTo(13, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -64, 7.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3, -70, 11, 3, -0.1, 0, TAU); ctx.fill();          // hat brim
    ctx.fillRect(-2, -78, 10, 8);
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(6, -50); ctx.lineTo(24, -70 + Math.sin(g.time * 1.3) * 1.5); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(24, -70); ctx.lineTo(34, -84); ctx.stroke();
    // the lamp he is lighting
    ctx.fillRect(38, -78, 3, 78); ctx.fillRect(32, -96, 15, 18);
    ctx.beginPath(); ctx.moveTo(29, -96); ctx.lineTo(39.5, -104); ctx.lineTo(50, -96); ctx.fill();
    // puppy: round, big ears, tail going
    const wag = Math.sin(g.time * 9) * 0.5;
    ctx.beginPath(); ctx.ellipse(-30, -8, 10, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-20, -16, 6.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-24, -21, 3, 5, -0.6, 0, TAU); ctx.fill();
    ctx.fillRect(-36, -4, 3.5, 5); ctx.fillRect(-26, -4, 3.5, 5);
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-39, -10); ctx.lineTo(-45 + wag * 3, -18); ctx.stroke();
    } else if (g.lv.id === 'meadow') {
    // old man kneeling, arms held out
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(24, -30); ctx.quadraticCurveTo(31, -40, 38, -30); ctx.lineTo(44, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(29, -44, 7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(29, -50, 10.5, 2.8, 0.1, 0, TAU); ctx.fill(); ctx.fillRect(24, -58, 10, 8);
    ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(26, -30); ctx.lineTo(8, -24 + Math.sin(g.time * 2) * 1.5); ctx.moveTo(27, -26); ctx.lineTo(10, -16); ctx.stroke();
    // the dog, standing very still
    ctx.beginPath(); ctx.ellipse(-36, -16, 17, 8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-16, -24, 7, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-21, -22, 3, 6, 0.4, 0, TAU); ctx.fill();
    ctx.fillRect(-50, -10, 4, 10); ctx.fillRect(-44, -10, 4, 10); ctx.fillRect(-29, -10, 4, 10); ctx.fillRect(-23, -10, 4, 10);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-52, -18); ctx.lineTo(-60, -10); ctx.stroke();
    // a very small child, one fist in his fur, one foot off the ground
    const wob = Math.sin(g.time * 3) * 1.5;
    ctx.beginPath(); ctx.ellipse(-6 + wob * 0.4, -11, 4.5, 6.5, 0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-5 + wob, -21, 4.6, 0, TAU); ctx.fill();
    ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-20, -17); ctx.moveTo(-3, -13); ctx.lineTo(4 + wob, -15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-9, 0); ctx.moveTo(-4, -5); ctx.lineTo(0 + wob, -2.5); ctx.stroke();
    }
    ctx.restore();
  }

  private lanternSprite(g: Game) {
    const ctx = this.ctx, l = g.lantern, f = l.flame;
    ctx.save(); ctx.translate(l.x, l.y);
    if (g.dog.carry) ctx.rotate(Math.sin(g.dog.phase) * 0.12 * (g.dog.moving ? 1 : 0));
    else ctx.translate(0, -1);
    ctx.strokeStyle = C.iron; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, -13, 4, Math.PI, TAU); ctx.stroke();           // handle
    ctx.fillStyle = C.iron; ctx.fillRect(-4.5, -13, 9, 2.2); ctx.fillRect(-5, -1.8, 10, 2.2);
    ctx.fillStyle = f > 0 ? C.glass : '#6a7390'; ctx.globalAlpha = 0.35 + 0.65 * f; ctx.fillRect(-3.6, -11, 7.2, 9.4); ctx.globalAlpha = 1;
    if (f > 0) {
      const gusting = g.wind.phase === 'gust' && !g.sheltered;
      const lean = gusting ? -2.2 + Math.sin(g.time * 40) * 0.8 : Math.sin(g.time * 7) * 0.3;
      const fh = 2.5 + 5 * f;
      ctx.fillStyle = C.flame; ctx.beginPath();
      ctx.moveTo(-1.6, -3); ctx.quadraticCurveTo(-2 + lean * 0.4, -3 - fh * 0.5, lean, -3 - fh); ctx.quadraticCurveTo(2 + lean * 0.4, -3 - fh * 0.5, 1.6, -3); ctx.fill();
    }
    ctx.restore();
  }

  private dogSprite(g: Game) {
    const ctx = this.ctx, d = g.dog;
    const lie = d.lying, walk = d.moving && d.onGround ? 1 : 0;
    const shake = d.shake > 0 ? Math.sin(g.time * 55) * 1.5 : 0;
    ctx.save(); ctx.translate(d.x + shake, d.y + (d.wading ? 4 : 0)); ctx.scale(d.dir, 1);
    const bodyY = -15 + lie * 9 + (walk ? Math.abs(Math.sin(d.phase)) * -0.8 : Math.sin(g.time * 2.2) * 0.4);
    ctx.lineCap = 'round';

    // legs
    const leg = (x: number, ph: number, far: boolean) => {
      ctx.strokeStyle = far ? C.coatDark : C.coat; ctx.lineWidth = 3.4;
      const sw = !d.onGround ? (x > 0 ? 5 : -5) : walk ? Math.sin(d.phase + ph) * 5 : 0;
      const lift = walk ? Math.max(0, Math.cos(d.phase + ph)) * 2.5 : 0;
      ctx.beginPath(); ctx.moveTo(x, bodyY + 3);
      if (lie > 0.5) ctx.lineTo(x + 6, -1.5);
      else { ctx.lineTo(x + sw * 0.4, bodyY + 9); ctx.lineTo(x + sw, -1.5 - lift); }
      ctx.stroke();
    };
    leg(-9, Math.PI, true); leg(9, 0, true);

    // tail: carried low, the way an old dog carries it
    ctx.strokeStyle = C.coat; ctx.lineWidth = 3.2;
    const wag = g.mode === 'ending' && d.sniff > 0.5 ? Math.sin(g.time * 7) * 3 : 0;
    ctx.beginPath(); ctx.moveTo(-14, bodyY - 2); ctx.quadraticCurveTo(-21, bodyY - 1, -23 + wag, bodyY + 6 - lie * 3); ctx.stroke();

    // body
    ctx.fillStyle = C.coat; ctx.beginPath(); ctx.ellipse(0, bodyY, 15.5, 7.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.cream; ctx.beginPath(); ctx.ellipse(3, bodyY + 3.2, 10, 3.4, 0, 0, TAU); ctx.fill();
    leg(-11, 0, false); leg(11, Math.PI, false);

    // neck + head (drops when lying or sniffing)
    const drop = lie * 9 + d.sniff * 7;
    const hx = 17, hy = bodyY - 8 + drop;
    ctx.strokeStyle = C.coat; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(10, bodyY - 2); ctx.lineTo(hx - 2, hy + 2); ctx.stroke();
    ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(11.5, bodyY - 7 + drop * 0.45); ctx.lineTo(14.5, bodyY + 1.5 + drop * 0.45); ctx.stroke();   // the red cloth
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13.5, bodyY + 1 + drop * 0.45); ctx.lineTo(12, bodyY + 5.5 + drop * 0.45); ctx.stroke();
    ctx.fillStyle = C.coat; ctx.beginPath(); ctx.ellipse(hx, hy, 6.4, 5.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.cream; ctx.beginPath(); ctx.ellipse(hx + 6, hy + 1.6, 4.6, 3.2, 0.1, 0, TAU); ctx.fill();   // greying muzzle
    ctx.fillStyle = C.nose; ctx.beginPath(); ctx.arc(hx + 10, hy + 0.6, 1.5, 0, TAU); ctx.fill();
    ctx.fillStyle = C.coatDark; ctx.beginPath(); ctx.ellipse(hx - 3.5, hy + 1, 3, 6.2, 0.35, 0, TAU); ctx.fill();   // ear
    ctx.fillStyle = C.nose;
    if (lie > 0.8 && g.mode !== 'play') { ctx.fillRect(hx + 1, hy - 1.4, 3, 0.9); }                               // eye closed
    else { ctx.beginPath(); ctx.arc(hx + 2.6, hy - 1.2, 1.1, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  private puffsAndBark(g: Game) {
    const ctx = this.ctx;
    ctx.fillStyle = C.snowEdge;
    for (const p of g.puffs) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (g.barkFx >= 0) {
      const t = g.barkFx / 0.7, d = g.dog;
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - t)})`; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const r = 10 + t * 70 + i * 9;
        ctx.beginPath(); ctx.arc(d.x + d.dir * 22, d.y - 22, r, d.dir > 0 ? -0.9 : Math.PI - 0.9, d.dir > 0 ? 0.5 : Math.PI + 0.5 + 0.4); ctx.stroke();
      }
    }
  }

  // ---------------------------------------------------------------- weather + light

  private snowfall(g: Game, dt: number, W: number) {
    const ctx = this.ctx, wl = g.wind.level;
    const vx = -(0.04 + wl * 1.5), vy = 0.14 + wl * 0.1;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineCap = 'round';
    for (const f of this.flakes) {
      f.x += vx * f.z * dt; f.y += vy * f.z * dt;
      if (f.x < -0.05) f.x += 1.1; if (f.y > 1.05) { f.y -= 1.1; f.x = Math.random(); }
      const x = f.x * W, y = f.y * H;
      ctx.globalAlpha = 0.45 + f.z * 0.5;
      if (wl > 0.25) { ctx.lineWidth = f.r; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + wl * 26 * f.z, y - wl * 2); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (wl > 0.3) { ctx.fillStyle = `rgba(225,232,248,${(wl - 0.3) * 0.22})`; ctx.fillRect(0, 0, W, H); }   // the air whitens in a gust
  }

  private lighting(g: Game, cx: number, cy: number, W: number) {
    const ctx = this.ctx, dc = this.dctx, s = this.dark.height / H;
    const lights: [number, number, number, number][] = [];   // x, y, radius, strength
    const l = g.lantern, flick = 1 + Math.sin(g.time * 13) * 0.02 + Math.sin(g.time * 31) * 0.015;
    if (l.flame > 0) lights.push([l.x - cx, l.y - 7 - cy, (55 + 120 * l.flame) * flick, 0.5 + 0.5 * l.flame]);
    if (g.lampLit > 0) lights.push([g.lv.lampX - cx, L.baseGround(g.lv, g.lv.lampX) - 106 - cy, 250 * g.lampLit, g.lampLit]);

    dc.setTransform(s, 0, 0, s, 0, 0);
    dc.globalCompositeOperation = 'source-over';
    dc.clearRect(0, 0, W, H);
    dc.fillStyle = `rgba(14,20,52,${0.5 + g.wind.level * 0.06})`; dc.fillRect(0, 0, W, H);
    dc.globalCompositeOperation = 'destination-out';
    for (const [x, y, r, k] of lights) {
      const gr = dc.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.5, `rgba(0,0,0,${k * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dc.fillStyle = gr; dc.beginPath(); dc.arc(x, y, r, 0, TAU); dc.fill();
    }
    ctx.drawImage(this.dark, 0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, k] of lights) {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 0.9);
      gr.addColorStop(0, `rgba(${C.warm},${0.42 * k})`); gr.addColorStop(0.4, `rgba(${C.warm},${0.14 * k})`); gr.addColorStop(1, `rgba(${C.warm},0)`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- interface

  private ui(g: Game, W: number) {
    if (g.mode !== 'play' && g.mode !== 'wake') return;
    const ctx = this.ctx, d = g.dog, inp = this.input;
    const nearLantern = !d.carry && Math.abs(d.x - g.lantern.x) < 30;
    const nearLamp = d.carry && Math.abs(d.x - g.lv.lampX) < 44;
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 4);
    for (const b of inp.buttons()) {
      let a = 0.3;
      if (b.id === 'bark') a = d.carry ? 0.1 : 0.42;
      if (b.id === 'lantern' && (nearLantern || nearLamp || g.hintT > 7)) a = 0.4 + pulse * 0.45;
      if (b.id === 'bark' && !d.carry && g.hintT > 3) a = 0.4 + pulse * 0.45;
      if (inp.held.has(b.id)) a = 0.8;
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.fillStyle = `rgba(255,255,255,${a * 0.16})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (b.id === 'jump') { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(b.x - 9, b.y + 4); ctx.lineTo(b.x, b.y - 6); ctx.lineTo(b.x + 9, b.y + 4); ctx.stroke(); }
      else if (b.id === 'lantern') {
        ctx.lineWidth = 1.5; ctx.strokeRect(b.x - 5, b.y - 5, 10, 12);
        ctx.beginPath(); ctx.arc(b.x, b.y - 6, 4.5, Math.PI, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(b.x, b.y + 2, 2, 0, TAU); ctx.fill();
      } else {
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(b.x - 8, b.y, 5 + i * 5, -0.8, 0.8); ctx.stroke(); }
      }
    }
    if (inp.stick) {
      const st = inp.stick, dx = Math.max(-34, Math.min(34, st.x - st.ox));
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(st.ox, st.oy, 34, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(st.ox + dx, st.oy, 13, 0, TAU); ctx.fill();
    }
    void W;
  }

  private title(g: Game, W: number) {
    const ctx = this.ctx, a = Math.min(1, g.modeT / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,236,200,${a})`;
    ctx.font = '300 34px Georgia, "Times New Roman", serif';
    (ctx as any).letterSpacing = '14px';
    ctx.fillText('WAYLIGHT', W / 2 + 7, 120);
    (ctx as any).letterSpacing = '3px';
    ctx.font = '11px Georgia, serif'; ctx.fillStyle = `rgba(230,236,250,${a * (0.45 + 0.3 * Math.sin(g.time * 2))})`;
    ctx.fillText('touch to begin', W / 2, 150);
    (ctx as any).letterSpacing = '0px';
  }

  /** End of chapter: every lamp on the round, and how many are burning. */
  private card(g: Game, W: number) {
    const ctx = this.ctx, a = Math.min(1, g.modeT / 2);
    ctx.fillStyle = '#090c1a'; ctx.fillRect(0, 0, W, H);
    const n = L.TOTAL_LAMPS, sp = Math.min(26, (W - 60) / n);
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * sp, y = 180, lit = i <= g.chapter;
      if (lit) {
        const gr = ctx.createRadialGradient(x, y - 14, 0, x, y - 14, 46);
        gr.addColorStop(0, `rgba(${C.warm},${0.55 * a})`); gr.addColorStop(1, `rgba(${C.warm},0)`);
        ctx.fillStyle = gr; ctx.fillRect(x - 46, y - 60, 92, 92);
      }
      ctx.fillStyle = lit ? `rgba(255,225,170,${a})` : `rgba(120,135,175,${a * 0.5})`;
      ctx.fillRect(x - 1, y - 6, 2, 30); ctx.fillRect(x - 4, y - 20, 8, 13);
      ctx.beginPath(); ctx.moveTo(x - 6, y - 20); ctx.lineTo(x, y - 25); ctx.lineTo(x + 6, y - 20); ctx.fill();
    }
  }
}
