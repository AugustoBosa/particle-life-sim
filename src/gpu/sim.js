import { MAX_ALVOS } from '../vetores.js';
import { BETA, COLISAO, PUXAO, diametro, raioEfetivo } from '../physics.js';

// Física em WebGPU: a mesma de physics.js (força, grid, atrito, wrap, ponteiro), com as posições
// sempre na GPU. O render (gpu/render.js) lê o mesmo buffer, sem voltar para a CPU.
// Por passo, 5 dispatches: limpar contagens → contar por célula → somar (prefixos) → espalhar → força+integrar.
// O espalhar reordena as partículas por célula a cada passo (como sp/sc em physics.js): threads vizinhas no
// dispatch da força leem as mesmas células, e o cache aguenta mesmo com 1M. `info` = id·16 + cor acompanha a troca.
// Com colisão, o grid é refeito nas posições novas e `colidir` (igual ao de physics.js) roda algumas vezes.
// Para o modo Inspecionar, `marcar` + `coletar` copiam só os alvos e quem está ao alcance deles.

const WG = 256;
// teto de células por eixo (memória); célula maior que rMax continua correta, só visita mais vizinhos
const CAP = { 2: 2048, 3: 160 };
// modo Inspecionar: máximo de partículas copiadas e de alvos analisados por captura
const MAX_CAPTURA = 16384;

