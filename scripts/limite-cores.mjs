// Quantas cores cabem sem perder a qualidade da paleta de 8? Base do limite MAX_CORES (src/physics.js).
//   node scripts/limite-cores.mjs [segundos por quantidade = 50]
// Régua = pior par da paleta de 8. Uma paleta maior só vale se, no pior par, mantiver todas as medidas:
//   separação (CIEDE2000), separação em pontos pequenos (Stone, Szafir e Setlur 2014, 1/3 de grau)
//   e contraste com o fundo. As separações valem com o brilho desligado e ligado (soma a cor ao fundo). Para cada quantidade, procura a melhor paleta possível em todo o sRGB.
// É uma busca (recozimento com muitas partidas), não uma prova matemática.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

const FUNDO = '#0D1117'
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()
const LIN = Float64Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
const lum = (c) => 0.2126729 * LIN[c[0]] + 0.7151522 * LIN[c[1]] + 0.072175 * LIN[c[2]]
const contrasteRgb = (c) => (lum(c) + 0.05) / (lum(rgb(FUNDO)) + 0.05)

const curva = (x) => (x > 216 / 24389 ? Math.cbrt(x) : ((24389 / 27) * x + 16) / 116)
function lab(c) {
  const [r, g, b] = c.map((v) => LIN[v])
  const x = curva((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = curva(lum(c)), z = curva((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

const P7 = 25 ** 7, R = Math.PI / 180
export function ciede2000([L1, a1, b1], [L2, a2, b2]) {
  const c7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7, G = 1.5 - 0.5 * Math.sqrt(c7 / (c7 + P7))
  const A1 = G * a1, A2 = G * a2, C1 = Math.hypot(A1, b1), C2 = Math.hypot(A2, b2)
  const h1 = (Math.atan2(b1, A1) / R + 360) % 360, h2 = (Math.atan2(b2, A2) / R + 360) % 360
  let dh = C1 * C2 ? h2 - h1 : 0, hm = h1 + h2
  if (dh > 180) dh -= 360
  else if (dh < -180) dh += 360
  if (C1 * C2) hm = (Math.abs(h1 - h2) > 180 ? hm + (hm < 360 ? 360 : -360) : hm) / 2
  const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * R), Cm = (C1 + C2) / 2, q = ((L1 + L2) / 2 - 50) ** 2
  const T = 1 - 0.17 * Math.cos((hm - 30) * R) + 0.24 * Math.cos(2 * hm * R) + 0.32 * Math.cos((3 * hm + 6) * R) - 0.2 * Math.cos((4 * hm - 63) * R)
  const l = dL / (1 + (0.015 * q) / Math.sqrt(20 + q)), c = dC / (1 + 0.045 * Cm), h = dH / (1 + 0.015 * Cm * T)
  const Rt = -Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * R) * 2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + P7))
  return Math.sqrt(l * l + c * c + h * h + Rt * c * h)
}
// distância em "diferenças notáveis" (50% das pessoas) para marcas de s graus
const pequenos = (p, q, s = 1 / 3) =>
  Math.hypot((p[0] - q[0]) / (5.08 + 0.75 / s), (p[1] - q[1]) / (5.34 + 1.54 / s), (p[2] - q[2]) / (5.35 + 2.87 / s))

// a cor como aparece na tela: sem brilho e com brilho (aditivo: soma ao fundo e satura)
const F = rgb(FUNDO)
const vista = (c) => [lab(c), lab(c.map((v, k) => Math.min(255, v + F[k])))]
const separa = (p, q) => ({ separacao: ciede2000(p[0], q[0]), pequenos: pequenos(p[0], q[0]), brilho: ciede2000(p[1], q[1]), brilhoPequenos: pequenos(p[1], q[1]) })
const SEPARACOES = ['separacao', 'pequenos', 'brilho', 'brilhoPequenos']
const nota = (p, q, regua) => {
  const s = separa(p, q)
  return Math.min(...SEPARACOES.map((k) => s[k] / regua[k]))
}
// a cor como a vê quem tem daltonismo total de um tipo (Machado, Oliveira e Fernandes, 2009)
const VISAO = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}
export const VISOES = ['comum', ...Object.keys(VISAO)]
const gama = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
const ver = (c, visao) => {
  const m = VISAO[visao]
  return m ? [0, 3, 6].map((k) => gama(m[k] * LIN[c[0]] + m[k + 1] * LIN[c[1]] + m[k + 2] * LIN[c[2]])) : c
}
// pior par na visão dada, em fração do pior par de `regua` (medido na visão comum)
export function qualidade(cores, regua, visao = 'comum') {
  const L = cores.map(rgb).map((c) => [lab(ver(c, visao)), lab(ver(c.map((v, k) => Math.min(255, v + F[k])), visao))])
  return Math.min(...L.flatMap((p, i) => L.slice(0, i).map((q) => nota(p, q, regua))))
}
export function medir(cores) {
  const c = cores.map(rgb), L = c.map(vista), pares = L.flatMap((p, i) => L.slice(0, i).map((q) => separa(p, q)))
  return { ...Object.fromEntries(SEPARACOES.map((k) => [k, Math.min(...pares.map((s) => s[k]))])), contraste: Math.min(...c.map(contrasteRgb)) }
}

