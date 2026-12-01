[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/dengzy1998/arcade-gravity-flip-20261202/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/dengzy1998/arcade-gravity-flip-20261202/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

# GRAVITY FLIP

A gravity-flip arcade runner built for the [make.fun best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000).

You are a little flip-ship sprinting along a neon rail. The rail is on the floor — and on the ceiling. **SPACE** (or click) flips gravity and throws you to the other surface. Thread spikes, mines and gate walls, grab orbs, and hold **SHIFT** to slow time: while time crawls, every orb is worth **×3** — but the slow meter drains fast, so spend it where the gold risk orbs hide.

- **Score** top-centre, **wave** top-left, **lives** (♥♥♥) and **multiplier** top-right, **slow meter** at the bottom.
- Waves get faster and denser; every 8 orbs without a hit raises your multiplier (up to ×4).
- Near misses pay +5. A hit costs a life, clears nearby hazards and grants brief invulnerability. Three hits and it is game over — final score on screen, **R** for an instant restart.
- Synthesized WebAudio blips only; no assets, no network, no build step.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` from any static server.

## Layout

- `game/` — the game itself (plain static files): `index.html` + `src/` modules
  - `config.js` tuning & palette · `random.js` seeded RNG · `input.js` keyboard/mouse
  - `audio.js` synth SFX · `patterns.js` spawn patterns · `world.js` scrolling world & collisions
  - `player.js` gravity-flip physics · `scoring.js` score/lives/multiplier/slow meter
  - `render.js` all canvas drawing & HUD · `main.js` loop & states · `shots.js` screenshot staging
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `screenshots/` — real renders of the game in a browser (cover first)

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=01wh7qnm&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
