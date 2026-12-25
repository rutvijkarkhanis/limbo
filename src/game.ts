import { Input } from './input';
import { Sound } from './audio';
import * as L from './level';

export type Mode = 'title' | 'wake' | 'play' | 'fail' | 'ending' | 'card';
export type WindPhase = 'calm' | 'warn' | 'gust';

export interface Mound { x: number; grow: number }   // grow 0..1
export interface Bough { x: number; dumped: boolean; dumpIn: number } // dumpIn: seconds until snow falls, <0 = idle
export interface Puff { x: number; y: number; vx: number; vy: number; life: number; r: number }

const WALK = 95, JUMP_V = 232, GRAVITY = 760, STEP = 8;
const CALM_T = 5.6, WARN_T = 1.5, GUST_T = 3.2;

export class Game {
  mode: Mode = 'title';
  time = 0;        // total seconds
  modeT = 0;       // seconds in current mode

  dog = { x: L.START_X, y: 0, vy: 0, onGround: true, dir: 1, carry: false, phase: 0, moving: false, lying: 1, sniff: 0, shake: 0 };
  lantern = { x: L.LANTERN_START_X, y: 0, flame: 1 };
  lampLit = 0;     // 0..1 brightness of the trail lamp
  sheltered = false;

  wind: { phase: WindPhase; t: number; started: boolean; level: number } = { phase: 'calm', t: 0, started: false, level: 0 };
  boughs: Bough[] = [];
  mounds: Mound[] = [];
  puffs: Puff[] = [];
  barkFx = -1;     // seconds since last bark, <0 = none
  checkpoint = 0;
  fade = 1;        // 0 clear .. 1 black
  hintT = 0;       // time spent stuck near the ledge, drives a gentle button hint

  constructor(public input: Input, public sound: Sound) { this.reset(); }

  reset() {
    this.dog = { x: L.START_X, y: this.ground(L.START_X), vy: 0, onGround: true, dir: 1, carry: false, phase: 0, moving: false, lying: 1, sniff: 0, shake: 0 };
    this.lantern = { x: L.LANTERN_START_X, y: this.ground(L.LANTERN_START_X), flame: 1 };
    this.boughs = L.BOUGHS.map(x => ({ x, dumped: false, dumpIn: -1 }));
    this.mounds = []; this.puffs = [];
    this.wind = { phase: 'calm', t: 0, started: false, level: 0 };
    this.lampLit = 0; this.checkpoint = 0; this.barkFx = -1; this.hintT = 0;
  }

  /** Snow surface height at x, including fallen mounds. */
  ground(x: number): number {
    let y = L.baseGround(x);
    for (const m of this.mounds) {
      const d = Math.abs(x - m.x);
      if (d < L.MOUND_HALF_W) {
        const top = L.baseGround(m.x) - L.MOUND_H * m.grow * 0.5 * (1 + Math.cos(Math.PI * d / L.MOUND_HALF_W));
        if (top < y) y = top;
      }
    }
    return y;
  }

  /** Is this spot in the lee of something? */
  isSheltered(x: number): boolean {
    for (const w of L.WINDBREAKS) if (x > w.x - w.h * 1.9 && x < w.x + 6) return true;
    for (const m of this.mounds) if (m.grow > 0.8 && x > m.x - 74 && x < m.x - 8) return true;
    return false;
  }

  private setMode(m: Mode) { this.mode = m; this.modeT = 0; }

  update(dt: number) {
    const inp = this.input;
    this.time += dt; this.modeT += dt;
    if (inp.any) this.sound.start();

    switch (this.mode) {
      case 'title':
        this.fade = Math.max(0, this.fade - dt * 0.6);
        if (inp.any && this.modeT > 0.6) this.setMode('wake');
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
        this.fade = Math.min(1, this.modeT / 1.6);
        if (this.modeT > 2.2) this.restart();
        break;
      case 'ending':
        this.updateEnding(dt);
        break;
      case 'card':
        if (this.modeT > 9 || (this.modeT > 3 && inp.any)) { this.reset(); this.fade = 1; this.setMode('title'); }
        break;
    }
    if (this.mode === 'play') this.fade = Math.max(0, this.fade - dt * 0.8);

    this.updateWind(dt);
    this.updateSnowfalls(dt);
    if (this.barkFx >= 0) { this.barkFx += dt; if (this.barkFx > 0.7) this.barkFx = -1; }
    this.dog.shake = Math.max(0, this.dog.shake - dt);
  }

