# skyledger-courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/GGOY123/skyledger-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/GGOY123/skyledger-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Skyledger Courier** is an original, complete dawn-archipelago flight game in one static folder: a canvas-2D chase view over procedurally drawn islands, sea, clouds and layered mountain silhouettes. Take off from the home island runway and fly three sorties in one run — **Ring Run** (thread six glowing amber rings), **Cargo Drop** (release the courier case over the marked island drop zone), and **Home Landing** (set the aircraft down on the home strip under the speed and sink limits). Throttle, fuel, stall speed, hull damage and landing quality all matter; score and time bonus produce a graded ledger at the end.

Built for make.fun's "Make the best flight game" bounty with the kit's `main.ts`, unchanged `vendor/makefun-game.ts` and MIT `LICENSE`. No libraries, no network requests, no external assets: every pixel is drawn by `game/src/*.js` and every sound is silent, so it runs offline from `game/` in a desktop browser.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Or serve with any static server, for example `npx serve game`. Opening `game/index.html` over `file://` is not supported by ES modules; use the local server above.

Deterministic frames for QC (append `&seed=1` for another world):

- `http://localhost:8080/?shot=cover` — mid Ring Run, next amber ring ahead, all instruments lit
- `http://localhost:8080/?shot=title` — attract flyover and title card
- `http://localhost:8080/?shot=landing` — final approach to the home runway
- `http://localhost:8080/?shot=win` — rollout and final ledger

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | throttle up / down; hold `W` to take off |
| `A` / `D` or `←` / `→` | bank and turn (turn rate depends on speed and bank) |
| Mouse move | gentle bank and climb (centre leaves the aircraft level) |
| `I` / `K` | optional keyboard nose up / down |
| `Shift` | boost — faster cruise, extra fuel burn |
| `Space` | drop cargo when over the marked island drop zone |
| `P` | pause |
| `R` | restart the run |
| `Enter` or click | start, continue after landing, restart from the win/crash screen |

Flying tips: below 64 kt the aircraft stalls and the nose drops; keep the throttle up and the nose down in a stall. A ring-rim scrape costs 12 hull; touching water or island terrain anywhere except the runway ends the run. Land aligned with the runway below 125 kt and under 760 fpm sink for a clean grade (A–D); a hard landing outside the envelope damages the hull. Fuel burns faster at high throttle and with boost, so save some for the flight home.

## Source map

| File | Job |
| --- | --- |
| `game/index.html` | page shell, full-window canvas, module entry |
| `game/src/config.js` | palette, fonts, physics/score tuning, three mission definitions |
| `game/src/random.js` | seeded FNV/mulberry32 RNG and seamless skyline generator |
| `game/src/input.js` | keyboard and mouse actions, held state and press edges |
| `game/src/flight.js` | aircraft state, throttle/bank/pitch, stall, fuel, hull, landing evaluation, rollout |
| `game/src/world.js` | seeded archipelago, runway surface, rings, drop zone, mission state machine, scoring helpers |
| `game/src/render-sky.js` | chase camera, sky, sun, clouds, ridges, sea, islands, runway, lighthouse, drop pad, rings |
| `game/src/render-plane.js` | detailed rear-view courier aircraft, prop blur, nav lights, smoke, vortices, shadow |
| `game/src/hud.js` | ALT/SPD/HDG, compass tape, attitude indicator, gauges, banner, warnings, title/landing/crash/win screens |
| `game/src/shots.js` | deterministic `?shot=` states |
| `game/src/main.js` | canvas fit, fixed-size loop, state machine, touch-and-go and crash handling |
| `sim-test.mjs` | Node simulation test for the pure flight/world helpers and mission progression |

## Verification

```sh
for f in game/src/*.js; do node --check "$f"; done
node sim-test.mjs
```

`sim-test.mjs` runs the flight envelope, fuel burn, landing grades, ring pass classification and the full ring → cargo → landing → grade progression without a browser.

## Licence

MIT — see [LICENSE](LICENSE).
