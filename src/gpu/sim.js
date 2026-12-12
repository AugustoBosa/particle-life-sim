import { BETA, PUXAO, raioEfetivo } from '../physics.js';

// Física em WebGPU: a mesma de physics.js (força, grid, atrito, wrap, ponteiro), com as posições
// sempre na GPU. O render (gpu/render.js) lê o mesmo buffer, sem voltar para a CPU.
// Por passo, 5 dispatches: limpar contagens → contar por célula → somar (prefixos) → espalhar → força+integrar.
// O espalhar reordena as partículas por célula a cada passo (como sp/sc em physics.js): threads vizinhas no
// dispatch da força leem as mesmas células, e o cache aguenta mesmo com 1M. `info` = id·8 + cor acompanha a troca.

const WG = 256;
// teto de células por eixo (memória); célula maior que rMax continua correta, só visita mais vizinhos
const CAP = { 2: 2048, 3: 160 };

const WGSL = /* wgsl */ `
struct U {
  n: u32, dims: u32, cells: u32, layers: u32,
  rMax: f32, invR: f32, k: f32, friction: f32,
  dt: f32, colors: u32, ptrOn: u32, ptrR: f32,
  ptr: vec3f, ptrK: f32,
  m: array<vec4f, 16>,
};
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read_write> pos: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> vel: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> info: array<u32>; // id·8 + cor
@group(0) @binding(4) var<storage, read_write> cellOf: array<u32>;
@group(0) @binding(5) var<storage, read_write> cnt: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> start: array<u32>;
@group(0) @binding(7) var<storage, read_write> sorted: array<vec4f>; // xyz + cor em w
@group(0) @binding(8) var<storage, read_write> svel: array<vec4f>;
@group(0) @binding(10) var<storage, read_write> smeta: array<u32>;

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
  sorted[s] = vec4f(pos[i].xyz, f32(m & 7u));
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
  let row = (smeta[i] & 7u) * u.colors;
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
  var np = p + v * u.dt;
  np -= floor(np);
  if (u.dims == 2u) { np.z = 0.0; v.z = 0.0; }
  pos[i] = vec4f(np, 0.0);
  vel[i] = vec4f(v, 0.0);
  info[i] = smeta[i];
}
`;

