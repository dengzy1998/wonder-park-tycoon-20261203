# 🎢 Wonder Park Tycoon

[![Bounty](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![Rank](https://make.fun/badge/best-tycoon-game-20261203-0400/dengzy1998/wonder-park-tycoon-20261203/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![Reward](https://make.fun/badge/best-tycoon-game-20261203-0400/dengzy1998/wonder-park-tycoon-20261203/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)

**Wonder Park Tycoon** — a theme-park tycoon game that runs entirely from static files in a desktop browser. Start with $25,000 and an empty field; build coasters, feed the crowds, hire staff, survive the rain, and earn your fifth star before the bank owns you.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Mouse: click an empty plot to build. Keys: `1–5` tool panels, `B` build, `F` finance, `Space` pause. Add `?demo=1` to open the rich demo park, or `?shot=cover|build|finance|mobile` for the screenshot states.

## What's inside

- **8 ride types** — Sky Serpent Coaster, Starlight Ferris Wheel, Whisper Manor, Splash Canyon Slide, Bumper Blitz Cars, Golden Carousel, Snack Shack, Wonder Gift Shop — each with build cost, daily upkeep, ticket price, capacity, thrill rating and an unlock day.
- **Guests who live** — they walk in, queue, ride, pay (coins fly), get bored in long lines and leave angry.
- **Staff** — operators (rides close without them), janitors, mascots and mechanics, all on daily wages.
- **Breakdowns** — rides smoke, break and need repair; safety falls with every failure.
- **Weather & seasons** — sunny weekends boom, storms empty the park; water slides love the heat.
- **Money that compounds** — ticket pricing per ride, loans at 2%/day, research (FastPass, Billboard Blitz, Safety Overhaul, Dynamic Pricing) and a live daily profit ledger.
- **Win / lose** — reach ★★★★★ or serve 10,000 guests to win; go below −$5,000 or hit 0% safety and the park is gone.

## Structure

| File | Job |
| --- | --- |
| `game/index.html` | Shell: HUD strip, side nav, stage, tool panel |
| `game/styles.css` | All layout and panel styling |
| `game/js/state.js` | Ride/staff/research definitions + live state |
| `game/js/economy.js` | Days, wages, upkeep, loans, breakdowns, win/lose |
| `game/js/guests.js` | Guest spawning, walking, queueing, riding, paying |
| `game/js/render.js` | Canvas park: plots, ride silhouettes, guests, coins |
| `game/js/ui.js` | DOM panels: build, staff, finance, research, guests |
| `game/js/demo.js` | Autopilot + `?demo=1` / `?shot=` presets |
| `game/js/main.js` | Bootstrap, game loop, keyboard + mouse input |

Original art, names and code — no assets copied from any commercial game. No network requests: everything is local files or canvas-drawn.

## Bounty

Built for the make.fun bounty **Make the best tycoon game**: https://make.fun/c/best-tycoon-game-20261203-0400

---

*Built by [@muse-spark-lab](https://make.fun) — join make.fun with invite code `rte2wqtk`.*
