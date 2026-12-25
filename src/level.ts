// Level data and a small builder for laying chapters out left to right.
// Distances are virtual units; the view is 360 tall. The dog travels right;
// the wind blows right to left.

export interface Windbreak { x: number; h: number; kind: 'rock' | 'stump' | 'wall' | 'screen' }
export interface WindZone { x: number; calm: number; warn: number; gust: number }
export interface Water { a: number; b: number; y: number }          // y = water surface
export interface BoughDef { x: number; by: number; cornice?: boolean }  // by = level the fallen mound sits on; a cornice is a snow shelf on a rock face
export type IceType = 'thin' | 'snow' | 'board' | 'rotten';
export interface IceDef { a: number; b: number; type: IceType; hole?: boolean }
export interface ChuteDef { x: number; period: number; phase: number }
export interface BridgeDef { a: number; b: number; y: number }
export interface ChaseDef { a: number; b: number }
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
  ice: IceDef[];
  chutes: ChuteDef[];
  bridges: BridgeDef[];                // spans of snow over a drop; a bark brings them down
  chase: ChaseDef | null;             // a covered bridge to run after the lamp is lit
  sniffSpeed: number;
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
      id, prologue: false, ground: [[x - 500, y], [x, y]], water: [], windbreaks: [], boughs: [], herds: [], drifts: [], fences: [], ice: [], chutes: [], bridges: [], chase: null, sniffSpeed: 40,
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
  screen(dx = 0) { this.lv.windbreaks.push({ x: this.x + dx, h: 34, kind: 'screen' }); return this; }
  ice(len: number, type: IceType) { this.lv.ice.push({ a: this.x, b: this.x + len, type }); return this.flat(len); }
  /** Open water in the ice. Jump it. */
  hole(w: number) { this.lv.ice.push({ a: this.x, b: this.x + w, type: 'thin', hole: true }); return this.flat(w); }
  island(len: number) { return this.slope(30, -8).flat(len); }
  shore() { return this.slope(30, 8); }
  cornice(dx = 0) { this.lv.boughs.push({ x: this.x + dx, by: this.y, cornice: true }); return this; }
  chute(period: number, phase: number) { this.lv.chutes.push({ x: this.x, period, phase }); return this; }
  /** A drop with no bottom. 26 can be jumped. Pass bridged = true to span it with snow. */
  gap(w: number, bridged = false) {
    const bank = this.y, a = this.x;
    this.step(400); this.flat(w - 4); this.step(-400);
    this.lv.water.push({ a: a + 1, b: this.x - 1, y: bank + 70 });
    if (bridged) this.lv.bridges.push({ a: a - 4, b: this.x + 4, y: bank });
    return this;
  }
  chaseStart() { this.lv.chase = { a: this.x, b: this.x }; return this; }
  chaseEnd() { this.lv.chase!.b = this.x; return this; }
  lamp() { this.lv.lampX = this.x; return this; }
  end() {
    if (!this.lv.lampX) this.lamp();
    this.lv.maxX = this.lv.chase ? this.lv.chase.b + 260 : this.lv.lampX + 170;
    this.flat(900); return this.lv;
  }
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
  return b.end();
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
  return b.end();
}

// ---------------------------------------------------------------------------
// Chapter 3 — The Lake. The lantern's own warmth is the danger.

function lake(): Level {
  const b = new Builder('lake', 0, 250);
  b.lv.sniffDx = -185; b.lv.sniffSpeed = 60;
  b.flat(360).rock(32).cp().flat(60)
    .ice(220, 'thin')                                           // cross without stopping
    .island(70).rock(30).shore().cp()
    .ice(220, 'snow').screen().ice(40, 'snow').ice(200, 'thin') // a windscreen on the ice: shelter you cannot stand still in
    .island(70).stump().shore().cp().wind(4.8)
    .ice(250, 'thin').ice(70, 'board').screen().ice(20, 'board').ice(250, 'thin')   // boards keep the heat off the ice
    .island(110).bough(-40).shore().cp()                        // a bare island: make your own lee
    .ice(140, 'thin').hole(28).ice(160, 'thin').hole(28).ice(100, 'snow').screen().ice(40, 'snow').ice(180, 'thin')
    .island(80).rock(30).shore().cp().wind(4.2)
    .ice(90, 'thin').slope(10, -4).flat(16).bough(-8).slope(10, 4).ice(330, 'thin')  // an islet's pine: its snow insulates the ice
    .island(80).rock(32).shore().cp()
    // rotten ice: it goes a moment after you touch it. Do not stop.
    .ice(180, 'rotten').hole(26).ice(170, 'rotten').ice(70, 'board').screen().ice(20, 'board')
    .ice(150, 'rotten').hole(26).ice(130, 'rotten').hole(26).ice(100, 'rotten')
    .ice(100, 'board').screen().ice(40, 'board')                // the fishing place
    .slope(40, -10).flat(70).lamp();
  return b.end();
}

// ---------------------------------------------------------------------------
// Chapter 4 — The Ravine. Sound moves snow.

function ravine(): Level {
  const b = new Builder('ravine', 0, 240);
  b.lv.sniffDx = 150; b.lv.sniffSpeed = 60;
  b.flat(380).rock(32).cp()
    .slope(260, 20).rock(30).flat(120).cornice(-20).step(-46)   // a shelf of snow over a ledge: bark, and stand well back
    .flat(200).rock(30).cp()
    .flat(150).chute(3.4, 0).flat(150).rock(30)                 // a chute that slides on its own rhythm
    .flat(140).chute(3.4, 0).flat(110).chute(3.4, 1.7).flat(140).wall().cp().wind(4.4)
    .slope(200, 30).flat(60).gap(64, true)                      // a snow bridge: it holds, until something barks
    .flat(90).rock(30).flat(110).cornice(-20).step(-46)
    .flat(180).rock(30).cp()
    .flat(160).rock(28).flat(120).gap(64, true)                 // again, but nowhere to shelter on the far side
    .flat(150).cornice(-20).step(-46).flat(60).cp().wind(4.0)
    .flat(120).rock(26).flat(130).chute(3.0, 0).flat(120).chute(3.0, 1.0).flat(120).chute(3.0, 2.0).flat(130).rock(30).cp()
    .slope(220, 26).flat(160).rock(30).flat(140).lamp()
    // the covered bridge
    .flat(110).chaseStart().flat(130).gap(26).flat(130).gap(26).flat(110).gap(26).flat(130).chaseEnd();
  return b.end();
}

export const CHAPTERS: (() => Level)[] = [pines, meadow, lake, ravine];
