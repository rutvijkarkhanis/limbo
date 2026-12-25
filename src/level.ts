// Level data and a small builder for laying chapters out left to right.
// Distances are virtual units; the view is 360 tall. The dog travels right;
// the wind blows right to left.

export interface Windbreak { x: number; h: number; kind: 'rock' | 'stump' | 'wall' }
export interface WindZone { x: number; calm: number; warn: number; gust: number }
export interface Water { a: number; b: number; y: number }          // y = water surface
export interface BoughDef { x: number; by: number }                 // by = level the fallen mound sits on
export interface HerdDef { x: number; n: number }
export interface DriftDef { a: number; b: number }

export interface Level {
  id: string;
  prologue: boolean;                  // dog starts asleep, lantern lying in the snow
  ground: [number, number][];
  water: Water[];
  windbreaks: Windbreak[];
  boughs: BoughDef[];
  herds: HerdDef[];
  drifts: DriftDef[];
  fences: number[];
  winds: WindZone[];                  // the zone the dog stands in sets the gust rhythm
  windStartX: number;                 // gusts begin once the dog passes this
  checkpoints: number[];
  startX: number;
  lanternX: number;
  lampX: number;
  sniffDx: number;                    // where the dog goes to nose the found thing, relative to the lamp
  minX: number; maxX: number;
}

export const MOUND_H = 30;
export const MOUND_HALF_W = 46;
export const TOTAL_LAMPS = 22;

export function baseGround(lv: Level, x: number): number {
  const g = lv.ground;
  if (x <= g[0][0]) return g[0][1];
  // binary search: chapters are long
  let lo = 0, hi = g.length - 1;
  if (x >= g[hi][0]) return g[hi][1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g[m][0] <= x) lo = m; else hi = m; }
  const [x0, y0] = g[lo], [x1, y1] = g[hi];
  return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
}

class Builder {
  x: number; y: number;
  lv: Level;
  constructor(id: string, x: number, y: number) {
    this.x = x; this.y = y;
    this.lv = {
      id, prologue: false, ground: [[x - 500, y], [x, y]], water: [], windbreaks: [], boughs: [], herds: [], drifts: [], fences: [],
      winds: [{ x: -1e9, calm: 5.6, warn: 1.5, gust: 3.2 }], windStartX: x + 300, checkpoints: [],
      startX: x + 40, lanternX: x + 40, lampX: 0, sniffDx: -24, minX: x - 60, maxX: 0,
    };
  }
  private pt() { this.lv.ground.push([this.x, this.y]); return this; }
  flat(n: number) { this.x += n; return this.pt(); }
  slope(n: number, dy: number) { this.x += n; this.y += dy; return this.pt(); }
  /** A vertical face. Negative = a ledge to climb. */
  step(dy: number) { this.x += 2; this.y += dy; return this.pt(); }
  /** Open water. 40 can be jumped; 74 needs a plug of snow (pass plug = true to hang a laden bough over it). */
  brook(w: number, plug = false) {
    const bank = this.y, a = this.x;
    this.step(38); this.flat(w - 4); this.step(-38);
    this.lv.water.push({ a: a + 1, b: this.x - 1, y: bank + 22 });
    if (plug) this.lv.boughs.push({ x: (a + this.x) / 2, by: bank });
    return this;
  }
  rock(h = 32, dx = 0) { this.lv.windbreaks.push({ x: this.x + dx, h, kind: 'rock' }); return this; }
  stump(dx = 0) { this.lv.windbreaks.push({ x: this.x + dx, h: 26, kind: 'stump' }); return this; }
  wall(dx = 0) { this.lv.windbreaks.push({ x: this.x + dx, h: 36, kind: 'wall' }); return this; }
  bough(dx = 0) { this.lv.boughs.push({ x: this.x + dx, by: this.y }); return this; }
  herd(n = 5, dx = 0) { this.lv.herds.push({ x: this.x + dx, n }); return this; }
  drift(len: number) { this.lv.drifts.push({ a: this.x, b: this.x + len }); return this.flat(len); }
  fence() { this.lv.fences.push(this.x); return this; }
  cp() { this.lv.checkpoints.push(this.x); return this; }
  wind(calm: number, gust = 3.2) { this.lv.winds.push({ x: this.x, calm, warn: 1.5, gust }); return this; }
  lamp() { this.lv.lampX = this.x; this.lv.maxX = this.x + 170; this.flat(900); return this.lv; }
}

// ---------------------------------------------------------------------------
// Chapter 1 — The Pines. Wind, lee shelter, and snow brought down by a bark.

function pines(): Level {
  const b = new Builder('pines', 0, 254);
  b.lv.prologue = true; b.lv.startX = 150; b.lv.lanternX = 215; b.lv.windStartX = 540; b.lv.minX = -40;
  b.slope(70, -16).slope(100, 20).slope(130, 2).cp()          // the hill with the stone; sled at its foot
    .slope(400, 0).rock(34)                                    // first gust arrives just before this rock
    .flat(285).stump().flat(250).wall().flat(215).rock(30).cp()
    .flat(110).brook(40).flat(120).rock(30)                    // a place to leave the light...
    .flat(63).bough().flat(15).step(-46).cp()                  // ...and a ledge only fallen snow can help you up
    .slope(163, -4).rock(30).slope(185, -5).bough().slope(370, -6).bough().slope(370, 4).rock(32)
    // --- from here the calm windows shorten
    .cp().wind(4.8).slope(200, 30).flat(90).rock(30).flat(70)
    .brook(74, true)                                           // too wide to jump: plug it
    .flat(270).stump().flat(120).cp()
    .bough(-18).step(-44)                                      // two ledges, one shelter: the first mound must
    .flat(150).bough(-18).step(-44)                            // guard the flame while you bark down the second
    .flat(250).rock(30).cp().wind(4.2)
    .slope(260, -6).rock(34, -4).bough(-22)                    // the obvious shelter sits under a loaded bough
    .slope(300, -4).bough().slope(310, 0).bough().slope(300, 6).wall()
    .cp().slope(260, 40).flat(200);
  return b.lamp();
}

// ---------------------------------------------------------------------------
// Chapter 2 — The Meadow. Deer are a shelter that moves when you bark.

function meadow(): Level {
  const b = new Builder('meadow', 0, 250);
  b.lv.sniffDx = -84;
  b.flat(380).rock(32).cp()
    .flat(250).herd()                                          // they stand; the snow streams round them
    .flat(760).wall().cp()                                     // too far to run: move the herd, then follow
    .fence().flat(230).herd().flat(60).drift(330)              // deep snow: a crawl. Let them trample it
    .flat(280).fence().rock(30, 40).flat(60).cp().wind(4.8)
    .flat(180).herd().flat(150).rock(28).flat(60)
    .brook(74, true)                                           // the deer cannot cross either, until it is plugged
    .flat(120).drift(380).flat(250).fence().stump(30).flat(50).cp().wind(4.4)
    .flat(170).bough(-20).step(-44).flat(140).herd()           // up onto the top field
    .flat(120).drift(200).flat(330).drift(200).flat(240).fence().rock(34, 36)
    .flat(60).cp().slope(240, 18).flat(240);
  return b.lamp();
}

export const CHAPTERS: (() => Level)[] = [pines, meadow];
