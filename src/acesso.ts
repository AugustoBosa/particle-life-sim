// Mais contraste e menos movimento, no app inteiro. Sem escolha salva, seguem o sistema.
// Cada opção ligada vira data-<nome> no <html>, para o CSS e para movimento.js. O modo daltônico fica em cores.ts.
const CHAVE = 'particle-life.acesso'
const SISTEMA = { contraste: '(prefers-contrast: more)', movimento: '(prefers-reduced-motion: reduce)' }
export type Opcao = keyof typeof SISTEMA
const OPCOES = Object.keys(SISTEMA) as Opcao[]

let salvas: Partial<Record<Opcao, boolean>> = {}
try {
  const v = JSON.parse(localStorage.getItem(CHAVE) ?? '{}')
  for (const k of OPCOES) if (typeof v?.[k] === 'boolean') salvas[k] = v[k]
} catch {
  /* sem storage: segue o sistema */
}

export let acesso = {} as Record<Opcao, boolean>
const ouvintes = new Set<() => void>()
function aplicar() {
  acesso = Object.fromEntries(OPCOES.map((k) => [k, salvas[k] ?? matchMedia(SISTEMA[k]).matches])) as typeof acesso
  for (const k of OPCOES) document.documentElement.toggleAttribute(`data-${k}`, acesso[k])
}
aplicar()

export function definirAcesso(k: Opcao, v: boolean) {
  salvas = { ...salvas, [k]: v }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(salvas))
  } catch {
    /* sem storage: vale só até recarregar */
  }
  aplicar()
  ouvintes.forEach((f) => f())
}
export const ouvirAcesso = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
