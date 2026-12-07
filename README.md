[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/airdropmenn-max/pitch-legends-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/airdropmenn-max/pitch-legends-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Pitch Legends

A complete 2D top-down 5-a-side football game, built for the
[make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).
Two original clubs — the crimson **Comets** and the blue **Falcons** — play a
two-minute match on the Legends Ground: a marked pitch, two goals, a
scoreboard and a clock, and a match that ends at full time.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network request, no library: plain canvas and WebAudio, all offline.

## How to play

- **WASD / arrow keys** — move (you control the nearest Comet to the ball)
- **X** — pass to the best open teammate
- **Space / Z** — shoot at the far goal (shots rise; too much loft sails over the bar)
- **Shift** — sprint (drains stamina; exhausted players slow down)
- **P** — pause · **M** — mute · **Enter** — kick off / play again · **click** — kick off

Teammates spread out and make runs, opponents press the carrier and mark
zones, keepers hold their line and dive at shots. When the ball goes out, the
ball boy sprints on, picks it up and throws it back in. Goals bring confetti,
a crowd wave and a cheer.

## Layout

- `game/` — the playable game (static files only)
  - `game/index.html`, `game/src/config.js` (tuning), `random.js` (seeded RNG),
    `input.js` (keyboard), `physics.js` (ball and players), `ai.js` (teammates,
    pressing, keepers, autopilot), `world.js` (match rules), `render.js`
    (everything on screen), `audio.js` (synthesised sounds), `shots.js`
    (screenshot scenes), `main.js` (loop)
- `screenshots/` — 4 renders of the game's own code
- `main.ts` — the entry program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `serve.ts` — a tiny static server for local play

Screenshot scenes are deterministic: `?shot=start|play|goal|end&seed=1`.

## License

MIT — see [LICENSE](LICENSE).
