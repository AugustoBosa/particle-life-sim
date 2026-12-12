import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from './presets.js';
import { createState, step } from './physics.js';

// parâmetros da simulação 2D real (src/sim2d.js)
const N = 6, COUNT = 600, STEPS = 600;
const SIM = { rMax: 0.06, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02 };
const LINK = SIM.rMax / 2; // raio de "mesmo grupo"
const MIN_GROUP = 6;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

// PRNG determinístico (mulberry32); substitui Math.random só durante a execução
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function withSeed(seed, f) {
  const original = Math.random;
  Math.random = mulberry32(seed);
  try { return f(); } finally { Math.random = original; }
}

function run(name, seed) {
  return withSeed(seed, () => {
    const matrix = PRESETS[name](N);
    const state = createState(COUNT, N, 2);
    const params = { ...SIM, count: COUNT, colors: N, matrix, paused: false };
    for (let k = 0; k < STEPS; k++) step(state, params);
    return { state, matrix };
  });
}

const minImg = (d) => d - Math.round(d);

// (a) fração de partículas cujo vizinho mais próximo (com wrap) tem a mesma cor
function sameColorNeighborFrac({ count, pos, color }) {
  let same = 0;
  for (let i = 0; i < count; i++) {
    let best = Infinity, bj = -1;
    for (let j = 0; j < count; j++) {
      if (j === i) continue;
      const dx = minImg(pos[2 * j] - pos[2 * i]), dy = minImg(pos[2 * j + 1] - pos[2 * i + 1]);
      const r2 = dx * dx + dy * dy;
      if (r2 < best) { best = r2; bj = j; }
    }
    if (color[bj] === color[i]) same++;
  }
  return same / count;
}

// componentes por proximidade (BFS com wrap); posições "desembrulhadas" para o grupo não ser cortado na borda
function groups({ count, pos }) {
  const link2 = LINK * LINK;
  const comp = new Int32Array(count).fill(-1);
  const U = new Float64Array(count * 2);
  const out = [];
  for (let s = 0; s < count; s++) {
    if (comp[s] !== -1) continue;
    const id = out.length, members = [s];
    comp[s] = id; U[2 * s] = pos[2 * s]; U[2 * s + 1] = pos[2 * s + 1];
    for (let q = 0; q < members.length; q++) {
      const i = members[q];
      for (let j = 0; j < count; j++) {
        if (comp[j] !== -1) continue;
        const dx = minImg(pos[2 * j] - pos[2 * i]), dy = minImg(pos[2 * j + 1] - pos[2 * i + 1]);
        if (dx * dx + dy * dy < link2) {
          comp[j] = id;
          U[2 * j] = U[2 * i] + dx; U[2 * j + 1] = U[2 * i + 1] + dy;
          members.push(j);
        }
      }
    }
    if (members.length >= MIN_GROUP) out.push(members);
  }
  return { list: out, U };
}

// (b) alongamento: razão de autovalores da covariância 2x2 de cada grupo
function elongation(ids, U) {
  const n = ids.length;
  let mx = 0, my = 0;
  for (const i of ids) { mx += U[2 * i]; my += U[2 * i + 1]; }
  mx /= n; my /= n;
  let a = 0, b = 0, c = 0;
  for (const i of ids) {
    const x = U[2 * i] - mx, y = U[2 * i + 1] - my;
    a += x * x; b += x * y; c += y * y;
  }
  a /= n; b /= n; c /= n;
  const tr = (a + c) / 2, det = Math.sqrt(((a - c) / 2) ** 2 + b * b);
  return (tr + det) / Math.max(tr - det, 1e-12);
}

// (c) rotação: média do momento angular normalizado cruz(r, v)/(|r||v|) em valor absoluto
function spin(ids, U, vel) {
  const n = ids.length;
  let cx = 0, cy = 0;
  for (const i of ids) { cx += U[2 * i]; cy += U[2 * i + 1]; }
  cx /= n; cy /= n;
  let sum = 0, cnt = 0;
  for (const i of ids) {
    const rx = U[2 * i] - cx, ry = U[2 * i + 1] - cy;
    const vx = vel[2 * i], vy = vel[2 * i + 1];
    const r = Math.hypot(rx, ry), v = Math.hypot(vx, vy);
    if (r < 1e-9 || v < 1e-9) continue;
    sum += (rx * vy - ry * vx) / (r * v); cnt++;
  }
  return cnt ? sum / cnt : 0;
}

function measure(name, seed) {
  const { state, matrix } = run(name, seed);
  const { list, U } = groups(state);
  const inBig = list.reduce((s, g) => s + g.length, 0);
  const w = list.map((g) => g.length);
  const wavg = (vals) => vals.reduce((s, v, k) => s + v * w[k], 0) / inBig;
  const elong = list.length ? wavg(list.map((g) => elongation(g, U))) : NaN;
  const rot = list.length ? wavg(list.map((g) => Math.abs(spin(g, U, state.vel)))) : NaN;
  const mixed = list.length
    ? list.filter((g) => new Set(g.map((i) => state.color[i])).size >= 2).length / list.length
    : NaN;
  let speed = 0;
  for (let i = 0; i < COUNT; i++) speed += Math.hypot(state.vel[2 * i], state.vel[2 * i + 1]);
  return {
    same: sameColorNeighborFrac(state),
    elong,
    nBig: list.length,
    bigPart: inBig / COUNT,
    rot,
    mixed,
    speed: speed / COUNT,
    matrix,
  };
}