  private updatePlay(dt: number) {
    const d = this.dog, lan = this.lantern, inp = this.input;

    // --- movement
    let speed = WALK;
    if (this.wind.phase === 'gust' && !this.isSheltered(d.x) && inp.axis > 0) speed *= 0.6; // leaning into the wind
    const move = inp.axis * speed * dt;
    d.moving = Math.abs(inp.axis) > 0.1;
    if (d.moving) { d.dir = inp.axis > 0 ? 1 : -1; d.phase += Math.abs(move) * 0.11; }
    if (move !== 0) {
      const nx = Math.max(L.LEVEL_MIN_X, Math.min(L.LEVEL_MAX_X, d.x + move));
      const ahead = this.ground(nx + d.dir * 5);
      if (ahead >= d.y - STEP) d.x = nx;         // otherwise a wall of snow or rock blocks the way
    }
    const g = this.ground(d.x);
    if (d.onGround) {
      if (g - d.y > STEP) { d.onGround = false; d.vy = 0; } else d.y = g;
      if (inp.jump && d.onGround) { d.vy = -JUMP_V; d.onGround = false; }
    }
    if (!d.onGround) {
      d.vy += GRAVITY * dt; d.y += d.vy * dt;
      if (d.y >= g && d.vy >= 0) { d.y = g; d.vy = 0; d.onGround = true; }
    }
    if (d.onGround && L.WATER.some(([a, b]) => d.x > a && d.x < b)) return this.fail();

    // --- lantern
    const nearLamp = Math.abs(d.x - L.LAMP_X) < 44;
    if (d.carry) {
      lan.x = d.x + d.dir * 19; lan.y = d.y - 13;
      if (inp.lantern && d.onGround) {
        if (nearLamp) { this.setMode('ending'); return; }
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
    if (d.carry) for (const c of L.CHECKPOINTS) if (d.x > c && c > this.checkpoint && d.onGround) this.checkpoint = c;
    if (!this.wind.started && d.x > L.FIRST_GUST_X) { this.wind.started = true; this.wind.phase = 'warn'; this.wind.t = 0; }

    // A soft nudge if the player lingers under the first laden pine without trying anything.
    const stuck = d.x > 1640 && d.x < 1802 && !this.boughs[0].dumped;
    this.hintT = stuck ? this.hintT + dt : 0;
  }

  private bark() {
    this.barkFx = 0; this.sound.bark();
    for (const b of this.boughs) {
      if (!b.dumped && b.dumpIn < 0 && Math.abs(b.x - this.dog.x) < 135) b.dumpIn = 0.45;
    }
  }

  private updateSnowfalls(dt: number) {
    for (const b of this.boughs) {
      if (b.dumpIn >= 0) {
        b.dumpIn -= dt;
        if (b.dumpIn < 0) {
          b.dumped = true; this.mounds.push({ x: b.x, grow: 0 }); this.sound.thump();
          const gy = L.baseGround(b.x);
          for (let i = 0; i < 46; i++) {
            this.puffs.push({ x: b.x + (Math.random() - 0.5) * 70, y: gy - 95 + Math.random() * 40, vx: (Math.random() - 0.5) * 50, vy: 60 + Math.random() * 120, life: 0.5 + Math.random() * 0.6, r: 2 + Math.random() * 5 });
          }
          if (Math.abs(this.dog.x - b.x) < 34) this.dog.shake = 0.8;
          // Snow landing on an unguarded lantern smothers it.
          if (this.mode === 'play' && !this.dog.carry && Math.abs(this.lantern.x - b.x) < 36) { this.lantern.flame = 0; this.fail(); }
        }
      }
    }
    for (const m of this.mounds) m.grow = Math.min(1, m.grow + dt * 2.2);
    for (const p of this.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.puffs = this.puffs.filter(p => p.life > 0);
    // Keep the dog on top of a mound that rises beneath it.
    if (this.dog.onGround) this.dog.y = Math.min(this.dog.y, this.ground(this.dog.x));
  }

  private updateWind(dt: number) {
    const w = this.wind;
    if (w.started && this.mode === 'play') {
      w.t += dt;
      if (w.phase === 'calm' && w.t > CALM_T) { w.phase = 'warn'; w.t = 0; }
      else if (w.phase === 'warn' && w.t > WARN_T) { w.phase = 'gust'; w.t = 0; }
      else if (w.phase === 'gust' && w.t > GUST_T) { w.phase = 'calm'; w.t = 0; }
    }
    if (this.mode === 'ending' || this.mode === 'card') w.phase = 'calm';
    const target = w.phase === 'gust' ? 1 : w.phase === 'warn' ? 0.35 : 0;
    w.level += (target - w.level) * Math.min(1, dt * 3);
    this.sound.wind(w.level);
  }

  private fail() { if (this.mode === 'play') this.setMode('fail'); }

  private restart() {
    const cp = this.checkpoint;
    if (cp === 0) { this.reset(); this.dog.carry = false; }
    else {
      const d = this.dog;
      d.x = cp; d.y = this.ground(cp); d.vy = 0; d.onGround = true; d.dir = 1; d.carry = true;
      this.lantern.flame = 1;
      this.mounds = this.mounds.filter(m => m.x < cp);
      for (const b of this.boughs) if (b.x > cp) { b.dumped = false; b.dumpIn = -1; }
      this.wind.phase = 'calm'; this.wind.t = 0;
    }
    this.puffs = [];
    this.setMode('play');
  }

  // The lamp is lit: flame rises (0-2s), shadow-memory (2-9s), the mitten (9-14s), fade.
  private updateEnding(dt: number) {
    const t = this.modeT, d = this.dog;
    if (t - dt <= 0.4 && t > 0.4) this.sound.chime();
    this.lampLit = Math.min(1, Math.max(0, (t - 0.3) / 1.6));
    this.lantern.flame = Math.min(1, this.lantern.flame + dt * 0.3);
    d.moving = false;
    if (t > 9.2) {
      // The dog walks to the post and noses the mitten.
      const tx = L.LAMP_X - 24;
      if (Math.abs(d.x - tx) > 2) { d.dir = tx > d.x ? 1 : -1; d.x += d.dir * 40 * dt; d.phase += 40 * dt * 0.11; d.moving = true; }
      else { d.dir = 1; d.sniff = Math.min(1, d.sniff + dt * 1.2); }
      d.y = this.ground(d.x);
    }
    this.lantern.x = d.x + d.dir * 19; this.lantern.y = d.y - 13 + d.sniff * 4;
    if (t > 14.5) this.fade = Math.min(1, (t - 14.5) / 2);
    if (t > 17) { this.dog.sniff = 0; this.setMode('card'); }
  }

  /** 0..1 visibility of the shadow-memory. */
  memoryAlpha(): number {
    if (this.mode !== 'ending') return 0;
    const t = this.modeT;
    return Math.max(0, Math.min(1, (t - 2) / 1.5, (9 - t) / 1.5));
  }
}
