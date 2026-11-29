// Mini-renderer 2D para os mock-ups: física real (src/physics.js) + canvas 2D.
// Uso:
//   const sim = createSim(canvas, { palette: ['#ff48b0', ...], count: 2500, colors: 6,
//     background: '#e6e6e1', blend: 'multiply', dot: 2.2, matrix: PRESETS.cobras(6) });
//   sim.setMatrix(m); sim.setColors(n); sim.reset(); sim.randomize(); sim.params.paused = true;
// O mundo [0,1]² cobre o canvas inteiro (lado = maior dimensão, centralizado) e se mexe no seu tamanho CSS.
import { createState, randomMatrix, step } from '../src/physics.js';
import { PRESETS } from '../src/presets.js';

export { PRESETS, randomMatrix };

export function createSim(canvas, opts = {}) {
  const o = { count: 2500, colors: 6, background: '#000', blend: 'source-over', dot: 2, trail: 0, ...opts };
  const params = {
    count: o.count, colors: o.colors, rMax: o.rMax ?? 0.06, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
    paused: false, matrix: o.matrix ?? randomMatrix(o.colors),
  };
  let state = createState(params.count, params.colors, 2);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fit() {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(r.width * d));
    canvas.height = Math.max(1, Math.round(r.height * d));
  }
  new ResizeObserver(fit).observe(canvas);
  fit();

  function draw() {
    const w = canvas.width, h = canvas.height, S = Math.max(w, h), ox = (w - S) / 2, oy = (h - S) / 2;
    const dot = o.dot * (devicePixelRatio || 1);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1 - o.trail;
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = o.alpha ?? 0.9;
    ctx.globalCompositeOperation = o.blend;
    for (let c = 0; c < params.colors; c++) {
      ctx.fillStyle = o.palette[c % o.palette.length];
      ctx.beginPath();
      for (let i = 0; i < state.count; i++) {
        if (state.color[i] !== c) continue;
        const x = ox + state.pos[i * 2] * S, y = oy + state.pos[i * 2 + 1] * S;
        ctx.moveTo(x + dot, y);
        ctx.arc(x, y, dot, 0, 6.2832);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // 60 passos/s, no máx. 2 por frame (igual ao app); reduced-motion: começa pausado
  if (reduced && o.decorative) params.paused = true;
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc = Math.min(acc + now - last, 2 * STEP);
    last = now;
    if (!params.paused) for (; acc >= STEP; acc -= STEP) step(state, params);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    params,
    reset() { state = createState(params.count, params.colors, 2); },
    setMatrix(m) { params.matrix = m; },
    randomize() { params.matrix = randomMatrix(params.colors); },
    setColors(n) { params.colors = n; params.matrix = randomMatrix(n); this.reset(); },
    setCount(n) { params.count = n; this.reset(); },
    stepOnce() { params.paused = true; step(state, params); },
  };
}
