// padrões conhecidos de particle life; m[i*n + j] = como a cor i reage à cor j
const build = (n, f) => Float32Array.from({ length: n * n }, (_, k) => f(Math.floor(k / n), k % n, n));
const next = (i, j, n, d = 1) => j === (i + d) % n;

export const PRESETS = {
  // cada cor gruda na própria cor e foge das outras
  aglomerados: (n) => build(n, (i, j) => (i === j ? 1 : -0.4)),
  // cada cor segue a próxima: filas que serpenteiam
  cobras: (n) => build(n, (i, j) => (i === j ? 0.6 : next(i, j, n) ? 0.8 : 0)),
  // atrai a próxima, repele a anterior: grupos girando
  orbitas: (n) => build(n, (i, j) => (next(i, j, n) ? 1 : next(j, i, n) ? -1 : 0)),
  // persegue a próxima, que foge dela
  caca: (n) => build(n, (i, j) => (i === j ? 0.2 : next(i, j, n) ? 0.9 : next(j, i, n) ? -0.7 : 0)),
  // núcleo de uma cor envolvido por uma camada da próxima
  celulas: (n) => build(n, (i, j) => (i === j ? 0.9 : next(i, j, n) ? 0.4 : next(j, i, n) ? 0.1 : -0.3)),
  // atrai a próxima e repele a seguinte: redemoinhos
  espirais: (n) => build(n, (i, j) => (i === j ? -0.1 : next(i, j, n) ? 0.7 : next(i, j, n, 2) ? -0.5 : 0.05)),
  // regras simétricas (i→j = j→i): estruturas que param e se cristalizam
  cristais: (n) => {
    const m = build(n, () => 0);
    for (let i = 0; i < n; i++) for (let j = i; j < n; j++) m[i * n + j] = m[j * n + i] = Math.round((Math.random() * 2 - 1) * 10) / 10;
    return m;
  },
  // todos se repelem de leve: gás que nunca se organiza
  nuvem: (n) => build(n, (i, j) => (i === j ? 0.1 : -0.1)),
};
