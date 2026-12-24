import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from './share.js';

const params = { colors: 2, rMax: 0.07, frictionHalfLife: 0.04, forceFactor: 12, count: 20000, trail: 0.35, velocidade: 2.5, glow: false, colisao: true, matrix: new Float32Array([0.5, -1, 0.25, 0.123]) };

test('share: ida e volta preserva os parâmetros (matriz com 2 casas)', () => {
  const out = decode('#' + encode(params));
  assert.equal(out.colors, 2);
  assert.equal(out.rMax, 0.07);
  assert.equal(out.forceFactor, 12);
  assert.deepEqual([out.count, out.trail, out.velocidade, out.glow, out.colisao], [20000, 0.35, 2.5, false, true]);
  assert.deepEqual(Array.from(out.matrix, (v) => Math.round(v * 100)), [50, -100, 25, 12]);
});

test('share: aceita o formato novo #/sim?… e o antigo #…', () => {
  assert.equal(decode('#/sim?' + encode(params)).forceFactor, 12);
  assert.equal(decode('#' + encode(params)).forceFactor, 12);
});

test('share: rejeita link inválido e limita valores fora da faixa', () => {
  assert.equal(decode(''), null);
  assert.equal(decode('#c=2&m=1_2_3'), null); // matriz com tamanho errado
  assert.equal(decode('#c=15&m=' + Array(225).fill(0).join('_')), null); // cores fora de 2–14
  assert.equal(decode('#c=14&m=' + Array(196).fill(-100).join('_')).colors, 14);
  assert.equal(decode('#c=2&m=0_x_0_0'), null);
  const out = decode('#c=2&r=5&m=500_0_0_0');
  assert.equal(out.rMax, 0.3);
  assert.equal(out.matrix[0], 1);
  const b = decode('#c=2&m=0_0_0_0&n=9e9&t=-3&v=99&g=talvez&x=2');
  assert.deepEqual([b.count, b.trail, b.velocidade, 'glow' in b, 'colisao' in b], [1000000, 0, 10, false, false]);
});

test('share: link antigo, sem as chaves novas, não mexe nos padrões', () => {
  assert.deepEqual(Object.keys(decode('#c=2&r=0.05&f=0.04&k=10&m=0_0_0_0')).sort(), ['colors', 'forceFactor', 'frictionHalfLife', 'matrix', 'rMax']);
});
