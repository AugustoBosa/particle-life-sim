export const BETA = 0.3;
// limite medido em scripts/limite-cores.mjs; na GPU a cor ocupa 4 bits e a matriz, 16×16
export const MAX_CORES = 14;
// força do ponteiro (mouse/toque) relativa à força entre partículas; ajustada a olho
export const PUXAO = 4;

export function force(r, a) {
  if (r < BETA) return r / BETA - 1;
  if (r < 1) return a * (1 - Math.abs(2 * r - 1 - BETA) / (1 - BETA));
  return 0;
}

// densidade automática: acima de 10k o raio encolhe para cada partícula manter as mesmas ~vizinhas de 10k
// (custo por passo ∝ N·vizinhas; com raio fixo, 1M daria ~100× mais vizinhas por partícula)
export const DENSIDADE_REF = 10000;
export const raioEfetivo = (rMax, count, dims) =>
  count > DENSIDADE_REF ? rMax * Math.pow(DENSIDADE_REF / count, 1 / dims) : rMax;

// colisão (opcional): diâmetro da partícula. O teto por quantidade garante que todas cabem no espaço
// (~40% da área em 2D, ~23% do volume em 3D), mesmo com raio grande.
export const diametro = (rMax, n, dims) => Math.min(0.1 * rMax, dims === 3 ? 0.76 / Math.cbrt(n) : 0.71 / Math.sqrt(n));
// calibrado em Cobras e Caça (2D, 4 mil a 50 mil): menos de 5% das partículas a menos de 0,9 diâmetro da vizinha.
// vezes: repetições por passo; limite: deslocamento máximo por passo, em diâmetros; omega: sobre-relaxação;
// margem: afasta um pouco além do diâmetro, porque grupos densos nunca convergem por completo
export const COLISAO = { vezes: 10, limite: 0.2, omega: 3, margem: 1.25 };

export function randomMatrix(n) {
  return Float32Array.from({ length: n * n }, () => Math.random() * 2 - 1);
}

export function createState(count, colors, dims) {
  return {
    count, dims,
    pos: Float32Array.from({ length: count * dims }, Math.random),
    vel: new Float32Array(count * dims),
    color: Uint8Array.from({ length: count }, () => Math.floor(Math.random() * colors)),
    contato: null, // Δv da colisão no último passo (modo Inspecionar); null sem colisão
  };
}

// tira as últimas partículas sem mexer nas outras (as cores são sorteadas: a proporção se mantém)
export function reduzir(state, n) {
  const { dims } = state;
  state.count = n;
  for (const k of ['pos', 'vel', 'contato']) if (state[k]) state[k] = state[k].slice(0, n * dims);
  state.color = state.color.slice(0, n);
}