const WGSL = /* wgsl */ `
struct U {
  n: u32, dims: u32, cells: u32, layers: u32,
  rMax: f32, invR: f32, k: f32, friction: f32,
  dt: f32, colors: u32, ptrOn: u32, ptrR: f32,
  ptr: vec3f, ptrK: f32,
  m: array<vec4f, 64>,
  D: f32, vMax: f32, omega: f32, _p: f32, // colisão (D = 0: desligada)
};
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> pos: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> vel: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> info: array<u32>; // id·16 + cor
@group(0) @binding(4) var<storage, read_write> cellOf: array<u32>;
@group(0) @binding(5) var<storage, read_write> cnt: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> start: array<u32>;
@group(0) @binding(7) var<storage, read_write> sorted: array<vec4f>; // xyz + cor em w
@group(0) @binding(8) var<storage, read_write> svel: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> contato: array<vec4f>; // Δv da colisão no último passo
@group(0) @binding(10) var<storage, read_write> smeta: array<u32>;
// captura: alvos = quem está a menos de raio do centro, ou (porId) quem tem o bit ligado em ids
struct S { centro: vec3f, raio: f32, porId: u32 };
@group(0) @binding(11) var<uniform> sel: S;
@group(0) @binding(12) var<storage, read_write> ids: array<u32>;
@group(0) @binding(13) var<storage, read_write> total_: array<atomic<u32>, 2>; // capturadas, alvos
@group(0) @binding(14) var<storage, read_write> saida: array<vec4f>; // 3 por partícula: pos+info, vel, contato

const BETA = ${BETA};
fn total() -> u32 { return u.cells * u.cells * u.layers; }
fn cellIdx(v: f32) -> u32 { return min(u.cells - 1u, u32(floor(v * f32(u.cells)))); }
fn force(r: f32, a: f32) -> f32 {
  if (r < BETA) { return r / BETA - 1.0; }
  if (r < 1.0) { return a * (1.0 - abs(2.0 * r - 1.0 - BETA) / (1.0 - BETA)); }
  return 0.0;
}
// mínima imagem no toro
fn wrap(d: vec3f) -> vec3f { return select(d, d - sign(d), abs(d) > vec3f(0.5)); }

@compute @workgroup_size(${WG}) fn limpar(@builtin(global_invocation_id) g: vec3u) {
  if (g.x < total()) { atomicStore(&cnt[g.x], 0u); }
}

@compute @workgroup_size(${WG}) fn contar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let p = pos[i];
  var cz = 0u;
  if (u.dims == 3u) { cz = cellIdx(p.z); }
  let c = (cz * u.cells + cellIdx(p.y)) * u.cells + cellIdx(p.x);
  cellOf[i] = c;
  atomicAdd(&cnt[c], 1u);
}

// um workgroup: cada thread soma um trecho, a thread 0 soma os 256 parciais, cada thread escreve seu trecho.
// cnt vira o contador de preenchimento (início de cada célula) para o espalhar.
// ponytail: 1 workgroup basta até ~2M células; trocar por scan em vários workgroups se dominar o tempo.
var<workgroup> parcial: array<u32, ${WG}>;
@compute @workgroup_size(${WG}) fn somar(@builtin(local_invocation_index) t: u32) {
  let T = total();
  let chunk = (T + ${WG - 1}u) / ${WG}u;
  let a = min(t * chunk, T);
  let b = min(a + chunk, T);
  var s = 0u;
  for (var c = a; c < b; c++) { s += atomicLoad(&cnt[c]); }
  parcial[t] = s;
  workgroupBarrier();
  if (t == 0u) {
    var acc = 0u;
    for (var k = 0u; k < ${WG}u; k++) { let v = parcial[k]; parcial[k] = acc; acc += v; }
    start[T] = acc;
  }
  workgroupBarrier();
  var acc = parcial[t];
  for (var c = a; c < b; c++) {
    let v = atomicLoad(&cnt[c]);
    start[c] = acc;
    atomicStore(&cnt[c], acc);
    acc += v;
  }
}

@compute @workgroup_size(${WG}) fn espalhar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let s = atomicAdd(&cnt[cellOf[i]], 1u);
  let m = info[i];
  sorted[s] = vec4f(pos[i].xyz, f32(m & 15u));
  svel[s] = vel[i];
  smeta[s] = m;
}

// força das partículas sorted[a..b) sobre a que está em p
fn soma(a: u32, b: u32, p: vec3f, row: u32, rMax2: f32) -> vec3f {
  var f = vec3f(0.0);
  for (var t = a; t < b; t++) {
    let q = sorted[t];
    let d = wrap(q.xyz - p);
    let r2 = dot(d, d);
    if (r2 == 0.0 || r2 >= rMax2) { continue; }
    let r = sqrt(r2);
    let k = row + u32(q.w);
    f += d * (force(r * u.invR, u.m[k / 4u][k % 4u]) / r);
  }
  return f;
}

@compute @workgroup_size(${WG}) fn forca(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x; // posição na ordem por célula
  if (i >= u.n) { return; }
  let p = sorted[i].xyz;
  let row = (smeta[i] & 15u) * u.colors;
  let C = u.cells;
  let cx = i32(cellIdx(p.x));
  let cy = i32(cellIdx(p.y));
  var cz = 0;
  if (u.dims == 3u) { cz = i32(cellIdx(p.z)); }
  let L = i32(u.layers);
  let Ci = i32(C);
  let rMax2 = u.rMax * u.rMax;
  var f = vec3f(0.0);
  // células de meio raio: varre ±2 células (5×5 ou 5×5×5), área menor que 3×3 células de raio inteiro
  var oz0 = 0;
  var oz1 = 0;
  if (u.dims == 3u) { oz0 = -2; oz1 = 2; }
  for (var oz = oz0; oz <= oz1; oz++) {
    let nz = (cz + oz + L) % L;
    for (var oy = -2; oy <= 2; oy++) {
      let ny = (cy + oy + Ci) % Ci;
      let base = (nz * Ci + ny) * Ci;
      if (cx >= 2 && cx + 2 < Ci) {
        // as 5 células da linha são contíguas na ordem por célula: um trecho só
        f += soma(start[u32(base + cx - 2)], start[u32(base + cx + 3)], p, row, rMax2);
      } else {
        for (var ox = -2; ox <= 2; ox++) {
          let nc = u32(base + (cx + ox + Ci) % Ci);
          f += soma(start[nc], start[nc + 1u], p, row, rMax2);
        }
      }
    }
  }
  var v = svel[i].xyz * u.friction + f * u.k;
  if (u.ptrOn == 1u) {
    let d = wrap(u.ptr - p);
    let d2 = dot(d, d);
    if (d2 > 0.0 && d2 < u.ptrR * u.ptrR) {
      let dist = sqrt(d2);
      v += d * (u.ptrK * (1.0 - dist / u.ptrR) / dist);
    }
  }
  if (u.D > 0.0) {
    let vm = length(v);
    if (vm > u.vMax) { v *= u.vMax / vm; }
  }
  var np = p + v * u.dt;
  np -= floor(np);
  if (u.dims == 2u) { np.z = 0.0; v.z = 0.0; }
  pos[i] = vec4f(np, 0.0);
  vel[i] = vec4f(v, 0.0);
  info[i] = smeta[i];
}

@compute @workgroup_size(${WG}) fn preparar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  contato[i] = vec4f(0.0);
  vel[i] = svel[i];
  info[i] = smeta[i];
}

// afasta quem está mais perto que D (média das correções), lendo as posições da repetição anterior
@compute @workgroup_size(${WG}) fn colidir(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let p = sorted[i].xyz;
  let Ci = i32(u.cells);
  let L = i32(u.layers);
  // o grid é o do início das repetições; célula bem maior que D cobre o quanto as vizinhas andaram desde então
  let c = celula(p);
  let cx = c.x;
  let cy = c.y;
  let cz = c.z;
  let oz1 = select(0, 1, u.dims == 3u);
  var q = vec3f(0.0);
  var m = 0.0;
  for (var oz = -oz1; oz <= oz1; oz++) {
    for (var oy = -1; oy <= 1; oy++) {
      let base = (((cz + oz + L) % L) * Ci + (cy + oy + Ci) % Ci) * Ci;
      for (var ox = -1; ox <= 1; ox++) {
        let nc = u32(base + (cx + ox + Ci) % Ci);
        for (var t = start[nc]; t < start[nc + 1u]; t++) {
          let d = wrap(p - sorted[t].xyz);
          let r2 = dot(d, d);
          if (r2 == 0.0 || r2 >= u.D * u.D) { continue; }
          let r = sqrt(r2);
          q += d * (0.5 * (u.D - r) / r);
          m += 1.0;
        }
      }
    }
  }
  if (m > 0.0) { q *= min(1.0, u.omega / m); }
  let np = p + q;
  pos[i] = vec4f(np - floor(np), 0.0);
  let dv = vec4f(q / u.dt, 0.0);
  contato[i] += dv;
  vel[i] += dv;
}

@compute @workgroup_size(${WG}) fn copiar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i < u.n) { sorted[i] = vec4f(pos[i].xyz, sorted[i].w); }
}

// redução: junta no começo (em sorted, svel e smeta) quem tem id menor que sel.porId
@compute @workgroup_size(${WG}) fn compactar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n || (info[i] >> 4u) >= sel.porId) { return; }
  let k = atomicAdd(&total_[0], 1u);
  sorted[k] = pos[i];
  svel[k] = vel[i];
  smeta[k] = info[i];
}

fn celula(p: vec3f) -> vec3i {
  return vec3i(i32(cellIdx(p.x)), i32(cellIdx(p.y)), select(0, i32(cellIdx(p.z)), u.dims == 3u));
}

// cada alvo marca (em cnt, livre entre passos) as células ao alcance do raio
@compute @workgroup_size(${WG}) fn marcar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let p = pos[i].xyz;
  let id = info[i] >> 4u;
  let porId = (ids[id / 32u] >> (id % 32u)) & 1u;
  let d = wrap(p - sel.centro);
  let dentro = select(0u, 1u, dot(d, d) <= sel.raio * sel.raio);
  if (select(dentro, porId, sel.porId == 1u) == 0u) { return; }
  if (atomicAdd(&total_[1], 1u) >= ${MAX_ALVOS}u) { return; }
  let c = celula(p);
  let C = vec3i(i32(u.cells), i32(u.cells), i32(u.layers));
  let oz1 = select(0, 2, u.dims == 3u);
  for (var oz = -oz1; oz <= oz1; oz++) { for (var oy = -2; oy <= 2; oy++) { for (var ox = -2; ox <= 2; ox++) {
    let k = (c + vec3i(ox, oy, oz) + C) % C;
    atomicStore(&cnt[u32((k.z * C.y + k.y) * C.x + k.x)], 1u);
  } } }
}

@compute @workgroup_size(${WG}) fn coletar(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let c = celula(pos[i].xyz);
  if (atomicLoad(&cnt[(u32(c.z) * u.cells + u32(c.y)) * u.cells + u32(c.x)]) == 0u) { return; }
  let k = atomicAdd(&total_[0], 1u);
  if (k >= ${MAX_CAPTURA}u) { return; }
  saida[k * 3u] = vec4f(pos[i].xyz, bitcast<f32>(info[i]));
  saida[k * 3u + 1u] = vel[i];
  saida[k * 3u + 2u] = contato[i];
}
`;

