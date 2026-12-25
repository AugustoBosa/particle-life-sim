import { createGpuSim } from './sim.js';
import { createGpuRenderer } from './render.js';

// device WebGPU, ou null (sem suporte, ou ?cpu na URL para forçar o caminho de CPU)
export async function iniciarGpu() {
  if (!navigator.gpu || new URLSearchParams(location.search).has('cpu')) return null;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return null;
    const ts = adapter.features.has('timestamp-query');
    const device = await adapter.requestDevice({
      requiredFeatures: ts ? ['timestamp-query'] : [],
      requiredLimits: { maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize, maxBufferSize: adapter.limits.maxBufferSize },
    });
    return device;
  } catch {
    return null;
  }
}

// Física + render na GPU, com a mesma interface do motor de CPU em useSimulador.
// `tempos`: ms na GPU por quadro (física com todos os passos do quadro, desenho), medidos a cada ~30 quadros.
export function createGpuMotor(device, canvas, dims) {
  const sim = createGpuSim(device, dims);
  const renderer = createGpuRenderer(device, canvas, dims, sim);
  const ts = device.features.has('timestamp-query');
  const qs = ts && device.createQuerySet({ type: 'timestamp', count: 4 });
  const resolve = ts && device.createBuffer({ size: 32, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
  const leitura = ts && device.createBuffer({ size: 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  let quadro = 0, lendo = false, passosMedidos = 0, ocupada = false;
  let ms = 0; // último quadro com passos: do envio até a GPU terminar, dividido pelos passos
  const tempos = { fisica: 0, desenho: 0, passos: 0 };

  return {
    tempos,
    get ms() { return ms; },
    reduzir: (n) => sim.reduzir(n),
    reset: (p, estado) => sim.reset(p.count, p.colors, estado),
    // false = pulado: a GPU ainda não terminou o quadro anterior (não acumula fila quando ela é mais lenta que a tela)
    frame(p, passos, forcar = false) {
      if (ocupada && !forcar) return false;
      const t0 = performance.now();
      const medir = ts && !lendo && ++quadro % 30 === 0 && passos > 0;
      sim.step(p, passos, medir ? { querySet: qs, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } : undefined);
      renderer.draw(p, medir ? { querySet: qs, beginningOfPassWriteIndex: 2, endOfPassWriteIndex: 3 } : undefined);
      ocupada = true;
      device.queue.onSubmittedWorkDone().then(() => { ocupada = false; if (passos) ms = (performance.now() - t0) / passos; }, () => {});
      if (!medir) return true;
      lendo = true; passosMedidos = passos;
      const enc = device.createCommandEncoder();
      enc.resolveQuerySet(qs, 0, 4, resolve, 0);
      enc.copyBufferToBuffer(resolve, 0, leitura, 0, 32);
      device.queue.submit([enc.finish()]);
      leitura.mapAsync(GPUMapMode.READ).then(() => {
        const t = new BigInt64Array(leitura.getMappedRange());
        tempos.fisica = Number(t[1] - t[0]) / 1e6;
        tempos.desenho = Number(t[3] - t[2]) / 1e6;
        tempos.passos = passosMedidos;
        leitura.unmap();
        lendo = false;
      }, () => { lendo = false; });
      return true;
    },
    passo: (p) => sim.step(p, 1),
    esperar: () => device.queue.onSubmittedWorkDone(),
    ler: () => sim.ler(),
    capturar: (p, sel) => sim.capturar(p, sel),
    posicoes: async () => ({ pos: (await sim.ler()).pos, passo: 4 }),
    cam: renderer.cam,
    paraMundo: renderer.paraMundo,
    interagir: renderer.interagir,
    resetCamera: renderer.resetCamera,
    dispose() {
      renderer.dispose();
      sim.dispose();
      if (ts) { qs.destroy(); resolve.destroy(); leitura.destroy(); }
      device.destroy();
    },
  };
}
