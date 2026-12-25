import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from './presets.js';
import { MAX_CORES } from './physics.js';

test('todo preset gera matriz n×n dentro de [-1, 1] para 2 a 14 cores', () => {
  for (const [name, f] of Object.entries(PRESETS)) {
    for (let n = 2; n <= MAX_CORES; n++) {
      const m = f(n);
      assert.equal(m.length, n * n, name);
      assert.ok(m.every((v) => v >= -1 && v <= 1), name);
    }
  }
});

test('cristais é simétrico', () => {
  const m = PRESETS.cristais(5);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) assert.equal(m[i * 5 + j], m[j * 5 + i]);
});

test('cristais: cada sorteio dá outro cristal, sempre simétrico', () => {
  const n = 5, a = PRESETS.cristais(n), b = PRESETS.cristais(n);
  assert.notDeepEqual(a, b);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) assert.equal(a[i * n + j], a[j * n + i]);
});
