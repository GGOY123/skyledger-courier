# skyledger-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/GGOY123/skyledger-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/GGOY123/skyledger-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Skyledger Courier — Ring Run, Cargo Drop & Home Landing** is an original, complete dawn-archipelago flight game in one static folder: a canvas-2D chase view over islands, sea, clouds and layered ridges. Take off from the home island runway and fly three sorties in one run — **Ring Run** (six glowing amber rings), **Cargo Drop** (release the courier case over the marked island), and **Home Landing** (set down under the speed and sink limits). Throttle, fuel, stall, hull damage and landing quality all matter; score and time bonus produce a graded ledger at the end.

No libraries, no network requests, no external assets: every pixel is drawn by `game/src/*.js`, so it runs offline from `game/` in a desktop browser.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

## Controls

W/S throttle · A/D bank and turn · mouse gentle steer · E/Q climb/descend · Shift boost · Space drop cargo · P pause · R restart · Enter start.

## Test

```sh
node sim-test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
