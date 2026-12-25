// Chapter 1 — The Pines. Distances are virtual units; the view is 360 tall.
// The dog travels left to right. The wind blows right to left.

/** Ground outline (x, y), y grows downward. */
export const GROUND: [number, number][] = [
  [-400, 252], [0, 254], [70, 238], [170, 258], [400, 262], [700, 256], [900, 264],
  [1200, 258], [1500, 262], [1560, 262], [1562, 300], [1600, 300], [1602, 262],
  [1700, 260], [1800, 258], [1802, 212], [2000, 206], [2400, 196], [2900, 200],
  [3100, 230], [3300, 238], [3700, 240], [4400, 240],
];

/** Open water: touching it ends the attempt. */
export const WATER: [number, number][] = [[1562, 1602]];

export interface Windbreak { x: number; h: number; kind: 'rock' | 'stump' | 'wall' }
/** Things that cast a wind shadow to their left. */
export const WINDBREAKS: Windbreak[] = [
  { x: 700, h: 34, kind: 'rock' },
  { x: 985, h: 26, kind: 'stump' },
  { x: 1235, h: 36, kind: 'wall' },
  { x: 1450, h: 30, kind: 'rock' },
  { x: 1722, h: 30, kind: 'rock' },
  { x: 1965, h: 30, kind: 'rock' },
  { x: 2890, h: 32, kind: 'rock' },
];

/** Pines carrying a heavy load of snow; a bark brings it down as a mound. */
export const BOUGHS: number[] = [1785, 2150, 2520];

export const START_X = 150;
export const SLED_X = 110;
export const GRAVE_X = 62;
export const LANTERN_START_X = 215;
export const FIRST_GUST_X = 540;
export const LAMP_X = 3300;
export const CHECKPOINTS = [300, 880, 1480, 1840, 2610];
export const LEVEL_MIN_X = -40;
export const LEVEL_MAX_X = 3460;

export const MOUND_H = 30;
export const MOUND_HALF_W = 46;

export function baseGround(x: number): number {
  const g = GROUND;
  if (x <= g[0][0]) return g[0][1];
  for (let i = 1; i < g.length; i++) {
    if (x <= g[i][0]) {
      const [x0, y0] = g[i - 1], [x1, y1] = g[i];
      return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }
  }
  return g[g.length - 1][1];
}
