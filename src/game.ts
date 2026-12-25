import * as L from './level';

export type Mode = 'title' | 'wake' | 'play' | 'fail' | 'ending' | 'card';
export type WindPhase = 'calm' | 'warn' | 'gust';

export interface Mound { x: number; by: number; grow: number }       // grow 0..1
export interface Bough { x: number; by: number; cornice?: boolean; dumped: boolean; dumpIn: number } // dumpIn <0 = idle
export interface Herd { x: number; tx: number; n: number; dir: number; phase: number }
export interface Drift { a: number; b: number; tr: number }          // trampled flat from a up to tr
export interface Cell { x: number; type: L.IceType; s: number; hole: boolean; broken: boolean; touch: number; refreeze: number }
export interface Bridge { a: number; b: number; y: number; intact: boolean; fallIn: number }
export interface Puff { x: number; y: number; vx: number; vy: number; life: number; r: number }

/** What the game needs from the outside world; lets it run headless for automated play-tests. */
export interface InputLike { axis: number; jump: boolean; lantern: boolean; bark: boolean; any: boolean }
export interface SoundLike { start(): void; wind(l: number): void; bark(): void; thump(): void; chime(): void; hooves(): void; crack(): void; rumble(): void }
export interface Store { get(): number; set(chapter: number): void }

interface Snapshot { x: number; mounds: Mound[]; dumped: boolean[]; herds: number[]; drifts: number[]; bridges: boolean[]; chase: boolean }

const WALK = 95, JUMP_V = 232, GRAVITY = 760, STEP = 8;
const ICE_ACCEL = 170, CELL = 16, CHUTE_ON = 1.0, CHUTE_HALF = 26;
const HERD_RUN = 250, HERD_SPEED = 240, HERD_HEARS = 200, BOUGH_HEARS = 135;

export class Game {
  mode: Mode = 'title';
  time = 0; modeT = 0;
  chapter = 0;
  lv: L.Level = L.CHAPTERS[0]();

  dog = { x: 0, y: 0, vx: 0, vy: 0, onGround: true, dir: 1, carry: false, phase: 0, moving: false, lying: 1, sniff: 0, shake: 0, wading: false };
  lantern = { x: 0, y: 0, flame: 1 };
  lampLit = 0;
  sheltered = false;

  wind: { phase: WindPhase; t: number; started: boolean; level: number } = { phase: 'calm', t: 0, started: false, level: 0 };
  boughs: Bough[] = []; mounds: Mound[] = []; herds: Herd[] = []; drifts: Drift[] = []; puffs: Puff[] = [];
  cells: Cell[] = []; bridges: Bridge[] = [];
  chase = { active: false, front: 0, t: 0 };
  private blockers: number[] = [];     // ledge faces deer will not cross
  barkFx = -1;
  fade = 1;
  hintT = 0;
  fails = 0;
  private snap: Snapshot | null = null;

  constructor(public input: InputLike, public sound: SoundLike, private store: Store) {
    this.loadChapter(Math.min(store.get(), L.CHAPTERS.length - 1));
  }

  loadChapter(i: number) {
    this.chapter = i;
    const lv = this.lv = L.CHAPTERS[i]();
    this.dog = { x: lv.startX, y: 0, vx: 0, vy: 0, onGround: true, dir: 1, carry: !lv.prologue, phase: 0, moving: false, lying: lv.prologue ? 1 : 0, sniff: 0, shake: 0, wading: false };
    this.boughs = lv.boughs.map(b => ({ ...b, dumped: false, dumpIn: -1 }));
    this.herds = lv.herds.map(h => ({ x: h.x, tx: h.x, n: h.n, dir: -1, phase: 0 }));
    this.drifts = lv.drifts.map(d => ({ ...d, tr: d.a }));
    this.mounds = []; this.puffs = [];
    this.bridges = lv.bridges.map(b => ({ ...b, intact: true, fallIn: -1 }));
    this.chase = { active: false, front: 0, t: 0 };
    this.buildCells();
    this.blockers = [];
    for (let k = 1; k < lv.ground.length; k++) {
      const [x0, y0] = lv.ground[k - 1], [x1, y1] = lv.ground[k];
      if (x1 - x0 <= 2 && Math.abs(y1 - y0) > 20 && !lv.water.some(w => x1 > w.a - 4 && x1 < w.b + 4)) this.blockers.push(x1);
    }
    this.dog.y = this.ground(lv.startX);
    this.lantern = { x: lv.lanternX, y: this.ground(lv.lanternX), flame: 1 };
    this.wind = { phase: 'calm', t: 0, started: false, level: 0 };
    this.lampLit = 0; this.barkFx = -1; this.hintT = 0;
    this.snap = lv.prologue ? null : this.takeSnap(lv.startX);
  }