// melhor paleta de n cores que a busca encontra em `seg` segundos
function buscar(n, seg, regua, ITER = 60000) {
  const fim = Date.now() + seg * 1000
  const energia = (r) => r.reduce((s, x) => s + (x > 3 ? 0 : Math.exp(-28 * (x - 1))), 1e-9)
  const sortear = () => {
    for (;;) {
      const c = [0, 0, 0].map(() => Math.floor(Math.random() * 256))
      if (contrasteRgb(c) >= regua.contraste) return c
    }
  }
  let melhor = 0, cores, partidas = 0
  while (Date.now() < fim) {
    partidas++
    const C = Array.from({ length: n }, sortear), L = C.map(vista)
    const D = L.map((p, i) => L.map((q, j) => (i === j ? 1e9 : nota(p, q, regua))))
    for (let it = 0; it < ITER; it++) {
      const frio = 1 - it / ITER, passo = Math.max(2, 90 * frio ** 1.5), i = Math.floor(Math.random() * n)
      const c = C[i].map((v) => Math.max(0, Math.min(255, Math.round(v + (Math.random() * 2 - 1) * passo))))
      if (contrasteRgb(c) < regua.contraste) continue
      const l = vista(c), r = L.map((q, j) => (j === i ? 1e9 : nota(l, q, regua)))
      if (Math.random() >= Math.exp(-Math.log(energia(r) / energia(D[i])) / (0.6 * frio ** 2 + 1e-4))) continue
      C[i] = c; L[i] = l; D[i] = r
      r.forEach((v, j) => { if (j !== i) D[j][i] = v })
    }
    const m = Math.min(...D.flat())
    if (m > melhor) { melhor = m; cores = C.map(hex) }
  }
  return { n, qualidade: melhor, partidas, ...medir(cores), cores }
}

const aqui = fileURLToPath(import.meta.url)
if (process.argv[1] && fileURLToPath(new URL(`file:///${process.argv[1].replaceAll('\\', '/').replace(/^\//, '')}`)) === aqui) {
  // lê as paletas do próprio app (cores.ts importa o i18n, que não roda aqui)
  const fonte = readFileSync(new URL('../src/cores.ts', import.meta.url), 'utf8')
  const ler = (nome) => fonte.match(new RegExp(`${nome} = \\[(.*?)\\]`))[1].match(/#\w{6}/g)
  const regua = medir(ler('CORES'))
  if (process.argv[2] === '--n') console.log(JSON.stringify(buscar(+process.argv[3], +process.argv[4], regua, +(process.argv[5] ?? 60000))))
  else {
    const seg = +(process.argv[2] ?? 50)
    const linha = (nome, q, m, extra = '') =>
      console.log(nome.padEnd(16), `${(q * 100).toFixed(1)}%`.padStart(7), m.separacao.toFixed(1).padStart(10), m.pequenos.toFixed(2).padStart(9), m.brilho.toFixed(1).padStart(10), m.brilhoPequenos.toFixed(2).padStart(9), m.contraste.toFixed(1).padStart(10), extra)
    console.log('paleta           qualidade separação pequenos c/ brilho pequenos  contraste')
    linha('atual, 8', 1, regua)
    const larga = medir(ler('CORES_LARGA'))
    linha(`do app, ${ler('CORES_LARGA').length}`, Math.min(...SEPARACOES.map((k) => larga[k] / regua[k])), larga)
    await Promise.all([10, 11, 12, 13, 14, 15, 16, 17].map((n) => new Promise((ok) => {
      const p = spawn(process.execPath, [aqui, '--n', n, seg], { stdio: ['ignore', 'pipe', 'inherit'] })
      let s = ''
      p.stdout.on('data', (d) => (s += d))
      p.on('close', () => ok(JSON.parse(s)))
    }))).then((rs) => rs.forEach((r) => linha(`melhor com ${r.n}`, r.qualidade, r, `${r.partidas} partidas ${r.qualidade >= 1 ? 'mantém' : 'PERDE'} ${r.cores}`)))
  }
}
