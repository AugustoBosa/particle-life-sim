// Simulação 2D leve em canvas 2D (física real de physics.js), para a tela inicial, o guia e as prévias de presets.
// O simulador principal usa render.js (Three.js); aqui é canvas 2D para poder ter várias na mesma página.
//   const sim = createSim(canvas, { count: 600, colors: 4, matrix, decorative: true });
//   sim.setMatrix(m); sim.setColors(n); sim.reset(); sim.params.paused = true; sim.dispose();
import { createState, diametro, randomMatrix, reduzir, step } from './physics.js';
import { criarGuarda, reduzido } from './capacidade.js';
import { capturarCpu } from './vetores.js';
import { criarRitmo } from './velocidade.js';
import { paleta, FUNDO, ATRAI, REPELE } from './cores';
import { menosMovimento } from './movimento.js';

// tempo gasto por todas as simulações da página no último quadro (todas recebem o mesmo `now`)
let quadroAtual = 0, soma = 0, gasto = 0;
function somar(now, ms) {
  if (now !== quadroAtual) { gasto = soma; soma = 0; quadroAtual = now; }
  soma += ms;
}

export function createSim(canvas, opts = {}) {
  // props ausentes chegam como undefined do React; não podem apagar o padrão
  const o = { count: 1500, colors: 6, dot: 1.6, trail: 0.25, alpha: 0.9 };
  for (const k in opts) if (opts[k] !== undefined) o[k] = opts[k];
  const params = {
    count: o.count, colors: o.colors, rMax: o.rMax ?? 0.06, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
    paused: false, velocidade: 1, fracao: 1, passos: 0, fixo: false, colisao: false, pointer: null, matrix: o.matrix ?? randomMatrix(o.colors),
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
    const atraso = params.dt * (1 - params.fracao); // câmera lenta: posição entre dois passos
    const dot = o.tamanhoReal ? (diametro(params.rMax, params.count, 2) * S) / 2 : o.dot * (devicePixelRatio || 1);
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
        const x = ox + (state.pos[i * 2] - state.vel[i * 2] * atraso) * S, y = oy + (state.pos[i * 2 + 1] - state.vel[i * 2 + 1] * atraso) * S;
        ctx.moveTo(x + dot, y);
        ctx.arc(x, y, dot, 0, 6.2832);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const ptr = params.pointer;
    if (ptr) {
      ctx.strokeStyle = ptr.sinal > 0 ? ATRAI : REPELE;
      ctx.lineWidth = devicePixelRatio || 1;
      ctx.beginPath();
      ctx.arc(ox + ptr.x * S, oy + ptr.y * S, ptr.raio * S, 0, 6.2832);
      ctx.stroke();
    }
  }

  // posição na tela em pixels CSS a partir do canto do canvas; mesma interface de camera.js para o modo Inspecionar.
  // O quadrado do mundo cobre o canvas: a sobra do lado menor fica cortada.
  const tela = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, S = Math.max(w, h);
    return { w, h, S, ox: (w - S) / 2, oy: (h - S) / 2 };
  };
  const cam = {
    tiles: () => [[0, 0]],
    paraTela(p) { const { S, ox, oy } = tela(); return [ox + p[0] * S, oy + p[1] * S]; },
    paraMundo(x, y) { const { S, ox, oy } = tela(); return { x: (x - ox) / S, y: (y - oy) / S }; },
    eixos: () => [[1, 0, 0], [0, -1, 0]], // y cresce para baixo no canvas 2D
    escala: () => tela().S,
    escolher(x, y, pos, passo) {
      const m = cam.paraMundo(x, y);
      let melhor = -1, menor = Infinity;
      for (let i = 0; i * passo < pos.length; i++) {
        const d = (pos[i * passo] - m.x) ** 2 + (pos[i * passo + 1] - m.y) ** 2;
        if (d < menor) { menor = d; melhor = i; }
      }
      return melhor;
    },
    travar() {},
    aproximar() {},
  };

  // mesmo ritmo do simulador (velocidade.js); reduced-motion: decorativas começam pausadas
  if (menosMovimento() && o.decorative) params.paused = true;
  const ritmo = criarRitmo(), pesou = criarGuarda();
  let last = performance.now(), raf = 0, drawn = null; // paleta do último desenho
  function frame(now) {
    const ms = now - last;
    last = now;
    if (visible) {
      const t0 = performance.now();
      const { passos, fracao } = ritmo.quadro(ms, params.velocidade, params.paused);
      params.fracao = fracao;
      for (let k = 0; k < passos; k++) step(state, params);
      params.passos += passos;
      if (!params.paused) ritmo.feito(passos, params.velocidade);
      const cores = paleta(params.colors);
      if (!params.paused || drawn !== cores) { draw(); drawn = cores; }
      sim.aoQuadro?.();
      if (passos) {
        somar(now, (performance.now() - t0) / passos);
        // aparelho lento ou partículas amontoadas: segue com menos (`fixo`: há uma partícula escolhida na tela)
        if (pesou(gasto) && !params.fixo) reduzir(state, params.count = reduzido(params.count, 300));
      }
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  const sim = {
    params,
    cam,
    aoQuadro: /** @type {null | (() => void)} */ (null), // chamado depois de cada quadro visível
    estado: () => state,
    capturar: async () => capturarCpu(state),
    posicoes: async () => ({ pos: state.pos, passo: 2 }),
    interagir(p) { params.pointer = p; drawn = null; },
    // uma partícula sorteada, longe das bordas do canvas
    sortear() {
      const { w, h } = tela();
      let i = 0;
      for (let k = 0; k < 200; k++) {
        i = Math.floor(Math.random() * state.count);
        const [x, y] = cam.paraTela(state.pos.subarray(i * 2, i * 2 + 2));
        if (Math.abs(x / w - 0.5) < 0.3 && Math.abs(y / h - 0.5) < 0.3) break;
      }
      return i;
    },
    reset() { state = createState(params.count, params.colors, 2); drawn = null; },
    setMatrix(m) { params.matrix = m; },
    randomize() { params.matrix = randomMatrix(params.colors); },
    setColors(n, m) { params.colors = n; params.matrix = m ?? randomMatrix(n); this.reset(); },
    setCount(n) { params.count = n; this.reset(); },
    stepOnce() { params.paused = true; step(state, params); draw(); },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); },
  };
  return sim;
}
