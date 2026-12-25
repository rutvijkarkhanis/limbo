// Headless play-test: plays every chapter through with a scripted solution and
// checks the lamp gets lit. Run: npx tsx tools/solve.ts
import { Game } from '../src/game';
import { CHAPTERS } from '../src/level';

const DT = 1 / 60;
const input = { axis: 0, jump: false, lantern: false, bark: false, any: false };
const sound = new Proxy({}, { get: () => () => {} }) as any;

class Player {
  g: Game; t = 0;
  constructor(chapter: number) {
    this.g = new Game(input, sound, { get: () => chapter, set() {} });
    input.any = true; this.tick(60); this.tick(90); input.any = false;      // title -> (wake) -> play
    input.any = true; this.tick(2); input.any = false; this.tick(90);
  }
  tick(n = 1) {
    for (let i = 0; i < n; i++) {
      this.g.update(DT); this.t += DT;
      input.jump = input.lantern = input.bark = false;
      if (this.g.mode === 'fail') throw new Error(`flame lost at x=${Math.round(this.g.dog.x)} t=${this.t.toFixed(1)}s carry=${this.g.dog.carry} lanternX=${Math.round(this.g.lantern.x)} wind=${this.g.wind.phase} y=${Math.round(this.g.dog.y)}`);
    }
  }
  press(k: 'jump' | 'lantern' | 'bark') { input[k] = true; this.tick(); }
  wait(s: number) { input.axis = 0; this.tick(Math.round(s / DT)); }
  /** Seconds of safe travel left before the next gust bites. */
  left() {
    const w = this.g.wind, z = this.g.windZone();
    if (!w.started) return 99;
    return w.phase === 'calm' ? z.calm - w.t + z.warn + 0.3 : w.phase === 'warn' ? z.warn - w.t + 0.3 : 0;
  }
  waitCalm(need: number) {
    input.axis = 0;
    for (let i = 0; this.left() < need || this.g.lantern.flame < 0.95; i++) { this.rest(); if (i > 20000) throw new Error('waitCalm stuck'); }
  }
  /** One tick of waiting. On ice that the lantern is warming, keep shifting about inside the lee. */
  rest() {
    const g = this.g, d = g.dog; input.axis = 0;
    const c = g.cellAt(g.lantern.x);
    if (d.carry && c && !c.broken && (c.type === 'thin' || c.type === 'snow') && c.s < 0.72) {
      let best = d.x, bs = -1;
      for (let x = d.x - 60; x <= d.x + 60; x += 8) {
        if (!g.isSheltered(x)) continue;
        const cc = g.cellAt(x + d.dir * 19), ci = g.cellAt(x); if (ci && ci.broken) continue;
        const sc = cc ? (cc.broken ? -1 : cc.type === 'board' ? 2 : cc.s) : 2;
        if (sc > bs) { bs = sc; best = x; }
      }
      input.axis = Math.max(-1, Math.min(1, (best - d.x) / 10));
    }
    this.tick();
  }
  /** Will any rhythmic chute between here and x be sliding as we pass under it? */
  chuteClash(x: number) {
    const g = this.g, d = g.dog;
    for (const c of g.lv.chutes) {
      if (c.x < d.x - 30 || c.x > x + 30) continue;
      const t0 = (c.x - 44 - d.x) / 95 - 0.15, t1 = (c.x + 34 - d.x) / 95 + 0.25;
      for (let t = Math.max(0, t0); t <= t1; t += 0.04) if ((g.time + t + c.period - c.phase) % c.period < 1.0) return true;
    }
    return false;
  }
  waitGo(x: number, need: number) {
    this.waitCalm(need);
    for (let i = 0; this.chuteClash(x) || this.left() < need; i++) { this.rest(); if (i > 40000) throw new Error('waitGo stuck'); }
  }
  /** Seconds to walk from a to b, counting deep snow. */
  eta(a: number, b: number) {
    let s = 0;
    for (let x = Math.min(a, b); x < Math.max(a, b); x += 5) s += 5 / (95 * (this.g.inDrift(x) ? 0.32 : 1));
    return s;
  }
  /** Walk with no regard for the wind (the lantern is safe somewhere, or it is calm enough). */
  walk(x: number) {
    const g = this.g, d = g.dog;
    for (let i = 0; Math.abs(d.x - x) > 3; i++) {
      const dir = x > d.x ? 1 : -1; input.axis = g.cellAt(d.x) ? Math.max(-1, Math.min(1, (x - d.x) / 16 - d.vx / 120)) : dir;
      if (d.onGround) {
        const wall = g.ground(d.x + dir * 9) < d.y - 8;
        const edge = g.lv.water.some(w => g.ground((w.a + w.b) / 2) > w.y - 8 && (dir > 0 ? d.x < w.a && d.x > w.a - 5 : d.x > w.b && d.x < w.b + 5));
        const ahead = g.cellAt(d.x + dir * (6 + Math.abs(d.vx) * 0.05)), hole = !!ahead && ahead.broken;
        if (wall || edge || hole) input.jump = true;
      }
      this.tick();
      if (process.env.DBG2 && i % 30 === 0) console.log('  walk', d.x.toFixed(0), d.y.toFixed(0), d.onGround, g.wind.phase, 'carry', d.carry, 'mounds', g.mounds.map(m => Math.round(m.x)).join(','));
      if (i > 20000) throw new Error(`walk stuck at ${Math.round(d.x)} -> ${x}`);
    }
    input.axis = 0;
  }
  /** Carry the lantern toward x, hopping from lee to lee between gusts. Stops at the last lee
   *  before x unless finish is set, in which case it waits for a long enough calm and goes. */
  carry(x: number, finish = false) {
    const g = this.g, d = g.dog;
    if (!d.carry) throw new Error('not carrying');
    for (;;) {
      const spots: number[] = [];
      for (const w of g.lv.windbreaks) spots.push(w.x - 14);
      for (const m of g.mounds) spots.push(m.x - 34);
      for (const h of g.herds) spots.push(h.tx - 34);
      const ahead = spots.filter(s => s > d.x + 6 && s <= x + 1).sort((a, b) => a - b);
      let next: number;
      if (!ahead.length) { if (!finish || d.x >= x - 3) return; next = x; }
      else {
        const reach = ahead.filter(s => this.eta(d.x, s) + 0.5 < this.left());
        next = !g.wind.started ? ahead[0] : reach.length ? reach[reach.length - 1] : ahead[0];
        if (g.lv.chutes.some(c => c.x > d.x && c.x < next)) next = ahead[0];
      }
      if (g.isSheltered(d.x) || !g.wind.started) this.waitGo(next, Math.min(this.eta(d.x, next) + 0.5, g.windZone().calm + 1.7));
      if (process.env.DBG) console.log('carry', Math.round(d.x), '->', Math.round(next), 'left', this.left().toFixed(1), g.wind.phase, 't', this.t.toFixed(1), 'sh', g.isSheltered(d.x));
      this.walk(next);
    }
  }
  /** From a lee: wait for a long calm, walk out to bough i, bark it down, shelter behind the mound. */
  open(i: number, off = 112) {
    const b = this.g.boughs[i], at = b.x - off;
    this.waitCalm(Math.min(this.eta(this.g.dog.x, at) + 2.6, this.g.windZone().calm + 1.6));
    this.walk(at); this.drop(); this.bark(1.0); this.pick(); this.walk(b.x - 34);
  }
  drop() { this.press('lantern'); if (this.g.dog.carry) throw new Error('drop failed'); }
  pick() { this.walk(this.g.lantern.x - 10 * Math.sign(this.g.lantern.x - this.g.dog.x || 1)); this.press('lantern'); if (!this.g.dog.carry) throw new Error('pick failed at ' + this.g.dog.x); }
  bark(wait = 1.1) { if (process.env.DBG) console.log('bark at', Math.round(this.g.dog.x), 'herds', this.g.herds.map(h => Math.round(h.x) + '>' + Math.round(h.tx)).join(' ')); this.press('bark'); this.wait(wait); }
  /** Leave the lantern here (must be safe), bring down bough i from barkX, come back for it. */
  snow(i: number, barkX?: number) {
    const b = this.g.boughs[i];
    if (!this.g.isSheltered(this.g.dog.x)) this.waitCalm(4);
    this.drop();
    this.walk(barkX ?? Math.min(b.x - 60, Math.max(this.g.dog.x, b.x - 125)));
    this.bark();
    if (!b.dumped) throw new Error('bough ' + i + ' did not fall');
    this.pick();
  }
  /** Quick drop-bark-pick in the open during a calm, to send a herd running. */
  drive(need = 3.6) { this.waitCalm(need); this.drop(); this.bark(0.07); this.pick(); }
  light() {
    this.carry(this.g.lv.lampX - 8, true); this.press('lantern');
    if (this.g.mode !== 'ending') throw new Error('lamp not lit');
    const ch = this.g.lv.chase;
    if (ch) {                                             // the covered bridge: run
      input.axis = 0; this.tick(Math.round(17.3 / DT));
      if (this.g.mode !== 'play' || !this.g.chase.active) throw new Error('chase did not start');
      this.wait(0.5);                                     // a human's moment of disbelief
      const d = this.g.dog;
      for (let i = 0; this.g.mode === 'play'; i++) {
        input.axis = 1;
        if (d.onGround && this.g.lv.water.some(w => d.x < w.a && d.x > w.a - 6 && this.g.ground((w.a + w.b) / 2) > w.y - 8)) input.jump = true;
        this.tick(); if (i > 3000) throw new Error('chase stuck at ' + Math.round(d.x));
      }
      if (this.g.mode !== 'card') throw new Error('chase ended in ' + this.g.mode);
    }
  }
}

