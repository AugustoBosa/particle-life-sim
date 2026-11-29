import { tr } from './i18n'

// paleta das espécies (mesma ordem em todo o app: sim, fiação, matriz, guia)
export const CORES = ['#FF5C7A', '#4ADE80', '#60A5FA', '#FACC15', '#C084FC', '#22D3EE', '#FB923C', '#F1F5F9']
export const nomeCor = (k: number) =>
  [
    tr('rosa', 'pink'),
    tr('verde', 'green'),
    tr('azul', 'blue'),
    tr('amarelo', 'yellow'),
    tr('lilás', 'lilac'),
    tr('ciano', 'cyan'),
    tr('laranja', 'orange'),
    tr('branco', 'white'),
  ][k]

// regras: atrai / repele / fraca
export const ATRAI = '#4ADE80'
export const REPELE = '#FF5C7A'
export const FRACA = '#30363D'
export const FUNDO = '#0D1117'
export const ACENTO = '#8B7CF6'

export const clamp1 = (v: number) => Math.max(-1, Math.min(1, Math.round(v * 100) / 100))
