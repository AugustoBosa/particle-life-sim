import { paleta, FUNDO, ACENTO, ATRAI, REPELE } from '../cores';
import { createCamera } from '../camera.js';
import { raioEfetivo } from '../physics.js';

// Render WebGPU: lê as posições direto do buffer da física (gpu/sim.js).
// Igual ao render.js (WebGL): pontos quadrados de 3 px no 2D com cópias do toro, sprites redondos com
// névoa no 3D, cubo de arame, rastro (pinta o fundo semitransparente sobre o quadro anterior), brilho aditivo.
// O rastro precisa do quadro anterior: desenha numa textura própria e copia para o canvas.

const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
const BG = rgb(FUNDO);

const WGSL = /* wgsl */ `
struct V {
  view: mat4x4f, proj: mat4x4f,
  viewport: vec2f, n: u32, dims: u32,
  size: f32, glow: u32, fade: f32, atraso: f32, // atraso (s): câmera lenta mostra a posição entre dois passos
  bg: vec4f,
  tiles: array<vec4f, 9>,
  pal: array<vec4f, 16>,
};
@group(0) @binding(0) var<uniform> v: V;
@group(0) @binding(1) var<storage, read> pos: array<vec4f>;
@group(0) @binding(2) var<storage, read> info: array<u32>; // id·16 + cor
@group(0) @binding(3) var<storage, read> vel: array<vec4f>;

fn neblina(z: f32) -> f32 { return select(0.0, smoothstep(1.8, 4.2, z), v.dims == 3u); }

struct VO { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) cor: vec3f, @location(2) fog: f32 };

@vertex fn vsPonto(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  var Q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1));
  let i = ii % v.n;
  let c = Q[vi];
  var o: VO;
  var p = pos[i].xyz - vel[i].xyz * v.atraso;
  if (v.dims == 2u) {
    p = vec3f(p.xy + v.tiles[ii / v.n].xy, 0.0);
    o.clip = v.proj * v.view * vec4f(p, 1.0);
    o.clip = vec4f(o.clip.xy + c * v.size / v.viewport, o.clip.zw);
    o.fog = 0.0;
  } else {
    // billboard no espaço da câmera; tamanho igual ao PointsMaterial (size · altura/2 / distância)
    var q = v.view * vec4f(p, 1.0);
    o.fog = neblina(-q.z);
    q = vec4f(q.xy + c * (v.size / (2.0 * v.proj[1][1])), q.zw);
    o.clip = v.proj * q;
  }
  o.uv = c;
  o.cor = v.pal[info[i] & 15u].rgb;
  return o;
}

@fragment fn fsPonto(i: VO) -> @location(0) vec4f {
  var a = 1.0;
  if (v.dims == 3u) {
    a = 1.0 - smoothstep(0.7, 1.0, length(i.uv));
    if (a <= 0.0) { discard; }
  }
  // brilho (aditivo): a névoa apaga; normal: a névoa mistura com o fundo
  let rgb = select(mix(i.cor, v.bg.rgb, i.fog), i.cor * (1.0 - i.fog), v.glow == 1u);
  return vec4f(rgb, a);
}

// linhas (cubo e indicador do ponteiro): xyz + rgba por vértice
struct L { @builtin(position) clip: vec4f, @location(0) cor: vec4f };
@vertex fn vsLinha(@location(0) p: vec3f, @location(1) c: vec4f) -> L {
  let q = v.view * vec4f(p, 1.0);
  var o: L;
  o.clip = v.proj * q;
  o.cor = vec4f(mix(c.rgb, v.bg.rgb, neblina(-q.z) * c.a), c.a);
  return o;
}
@fragment fn fsLinha(i: L) -> @location(0) vec4f { return i.cor; }

// triângulo que cobre a tela: fundo com alfa (rastro) e cópia da textura para o canvas
struct T { @builtin(position) clip: vec4f, @location(0) uv: vec2f };
@vertex fn vsTela(@builtin(vertex_index) vi: u32) -> T {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  var o: T;
  o.clip = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y);
  return o;
}
@fragment fn fsFundo(i: T) -> @location(0) vec4f { return vec4f(v.bg.rgb, v.fade); }

@group(1) @binding(0) var tex: texture_2d<f32>;
@group(1) @binding(1) var amostra: sampler;
@fragment fn fsCopia(i: T) -> @location(0) vec4f { return textureSample(tex, amostra, i.uv); }
`;

// 12 arestas do cubo [0,1]³
const ARESTAS = [];
for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]])
  for (const k of [a, b]) ARESTAS.push([k & 1, (k >> 1) & 1, (k >> 2) & 1]);