const cache = new Map();
function measures(name) {
  if (!cache.has(name)) {
    const runs = SEEDS.map((s) => measure(name, s));
    cache.set(name, runs);
  }
  return cache.get(name);
}

// média ignorando NaN (grupos inexistentes numa semente)
function mean(runs, key) {
  const v = runs.map((r) => r[key]).filter((x) => Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
}

const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '   —');

test('tabela de medidas por preset (médias sobre as sementes)', () => {
  const rows = [
    ['preset', 'mesma cor', 'alongam.', 'grupos', 'part.grp', 'rotação', 'mistura', 'veloc.'],
  ];
  for (const name of Object.keys(PRESETS)) {
    const r = measures(name);
    rows.push([
      name,
      fmt(mean(r, 'same')),
      fmt(mean(r, 'elong'), 2),
      fmt(mean(r, 'nBig'), 1),
      fmt(mean(r, 'bigPart'), 2),
      fmt(mean(r, 'rot')),
      fmt(mean(r, 'mixed'), 2),
      fmt(mean(r, 'speed'), 4),
    ]);
  }
  console.log(`\nsementes ${SEEDS.join(',')} | N=${N} | partículas=${COUNT} | passos=${STEPS}`);
  for (const row of rows) console.log(row.map((c, k) => String(c).padEnd(k === 0 ? 11 : 10)).join(' '));
  assert.ok(rows.length === Object.keys(PRESETS).length + 1);
});

// assinaturas: médias sobre as sementes; limiares com margem em relação ao medido (ver tabela)
test('aglomerados: vizinho mais próximo é da mesma cor', () => {
  assert.ok(mean(measures('aglomerados'), 'same') >= 0.7);
});

test('cobras: grupos mais alongados que espirais e órbitas', () => {
  const c = mean(measures('cobras'), 'elong');
  assert.ok(c >= 1.8 * mean(measures('espirais'), 'elong'), `cobras ${c}`);
  assert.ok(c >= 1.8 * mean(measures('orbitas'), 'elong'), `cobras ${c}`);
});

test('espirais: rotação bem acima de aglomerados e cobras', () => {
  const e = mean(measures('espirais'), 'rot');
  assert.ok(e >= 1.8 * mean(measures('aglomerados'), 'rot'), `espirais ${e}`);
  assert.ok(e >= 1.8 * mean(measures('cobras'), 'rot'), `espirais ${e}`);
});

test('celulas: grupos com ≥2 cores misturadas', () => {
  assert.ok(mean(measures('celulas'), 'mixed') >= 0.6);
});

test('caça: partículas bem mais rápidas que em aglomerados', () => {
  const c = mean(measures('caca'), 'speed'), a = mean(measures('aglomerados'), 'speed');
  assert.ok(c >= 5 * a, `caca ${c} aglomerados ${a}`);
});

test('nuvem: quase sem grupos grandes', () => {
  assert.ok(mean(measures('nuvem'), 'bigPart') <= 0.15);
});

test('órbitas: rotação acima de aglomerados e cobras', () => {
  const o = mean(measures('orbitas'), 'rot');
  assert.ok(o >= 1.5 * mean(measures('aglomerados'), 'rot'), `orbitas ${o}`);
  assert.ok(o >= 1.4 * mean(measures('cobras'), 'rot'), `orbitas ${o}`);
});

test('nuvem: vizinho mais próximo ~1/6 (sem segregação por cor)', () => {
  assert.ok(Math.abs(mean(measures('nuvem'), 'same') - 1 / 6) < 0.05);
});

test('cristais: quase parados e com cores misturadas', () => {
  const s = mean(measures('cristais'), 'speed');
  assert.ok(s <= 0.15 * mean(measures('cobras'), 'speed'), `cristais ${s}`);
  assert.ok(mean(measures('cristais'), 'mixed') >= 0.9);
});

test('cadeias: fios alongados, lentos e de cores alternadas', () => {
  const c = measures('cadeias');
  assert.ok(mean(c, 'elong') >= 1.8 * mean(measures('orbitas'), 'elong'), `cadeias ${mean(c, 'elong')}`);
  assert.ok(mean(c, 'speed') <= 0.25 * mean(measures('cobras'), 'speed'), `cadeias ${mean(c, 'speed')}`);
  assert.ok(mean(c, 'same') <= 0.5, `cadeias ${mean(c, 'same')}`);
});

test('lagartas: mais alongadas que cobras, paradas e com segmentos de uma cor', () => {
  const l = measures('lagartas');
  assert.ok(mean(l, 'elong') >= 1.5 * mean(measures('cobras'), 'elong'), `lagartas ${mean(l, 'elong')}`);
  assert.ok(mean(l, 'speed') <= 0.25 * mean(measures('cobras'), 'speed'), `lagartas ${mean(l, 'speed')}`);
  assert.ok(mean(l, 'same') >= 0.7, `lagartas ${mean(l, 'same')}`);
});

test('nenhuma dupla de presets gera matriz idêntica para n=6', () => {
  const mats = Object.keys(PRESETS).map((name) => [name, withSeed(7, () => PRESETS[name](N))]);
  for (let a = 0; a < mats.length; a++) {
    for (let b = a + 1; b < mats.length; b++) {
      assert.notDeepEqual(Array.from(mats[a][1]), Array.from(mats[b][1]), `${mats[a][0]} = ${mats[b][0]}`);
    }
  }
});
