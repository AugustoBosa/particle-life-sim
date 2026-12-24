// Simulação 2D leve em canvas 2D (física real de physics.js), para a tela inicial, o guia e as prévias de presets.
// O simulador principal usa render.js (Three.js); aqui é canvas 2D para poder ter várias na mesma página.
//   const sim = createSim(canvas, { count: 600, colors: 4, matrix, decorative: true });
//   sim.setMatrix(m); sim.setColors(n); sim.reset(); sim.params.paused = true; sim.dispose();
import { createState, randomMatrix, step } from './physics.js';
import { paleta, FUNDO } from './cores';
import { menosMovimento } from './movimento.js';

export function createSim(canvas, opts = {}) {
  // props ausentes chegam como undefined do React; não podem apagar o padrão
  const o = { count: 1500, colors: 6, dot: 1.6, trail: 0.25, alpha: 0.9 };
  for (const k in opts) if (opts[k] !== undefined) o[k] = opts[k];
  const params = {
    count: o.count, colors: o.colors, rMax: o.rMax ?? 0.06, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
    paused: false, matrix: o.matrix ?? randomMatrix(o.colors),
  };
  let state = createState(params.count, params.colors, 2);
  const ctx = canvas.getContext('2d');

  function fit() {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(r.width * d));
    canvas.height = Math.max(1, Math.round(r.height * d));
  }
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  fit();

  // fora da tela não calcula nem desenha
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(canvas);

  function draw() {
    const w = canvas.width, h = canvas.height, S = Math.max(w, h), ox = (w - S) / 2, oy = (h - S) / 2;
    const dot = o.dot * (devicePixelRatio || 1);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1 - o.trail;
    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = o.alpha;
    ctx.globalCompositeOperation = 'lighter';
    for (let c = 0; c < params.colors; c++) {
      ctx.fillStyle = paleta(params.colors)[c];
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

  // 60 passos/s, no máx. 2 por frame (igual ao simulador); reduced-motion: decorativas começam pausadas
  if (menosMovimento() && o.decorative) params.paused = true;
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0, raf = 0, drawn = null; // paleta do último desenho
  function frame(now) {
    acc = Math.min(acc + now - last, 2 * STEP);
    last = now;
    if (visible) {
      if (!params.paused) for (; acc >= STEP; acc -= STEP) step(state, params);
      const cores = paleta(params.colors);
      if (!params.paused || drawn !== cores) { draw(); drawn = cores; }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    params,
    reset() { state = createState(params.count, params.colors, 2); drawn = null; },
    setMatrix(m) { params.matrix = m; },
    randomize() { params.matrix = randomMatrix(params.colors); },
    setColors(n, m) { params.colors = n; params.matrix = m ?? randomMatrix(n); this.reset(); },
    setCount(n) { params.count = n; this.reset(); },
    stepOnce() { params.paused = true; step(state, params); draw(); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); },
  };
}