const SOLUTIONS: ((p: Player) => void)[] = [
  // 1. The Pines
  p => {
    const B = p.g.boughs;
    p.walk(210); p.press('lantern');
    p.carry(1710); p.snow(0);
    p.carry(B[1].x - 112); p.open(1); p.open(2);
    p.carry(B[3].x - 110); p.snow(3);                         // plug the wide stream from the rock's lee
    p.carry(B[4].x - 100); p.snow(4, B[4].x - 60);            // lantern waits by the stump
    p.drop(); p.walk(B[4].x + 60); p.bark(); p.pick();        // up the first ledge, bark down the second
    p.carry(B[6].x - 250); p.snow(6, B[6].x - 120);           // the trap: leave the light a long way back
    p.carry(B[7].x - 112); p.open(7); p.open(8);
    p.light();
  },
  // 2. The Meadow
  p => {
    const g = p.g, H = g.herds, B = g.boughs;
    const hop = (h: number, times: number) => { for (let k = 0; k < times; k++) { p.carry(H[h].tx - 34); p.drive(); } p.carry(H[h].tx - 34); };
    hop(0, 2); p.carry(g.lv.fences[0] - 14);
    hop(1, 3); p.carry(g.lv.fences[1] + 26);
    // third field: push the herd to the stream, plug it, then drive them through the drift
    p.carry(H[2].tx - 34); p.drive(); p.carry(B[0].x - 110);
    p.snow(0, B[0].x - 100);
    hop(2, 4); p.carry(g.lv.fences[2] + 16);
    p.snow(1, B[1].x - 100); p.carry(B[1].x - 34);
    hop(3, 5); p.carry(g.lv.fences[3] + 22);
    p.light();
  },
  // 3. The Lake
  p => {
    const B = p.g.boughs, lamp = p.g.lv.lampX;
    p.carry(B[0].x - 120); p.open(0, 60);                       // the bare island
    p.carry(B[1].x - 100); p.snow(1, B[1].x - 110);           // the islet pine, from the island's rock
    p.carry(lamp - 60);
    p.light();
  },
  // 4. The Ravine
  p => {
    const B = p.g.boughs;
    p.carry(B[0].x - 90); p.snow(0);
    p.carry(B[1].x - 80); p.snow(1);                          // over the first bridge, then bark: it falls behind
    p.carry(B[2].x - 250); p.open(2);                         // no lee beyond the second bridge
    p.carry(p.g.lv.lampX - 100);
    p.light();
  },
];

let bad = 0;
CHAPTERS.forEach((_, i) => {
  try {
    const p = new Player(i); SOLUTIONS[i](p);
    console.log(`chapter ${i + 1} (${p.g.lv.id}): solved, ${Math.round(p.t)}s of perfect play, length ${Math.round(p.g.lv.lampX)}`);
  } catch (e) { bad++; console.log(`chapter ${i + 1}: FAILED — ${(e as Error).message}`); }
});
process.exit(bad ? 1 : 0);
