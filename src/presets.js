// padrões conhecidos de particle life; m[i*n + j] = como a cor i reage à cor j
const build = (n, f) => Float32Array.from({ length: n * n }, (_, k) => f(Math.floor(k / n), k % n, n));
const next = (i, j, n, d = 1) => j === (i + d) % n;

export const PRESETS = {
  // cada cor gruda na própria cor e foge das outras
  aglomerados: (n) => build(n, (i, j) => (i === j ? 1 : -0.4)),
  // cada cor gruda em si e na próxima: filas que serpenteiam
  cobras: (n) => build(n, (i, j) => (i === j ? 0.9 : next(i, j, n) ? 0.4 : next(j, i, n) ? 0.1 : -0.3)),
  // gruda em si, atrai forte a próxima e repele a anterior: grupos compactos girando
  orbitas: (n) => build(n, (i, j) => (i === j ? 0.6 : next(i, j, n) ? 1 : next(j, i, n) ? -0.5 : 0)),
  // persegue forte a próxima e foge pouco da anterior: grupos alongados em movimento
  caca: (n) => build(n, (i, j) => (i === j ? 0.1 : next(i, j, n) ? 1 : next(j, i, n) ? -0.3 : 0)),
  // núcleo de uma cor envolvido por uma camada da próxima
  celulas: (n) => build(n, (i, j) => (i === j ? 1 : next(i, j, n) ? 0.5 : next(j, i, n) ? -0.5 : 0)),
  // cada cor segue a próxima: grupos que giram como cataventos
  espirais: (n) => build(n, (i, j) => (i === j ? 0.6 : next(i, j, n) ? 0.8 : 0)),
  // regras simétricas (i→j = j→i): estruturas que param e se cristalizam; mesma semente, mesmo cristal
  cristais: (n, semente = 1) => {
    // mulberry32: PRNG de 32 bits determinístico
    let s = semente >>> 0;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const m = build(n, () => 0);
    for (let i = 0; i < n; i++) for (let j = i; j < n; j++) m[i * n + j] = m[j * n + i] = Math.round((rand() * 2 - 1) * 10) / 10;
    return m;
  },
  // todos se repelem de leve, sem distinguir cor: gás que nunca se organiza
  nuvem: (n) => build(n, () => -0.1),
  // foge da própria cor e atrai as duas vizinhas: fios finos de cores alternadas, quase parados
  cadeias: (n) => build(n, (i, j) => (i === j ? -0.2 : next(i, j, n) || next(j, i, n) ? 0.6 : -0.1)),
  // gruda em si e nas duas vizinhas, foge do resto: correntes longas com segmentos na ordem do arco-íris
  lagartas: (n) => build(n, (i, j) => (i === j ? 0.5 : next(i, j, n) || next(j, i, n) ? 0.6 : -0.6)),
};
