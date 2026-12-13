# Lantern Deep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ululnuta72/lantern-deep/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ululnuta72/lantern-deep/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Deep is a timed maze run through three flooded stone depths. Carry your lantern through corridors that only light up around you, gather 3 sun shards on each depth to unseal the EXIT gate, and escape before your clock embarrasses you. The map fills in as you walk; chalk the dead ends you swear you will not repeat, click any corridor to send a guide-light along the true path (+3s), sprint past the wisps — or pay +8s when one touches your lantern. Every run is timed and every move is counted, on screen, always.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network: plain static files.

- WASD / arrow keys: move (hold to flow through corridors)
- Shift: sprint (stamina-limited)
- Space: chalk-mark this corridor
- Click a corridor: guide-light shows the shortest way (+3 seconds)
- R: restart depth (+5s) · P: pause

## Layout

- `game/` — the playable static game (canvas, ES modules, synthesised audio)
- `main.ts` — hand-in program that copies `game/` and `screenshots/` and writes `dossier.json`
- `screenshots/` — browser renders from the game's `?shot=` scenes in `shots.json`

Licensed under the MIT License.

## Screenshots

![Lantern Deep — Cover](screenshots/1-cover.jpg)

![Lantern Deep — Deep](screenshots/2-deep.jpg)

![Lantern Deep — Gate](screenshots/3-gate.jpg)

![Lantern Deep — Win](screenshots/4-win.jpg)