// bindings que cada entrada usa (o resto dá erro de validação)
const USADOS = {
  limpar: [0, 5], contar: [0, 1, 4, 5], somar: [0, 5, 6], espalhar: [0, 1, 2, 3, 4, 5, 7, 8, 10], forca: [0, 1, 2, 3, 6, 7, 8, 10],
  preparar: [0, 2, 3, 8, 9, 10], colidir: [0, 1, 2, 6, 7, 9], copiar: [0, 1, 7],
  compactar: [0, 1, 2, 3, 7, 8, 10, 11, 13],
  marcar: [0, 1, 3, 5, 11, 12, 13], coletar: [0, 1, 2, 3, 5, 9, 13, 14],
};

export function createGpuSim(device, dims) {
  const cap = CAP[dims], maxCells = cap ** dims;
  const STORAGE = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
  const modulo = device.createShaderModule({ code: WGSL });
  const pipe = Object.fromEntries(
    Object.keys(USADOS).map((e) => [e, device.createComputePipeline({ layout: 'auto', compute: { module: modulo, entryPoint: e } })]),
  );
  // layout 'auto' só inclui os bindings que cada entrada usa: um bind group por pipeline
  const uBuf = device.createBuffer({ size: 1104, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const uData = new ArrayBuffer(1104), uU = new Uint32Array(uData), uF = new Float32Array(uData);
  const cnt = device.createBuffer({ size: maxCells * 4, usage: STORAGE });
  const start = device.createBuffer({ size: (maxCells + 1) * 4, usage: STORAGE });

  const selBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const totalBuf = device.createBuffer({ size: 8, usage: STORAGE });
  const saida = device.createBuffer({ size: MAX_CAPTURA * 48, usage: STORAGE });
  const leitura = device.createBuffer({ size: 8 + MAX_CAPTURA * 48, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });

  let temContato = false; // o último passo rodou com colisão?
  let n = 0, buf = null, grupos = null, cells = 3, layers = 1;

  function grupoDe(nome, recursos) {
    const layout = pipe[nome].getBindGroupLayout(0);
    return device.createBindGroup({ layout, entries: USADOS[nome].map((b) => ({ binding: b, resource: { buffer: recursos[b] } })) });
  }

  // parâmetros do passo (e do grid) no uniform
  function escrever(params) {
    const rMax = raioEfetivo(params.rMax, n, dims);
    // célula ≥ rMax/2 e ≥ 5 por eixo (a varredura de ±2 células não pode visitar a mesma célula duas vezes)
    cells = Math.min(cap, Math.max(5, Math.floor(2 / rMax)));
    layers = dims === 3 ? cells : 1;
    const ptr = params.pointer, D = params.colisao ? diametro(rMax, n, dims) : 0;
    uU.set([n, dims, cells, layers], 0);
    uF.set([rMax, 1 / rMax, rMax * params.forceFactor * params.dt, Math.pow(0.5, params.dt / params.frictionHalfLife)], 4);
    uF[8] = params.dt; uU[9] = params.colors; uU[10] = ptr ? 1 : 0; uF[11] = ptr ? ptr.raio : 0;
    uF.set(ptr ? [ptr.x, ptr.y, dims === 3 ? ptr.z ?? 0 : 0, ptr.sinal * params.forceFactor * params.dt * ptr.raio * PUXAO] : [0, 0, 0, 0], 12);
    uF.fill(0, 16);
    uF.set(params.matrix.subarray(0, 256), 16);
    uF.set([D * COLISAO.margem, (COLISAO.limite * D) / params.dt, COLISAO.omega], 272);
    device.queue.writeBuffer(uBuf, 0, uData);
    return { gN: Math.ceil(n / WG), gT: Math.ceil((cells * cells * layers) / WG) };
  }
  function rodar(pass, lista) {
    for (const [nome, grupos_] of lista) {
      pass.setPipeline(pipe[nome]);
      pass.setBindGroup(0, grupos[nome]);
      pass.dispatchWorkgroups(grupos_);
    }
  }

  return {
    get count() { return n; },
    get pos() { return buf.pos; },
    get vel() { return buf.vel; },
    get info() { return buf.info; },
    // novas partículas; `estado` (opcional, formato de physics.createState) é copiado tal qual
    reset(count, colors, estado) {
      if (buf) for (const b of Object.values(buf)) b.destroy();
      n = count;
      temContato = false;
      const mk = (bytes) => device.createBuffer({ size: Math.max(16, bytes), usage: STORAGE });
      buf = { pos: mk(n * 16), vel: mk(n * 16), info: mk(n * 4), cellOf: mk(n * 4), sorted: mk(n * 16), svel: mk(n * 16), smeta: mk(n * 4), contato: mk(n * 16), ids: mk(Math.ceil(n / 32) * 4) };
      const p = new Float32Array(n * 4), v = new Float32Array(n * 4), c = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        for (let d = 0; d < dims; d++) {
          p[i * 4 + d] = estado ? estado.pos[i * dims + d] : Math.random();
          if (estado) v[i * 4 + d] = estado.vel[i * dims + d];
        }
        c[i] = i * 16 + (estado ? estado.color[i] : Math.floor(Math.random() * colors));
      }
      device.queue.writeBuffer(buf.pos, 0, p);
      device.queue.writeBuffer(buf.vel, 0, v);
      device.queue.writeBuffer(buf.info, 0, c);
      const r = { 0: uBuf, 1: buf.pos, 2: buf.vel, 3: buf.info, 4: buf.cellOf, 5: cnt, 6: start, 7: buf.sorted, 8: buf.svel, 9: buf.contato, 10: buf.smeta, 11: selBuf, 12: buf.ids, 13: totalBuf, 14: saida };
      grupos = Object.fromEntries(Object.keys(pipe).map((k) => [k, grupoDe(k, r)]));
    },
    // seguem as de id < count: as partículas estão na ordem das células, e cortar o fim da lista apagaria uma faixa
    // da tela. Os buffers continuam com o tamanho antigo até o próximo reset.
    reduzir(count) {
      device.queue.writeBuffer(uBuf, 0, new Uint32Array([n]));
      device.queue.writeBuffer(selBuf, 16, new Uint32Array([count]));
      device.queue.writeBuffer(totalBuf, 0, new Uint32Array(2));
      const enc = device.createCommandEncoder(), pass = enc.beginComputePass();
      rodar(pass, [['compactar', Math.ceil(n / WG)]]);
      pass.end();
      for (const [de, para, bytes] of [['sorted', 'pos', 16], ['svel', 'vel', 16], ['smeta', 'info', 4]]) enc.copyBufferToBuffer(buf[de], 0, buf[para], 0, count * bytes);
      device.queue.submit([enc.finish()]);
      n = count;
      temContato = false; // os contatos ficaram na ordem antiga
    },
    // `vezes` passos com os mesmos parâmetros, num só envio para a GPU; timestampWrites opcional (medição)
    step(params, vezes = 1, timestampWrites) {
      if (!vezes) return;
      const { gN, gT } = escrever(params);
      temContato = !!params.colisao;
      const grid = [['limpar', gT], ['contar', gN], ['somar', 1], ['espalhar', gN]];
      const lista = [...grid, ['forca', gN]];
      if (params.colisao) {
        lista.push(...grid, ['preparar', gN]);
        for (let k = 0; k < COLISAO.vezes; k++) lista.push(...(k ? [['copiar', gN]] : []), ['colidir', gN]);
      }
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass(timestampWrites ? { timestampWrites } : undefined);
      for (let s = 0; s < vezes; s++) rodar(pass, lista);
      pass.end();
      device.queue.submit([enc.finish()]);
    },
    // alvos da seleção e quem está ao alcance deles, sem ler todas as partículas; uma captura por vez.
    // sel: { centro: [x,y,z], raio } ou { ids }. Devolve null se as partículas foram trocadas no caminho.
    async capturar(params, sel) {
      const origem = buf;
      const { gN, gT } = escrever(params);
      const S = new ArrayBuffer(32), f = new Float32Array(S);
      if (sel.ids) {
        const bits = new Uint32Array(Math.ceil(n / 32));
        for (const id of sel.ids) bits[id >>> 5] |= 1 << (id & 31);
        device.queue.writeBuffer(buf.ids, 0, bits);
      } else f.set([...sel.centro, sel.raio]);
      new Uint32Array(S)[4] = sel.ids ? 1 : 0;
      device.queue.writeBuffer(selBuf, 0, S);
      device.queue.writeBuffer(totalBuf, 0, new Uint32Array(2));
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      rodar(pass, [['limpar', gT], ['marcar', gN], ['coletar', gN]]);
      pass.end();
      enc.copyBufferToBuffer(totalBuf, 0, leitura, 0, 8);
      enc.copyBufferToBuffer(saida, 0, leitura, 8, MAX_CAPTURA * 48);
      device.queue.submit([enc.finish()]);
      await leitura.mapAsync(GPUMapMode.READ);
      const [total, alvos] = new Uint32Array(leitura.getMappedRange(0, 8));
      const m = Math.min(total, MAX_CAPTURA);
      const F = new Float32Array(leitura.getMappedRange(8, MAX_CAPTURA * 48).slice(0, m * 48)), I = new Uint32Array(F.buffer);
      leitura.unmap();
      if (buf !== origem) return null;
      const c = { n: m, dims, cheia: total > MAX_CAPTURA || alvos > MAX_ALVOS, pos: new Float32Array(m * 3), vel: new Float32Array(m * 3), contato: new Float32Array(m * 3), cor: new Uint8Array(m), id: new Uint32Array(m) };
      for (let i = 0; i < m; i++) {
        c.id[i] = I[i * 12 + 3] >>> 4;
        c.cor[i] = I[i * 12 + 3] & 15;
        for (let d = 0; d < 3; d++) {
          c.pos[i * 3 + d] = F[i * 12 + d];
          c.vel[i * 3 + d] = F[i * 12 + 4 + d];
          if (temContato) c.contato[i * 3 + d] = F[i * 12 + 8 + d];
        }
      }
      return c;
    },
    // cópia para a CPU, na ordem original (id), para verificar contra physics.js; e para achar a partícula clicada; não usado no loop
    async ler() {
      const raw = {};
      for (const [k, bytes] of [['pos', 16], ['vel', 16], ['info', 4]]) {
        const tmp = device.createBuffer({ size: n * bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = device.createCommandEncoder();
        enc.copyBufferToBuffer(buf[k], 0, tmp, 0, n * bytes);
        device.queue.submit([enc.finish()]);
        await tmp.mapAsync(GPUMapMode.READ);
        raw[k] = tmp.getMappedRange().slice(0);
        tmp.destroy();
      }
      const P = new Float32Array(raw.pos), V = new Float32Array(raw.vel), M = new Uint32Array(raw.info);
      const pos = new Float32Array(n * 4), vel = new Float32Array(n * 4);
      for (let s = 0; s < n; s++) {
        const id = M[s] >>> 4;
        pos.set(P.subarray(s * 4, s * 4 + 4), id * 4);
        vel.set(V.subarray(s * 4, s * 4 + 4), id * 4);
      }
      return { pos, vel };
    },
    dispose() {
      if (buf) for (const b of Object.values(buf)) b.destroy();
      for (const b of [selBuf, totalBuf, saida, leitura]) b.destroy();
      uBuf.destroy(); cnt.destroy(); start.destroy();
    },
  };
}