export function createGpuSim(device, dims) {
  const cap = CAP[dims], maxCells = cap ** dims;
  const STORAGE = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
  const modulo = device.createShaderModule({ code: WGSL });
  const pipe = Object.fromEntries(
    ['limpar', 'contar', 'somar', 'espalhar', 'forca'].map((e) => [e, device.createComputePipeline({ layout: 'auto', compute: { module: modulo, entryPoint: e } })]),
  );
  // layout 'auto' só inclui os bindings que cada entrada usa: um bind group por pipeline
  const uBuf = device.createBuffer({ size: 320, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const uData = new ArrayBuffer(320), uU = new Uint32Array(uData), uF = new Float32Array(uData);
  const cnt = device.createBuffer({ size: maxCells * 4, usage: STORAGE });
  const start = device.createBuffer({ size: (maxCells + 1) * 4, usage: STORAGE });

  let n = 0, buf = null, grupos = null, cells = 3, layers = 1;

  function grupoDe(nome, recursos) {
    const layout = pipe[nome].getBindGroupLayout(0);
    // pega só os bindings que o shader dessa entrada declara (o resto dá erro de validação)
    const usados = { limpar: [0, 5], contar: [0, 1, 4, 5], somar: [0, 5, 6], espalhar: [0, 1, 2, 3, 4, 5, 7, 8, 10], forca: [0, 1, 2, 3, 6, 7, 8, 10] }[nome];
    return device.createBindGroup({ layout, entries: usados.map((b) => ({ binding: b, resource: { buffer: recursos[b] } })) });
  }

  return {
    get count() { return n; },
    get pos() { return buf.pos; },
    get info() { return buf.info; },
    // novas partículas; `estado` (opcional, formato de physics.createState) é copiado tal qual
    reset(count, colors, estado) {
      if (buf) for (const b of Object.values(buf)) b.destroy();
      n = count;
      const mk = (bytes) => device.createBuffer({ size: Math.max(16, bytes), usage: STORAGE });
      buf = { pos: mk(n * 16), vel: mk(n * 16), info: mk(n * 4), cellOf: mk(n * 4), sorted: mk(n * 16), svel: mk(n * 16), smeta: mk(n * 4) };
      const p = new Float32Array(n * 4), v = new Float32Array(n * 4), c = new Uint32Array(n);
      for (let i = 0; i < n; i++) {
        for (let d = 0; d < dims; d++) {
          p[i * 4 + d] = estado ? estado.pos[i * dims + d] : Math.random();
          if (estado) v[i * 4 + d] = estado.vel[i * dims + d];
        }
        c[i] = i * 8 + (estado ? estado.color[i] : Math.floor(Math.random() * colors));
      }
      device.queue.writeBuffer(buf.pos, 0, p);
      device.queue.writeBuffer(buf.vel, 0, v);
      device.queue.writeBuffer(buf.info, 0, c);
      const r = { 0: uBuf, 1: buf.pos, 2: buf.vel, 3: buf.info, 4: buf.cellOf, 5: cnt, 6: start, 7: buf.sorted, 8: buf.svel, 10: buf.smeta };
      grupos = Object.fromEntries(Object.keys(pipe).map((k) => [k, grupoDe(k, r)]));
    },
    // `vezes` passos com os mesmos parâmetros, num só envio para a GPU; timestampWrites opcional (medição)
    step(params, vezes = 1, timestampWrites) {
      if (!vezes) return;
      const rMax = raioEfetivo(params.rMax, n, dims);
      // célula ≥ rMax/2 e ≥ 5 por eixo (a varredura de ±2 células não pode visitar a mesma célula duas vezes)
      cells = Math.min(cap, Math.max(5, Math.floor(2 / rMax)));
      layers = dims === 3 ? cells : 1;
      const ptr = params.pointer;
      uU.set([n, dims, cells, layers], 0);
      uF.set([rMax, 1 / rMax, rMax * params.forceFactor * params.dt, Math.pow(0.5, params.dt / params.frictionHalfLife)], 4);
      uF[8] = params.dt; uU[9] = params.colors; uU[10] = ptr ? 1 : 0; uF[11] = ptr ? ptr.raio : 0;
      uF.set(ptr ? [ptr.x, ptr.y, dims === 3 ? ptr.z ?? 0 : 0, ptr.sinal * params.forceFactor * params.dt * ptr.raio * PUXAO] : [0, 0, 0, 0], 12);
      uF.fill(0, 16);
      uF.set(params.matrix.subarray(0, 64), 16);
      device.queue.writeBuffer(uBuf, 0, uData);

      const T = cells * cells * layers, gN = Math.ceil(n / WG), gT = Math.ceil(T / WG);
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass(timestampWrites ? { timestampWrites } : undefined);
      for (let s = 0; s < vezes; s++) {
        for (const [nome, grupos_] of [['limpar', gT], ['contar', gN], ['somar', 1], ['espalhar', gN], ['forca', gN]]) {
          pass.setPipeline(pipe[nome]);
          pass.setBindGroup(0, grupos[nome]);
          pass.dispatchWorkgroups(grupos_);
        }
      }
      pass.end();
      device.queue.submit([enc.finish()]);
    },
    // cópia para a CPU, na ordem original (id), para verificar contra physics.js; não usado no loop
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
        const id = M[s] >>> 3;
        pos.set(P.subarray(s * 4, s * 4 + 4), id * 4);
        vel.set(V.subarray(s * 4, s * 4 + 4), id * 4);
      }
      return { pos, vel };
    },
    dispose() {
      if (buf) for (const b of Object.values(buf)) b.destroy();
      uBuf.destroy(); cnt.destroy(); start.destroy();
    },
  };
}