// ponytail: CPU single-thread, ~O(n·vizinhos). Teto medido em docs/brainstorm.md › Riscos; acima dele,
// o caminho é WebGPU compute (fase GPU do spec), não Web Worker.
export function step(state, params) {
  const { count, dims, pos, vel, color } = state;
  const { matrix, colors, rMax, frictionHalfLife, forceFactor, dt } = params;

  // grid: célula ≥ rMax, ≥ 3 células por eixo para o wrap não visitar a mesma célula duas vezes.
  // 2D usa o mesmo kernel com uma camada só em z.
  const cells = Math.max(3, Math.floor(1 / rMax));
  const layers = dims === 3 ? cells : 1;
  const nCells = cells * cells * layers;
  // buffers reaproveitados entre passos (guardados no state: várias sims rodam ao mesmo tempo)
  let b = state._buf;
  if (!b || b.nCells !== nCells || b.count !== count) {
    b = state._buf = {
      count, nCells,
      cellOf: new Int32Array(count), start: new Int32Array(nCells + 1), fill: new Int32Array(nCells),
      sorted: new Int32Array(count), sp: new Float32Array(count * 3), sc: new Uint8Array(count),
    };
  }
  const { cellOf, start, fill, sorted, sp, sc } = b;
  start.fill(0); // sp: o z de 2D nunca é escrito, fica 0 desde a criação
  const cellIdx = (v) => Math.min(cells - 1, Math.floor(v * cells));
  for (let i = 0; i < count; i++) {
    const b = i * dims;
    const cz = dims === 3 ? cellIdx(pos[b + 2]) : 0;
    const c = (cz * cells + cellIdx(pos[b + 1])) * cells + cellIdx(pos[b]);
    cellOf[i] = c;
    start[c + 1]++;
  }
  for (let c = 0; c < nCells; c++) start[c + 1] += start[c];

  // cópia ordenada por célula (xyz, z = 0 em 2D): vizinhos ficam contíguos na memória
  fill.set(start.subarray(0, nCells));
  for (let i = 0; i < count; i++) {
    const s = fill[cellOf[i]]++;
    sorted[s] = i;
    for (let d = 0; d < dims; d++) sp[s * 3 + d] = pos[i * dims + d];
    sc[s] = color[i];
  }

  const rMax2 = rMax * rMax, invR = 1 / rMax, k = rMax * forceFactor * dt;
  const friction = Math.pow(0.5, dt / frictionHalfLife);
  const oz0 = dims === 3 ? -1 : 0, oz1 = dims === 3 ? 1 : 0;

  for (let s = 0; s < count; s++) {
    const x = sp[s * 3], y = sp[s * 3 + 1], z = sp[s * 3 + 2];
    const row = sc[s] * colors;
    let c = cellOf[sorted[s]];
    const cx = c % cells; c = (c / cells) | 0;
    const cy = c % cells;
    const cz = (c / cells) | 0;
    let fx = 0, fy = 0, fz = 0;
    for (let oz = oz0; oz <= oz1; oz++) {
      const nz = (cz + oz + layers) % layers;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = (cy + oy + cells) % cells;
        for (let ox = -1; ox <= 1; ox++) {
          const nc = (nz * cells + ny) * cells + (cx + ox + cells) % cells;
          for (let t = start[nc], end = start[nc + 1]; t < end; t++) {
            if (t === s) continue;
            // mínima imagem no toro
            let dx = sp[t * 3] - x; if (dx > 0.5) dx -= 1; else if (dx < -0.5) dx += 1;
            let dy = sp[t * 3 + 1] - y; if (dy > 0.5) dy -= 1; else if (dy < -0.5) dy += 1;
            let dz = sp[t * 3 + 2] - z; if (dz > 0.5) dz -= 1; else if (dz < -0.5) dz += 1;
            const r2 = dx * dx + dy * dy + dz * dz;
            if (r2 === 0 || r2 >= rMax2) continue;
            const r = Math.sqrt(r2);
            const F = force(r * invR, matrix[row + sc[t]]) / r;
            fx += dx * F; fy += dy * F; fz += dz * F;
          }
        }
      }
    }
    const b = sorted[s] * dims;
    vel[b] = vel[b] * friction + fx * k;
    vel[b + 1] = vel[b + 1] * friction + fy * k;
    if (dims === 3) vel[b + 2] = vel[b + 2] * friction + fz * k;
  }

  // mouse/toque/controle VR: puxa (sinal +1) ou empurra (−1) quem está dentro do raio, mais forte no centro
  const ptr = params.pointer;
  if (ptr) {
    const kp = ptr.sinal * forceFactor * dt * ptr.raio * PUXAO, R = ptr.raio, P = [ptr.x, ptr.y, ptr.z ?? 0];
    for (let i = 0; i < count; i++) {
      const b = i * dims;
      let d2 = 0;
      const dd = [0, 0, 0];
      for (let d = 0; d < dims; d++) {
        let v = P[d] - pos[b + d]; if (v > 0.5) v -= 1; else if (v < -0.5) v += 1;
        dd[d] = v; d2 += v * v;
      }
      if (d2 === 0 || d2 >= R * R) continue;
      const dist = Math.sqrt(d2), f = (kp * (1 - dist / R)) / dist;
      for (let d = 0; d < dims; d++) vel[b + d] += dd[d] * f;
    }
  }

  // com colisão ninguém anda mais que uma fração do diâmetro por passo: sem isso as partículas se atravessam
  const D = params.colisao ? diametro(rMax, count, dims) : 0;
  if (!D) state.contato = null;
  if (D) {
    const vMax = (COLISAO.limite * D) / dt;
    for (let b = 0; b < vel.length; b += dims) {
      let v2 = 0;
      for (let d = 0; d < dims; d++) v2 += vel[b + d] ** 2;
      if (v2 > vMax * vMax) for (let d = 0, e = vMax / Math.sqrt(v2); d < dims; d++) vel[b + d] *= e;
    }
  }

  // posições só depois de todas as forças: todo mundo usou as posições antigas
  for (let i = 0; i < pos.length; i++) {
    pos[i] += vel[i] * dt;
    pos[i] -= Math.floor(pos[i]);
  }
  if (D) colidir(state, D * COLISAO.margem, dt);
}