  private buildCells() {
    this.cells = [];
    for (const z of this.lv.ice) for (let x = z.a; x < z.b - 0.01; x += CELL) {
      this.cells.push({ x, type: z.type, s: 1, hole: !!z.hole, broken: !!z.hole, touch: -1, refreeze: 0 });
    }
    this.cells.sort((a, b) => a.x - b.x);
  }

  cellAt(x: number): Cell | null {
    const c = this.cells; let lo = 0, hi = c.length - 1;
    if (!c.length || x < c[0].x) return null;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m].x <= x) lo = m; else hi = m - 1; }
    return x < c[lo].x + CELL ? c[lo] : null;
  }

  /** Is a rhythmic slide coming down this chute right now (on), or about to (warn)? */
  chuteState(c: L.ChuteDef): 'off' | 'warn' | 'on' {
    const ph = (this.time + c.period - c.phase) % c.period;
    return ph < CHUTE_ON ? 'on' : ph > c.period - 0.9 ? 'warn' : 'off';
  }

  /** Snow surface height at x, including fallen mounds and standing snow bridges. */
  ground(x: number): number {
    let y = L.baseGround(this.lv, x);
    for (const b of this.bridges) if (b.intact && x >= b.a && x <= b.b) y = Math.min(y, b.y);
    for (const m of this.mounds) {
      const d = Math.abs(x - m.x);
      if (d < L.MOUND_HALF_W) {
        const top = m.by - L.MOUND_H * m.grow * 0.5 * (1 + Math.cos(Math.PI * d / L.MOUND_HALF_W));
        if (top < y) y = top;
      }
    }
    return y;
  }

  /** Is this spot in the lee of something? */
  isSheltered(x: number): boolean {
    for (const w of this.lv.windbreaks) if (x > w.x - w.h * 1.9 && x < w.x + 6) return true;
    for (const m of this.mounds) if (m.grow > 0.8 && x > m.x - 74 && x < m.x - 8) return true;
    for (const h of this.herds) if (h.tx === h.x && x > h.x - 78 && x < h.x - 8) return true;
    return false;
  }

  inDrift(x: number): boolean { return this.drifts.some(d => x > Math.max(d.a, d.tr) && x < d.b); }

  windZone(): L.WindZone {
    let z = this.lv.winds[0];
    for (const w of this.lv.winds) if (w.x <= this.dog.x) z = w;
    return z;
  }

  private setMode(m: Mode) { this.mode = m; this.modeT = 0; }
  private takeSnap(x: number): Snapshot {
    return { x, mounds: this.mounds.map(m => ({ ...m, grow: 1 })), dumped: this.boughs.map(b => b.dumped || b.dumpIn >= 0), herds: this.herds.map(h => h.tx), drifts: this.drifts.map(d => d.tr), bridges: this.bridges.map(b => b.intact || false), chase: this.chase.active };
  }

  update(dt: number) {
    const inp = this.input;
    this.time += dt; this.modeT += dt;
    if (inp.any) this.sound.start();

    switch (this.mode) {
      case 'title':
        this.fade = Math.max(0, this.fade - dt * 0.6);
        if (inp.any && this.modeT > 0.6) this.setMode(this.lv.prologue ? 'wake' : 'play');
        break;
      case 'wake':
        if (this.modeT > 0.8 && (inp.any || inp.axis !== 0)) this.setMode('play');
        break;
      case 'play':
        this.dog.lying = Math.max(0, this.dog.lying - dt * 1.4);
        if (this.dog.lying < 0.3) this.updatePlay(dt);
        break;
      case 'fail':
        this.dog.lying = Math.min(1, this.dog.lying + dt * 1.5);
        this.dog.moving = false;
        this.fade = Math.min(1, this.modeT / 1.3);
        if (this.modeT > 1.8) this.restart();
        break;
      case 'ending':
        this.updateEnding(dt);
        break;
      case 'card':
        if (this.modeT > 7 || (this.modeT > 2.5 && inp.any)) {
          const next = this.chapter + 1;
          if (next < L.CHAPTERS.length) { this.loadChapter(next); this.fade = 1; this.setMode('play'); }
          else { this.loadChapter(this.chapter); this.fade = 1; this.setMode('title'); }
        }
        break;
    }
    if (this.mode === 'play') this.fade = Math.max(0, this.fade - dt * 0.8);

    this.updateWind(dt);
    this.updateHerds(dt);
    this.updateSnowfalls(dt);
    if (this.barkFx >= 0) { this.barkFx += dt; if (this.barkFx > 0.7) this.barkFx = -1; }
    this.dog.shake = Math.max(0, this.dog.shake - dt);
  }

  private updatePlay(dt: number) {
    const d = this.dog, lan = this.lantern, inp = this.input, lv = this.lv;

    // --- movement
    let speed = WALK;
    d.wading = d.onGround && this.inDrift(d.x);
    if (d.wading) speed *= 0.32;                                                             // deep snow
    else if (this.wind.phase === 'gust' && !this.isSheltered(d.x) && inp.axis > 0) speed *= 0.6; // leaning into the wind
    const under = this.cellAt(d.x);
    const onIce = d.onGround && !!under && !under.broken && under.type !== 'board';
    let want = inp.axis * speed;
    if (onIce || !d.onGround) {                            // ice: you cannot stop dead, and a gust shoves you back
      if (onIce && this.wind.phase === 'gust' && !this.isSheltered(d.x)) want -= 45;
      const dv = want - d.vx, lim = ICE_ACCEL * dt * (onIce ? 1 : 2.5);
      d.vx += Math.max(-lim, Math.min(lim, dv));
    } else d.vx = want;
    const move = d.vx * dt;
    d.moving = Math.abs(inp.axis) > 0.1;
    if (d.moving) { d.dir = inp.axis > 0 ? 1 : -1; d.phase += Math.abs(inp.axis) * WALK * dt * 0.11; }
    if (move !== 0) {
      const maxX = this.chase.active || !lv.chase ? lv.maxX : lv.lampX + 100;
      const nx = Math.max(lv.minX, Math.min(maxX, d.x + move)), dir = Math.sign(move);
      if (this.ground(nx + dir * 5) >= d.y - STEP) d.x = nx;   // otherwise a face of snow or rock blocks the way
      else d.vx = 0;
    }
    const g = this.ground(d.x);
    if (d.onGround) {
      if (g - d.y > STEP) { d.onGround = false; d.vy = 0; } else d.y = g;
      if (inp.jump && d.onGround && !d.wading) { d.vy = -JUMP_V; d.onGround = false; }
    }
    if (!d.onGround) {
      d.vy += GRAVITY * dt; d.y += d.vy * dt;
      if (d.y >= g && d.vy >= 0) { d.y = g; d.vy = 0; d.onGround = true; }
    }
    if (lv.water.some(w => d.x > w.a && d.x < w.b && d.y > w.y - 6)) return this.fail();
    if (d.onGround && under && under.broken) return this.fail();
    for (const c of lv.chutes) if (this.chuteState(c) === 'on' && (Math.abs(d.x - c.x) < CHUTE_HALF || (!d.carry && Math.abs(lan.x - c.x) < CHUTE_HALF))) return this.fail();
    if (this.updateIce(dt)) return this.fail();
    if (this.chase.active) {
      const ch = this.chase; ch.t += dt;
      if (ch.t > 1.4) ch.front += (80 + 4 * (ch.t - 1.4)) * dt;
      if (ch.front > d.x - 12) return this.fail();
      if (d.onGround && d.x > lv.chase!.b + 60) return this.finishChapter();
    }

    // --- lantern
    const nearLamp = Math.abs(d.x - lv.lampX) < 44;
    if (d.carry) {
      lan.x = d.x + d.dir * 19; lan.y = d.y - 13;
      if (inp.lantern && d.onGround) {
        if (nearLamp && this.lampLit === 0) { this.setMode('ending'); return; }
        d.carry = false; lan.x = d.x + d.dir * 15;
      }
    } else {
      lan.y = this.ground(lan.x);
      if (inp.lantern && d.onGround && Math.abs(d.x - lan.x) < 30) d.carry = true;
      else if (inp.bark) this.bark();
    }

    // --- flame
    this.sheltered = this.isSheltered(d.carry ? d.x : lan.x);
    if (this.wind.phase === 'gust' && !this.sheltered) lan.flame -= 0.46 * dt;
    else lan.flame = Math.min(1, lan.flame + 0.16 * dt);
    if (lan.flame <= 0) { lan.flame = 0; return this.fail(); }

    // --- progress
    if (d.carry && d.onGround) {
      for (const c of lv.checkpoints) if (d.x > c && c > (this.snap ? this.snap.x : -1e9)) this.snap = this.takeSnap(c);
    }
    if (!this.wind.started && d.x > lv.windStartX) { this.wind.started = true; this.wind.phase = 'warn'; this.wind.t = 0; }

    // A soft nudge if the player lingers under an untouched laden pine.
    const stuck = this.boughs.some(b => !b.dumped && Math.abs(d.x - b.x) < 110) && Math.abs(inp.axis) < 0.1;
    this.hintT = stuck ? this.hintT + dt : Math.max(0, this.hintT - dt * 3);
  }

  /** Warm ice weakens; rotten ice goes a moment after it is touched. Returns true if the lantern is lost. */
  private updateIce(dt: number): boolean {
    const d = this.dog, lan = this.lantern;
    const dogCell = d.onGround ? this.cellAt(d.x) : null;
    for (const c of this.cells) {
      if (c.hole) continue;
      if (c.broken) { c.refreeze -= dt; if (c.refreeze <= 0) { c.broken = false; c.s = 0.7; c.touch = -1; } continue; }
      const mid = c.x + CELL / 2;
      if (c.type === 'thin' || c.type === 'snow') {
        const lanternLow = d.carry ? d.onGround : true;
        const heated = lanternLow && lan.flame > 0 && Math.abs(mid - lan.x) < 18 && !this.mounds.some(m => m.grow > 0.5 && Math.abs(m.x - mid) < 40);
        c.s = heated ? c.s - (c.type === 'thin' ? 0.9 : 0.3) * dt : Math.min(1, c.s + 0.1 * dt);
      } else if (c.type === 'rotten') {
        if (c === dogCell && c.touch < 0) c.touch = 0;
        if (c.touch >= 0) { c.touch += dt; c.s = 1 - c.touch / 0.45; }
      }
      if (c.s <= 0) {
        c.broken = true; c.refreeze = 7; this.sound.crack();
        for (let i = 0; i < 5; i++) this.puffs.push({ x: mid + (Math.random() - 0.5) * 14, y: this.ground(mid) - 2, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 50, life: 0.4, r: 1.5 + Math.random() * 2 });
      }
    }
    const lc = d.carry ? null : this.cellAt(lan.x);
    if (lc && lc.broken) { lan.flame = 0; return true; }
    return false;
  }

  private finishChapter() {
    this.dog.sniff = 0;
    this.store.set(Math.min(this.chapter + 1, L.CHAPTERS.length - 1));
    this.chase.active = false;
    this.setMode('card');
  }

  private bark() {
    const d = this.dog;
    this.barkFx = 0; this.sound.bark();
    for (const b of this.boughs) if (!b.dumped && b.dumpIn < 0 && Math.abs(b.x - d.x) < (b.cornice ? 160 : BOUGH_HEARS)) b.dumpIn = b.cornice ? 0.6 : 0.45;
    for (const br of this.bridges) if (br.intact && br.fallIn < 0 && Math.abs((br.a + br.b) / 2 - d.x) < 260) br.fallIn = 0.3;
    for (const h of this.herds) {
      if (h.tx !== h.x || Math.abs(h.x - d.x) > HERD_HEARS) continue;   // already running, or out of earshot
      const dir = d.x <= h.x ? 1 : -1;                     // they run from the sound
      h.tx = this.herdStop(h.x, h.x + dir * HERD_RUN);
      if (h.tx !== h.x) { h.dir = dir; this.sound.hooves(); }
    }
  }

  /** Deer will not cross a fence, a ledge, or open water. */
  private herdStop(from: number, to: number): number {
    const stops = [...this.lv.fences, ...this.blockers];
    for (const w of this.lv.water) if (this.ground((w.a + w.b) / 2) > w.y - 8) stops.push(w.a, w.b);
    for (const s of stops) {
      if (to > from && s > from && s - 40 < to) to = Math.max(from, s - 40);
      if (to < from && s < from && s + 40 > to) to = Math.min(from, s + 40);
    }
    return to;
  }

  private updateHerds(dt: number) {
    for (const h of this.herds) {
      if (h.tx === h.x) { h.dir = -1; continue; }           // at rest they stand with their backs to the wind
      const step = HERD_SPEED * dt, dx = h.tx - h.x;
      h.x = Math.abs(dx) <= step ? h.tx : h.x + Math.sign(dx) * step;
      h.phase += dt * 16;
      for (const dr of this.drifts) if (h.x + 40 > dr.tr && h.x - 40 < dr.tr + 30 && h.x > dr.a - 40) dr.tr = Math.min(dr.b, Math.max(dr.tr, h.x + 40));
    }
  }

  private updateSnowfalls(dt: number) {
    for (const b of this.boughs) {
      if (b.dumpIn >= 0) {
        b.dumpIn -= dt;
        if (b.dumpIn < 0) {
          b.dumped = true; this.mounds.push({ x: b.x, by: b.by, grow: 0 }); this.sound.thump();
          for (let i = 0; i < 46; i++) {
            this.puffs.push({ x: b.x + (Math.random() - 0.5) * 70, y: b.by - 95 + Math.random() * 40, vx: (Math.random() - 0.5) * 50, vy: 60 + Math.random() * 120, life: 0.5 + Math.random() * 0.6, r: 2 + Math.random() * 5 });
          }
          if (Math.abs(this.dog.x - b.x) < 34) this.dog.shake = 0.8;
          // Snow landing on an unguarded lantern smothers it.
          const r = b.cornice ? 46 : 36;
          if (this.mode === 'play' && !this.dog.carry && Math.abs(this.lantern.x - b.x) < r) { this.lantern.flame = 0; this.fail(); }
          if (this.mode === 'play' && b.cornice && Math.abs(this.dog.x - b.x) < r) this.fail();   // a cornice buries whatever is under it
        }
      }
    }
    for (const br of this.bridges) if (br.fallIn >= 0) {
      br.fallIn -= dt;
      if (br.fallIn < 0) {
        br.intact = false; this.sound.thump();
        for (let i = 0; i < 30; i++) this.puffs.push({ x: br.a + Math.random() * (br.b - br.a), y: br.y + Math.random() * 10, vx: (Math.random() - 0.5) * 30, vy: 80 + Math.random() * 160, life: 0.6 + Math.random() * 0.6, r: 3 + Math.random() * 5 });
      }
    }
    for (const m of this.mounds) m.grow = Math.min(1, m.grow + dt * 2.2);
    for (const p of this.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.puffs = this.puffs.filter(p => p.life > 0);
    if (this.dog.onGround) this.dog.y = Math.min(this.dog.y, this.ground(this.dog.x));   // ride a mound that rises underfoot
  }

  private updateWind(dt: number) {
    const w = this.wind, z = this.windZone();
    if (w.started && this.mode === 'play') {
      w.t += dt;
      if (w.phase === 'calm' && w.t > z.calm) { w.phase = 'warn'; w.t = 0; }
      else if (w.phase === 'warn' && w.t > z.warn) { w.phase = 'gust'; w.t = 0; }
      else if (w.phase === 'gust' && w.t > z.gust) { w.phase = 'calm'; w.t = 0; }
    }
    if (this.mode === 'ending' || this.mode === 'card' || this.chase.active) w.phase = 'calm';
    const target = w.phase === 'gust' ? 1 : w.phase === 'warn' ? 0.35 : 0;
    w.level += (target - w.level) * Math.min(1, dt * 3);
    this.sound.wind(w.level);
  }

  private fail() { if (this.mode === 'play') { this.fails++; this.setMode('fail'); } }

  private restart() {
    const s = this.snap;
    if (!s) this.loadChapter(this.chapter);
    else {
      const d = this.dog;
      this.mounds = s.mounds.map(m => ({ ...m }));
      this.boughs.forEach((b, i) => { b.dumped = s.dumped[i]; b.dumpIn = -1; });
      this.herds.forEach((h, i) => { h.x = h.tx = s.herds[i]; });
      this.drifts.forEach((dr, i) => { dr.tr = s.drifts[i]; });
      this.bridges.forEach((b, i) => { b.intact = s.bridges[i]; b.fallIn = -1; });
      this.buildCells();
      if (s.chase) this.chase = { active: true, front: this.lv.chase!.a - 300, t: 0 };
      d.x = s.x; d.y = this.ground(s.x); d.vx = 0; d.vy = 0; d.onGround = true; d.dir = 1; d.carry = true;
      this.lantern.flame = 1;
      this.wind.phase = 'calm'; this.wind.t = 0;
    }
    this.puffs = [];
    this.setMode('play');
  }

  // The lamp is lit: flame rises (0-2s), shadow-memory (2-9s), the found thing (9-14s), fade.
  private updateEnding(dt: number) {
    const t = this.modeT, d = this.dog, lv = this.lv;
    if (t - dt <= 0.4 && t > 0.4) this.sound.chime();
    this.lampLit = Math.min(1, Math.max(0, (t - 0.3) / 1.6));
    this.lantern.flame = Math.min(1, this.lantern.flame + dt * 0.3);
    d.moving = false;
    if (t > 9.2) {
      const tx = lv.lampX + lv.sniffDx;
      if (Math.abs(d.x - tx) > 2) { d.dir = tx > d.x ? 1 : -1; d.x += d.dir * lv.sniffSpeed * dt; d.phase += lv.sniffSpeed * dt * 0.11; d.moving = true; }
      else { if (lv.sniffDx < -40) d.dir = -1; d.sniff = Math.min(1, d.sniff + dt * 1.2); }
      d.y = this.ground(d.x);
    }
    this.lantern.x = d.x + d.dir * 19; this.lantern.y = d.y - 13 + d.sniff * 4;
    if (t > 14.5) this.fade = Math.min(1, (t - 14.5) / 2);
    if (t > 17) {
      if (lv.chase) {
        // The dog turns back the way it came. Then the slope lets go.
        d.sniff = 0; d.dir = -1; d.carry = true; this.lampLit = 1;
        this.chase = { active: true, front: lv.chase.a - 300, t: 0 };
        this.wind.started = false; this.wind.phase = 'calm';
        this.snap = this.takeSnap(d.x);
        this.sound.rumble();
        this.setMode('play');
      } else this.finishChapter();
    }
  }

  /** 0..1 visibility of the shadow-memory. */
  memoryAlpha(): number {
    if (this.mode !== 'ending') return 0;
    const t = this.modeT;
    return Math.max(0, Math.min(1, (t - 2) / 1.5, (9 - t) / 1.5));
  }
}
