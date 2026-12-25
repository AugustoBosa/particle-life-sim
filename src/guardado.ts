// Preferências salvas no navegador. Sem storage (bloqueado, modo privado), tudo vale só até recarregar.
type Onde = 'localStorage' | 'sessionStorage'
const nome = (chave: string) => `particle-life.${chave}`

export function ler(chave: string, onde: Onde = 'localStorage'): string | null {
  try {
    return globalThis[onde].getItem(nome(chave))
  } catch {
    return null
  }
}
export function salvar(chave: string, valor: string, onde: Onde = 'localStorage') {
  try {
    globalThis[onde].setItem(nome(chave), valor)
  } catch {
    /* sem storage */
  }
}
// valor inválido vira {}
export function lerObjeto(chave: string): Record<string, unknown> {
  try {
    return JSON.parse(ler(chave) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
