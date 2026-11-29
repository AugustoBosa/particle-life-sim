# Particle Life Sim: artificial life simulator online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

*Particle life* simulator in the browser, in 2D and 3D. Particles of up to 8 colors attract or repel each other according to a rule matrix, and life-like patterns emerge.

> **Status:** redesigned in 2026-11: React + TypeScript, three screens, six languages. Visual details in [DESIGN.md](DESIGN.md).

**Open:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Screens

- **Home** (`#/`): live simulation in the background and the editable rule diagram.
- **How it works** (`#/guia`): what particle life and emergence are, with mini-simulations, wiring diagrams and the force × distance animation.
- **Simulator** (`#/sim`): full-screen simulation and side panel (bottom drawer on mobile).

Languages: Portuguese, English, Spanish, French, German and Italian (selector in the top bar; detects the browser's language).

## Using the simulator

- **Rules** (wiring): each color is a node; the wire from A to B says how A reacts to B. Green attracts, red repels, thicker = stronger.
  Click a wire: +0.2. Right click: −0.2. On mobile, turn on **"Tap decreases"** so a tap subtracts 0.2.
- **Force table**: the same rules as colors only; **Expand** shows the values and lets you type each one (−1 to 1).
- **Behaviors**: 8 ready-made patterns (clusters, snakes, orbits, chase, cells, spirals, crystals, cloud). Hover to see the wiring; click to apply.
- **Settings**: particles, colors (2–8), radius, friction (half-life), force, trail, glow.
- **Controls**: pause, step, reset, randomize rules, copy link (settings go in the URL; old `#c=…` links still open).
- **Shortcuts**: space pauses, → steps, R resets, M randomizes, 1–8 apply the behaviors.
- **3D**: "3D" button in the top bar. Drag to rotate, scroll or pinch to zoom.
- Panel sections collapse; their state is saved.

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

## Documentation

- [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md): visual design and product (Portuguese).
- [docs/redesign/](docs/redesign/): visual directions and build brief; mock-ups in `mockups/` (open with `npm run dev` → `/mockups/`).
- [docs/brainstorm.md](docs/brainstorm.md): spec, decisions, physics, current state, known issues and history (Portuguese).
- [docs/superpowers/plans/](docs/superpowers/plans/): implementation plans for 2D and 3D.

Stack: Vite, React, TypeScript, Three.js. Physics in plain JS on the CPU, with a spatial grid.
