import { DENSIDADE_REF, createState, raioEfetivo } from './physics.js';

// Adapta a quantidade de partículas à máquina de quem abre o site, em duas partes:
//   1. medirCapacidade: teste rápido ao abrir o simulador; diz quantas partículas cabem a 60 FPS.
//   2. criarGuarda: vigia os quadros depois disso; avisa quando a simulação ficou pesada demais.
const ALVO_MS = 11; // tempo por quadro com 1 passo; o resto dos 16,7 ms fica para o navegador
const LIMITE_MS = 14; // acima disso não dá 60 passos por segundo
export const MIN_AUTO = 500;
export const MAX_AUTO = 100_000; // acima disso os grupos ficam pequenos demais para um começo bonito

// custo relativo: até 10 mil o raio é fixo e as vizinhas crescem junto (n²); acima, a densidade é constante (n)
const custo = (n) => (n <= DENSIDADE_REF ? (n / DENSIDADE_REF) ** 2 : n / DENSIDADE_REF);

// n partículas levaram ms por passo: quantas cabem em ALVO_MS, com 2 algarismos significativos
export function estimar(n, ms, max) {
  const c = (custo(n) * ALVO_MS) / Math.max(ms, 0.01);
  const cabe = DENSIDADE_REF * (c < 1 ? Math.sqrt(c) : c);
  const casa = 10 ** (Math.floor(Math.log10(cabe)) - 1);
  return Math.max(MIN_AUTO, Math.min(max, Math.floor(cabe / casa) * casa));
}

// partículas já amontoadas, como depois de alguns segundos de Cobras: espalhadas, o teste seria otimista
const AMONTOADO = 5; // vezes a densidade média
export function estadoDenso(n, cores, dims, rMax) {
  const r = raioEfetivo(rMax, n, dims), bola = dims === 3 ? 4.19 * r ** 3 : 3.14 * r ** 2;
  const grupos = Math.max(1, Math.round(1 / (AMONTOADO * bola)));
  const centros = Float32Array.from({ length: grupos * dims }, Math.random);
  const s = createState(n, cores, dims);
  for (let i = 0; i < n; i++) {
    const g = i % grupos;
    let v, m;
    do { v = Array.from({ length: dims }, () => Math.random() * 2 - 1); m = Math.hypot(...v); } while (m > 1);
    for (let d = 0; d < dims; d++) s.pos[i * dims + d] = (((centros[g * dims + d] + v[d] * r) % 1) + 1) % 1;
  }
  return s;
}

// `quadro(n, novo)`: roda 1 passo com n partículas (trocando o estado se `novo`) e devolve quanto levou, em ms.
// Cresce ×4 até o quadro pesar, para uma placa rápida não ser julgada por um teste leve demais.
export async function medirCapacidade(quadro, inicio, max, agora = () => performance.now()) {
  let r = 0;
  await quadro(inicio, true); // compila: pode levar mais que o teste inteiro, por isso o relógio começa depois
  const comeco = agora(), fim = comeco + 1000;
  while (agora() - comeco < 200) await quadro(inicio, false); // a placa sai da economia de energia
  for (let n = inicio; ; n = Math.min(max, n * 4)) {
    await quadro(n, true); // aloca
    const t = [];
    for (let k = 0; k < 5; k++) t.push(await quadro(n, false));
    const ms = t.sort((a, b) => a - b)[2];
    r = estimar(n, ms, max);
    if (ms > ALVO_MS / 2 || n >= max || agora() > fim) return r;
  }
}

// recebe o tempo de cada quadro por passo; true = pesado por uns 30 quadros seguidos, hora de diminuir.
// Um engasgo isolado não conta: cada quadro bom desconta um ruim.
export function criarGuarda() {
  let acima = 0;
  return (ms) => {
    acima = Math.max(0, acima + (ms > LIMITE_MS ? 1 : -1));
    if (acima < 30) return false;
    acima = 0;
    return true;
  };
}
export const reduzido = (n, min = MIN_AUTO) => Math.max(Math.min(n, min), Math.round(n * 0.8));
