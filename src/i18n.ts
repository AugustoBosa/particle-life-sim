// Tradução mínima (mesmo esquema do projeto rodante): pt e en vão inline no ponto de uso, tr('pt', 'en');
// os demais idiomas ficam em catálogos (src/locales) indexados pela frase em inglês e caem no inglês se faltar.
// Textos com valores usam marcadores: tr('{n} partículas', '{n} particles', { n }).
// Para somar um idioma: um arquivo em locales/, um import e uma linha em IDIOMAS.
// ponytail: idioma fixo por carregamento (trocar recarrega a página); catálogos estáticos.
import es from './locales/es'
import fr from './locales/fr'
import de from './locales/de'
import it from './locales/it'
import { ler, salvar } from './guardado'

export const IDIOMAS = [
  { codigo: 'pt', nome: 'Português', bcp47: 'pt-BR', pais: 'BR' },
  { codigo: 'en', nome: 'English', bcp47: 'en-US', pais: 'US' },
  { codigo: 'es', nome: 'Español', bcp47: 'es-ES', pais: 'ES' },
  { codigo: 'fr', nome: 'Français', bcp47: 'fr-FR', pais: 'FR' },
  { codigo: 'de', nome: 'Deutsch', bcp47: 'de-DE', pais: 'DE' },
  { codigo: 'it', nome: 'Italiano', bcp47: 'it-IT', pais: 'IT' },
] as const

export type Idioma = (typeof IDIOMAS)[number]['codigo']
export const CATALOGOS: Partial<Record<Idioma, Record<string, string>>> = { es, fr, de, it }

const ehIdioma = (s: unknown): s is Idioma => IDIOMAS.some((i) => i.codigo === s)

// salvo > idioma do navegador (só o prefixo: pt-PT→pt) > inglês, com o seletor destacado
export function detectar(salvo?: unknown, navegador: readonly string[] = []): { idioma: Idioma; naoSuportado: boolean } {
  if (ehIdioma(salvo)) return { idioma: salvo, naoSuportado: false }
  for (const l of navegador) {
    const c = String(l).toLowerCase().split('-')[0]
    if (ehIdioma(c)) return { idioma: c, naoSuportado: false }
  }
  return { idioma: 'en', naoSuportado: true }
}

// sem window (testes em Node): português
const inicial = typeof window === 'undefined' ? detectar('pt') : detectar(ler('idioma'), navigator.languages)
export const idioma = inicial.idioma
export const idiomaNaoSuportado = inicial.naoSuportado
export const bcp47: string = IDIOMAS.find((i) => i.codigo === idioma)!.bcp47

export function tr(pt: string, en: string, vars?: Record<string, string | number>): string {
  const s = idioma === 'pt' ? pt : idioma === 'en' ? en : (CATALOGOS[idioma]?.[en] ?? en)
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s
}

export function trocarIdioma(novo: Idioma) {
  salvar('idioma', novo)
  location.reload()
}

// números no formato do idioma (vírgula decimal em pt/es/fr/de/it)
export const num = (n: number, casas = 0) =>
  new Intl.NumberFormat(bcp47, { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(n)
