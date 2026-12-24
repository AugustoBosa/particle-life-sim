// Modo Inspecionar: de onde vem a força sobre cada partícula. Funções puras, iguais para CPU e GPU.
// Todos os vetores estão na mesma unidade: mudança de velocidade por passo.
import { BETA, PUXAO, force, raioEfetivo } from './physics.js';

export const MAX_ALVOS = 300;

const minImg = (d) => d - Math.round(d);
const v3 = () => [0, 0, 0];
const soma = (a, b) => { for (let d = 0; d < 3; d++) a[d] += b[d]; };
export const modulo = (v) => Math.hypot(v[0], v[1], v[2]);

// captura do motor de CPU, no mesmo formato de gpu/sim.js › capturar (xyz sempre; z = 0 em 2D)
export function capturarCpu({ count, dims, pos, vel, color, contato }) {
  const c = { n: count, dims, cheia: false, pos: new Float32Array(count * 3), vel: new Float32Array(count * 3), contato: new Float32Array(count * 3), cor: color, id: null };
  for (let i = 0; i < count; i++) for (let d = 0; d < dims; d++) {
    c.pos[i * 3 + d] = pos[i * dims + d];
    c.vel[i * 3 + d] = vel[i * dims + d];
    if (contato) c.contato[i * 3 + d] = contato[i * dims + d];
  }
  return c;
}

// sel: { ids } ou { centro, raio }. Devolve null se há alvos ou vizinhas demais (vetores incompletos enganariam).
// Cada alvo: vizinhas [{ d: deslocamento até ela, f: força, cor }], somas por origem e a resultante de tudo.
// `contato` é o do último passo; as outras forças são as do instante capturado.
// ponytail: alvos × capturadas (≤ 300 × 16 mil); trocar por grid se a análise dominar o quadro.
export function analisar(c, sel, params) {
  const { dims } = c, rMax = raioEfetivo(params.rMax, params.count, dims);
  const k = rMax * params.forceFactor * params.dt;
  const atritoK = Math.pow(0.5, params.dt / params.frictionHalfLife) - 1;
  const ids = sel.ids && new Set(sel.ids), idDe = (i) => (c.id ? c.id[i] : i);
  if (c.cheia) return null;

  const quais = [];
  for (let i = 0; i < c.n; i++) {
    if (ids) { if (!ids.has(idDe(i))) continue; }
    else {
      let r2 = 0;
      for (let d = 0; d < dims; d++) r2 += minImg(c.pos[i * 3 + d] - sel.centro[d]) ** 2;
      if (r2 > sel.raio ** 2) continue;
    }
    quais.push(i);
    if (quais.length > MAX_ALVOS) return null;
  }

  const alvos = quais.map((i) => {
    const p = Array.from(c.pos.subarray(i * 3, i * 3 + 3)), vel = Array.from(c.vel.subarray(i * 3, i * 3 + 3));
    const a = {
      id: idDe(i), cor: c.cor[i], pos: p, vel, vizinhas: [],
      porCor: Array.from({ length: params.colors }, v3), perto: v3(), regras: v3(),
      atrito: vel.map((v) => v * atritoK), ponteiro: v3(), contato: Array.from(c.contato.subarray(i * 3, i * 3 + 3)), resultante: v3(),
    };
    for (let j = 0; j < c.n; j++) {
      const dx = minImg(c.pos[j * 3] - p[0]);
      if (dx >= rMax || dx <= -rMax) continue;
      const dy = minImg(c.pos[j * 3 + 1] - p[1]), dz = minImg(c.pos[j * 3 + 2] - p[2]);
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (r === 0 || r >= rMax) continue;
      const g = (force(r / rMax, params.matrix[a.cor * params.colors + c.cor[j]]) * k) / r;
      const f = [dx * g, dy * g, dz * g];
      a.vizinhas.push({ d: [dx, dy, dz], f, cor: c.cor[j], atrai: g > 0 });
      soma(a.porCor[c.cor[j]], f);
      soma(r / rMax < BETA ? a.perto : a.regras, f);
    }
    const ptr = params.pointer;
    if (ptr) {
      const d = [ptr.x - p[0], ptr.y - p[1], dims === 3 ? (ptr.z ?? 0) - p[2] : 0].map(minImg), r = modulo(d);
      if (r > 0 && r < ptr.raio) {
        const g = (ptr.sinal * params.forceFactor * params.dt * ptr.raio * PUXAO * (1 - r / ptr.raio)) / r;
        a.ponteiro = d.map((v) => v * g);
      }
    }
    for (const v of [a.perto, a.regras, a.atrito, a.ponteiro, a.contato]) soma(a.resultante, v);
    return a;
  });

  // centro (com a volta do toro) e média das resultantes, para a seta da área inteira
  const centro = v3(), media = v3();
  if (alvos.length) {
    const o = alvos[0].pos;
    for (const a of alvos) {
      soma(centro, a.pos.map((v, d) => minImg(v - o[d]) / alvos.length));
      soma(media, a.resultante.map((v) => v / alvos.length));
    }
    for (let d = 0; d < dims; d++) { centro[d] += o[d]; centro[d] -= Math.floor(centro[d]); }
  }
  return { alvos, centro, media, rMax, captura: c };
}
