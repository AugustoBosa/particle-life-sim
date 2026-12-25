import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_AUTO, criarGuarda, estadoDenso, estimar, medirCapacidade, reduzido } from './capacidade.js';
import { createState, reduzir, step } from './physics.js';

// máquina de mentira: `k` ms com 10 mil partículas, crescendo como em capacidade.js
const maquina = (k) => async (n) => k * (n <= 10000 ? (n / 10000) ** 2 : n / 10000);

const relogio = () => { let t = 0; return () => (t += 50); };

test('máquina mais rápida recebe mais partículas, dentro dos limites', async () => {
  const cap = (k, ini = 10000, max = 1e6) => medirCapacidade(maquina(k), ini, max, relogio());
  const [lenta, media, rapida] = await Promise.all([cap(40), cap(4), cap(0.2)]);
  assert.ok(lenta < 10000 && media > 20000 && rapida > 400000, `${lenta} ${media} ${rapida}`);
  assert.equal(await cap(1e6), MIN_AUTO);
  assert.equal(await cap(0.0001), 1e6);
  assert.ok(await cap(1, 2000, 10000) <= 10000);
});

test('a quantidade estimada cabe no tempo do quadro', async () => {
  for (const k of [1, 5, 12, 60, 300]) assert.ok(await maquina(k)(estimar(10000, k, 1e6)) <= 11.01, `k=${k}`);
});

test('guarda: reage a lentidão contínua, ignora engasgos', () => {
  const g = criarGuarda();
  let n = 0;
  for (let i = 0; i < 600; i++) if (g(i % 10 === 0 ? 80 : 8)) n++;
  assert.equal(n, 0);
  for (let i = 0; i < 60; i++) if (g(25)) n++;
  assert.equal(n, 2);
});

test('reduzir mantém as partículas que ficam, e a física segue', () => {
  for (const dims of [2, 3]) {
    const s = createState(1000, 4, dims), pos = s.pos.slice(), p = { matrix: new Float32Array(16).fill(0.3), colors: 4, rMax: 0.1, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02, colisao: true };
    step(s, p);
    pos.set(s.pos);
    reduzir(s, reduzido(1000));
    assert.equal(s.count, 800);
    assert.deepEqual(s.pos, pos.slice(0, 800 * dims));
    step(s, p);
    assert.ok(s.pos.length === 800 * dims && s.pos.every((x) => x >= 0 && x <= 1));
  }
  assert.equal(reduzido(500), 500);
  assert.equal(reduzido(300, 300), 300);
});

test('estado denso: posições dentro do mundo', () => {
  for (const dims of [2, 3]) assert.ok(estadoDenso(3000, 6, dims, 0.05 * (dims - 1)).pos.every((x) => x >= 0 && x <= 1));
});
