# Waylight

A short, wordless survival side-scroller for iOS and Android: an old dog
carries a lantern home through a blizzard. *(Working title.)*

- Story, chapter plan and originality checklist: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)
- Playable now: prologue + Chapter 1, "The Pines".

![Sheltering from a gust](docs/screens/gust.png)
![The first shadow-memory](docs/screens/memory.png)

## Play in a browser

    npm install
    npm run dev

Touch: drag on the left half to walk; buttons on the right are jump, lantern
(pick up / set down / light a lamp) and bark (only when the lantern is down).
Keyboard: arrows or A/D, Space, E, F.

## Build for devices

Needs Android Studio and/or Xcode on your own machine.

    npm run build
    npx cap add android   # once
    npx cap add ios       # once, macOS only
    npx cap sync
    npx cap open android  # or ios

Lock the app to landscape in the native project settings.

## Code

| File | What it holds |
|---|---|
| `src/level.ts` | Chapter 1 layout: ground, shelters, laden pines, lamp |
| `src/game.ts` | Rules: movement, wind, flame, bark, checkpoints, lamp sequence |
| `src/render.ts` | All drawing (art is drawn in code; no image files) |
| `src/audio.ts` | Synthesised sound |
| `src/input.ts` | Touch and keyboard |
