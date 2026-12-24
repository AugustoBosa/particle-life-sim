import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from './presets.js';
import { createState, diametro, step } from './physics.js';

const BASE = { frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02 };
const semente = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const dist = (s, i, j) => {
  let r = 0;
  for (let d = 0; d < s.dims; d++) {
    const v = s.pos[i * s.dims + d] - s.pos[j * s.dims + d];
    r += (v - Math.round(v)) ** 2;
  }
  return Math.sqrt(r);
};

// fração de partículas a menos de 0,9 diâmetro da vizinha mais próxima
function sobrepostas(nome, dims, count, rMax, colisao, passos) {
  const original = Math.random;
  Math.random = semente(7);
  let s;
  try { s = createState(count, 6, dims); } finally { Math.random = original; }
  const p = { ...BASE, rMax, colors: 6, matrix: PRESETS[nome](6), colisao };
  for (let k = 0; k < passos; k++) step(s, p);
  const lim = 0.9 * diametro(rMax, count, dims);
  let n = 0;
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) if (j !== i && dist(s, i, j) < lim) { n++; break; }
  assert.ok(s.pos.every((v) => v >= 0 && v < 1) && s.vel.every(Number.isFinite), 'estado válido');
  return n / count;
}

for (const dims of [2, 3]) {
  test(`colisão: duas sobrepostas na borda se separam (${dims}D)`, () => {
    const s = { count: 2, dims, pos: new Float32Array(2 * dims).fill(0.5), vel: new Float32Array(2 * dims), color: new Uint8Array(2) };
    s.pos[0] = 0.9995; s.pos[dims] = 0.0005;
    // força zero: só a colisão age
    const p = { ...BASE, forceFactor: 0, rMax: 0.1, colors: 1, matrix: new Float32Array([0]), colisao: true };
    for (let k = 0; k < 20; k++) step(s, p);
    assert.ok(dist(s, 0, 1) >= diametro(0.1, 2, dims), `distância ${dist(s, 0, 1)}`);
    assert.ok(s.pos[0] > 0.5 && s.pos[dims] < 0.5, 'cada uma foi para o seu lado');
  });
}

for (const [nome, dims, count, rMax] of [['cobras', 2, 4000, 0.05], ['caca', 2, 4000, 0.05], ['aglomerados', 2, 4000, 0.05], ['cobras', 3, 3000, 0.1], ['caca', 3, 3000, 0.1], ['aglomerados', 3, 3000, 0.1]]) {
  test(`colisão: ${nome} ${dims}D com menos de 5% sobrepostas`, () => {
    const f = sobrepostas(nome, dims, count, rMax, true, 200);
    assert.ok(f < 0.05, `${(f * 100).toFixed(1)}% sobrepostas`);
  });
}

test('colisão: sem ela, cobras se sobrepõe (o teste acima mede algo)', () => {
  assert.ok(sobrepostas('cobras', 2, 1500, 0.08, false, 200) > 0.3);
});

test('colisão: 10 mil com raio 0,3 cabem na tela', () => {
  assert.ok(10000 * Math.PI * diametro(0.3, 10000, 2) ** 2 / 4 < 0.45);
  assert.ok(10000 * Math.PI * diametro(0.3, 10000, 3) ** 3 / 6 < 0.3);
});
