import { PRESETS } from '../presets.js';

// Medição manual (dev) do motor GPU, base da tabela em docs/brainstorm.md › Física.
// No console, com o simulador aberto em `npm run dev`:
//   (await import('/src/gpu/medir.js')).medir(100000, 'cobras')
// Deixa as estruturas se formarem (até 800 passos ou ~12 s), depois mede quadros de 2 passos
// (= 60 passos/s a 60 FPS): ms reais por quadro (relógio, esperando a GPU terminar) e ms na GPU
// (timestamps) de física e desenho.
export async function medir(count, preset = 'cobras') {
  const { motor, params } = window.__sim;
  params.paused = true; // o loop do app só desenha; os passos são dados aqui
  params.count = count;
  params.matrix = PRESETS[preset](params.colors);
  motor.reset(params);
  let passos = 0;
  const fim = performance.now() + 12000;
  while (passos < 800 && performance.now() < fim) {
    motor.frame(params, 2, true);
    passos += 2;
    if (passos % 20 === 0) await motor.esperar(); // sem fila acumulada na GPU
  }
  await motor.esperar();
  const amostras = [];
  const N = 60;
  const t0 = performance.now();
  for (let f = 0; f < N; f++) {
    motor.frame(params, 2, true);
    await motor.esperar();
    if (f % 30 === 29) { await new Promise((r) => setTimeout(r, 0)); amostras.push({ ...motor.tempos }); }
  }
  const msQuadro = (performance.now() - t0) / N;
  const med = (k) => amostras.reduce((a, t) => a + t[k], 0) / amostras.length;
  params.paused = false;
  return {
    count, preset, passosAntes: passos,
    msQuadro: +msQuadro.toFixed(1), fps: Math.min(60, Math.round(1000 / msQuadro)),
    gpuFisica2passos: +med('fisica').toFixed(1), gpuDesenho: +med('desenho').toFixed(1),
  };
}