// Afasta quem está mais perto que D, meio a meio, e passa a correção para a velocidade.
// Repetições de Jacobi (todas leem as posições antigas), iguais às da GPU. O grid é montado uma vez:
// célula ≥ 2D cobre o quanto as partículas andam entre as repetições.
function colidir(state, D, dt) {
  const { count, dims, pos, vel } = state;
  const cells = Math.max(3, Math.min(dims === 3 ? 64 : 256, Math.floor(1 / (2 * D))));
  const layers = dims === 3 ? cells : 1, nCells = cells * cells * layers;
  let b = state._col;
  if (!b || b.nCells !== nCells || b.count !== count) {
    b = state._col = {
      count, nCells, cellOf: new Int32Array(count), start: new Int32Array(nCells + 1), fill: new Int32Array(nCells),
      sorted: new Int32Array(count), sp: new Float32Array(count * 3), corr: new Float32Array(count * 3),
    };
  }
  state.contato ??= new Float32Array(count * dims);
  const { cellOf, start, fill, sorted, sp, corr } = b, { contato } = state;
  const cellIdx = (v) => Math.min(cells - 1, Math.floor(v * cells));
  start.fill(0);
  contato.fill(0);
  for (let i = 0; i < count; i++) {
    const p = i * dims;
    const c = ((dims === 3 ? cellIdx(pos[p + 2]) : 0) * cells + cellIdx(pos[p + 1])) * cells + cellIdx(pos[p]);
    cellOf[i] = c;
    start[c + 1]++;
  }
  for (let c = 0; c < nCells; c++) start[c + 1] += start[c];
  fill.set(start.subarray(0, nCells));
  for (let i = 0; i < count; i++) {
    const s = fill[cellOf[i]]++;
    sorted[s] = i;
    for (let d = 0; d < dims; d++) sp[s * 3 + d] = pos[i * dims + d];
  }

  const D2 = D * D, oz0 = dims === 3 ? -1 : 0, oz1 = -oz0;
  for (let k = 0; k < COLISAO.vezes; k++) {
    for (let s = 0; s < count; s++) {
      const x = sp[s * 3], y = sp[s * 3 + 1], z = sp[s * 3 + 2];
      let c = cellOf[sorted[s]];
      const cx = c % cells; c = (c / cells) | 0;
      const cy = c % cells, cz = (c / cells) | 0;
      let qx = 0, qy = 0, qz = 0, m = 0;
      for (let oz = oz0; oz <= oz1; oz++) for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const nc = (((cz + oz + layers) % layers) * cells + (cy + oy + cells) % cells) * cells + (cx + ox + cells) % cells;
        for (let t = start[nc], end = start[nc + 1]; t < end; t++) {
          let dx = x - sp[t * 3]; if (dx > 0.5) dx -= 1; else if (dx < -0.5) dx += 1;
          let dy = y - sp[t * 3 + 1]; if (dy > 0.5) dy -= 1; else if (dy < -0.5) dy += 1;
          let dz = z - sp[t * 3 + 2]; if (dz > 0.5) dz -= 1; else if (dz < -0.5) dz += 1;
          const r2 = dx * dx + dy * dy + dz * dz;
          if (r2 === 0 || r2 >= D2) continue; // r2 = 0: ela mesma
          const r = Math.sqrt(r2), g = (0.5 * (D - r)) / r;
          qx += dx * g; qy += dy * g; qz += dz * g; m++;
        }
      }
      const w = m ? Math.min(1, COLISAO.omega / m) : 0; // média: somar tudo faria grupos densos explodirem
      corr[s * 3] = qx * w; corr[s * 3 + 1] = qy * w; corr[s * 3 + 2] = qz * w;
    }
    for (let i = 0; i < sp.length; i++) { sp[i] += corr[i]; sp[i] -= Math.floor(sp[i]); }
    for (let s = 0; s < count; s++) for (let d = 0; d < dims; d++) contato[sorted[s] * dims + d] += corr[s * 3 + d] / dt;
  }
  for (let s = 0; s < count; s++) for (let d = 0; d < dims; d++) pos[sorted[s] * dims + d] = sp[s * 3 + d];
  for (let i = 0; i < vel.length; i++) vel[i] += contato[i];
}
