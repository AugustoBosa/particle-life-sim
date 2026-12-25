import { MAX_CORES, createState, step } from '../physics.js';

// Verificação manual (dev): a física da GPU bate com physics.js?
// No console, com o simulador aberto em `npm run dev` e WebGPU ativo:
//   (await import('/src/gpu/checar.js')).checar()
// Roda 3 passos nos dois lados a partir do mesmo estado (300 partículas, todas as cores, matriz fixa) e devolve o maior erro de posição/velocidade.
export async function checar() {
  const { motor, params } = window.__sim;
  const pausado = params.paused;
  params.paused = true;
  const dims = new URLSearchParams(location.search).has('3d') ? 3 : 2;
  const out = [];
  for (const [comPonteiro, colisao] of [[false, false], [true, false], [false, true], [true, true]]) {
    const s = createState(300, MAX_CORES, dims);
    for (let k = 0; k < s.vel.length; k++) s.vel[k] = (Math.random() - 0.5) * 0.01;
    const P = {
      matrix: Float32Array.from({ length: MAX_CORES ** 2 }, (_, k) => Math.sin(k * 12.9898)), colors: MAX_CORES, count: 300,
      rMax: 0.1, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
      pointer: comPonteiro ? { x: 0.4, y: 0.5, z: 0.5, sinal: -1, raio: 0.2 } : null,
      colisao,
    };
    motor.reset({ ...params, count: 300, colors: MAX_CORES }, s);
    const ref = { ...s, pos: s.pos.slice(), vel: s.vel.slice() };
    for (let k = 0; k < 3; k++) { step(ref, P); motor.passo(P); }
    const g = await motor.ler();
    let erroPos = 0, erroVel = 0, maiorVel = 0;
    for (let i = 0; i < 300; i++) for (let d = 0; d < dims; d++) {
      const dp = Math.abs(g.pos[i * 4 + d] - ref.pos[i * dims + d]);
      erroPos = Math.max(erroPos, Math.min(dp, 1 - dp));
      erroVel = Math.max(erroVel, Math.abs(g.vel[i * 4 + d] - ref.vel[i * dims + d]));
      maiorVel = Math.max(maiorVel, Math.abs(ref.vel[i * dims + d]));
    }
    out.push({ dims, comPonteiro, colisao, erroPos, erroVel, maiorVel, ok: erroPos < 1e-4 && erroVel < 1e-4 });
  }
  // redução automática: ficam as de id < 200, sem mudar de lugar
  const antes = await motor.ler();
  motor.reduzir(200);
  const depois = await motor.ler();
  out.push({ dims, reducao: true, ok: depois.pos.length === 800 && ['pos', 'vel'].every((k) => depois[k].every((v, i) => i % 4 === 3 || v === antes[k][i])) });
  motor.reset(params);
  params.paused = pausado;
  return out;
}
