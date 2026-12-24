import { tr } from './i18n'

// paleta das espécies (mesma ordem em todo o app: sim, fiação, matriz, guia)
export const CORES = ['#FF5C7A', '#4ADE80', '#60A5FA', '#FACC15', '#C084FC', '#22D3EE', '#FB923C', '#F1F5F9']
// de 9 a 14 cores: paleta própria; mantendo as 8 de cima, só caberiam mais 2 tão fáceis de distinguir.
// 14 (MAX_CORES) é o limite medido em scripts/limite-cores.mjs: com 15, o par mais parecido fica pior que hoje.
export const CORES_LARGA = ['#EA6E85', '#00AC6C', '#00B3EA', '#FFF800', '#858AFF', '#00FFFC', '#FF6403', '#DEEECD', '#FF2DFF', '#00FF01', '#F4A900', '#F2C2F5', '#909E00', '#A49382']
// modo daltônico: paletas para as quatro visões (comum, protanopia, deuteranopia, tritanopia). Quanto menos cores,
// mais separadas: no pior par da pior visão, 102%, 86% e 58% da paleta de 8 na visão comum (sem o modo, 5%).
export const DALTONICAS = [
  ['#7DF700', '#2A6E60', '#F984FD', '#F3EFDE', '#A100CB', '#8B871F'],
  ['#FFFF91', '#84A88A', '#FF63FF', '#1A7400', '#C0AA00', '#9FF8F0', '#9E00CF', '#665D6B'],
  ['#C9B871', '#FFFFB0', '#8C9066', '#A7BDAC', '#66614A', '#466585', '#C1EEEE', '#61949F', '#BB5DFE', '#CF8000', '#48FF01', '#FD8EFB', '#8901F3', '#995A00'],
]
const nomesDaltonicos = () => [
  [tr('limão', 'lime'), tr('petróleo', 'teal'), tr('rosa', 'pink'), tr('branco', 'white'), tr('roxo', 'purple'), tr('oliva', 'olive')],
  [
    tr('amarelo', 'yellow'), tr('verde', 'green'), tr('magenta', 'magenta'), tr('verde-escuro', 'dark green'),
    tr('mostarda', 'mustard'), tr('ciano', 'cyan'), tr('roxo', 'purple'), tr('cinza', 'gray'),
  ],
  [
    tr('bege', 'beige'), tr('creme', 'cream'), tr('oliva', 'olive'), tr('sálvia', 'sage'), tr('cinza', 'gray'),
    tr('azul', 'blue'), tr('ciano', 'cyan'), tr('petróleo', 'teal'), tr('violeta', 'violet'), tr('laranja', 'orange'),
    tr('limão', 'lime'), tr('rosa', 'pink'), tr('roxo', 'purple'), tr('marrom', 'brown'),
  ],
]
const faixa = (n: number) => DALTONICAS.findIndex((p) => n <= p.length)

export const paleta = (n: number) => (daltonico ? DALTONICAS[faixa(n)] : n > CORES.length ? CORES_LARGA : CORES)
export const nomeCor = (k: number, n: number) =>
  (daltonico
    ? nomesDaltonicos()[faixa(n)]
    : n > CORES.length
    ? [
        tr('rosa', 'pink'),
        tr('verde', 'green'),
        tr('azul', 'blue'),
        tr('amarelo', 'yellow'),
        tr('violeta', 'violet'),
        tr('ciano', 'cyan'),
        tr('laranja', 'orange'),
        tr('creme', 'cream'),
        tr('magenta', 'magenta'),
        tr('limão', 'lime'),
        tr('âmbar', 'amber'),
        tr('lavanda', 'lavender'),
        tr('oliva', 'olive'),
        tr('cinza', 'gray'),
      ]
    : [
        tr('rosa', 'pink'),
        tr('verde', 'green'),
        tr('azul', 'blue'),
        tr('amarelo', 'yellow'),
        tr('lilás', 'lilac'),
        tr('ciano', 'cyan'),
        tr('laranja', 'orange'),
        tr('branco', 'white'),
      ])[k]

// regras: atrai / repele / fraca
export let ATRAI: string
export let REPELE: string
export const FRACA = '#30363D'
export const FUNDO = '#0D1117'
export const ACENTO = '#8B7CF6'

// Modo daltônico: vale no app inteiro, na hora, e fica salvo no navegador.
const CHAVE = 'particle-life.daltonico'
export let daltonico = false
const ouvintes = new Set<() => void>()
export const ouvirDaltonico = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
function aplicar(sim: boolean) {
  daltonico = sim
  ATRAI = sim ? '#4DA3FF' : '#4ADE80'
  REPELE = sim ? '#FF9F1C' : '#FF5C7A'
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-daltonico', sim)
}
export function definirDaltonico(sim: boolean) {
  aplicar(sim)
  try {
    localStorage.setItem(CHAVE, sim ? '1' : '0')
  } catch {
    /* sem storage: vale só até recarregar */
  }
  ouvintes.forEach((f) => f())
}
let salvo = false
try {
  salvo = localStorage.getItem(CHAVE) === '1'
} catch {
  /* sem storage: desligado */
}
aplicar(salvo)

export const legendaRegras = () =>
  daltonico
    ? tr('Azul atrai, laranja tracejado repele.', 'Blue attracts, dashed orange repels.')
    : tr('Verde atrai, vermelho repele.', 'Green attracts, red repels.')

export const clamp1 = (v: number) => Math.max(-1, Math.min(1, Math.round(v * 100) / 100))
