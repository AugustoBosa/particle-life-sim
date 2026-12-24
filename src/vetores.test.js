import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, step } from './physics.js';
import { MAX_ALVOS, analisar, capturarCpu, modulo } from './vetores.js';

const P = {
  matrix: new Float32Array([0.5, -0.3, 0.8, -1, 0.2, 0.6, 0.1, -0.7, 1]), colors: 3, count: 400,
  rMax: 0.1, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02, pointer: null,
};
const estado = (dims) => {
  const s = createState(400, 3, dims);
  for (let k = 0; k < s.vel.length; k++) s.vel[k] = (Math.random() - 0.5) * 0.01;
  s.pos.set(dims === 3 ? [0.001, 0.5, 0.5, 0.999, 0.5, 0.5] : [0.001, 0.5, 0.999, 0.5]); // par através da borda
  return s;
};
const ids = Array.from({ length: 200 }, (_, i) => i);

for (const dims of [2, 3]) for (const pointer of [null, { x: 0.02, y: 0.5, z: 0.5, sinal: -1, raio: 0.2 }]) {
  test(`vetores: a resultante é o Δv real do passo (${dims}D${pointer ? ', com ponteiro' : ''})`, () => {
    const s = estado(dims), p = { ...P, pointer };
    const { alvos } = analisar(capturarCpu(s), { ids }, p);
    const antes = s.vel.slice();
    step(s, p);
    assert.equal(alvos.length, 200);
    assert.ok(alvos[0].vizinhas.some((v) => Math.abs(v.d[0] + 0.002) < 1e-5), 'vizinha do outro lado da borda');
    for (const a of alvos) {
      const cores = [0, 0, 0];
      for (const c of a.porCor) c.forEach((v, d) => { cores[d] += v; });
      for (let d = 0; d < dims; d++) {
        assert.ok(Math.abs(a.resultante[d] - (s.vel[a.id * dims + d] - antes[a.id * dims + d])) < 1e-6);
        assert.ok(Math.abs(cores[d] - a.perto[d] - a.regras[d]) < 1e-9, 'soma por cor = perto + regras');
      }
    }
  });
}

test('vetores: contato é a correção que a colisão aplicou no passo', () => {
  const p = { ...P, forceFactor: 0, colisao: true };
  const s = { count: 2, dims: 2, pos: new Float32Array([0.5, 0.5, 0.504, 0.5]), vel: new Float32Array(4), color: new Uint8Array(2) };
  step(s, p);
  const [a, b] = analisar(capturarCpu(s), { ids: [0, 1] }, p).alvos;
  assert.ok(a.contato[0] < 0 && b.contato[0] > 0);
  assert.ok(Math.abs(a.contato[0] - s.vel[0]) < 1e-6);
});

test('vetores: área pega quem está dentro, inclusive pela borda, e recusa excesso', () => {
  const s = estado(2);
  const { alvos, centro } = analisar(capturarCpu(s), { centro: [0, 0.5, 0], raio: 0.005 }, P);
  assert.ok([0, 1].every((id) => alvos.some((a) => a.id === id)));
  assert.ok(centro[0] < 0.006 || centro[0] > 0.994, `centro ${centro[0]}`);
  assert.ok(MAX_ALVOS < 400);
  assert.equal(analisar(capturarCpu(s), { centro: [0.5, 0.5, 0], raio: 1 }, P), null);
  assert.equal(modulo([3, 4, 0]), 5);
});
