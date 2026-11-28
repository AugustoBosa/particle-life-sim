# Particle Life Sim: artificial life simulator online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

*Particle life* simulator in the browser, in 2D and 3D. Particles of up to 8 colors attract or repel each other according to a rule matrix, and life-like patterns emerge.

> **Status:** on hold. Open items are in [docs/brainstorm.md › Em aberto](docs/brainstorm.md#em-aberto-para-retomar) (Portuguese).

**Open:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## How to use

- **Matrix** (top left; bottom on mobile): row = color that reacts, column = color that influences. Green attracts, red repels.
  - Click: +0.2. Right click: −0.2.
  - On mobile, turn on **"toque diminui"** (tap decreases) in the panel so a tap subtracts 0.2.
- **"Particle Life" panel** (top right; starts closed on mobile):

| Control | What it does |
|---|---|
| partículas (particles) | amount (restarts the simulation) |
| cores (colors) | 2 to 8 (restarts and draws a new matrix) |
| raio (radius) | interaction range |
| atrito (meia-vida) (friction, half-life) | how long particles take to lose half their speed |
| força (force) | strength of the forces |
| rastro (trail) | 0 = no tail; up to 0.9 = long tail |
| brilho (glow) | overlaps get brighter |
| toque diminui (tap decreases) | tapping/clicking the matrix subtracts instead of adding |
| pausar / passo (pause / step) | freeze / advance one step |
| resetar (reset) | new positions, same matrix |
| randomizar matriz (randomize matrix) | draws another matrix |
| preset | clusters, snakes or orbits |
| copiar link (copy link) | stores the settings in the URL and copies it; whoever opens it sees the same pattern |

- **3D:** "3D →" link in the bottom right corner. Drag to rotate, scroll or pinch to zoom.

## Run locally

```bash
npm install
npm run dev
npm test
```

## Deploy

Pushing to `main` should run `.github/workflows/deploy.yml`, but in this repo the push is not triggering the workflow (unknown cause, see [docs/brainstorm.md](docs/brainstorm.md)). After pushing, deploy by hand:

```bash
npm run deploy
```

One-time GitHub setup (already done): Settings → Pages → Source = **GitHub Actions**.

## Documentation (Portuguese)

- [docs/brainstorm.md](docs/brainstorm.md): spec, decisions, physics, current state, known issues and history.
- [docs/superpowers/plans/](docs/superpowers/plans/): implementation plans for 2D and 3D.
