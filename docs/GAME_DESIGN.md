# WAYLIGHT — design overview

A wordless side-scrolling survival game for iOS and Android. An old dog carries
a lantern through a blizzard, relighting the lamps of an ancient trail.
Part One, *The Longest Night*, is about four hours long.

- **[STORY.md](STORY.md)** — the world, the family, the five acts, the ending,
  and the plan for Parts Two to Four.
- **[CHAPTERS.md](CHAPTERS.md)** — all 22 chapters: what is new in each, how it
  is tested, what the lamp shows, and how difficulty rises.

## How it plays

Three verbs, no HUD, no text.

- **Move / jump** — an old dog: grounded, a modest jump.
- **Lantern** — carry it in your mouth, set it down, pick it up, light a lamp.
- **Bark** — only possible when the lantern is set down (your mouth is free).
  To act on the world you must leave the flame unguarded.

**The flame is your life.** Its size is the only meter. If it goes out, the
screen goes dark and you wake at the last safe place.

Touch layout: drag anywhere on the left half to move; three buttons on the
right (jump, lantern, bark).

## Look and sound

- **Blue hour in snow.** A pale world under a deep indigo sky; one warm amber
  light in the middle of it. Flat, soft, paper-cut colour shapes. The sky
  changes through the night and the game ends in the first real daylight.
- The hero is drawn in colour (rust and cream, a red cloth at the neck), never
  as a silhouette. Clean image: no film grain, no vignette, no flicker.
- Sound: wind, snow, a bark, hooves, soft bell tones when a lamp is lit, and a
  three-note whistle. No music until the ending.

## Originality checklist (versus *Limbo*)

| | *Limbo* | *Waylight* |
|---|---|---|
| Palette | Black silhouettes on grey, grain, vignette | Pale snow, indigo sky, warm amber, clean image |
| Hero | Silhouetted boy with glowing eyes | A coloured, aging dog carrying a lantern; later a child with a sled |
| Premise | A boy in a dark netherworld seeks his sister | A dog relights a trail so a lost child can walk home |
| Setting | Forest, hostile settlement, factory, city | Pines, meadow, lake, ravine, farm, mill, mine, village, falls, dam |
| Failure | Sudden violent deaths | The flame goes out; the screen dims |
| Core verbs | Run, jump, grab/push/pull | Carry/set down a light, bark, shelter |
| Puzzle material | Crates, ropes, bear traps, spider, saws, water levels, magnets, electricity, gravity flips, mind-control worms | Wind and shelter, falling snow, deer, heat and ice, sound and avalanches, wind-driven machinery, bad air and echo, oil, a sled |
| Enemies | Spider, hostile children | None. The weather is the antagonist |
| Ending | Abrupt, ambiguous | Four reversals, a warm ending, and a hook |

Rule for all future content: nothing from the *Limbo* column goes into a level.

## Technology

TypeScript + HTML canvas, built with Vite, wrapped for iOS and Android with
Capacitor. All art is drawn in code and all sound is synthesised: there are no
third-party assets to license. Levels are data (`src/level.ts`); every chapter
has a scripted solution that a headless play-tester runs to prove the chapter
can be finished (`npm run solve`).
