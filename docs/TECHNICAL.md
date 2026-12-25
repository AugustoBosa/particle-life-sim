# Particle Life Sim: technical documentation
[![en](https://img.shields.io/badge/lang-en-red.svg)](TECHNICAL.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](TECHNICAL.pt-br.md)

[Back to README](../README.md)

**Simple rules. Living behavior.**

An artificial life simulator that runs in your browser. Particles of different colors attract or repel each other according to a table of rules. Nobody programs a "snake", a "cell" or an "orbit". Even so, those shapes appear on their own, from these local rules alone. This is **emergence**: complex, organized behavior arising from simple rules.

**▶ Open:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Try it in 30 seconds

1. Open the **Simulator** and flip through the **Behaviors**: 10 ready-made patterns, such as snakes, orbits, cells, crystals and caterpillars.
2. Click a wire in the **wiring diagram**: each wire is a rule ("A is drawn to B"). Green attracts, red repels. The pattern changes right away.
3. Drag the mouse over the particles: the left button pulls, the right button pushes.
4. **How it works** explains it step by step, with live mini-simulations.

Works on desktop and mobile, in Portuguese, English, Spanish, French, German and Italian.

## Features

- **Three screens:** Home (background simulation and editable rules), How it works (guide with mini-simulations, the force × distance animation, and blocks to pull, turn on collision and inspect forces) and Simulator (full screen with a panel).
- **2D and 3D:** in 3D, drag rotates the camera and Shift + drag pulls particles. On mobile, the Rotate/Push button switches the gesture.
- **Up to 1,000,000 particles** on the GPU. The "Use GPU" button in the simulator switches between the graphics card and the processor (limit of 10,000) without reloading the page. Everything works in both modes.
- **Editable rules:** through the wiring diagram or the force table (values from −1 to 1). Click adds 0.2, right click subtracts. On mobile, "Tap inverts" flips the sign.
- **Inspect forces:** select a particle or an area and see, on the map and in a magnifier, the force from each neighbor, the sums (by color, rules, repulsion, friction, mouse, collision) and the net force. Each layer turns on and off. The area can stay fixed on the map or follow the particles.
- **Collision (optional):** with the switch on, particles do not overlap.
- **Speed:** from 0.25x to 10x, in the simulator. It changes how many steps run per second, not the result. If the computer cannot reach the chosen speed, the counter shows the real one.
- **Automatic amount:** on opening, the simulator tests the device for under a second and picks how many particles to use (up to 100,000). If it gets heavy later, it continues with fewer. Moving the particles slider turns this off.
- **Pause** on Home and in the simulator.
- **Settings:** particles, colors (2 to 14), radius, friction, force, trail, collision and glow.
- **Sharing:** "Copy link" stores the rules and settings in the URL. "Save image" downloads a PNG.
- **Shortcuts:**
  - Space pauses, → steps once.
  - R resets, M randomizes the rules.
  - 1–9 and 0 apply the behaviors.
  - I toggles Inspect mode, Esc clears the selection.
- **Accessibility:**
  - Everything works with the keyboard alone: on the map, arrows move the crosshair, Enter pulls or selects, Shift+Enter pushes and Esc stops. In 3D, Shift+arrows rotate the camera and + − zoom.
  - Screen readers get a summary of the simulation and the result of each action.
  - A menu next to the language, on every screen, turns on color blind mode, more contrast and less motion. The last two follow the system until you choose.
  - Letter and number shortcuts can be turned off.

## How it works (technical)

### The physics

Each particle has a position, a velocity and a color. For each pair of particles closer than the radius `rMax`, the force depends on `r = distance / rMax` and on the rule `a = matrix[colorA][colorB]` (from −1 to 1):

```
r < β        →  r/β − 1                          (universal short-range repulsion, β = 0.3)
β ≤ r < 1    →  a · (1 − |2r − 1 − β| / (1 − β))  (attraction or repulsion from the rule)
r ≥ 1        →  0
```

Each step, `v = v · friction + F · rMax · force · dt`, then `p += v · dt`. Space is a torus: whatever leaves one side comes back on the other, and distances use the minimum image. The simulation runs 60 steps per second, the same on 60, 120 or 144 Hz screens.

**Automatic density.** Above 10,000 particles the effective radius shrinks to `rMax · (10000/n)^(1/dims)`. Each particle then keeps the same number of neighbors it had at 10,000. Without this, a million particles would collapse into one mass and stall. The result is more structures, each one smaller.

**Collision.** After moving, particles closer than the diameter (0.1 of the radius, smaller if they would not all fit) are pushed apart, half each, in 10 iterations per step. The velocity gets the same correction, and nothing moves more than 0.2 diameters per step, so patterns run slower. In Snakes, particles closer than 0.9 diameters to a neighbor drop from over 80% to under 5%.

**Inspect mode vectors.** All forces share one unit, the change in velocity per step, and a test checks that their sum equals what the step applies. Collision is the exception: its arrow shows the correction from the last step. On the GPU, only the targets (up to 300) and the particles within their reach are copied to the CPU.

### Two engines, one physics

| | GPU (default when WebGPU is available) | CPU (fallback) |
|---|---|---|
| Code | `src/gpu/sim.js` (WGSL) and `src/gpu/render.js` | `src/physics.js` and `src/render.js` (Three.js/WebGL) |
| Limit | 1,000,000 particles | 10,000 |
| Neighbors | Counting-sort grid, in 5 dispatches per step: clear → count (`atomicAdd` per cell) → sum (prefix sum) → scatter (reorders particles by cell) → force (half-radius cells) | Spatial grid with positions copied in cell order |
| Rendering | Instanced quads that read the storage buffer directly, with no copy back to the CPU | `THREE.Points` |

- The "Use GPU" button picks the engine. If the graphics card fails during use, the simulation continues on the CPU.
- Both engines give the same result: `src/gpu/checar.js` compares 3 GPU steps with the CPU (300 particles, 2D and 3D, with and without the pointer, with and without collision), with a difference below 1e-4.
- Drawing is the same in both engines:
  - 2D: orthographic camera, and only the visible torus copies are drawn, so the screen fills without stretching.
  - 3D: perspective camera, OrbitControls, a wireframe cube and depth fog.
  - The trail uses a texture that fades each frame.
  - Glow uses additive blending.

### Measured performance

Measured on an Intel Iris Xe (integrated GPU), in 2D, at 60 steps per second. Times come from GPU timestamps (`src/gpu/medir.js`).

| Particles | Cloud (FPS) | Snakes (FPS) |
|---|---|---|
| 10,000 | 60 | 60 |
| 50,000 | 60 | 35 |
| 100,000 | 60 | 21 |
| 250,000 | 36 | 8 |
| 500,000 | 19 | 4 |
| 1,000,000 | 10 | 2 |

The bottleneck is the physics. Patterns that pack particles together, such as Snakes, have many more neighbors per particle. Dedicated GPUs go further.

With collision, in Snakes: 60 FPS at 10,000 particles and 13 FPS at 100,000 (21 without collision). The physics costs about 1.8 times more.

### Why 14 colors

The engine can take more: from 8 to 14 colors the physics time does not change (8.9 ms per frame with 100,000 particles). The limit is telling the colors apart on screen. The yardstick is the most similar pair in the 8-color palette: for each count, `scripts/limite-cores.mjs` searches for the palette with the best "worst pair", without losing contrast against the background.

| Colors | Worst-pair quality | CIEDE2000 | CIEDE2000 with glow |
|---|---|---|---|
| 8 (original palette) | 100% | 22.4 | 20.2 |
| 10 | 120.5% | 27.0 | 24.4 |
| 12 | 108.2% | 24.3 | 21.8 |
| 13 | 106.2% | 23.8 | 21.7 |
| **14** | **103.3%** | 23.4 | 21.0 |
| 15 | 98.6% | 22.1 | 20.1 |
| 16 | 94.6% | 21.2 | 19.2 |

Quality is the worst of four measures: the two in the table and the same comparisons for small dots (Stone, Szafir and Setlur, 2014). With 15 colors, 7 long independent searches stopped at 98.6%. This is a search, not a mathematical proof. Up to 8 colors the palette is the original one; from 9 to 14, a separate palette (102.7%).

**Color blind mode** (in the Accessibility menu). Without it, the worst pair under deuteranopia keeps 5% of the separation it has in typical vision. The palettes for this mode were searched for typical vision, protanopia, deuteranopia and tritanopia at the same time (simulation from Machado et al., 2009). In the worst case they keep 102% with up to 6 colors, 86% with up to 8 and 58% with up to 14. Attraction becomes blue, repulsion becomes dashed orange, and the table shows + and −.

### Interface

- React 19 + TypeScript + Vite, with a hash router (`#/`, `#/guia`, `#/sim`).
- The **wiring diagram** is custom SVG: each color is a node, and each wire is a rule whose thickness follows its strength.
- **i18n** is custom: `tr('texto em pt', 'text in en')` in the code, plus catalogs `src/locales/{de,es,fr,it}.ts` keyed by the English sentence. A test fails if any translation is missing.
- The **share link** encodes count, colors, radius, friction, force, trail, glow, collision, speed and the matrix in the URL `#`. Values are validated and clamped, because the link can come from anyone.

### Structure

```
src/
├── screens/           Inicio, Guia, Simulador (Home, How it works, Simulator)
├── components/        Fiacao (wiring), QuadroForcas (force table), CarrosselPresets, ForcaDistancia, MiniSim, MiniLab, Inspecao, MenuAcesso and smaller parts
├── useSimulador.ts    GPU/CPU choice, fixed-step loop, pointer, panel actions
├── acesso.ts          more contrast and less motion (menu and system preference)
├── cores.ts           color palettes, including color blind mode
├── guardado.ts        preferences saved in the browser
├── capacidade.js      device test and automatic particle reduction
├── velocidade.js      pacing: steps per frame at each speed
├── physics.js         CPU physics (and the reference for the GPU)
├── render.js          WebGL renderer for the CPU engine
├── camera.js          camera shared by both renderers (2D/3D, screen → world)
├── gpu/               WebGPU physics and rendering; checar.js and medir.js are dev tools
├── vetores.js         forces on each particle, for Inspect mode
├── inspecao.ts        selection and vector drawing (map and magnifier)
├── sim2d.js           mini-simulations on Home and How it works
├── presets.js         the 10 behaviors
├── share.js           share link
└── i18n.ts, locales/  translations
```

### Tests

```bash
npm test   # node --test (physics, presets, behavior, link) + vitest (translations)
```

- **Physics:** force curve, attraction and repulsion, torus wrap, pointer, and comparison with brute force in 2D and 3D.
- **Behavior:** simulates each preset always with the same draws and checks the pattern's "signature": clustering, elongation, rotation, mixing and speed. A physics change that breaks "Snakes" fails the test.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Deploy

GitHub Pages, through GitHub Actions (`.github/workflows/deploy.yml`). Deploy is manual: after pushing, run `npm run deploy`, which runs `gh workflow run Deploy --ref main`.

## Status

Finished on December 25, 2026. No further work is planned.

Ideas for the future, not viable or not interesting for now: VR/WebXR, and a full performance table in 3D and on dedicated GPUs.