export function createGpuRenderer(device, canvas, dims, sim) {
  const is3d = dims === 3;
  const context = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const cam = createCamera(canvas, dims);

  const modulo = device.createShaderModule({ code: WGSL });
  const ALFA = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  const SOMA = { color: { srcFactor: 'src-alpha', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
  const mkPipe = (vs, fs, blend, extra = {}) => device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: modulo, entryPoint: vs, buffers: extra.buffers ?? [] },
    fragment: { module: modulo, entryPoint: fs, targets: [{ format, blend }] },
    primitive: { topology: extra.topology ?? 'triangle-list' },
  });
  const pPonto = mkPipe('vsPonto', 'fsPonto', ALFA), pPontoBrilho = mkPipe('vsPonto', 'fsPonto', SOMA);
  const pFundo = mkPipe('vsTela', 'fsFundo', ALFA), pCopia = mkPipe('vsTela', 'fsCopia', undefined);
  const pLinha = mkPipe('vsLinha', 'fsLinha', ALFA, {
    topology: 'line-list',
    buffers: [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }] }],
  });

  const vBuf = device.createBuffer({ size: 576, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const vData = new ArrayBuffer(vBuf.size), vF = new Float32Array(vData), vU = new Uint32Array(vData);
  // layout de V em floats: view 0, proj 16, viewport 32, n/dims 34, size/glow/fade/atraso 36, bg 40, tiles 44, pal 80
  vF.set([...BG, 1], 40);
  // até 24 vértices do cubo + 288 do indicador (3 círculos de 48 segmentos)
  const MAX_LINHAS = 24 + 288;
  const lBuf = device.createBuffer({ size: MAX_LINHAS * 28, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  const lData = new Float32Array(MAX_LINHAS * 7);
  const amostra = device.createSampler();
  const gFundo = device.createBindGroup({ layout: pFundo.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: vBuf } }] });
  const gLinha = device.createBindGroup({ layout: pLinha.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: vBuf } }] });

  let gPonto = null, gPontoBrilho = null, gCopia = null, posDe = null, tela = null, limparTela = true, ponteiro = null;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
    cam.resize(window.innerWidth, window.innerHeight);
    tela?.destroy();
    tela = device.createTexture({ size: [canvas.width, canvas.height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    gCopia = device.createBindGroup({ layout: pCopia.getBindGroupLayout(1), entries: [{ binding: 0, resource: tela.createView() }, { binding: 1, resource: amostra }] });
    limparTela = true;
  }
  window.addEventListener('resize', resize);
  resize();

  function linhas() {
    let k = 0;
    const put = (p, c, a) => { lData.set([p[0], p[1], p[2], c[0], c[1], c[2], a], k * 7); k++; };
    if (is3d) for (const p of ARESTAS) put(p, rgb(ACENTO), 0.4);
    if (ponteiro) {
      const c = rgb(ponteiro.sinal > 0 ? ATRAI : REPELE), R = ponteiro.raio;
      const o = [ponteiro.vx, ponteiro.vy, ponteiro.z];
      const planos = is3d ? [[0, 1], [0, 2], [1, 2]] : [[0, 1]];
      for (const [a, b] of planos)
        for (let s = 0; s < 48; s++)
          for (const t of [s, s + 1]) {
            const p = [...o], ang = (t / 48) * Math.PI * 2;
            p[a] += Math.cos(ang) * R; p[b] += Math.sin(ang) * R;
            put(p, c, is3d ? 0.35 : 0.6);
          }
    }
    if (k) device.queue.writeBuffer(lBuf, 0, lData, 0, k * 7);
    return k;
  }

  // passes de render; timestampWrites opcional (medição de tempo na GPU)
  function draw({ colors, trail = 0, glow = false, dt = 0, fracao = 1 }, timestampWrites) {
    if (posDe !== sim.pos) {
      posDe = sim.pos;
      const entries = [{ binding: 0, resource: { buffer: vBuf } }, { binding: 1, resource: { buffer: sim.pos } }, { binding: 2, resource: { buffer: sim.info } }, { binding: 3, resource: { buffer: sim.vel } }];
      gPonto = device.createBindGroup({ layout: pPonto.getBindGroupLayout(0), entries });
      gPontoBrilho = device.createBindGroup({ layout: pPontoBrilho.getBindGroupLayout(0), entries });
    }
    cam.update();
    const { camera } = cam;
    vF.set(camera.matrixWorldInverse.elements, 0);
    vF.set(camera.projectionMatrix.elements, 16);
    vF[32] = canvas.width; vF[33] = canvas.height; vU[34] = sim.count; vU[35] = dims;
    // acima de 10k as estruturas encolhem com o raio (densidade automática): os pontos encolhem junto
    // (2D até 1 px); sem isso, 1M de pontos de 3 px empilham ~20 por pixel e o desenho custa tanto quanto a física
    const escala = raioEfetivo(1, sim.count, dims);
    vF[36] = is3d ? 0.02 * escala : Math.max(1, 3 * escala) * (window.devicePixelRatio || 1);
    vU[37] = glow ? 1 : 0; vF[38] = 1 - trail; vF[39] = dt * (1 - fracao);
    paleta(colors).forEach((h, k) => vF.set([...rgb(h), 1], 80 + k * 4));
    const tiles = cam.tiles();
    tiles.forEach(([x, y], k) => vF.set([x, y, 0, 0], 44 + k * 4));
    device.queue.writeBuffer(vBuf, 0, vData);
    const nLinhas = linhas();

    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: tela.createView(), loadOp: limparTela ? 'clear' : 'load', storeOp: 'store', clearValue: { r: BG[0], g: BG[1], b: BG[2], a: 1 } }],
      ...(timestampWrites ? { timestampWrites } : {}),
    });
    limparTela = false;
    pass.setPipeline(pFundo); pass.setBindGroup(0, gFundo); pass.draw(3);
    pass.setPipeline(glow ? pPontoBrilho : pPonto); pass.setBindGroup(0, glow ? gPontoBrilho : gPonto);
    pass.draw(6, sim.count * tiles.length);
    if (nLinhas) { pass.setPipeline(pLinha); pass.setBindGroup(0, gLinha); pass.setVertexBuffer(0, lBuf); pass.draw(nLinhas); }
    pass.end();
    const copia = enc.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
    copia.setPipeline(pCopia); copia.setBindGroup(1, gCopia); copia.draw(3);
    copia.end();
    device.queue.submit([enc.finish()]);
  }

  return {
    draw,
    cam,
    paraMundo: cam.paraMundo,
    interagir(p) { cam.travar(!!p); ponteiro = p; },
    resetCamera: cam.reset,
    dispose() {
      window.removeEventListener('resize', resize);
      cam.dispose();
      tela?.destroy(); vBuf.destroy(); lBuf.destroy();
      context.unconfigure();
    },
  };
}
