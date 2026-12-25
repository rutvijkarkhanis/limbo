# Waylight

A short, wordless survival side-scroller for iOS and Android: an old dog
carries a lantern home through a blizzard. *(Working title.)*

- The story, and where the series goes: [docs/STORY.md](docs/STORY.md)
- All 22 chapters and how difficulty rises: [docs/CHAPTERS.md](docs/CHAPTERS.md)
- Overview and originality checklist: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)
- Playable now: the prologue and all of Act I — The Pines, The Meadow, The Lake, The Ravine.

![Sheltering from a gust](docs/screens/gust.png)
![Deer as a moving shelter](docs/screens/meadow.png)
![A shadow-memory](docs/screens/memory2.png)
![The lake](docs/screens/lake.png)
![The covered bridge](docs/screens/bridge.png)

## Play in a browser

    npm install
    npm run dev

Touch: drag on the left half to walk; buttons on the right are jump, lantern
(pick up / set down / light a lamp) and bark (only when the lantern is down).
Keyboard: arrows or A/D, Space, E, F. Progress is saved after each lamp.

    npm run solve

plays every chapter headlessly with a scripted solution, to prove each one can
be finished after a level change.

## Put it online

`.github/workflows/pages.yml` tests, builds and publishes the game to GitHub
Pages on every push to `main`. Turn it on once under Settings > Pages >
Source: **GitHub Actions**. On a private repository, Pages needs a paid GitHub plan.

`npm run build:single` packs the game into one file, `dist-single/index.html`,
that can be hosted anywhere.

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
| `src/level.ts` | Chapter layouts, written with a small left-to-right builder |
| `tools/solve.ts` | Headless play-tester and the solution to each chapter |
| `src/game.ts` | Rules: movement, wind, flame, bark, deer, drifts, ice, slides, snow bridges, the chase, checkpoints, lamp sequence |
| `src/render.ts` | All drawing (art is drawn in code; no image files) |
| `src/audio.ts` | Synthesised sound |
| `src/input.ts` | Touch and keyboard |
