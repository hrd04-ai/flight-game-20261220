# CORAL WINGS — Archipelago Ring Run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/hrd04-ai/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/hrd04-ai/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entry for [Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200) on make.fun.

A complete browser flight game at golden hour over a turquoise archipelago.
Take off from the island runway in a coral-and-cream propeller plane, chase
ten glowing sky-rings over volcanic islands, a lighthouse, a harbour town and
rice terraces, ride thermals, watch your fuel and the shifting wind, then come
home and grease the landing for a graded mission summary.

## How to play

- **Shift / Ctrl** (or mouse wheel): throttle up / down
- **Arrow keys / WASD**: pitch and roll — bank to turn
- **Mouse drag**: steer; **Space**: wheel brake on the ground
- **N**: nav map · **P**: pause/help · **M**: mute · **R**: restart
- Rotate past 55 kt to lift off. Fly through each glowing ring (dead centre
  pays a bonus), mind the stall horn when slow and nose-high, then land back
  on the runway: gentle touchdown, low speed, wings level.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only, no network, no build step. `main.ts` hands the entry in:
it copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`)
and writes `dossier.json` with the vendored make.fun library.
