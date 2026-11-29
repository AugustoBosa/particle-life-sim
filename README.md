# Particle Life Sim: artificial life simulator online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

*Particle life* simulator in the browser, in 2D and 3D. Particles of up to 8 colors attract or repel each other according to a rule matrix, and life-like patterns emerge.

> **Status:** redesigned in 2026-11: React + TypeScript, three screens, six languages. Visual details in [DESIGN.md](DESIGN.md).

**Open:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Screens

- **Home** (`#/`): live simulation in the background and the editable rule diagram.
- **How it works** (`#/guia`): what particle life and emergence are, with mini-simulations, wiring diagrams, mini rule tables and the force × distance animation. In "The rule table" block the table is clickable: click a cell (+0.2, right click −0.2) and watch the simulation change; **Restore** brings the original back.
- **Simulator** (`#/sim`): full-screen simulation and side panel. The panel hides to the right (button beside it); on mobile it is a bottom drawer.

Languages: Portuguese, English, Spanish, French, German and Italian (selector in the top bar; detects the browser's language).

## Using the simulator

- **Rules** (wiring): each color is a node; the wire from A to B says how A reacts to B. Green attracts, red repels, thicker = stronger.
  Click a wire: +0.2. Right click: −0.2. On mobile, turn on **"Tap decreases"** so a tap subtracts 0.2.
- **Force table**: the same rules as colors only; **Expand** shows the values and lets you type each one (−1 to 1).
- **Behaviors**: carousel with 8 ready-made patterns (clusters, snakes, orbits, chase, cells, spirals, crystals, cloud), each with a short description. Hover to see the wiring; click to apply. Arrow keys and Home/End move between cards. **Crystals** uses a seed: the preview is exactly what gets applied, and the shuffle button on its card draws another crystal.
- **Settings**: particles, colors (2–8), radius, friction (half-life), force, trail, glow.
- **Controls**: pause, step, reset, randomize rules, copy link (settings go in the URL; old `#c=…` links still open).
- **Shortcuts**: space pauses, → steps, R resets, M randomizes, 1–8 apply the behaviors.
- **2D / 3D**: selector in the top left corner of the simulator. In 3D, drag to rotate, scroll or pinch to zoom; **Camera** resets the view.
- Panel sections collapse; their state is saved.

## Run locally

```bash
npm install
npm run dev
npm test
```

## Deploy

Deploy is manual (decision, 2026-11-29): pushing to `main` does not trigger the workflow in this repo. After pushing, run:

```bash
npm run deploy
```

One-time GitHub setup (already done): Settings → Pages → Source = **GitHub Actions**.

## Documentation

- [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md): visual design and product (Portuguese).
- [docs/brainstorm.md](docs/brainstorm.md): spec, decisions, physics, current state, known issues and history (Portuguese).

Stack: Vite, React, TypeScript, Three.js. Physics in plain JS on the CPU, with a spatial grid.
