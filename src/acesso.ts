// Mais contraste e menos movimento, no app inteiro. Sem escolha salva, seguem o sistema.
// Cada opção ligada vira data-<nome> no <html>, para o CSS. O modo daltônico fica em cores.ts.
import { lerObjeto, salvar } from './guardado'

const SISTEMA = { contraste: '(prefers-contrast: more)', movimento: '(prefers-reduced-motion: reduce)' }
export type Opcao = keyof typeof SISTEMA
const OPCOES = Object.keys(SISTEMA) as Opcao[]

const salvas: Partial<Record<Opcao, boolean>> = {}
const lidas = lerObjeto('acesso')
for (const k of OPCOES) if (typeof lidas[k] === 'boolean') salvas[k] = lidas[k]

export let acesso = {} as Record<Opcao, boolean>
const ouvintes = new Set<() => void>()
function aplicar() {
  acesso = Object.fromEntries(OPCOES.map((k) => [k, salvas[k] ?? matchMedia(SISTEMA[k]).matches])) as typeof acesso
  for (const k of OPCOES) document.documentElement.toggleAttribute(`data-${k}`, acesso[k])
  ouvintes.forEach((f) => f())
}
aplicar()
for (const q of Object.values(SISTEMA)) matchMedia(q).addEventListener('change', aplicar)
export const menosMovimento = () => acesso.movimento

export function definirAcesso(k: Opcao, v: boolean) {
  salvas[k] = v
  salvar('acesso', JSON.stringify(salvas))
  aplicar()
}
export const ouvirAcesso = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
